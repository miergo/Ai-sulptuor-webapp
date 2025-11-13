import * as tf from '@tensorflow/tfjs';
import { AI_CONFIG, ACTIONS } from '../../utils/constants';
import { gpuConfig, cleanupGPUMemory } from '../../utils/gpuConfig';

class SculptingAgent {
    constructor(stateSize = 64, actionSize = 12) {
        this.stateSize = stateSize;
        this.actionSize = actionSize;
        this.memory = [];
        this.epsilon = AI_CONFIG.epsilon;
        this.epsilonDecay = AI_CONFIG.epsilonDecay;
        this.epsilonMin = AI_CONFIG.epsilonMin;
        this.learningRate = AI_CONFIG.learningRate;
        this.batchSize = AI_CONFIG.batchSize;
        this.memorySize = AI_CONFIG.memorySize;
        this.updateTargetFrequency = AI_CONFIG.updateTargetFrequency;

        // GPU initialization flag
        this.gpuInitialized = false;

        // Build the neural networks (will be rebuilt after GPU init)
        this.qNetwork = this.buildModel();
        this.targetNetwork = this.buildModel();
        this.updateTargetNetwork();

        // Training statistics
        this.trainingStep = 0;
        this.totalReward = 0;
        this.episodeRewards = [];
        this.losses = [];
        this.plateauCounter = 0;
        this.lastCompletionRate = 0;
        this.baseLearningRate = this.learningRate;
        this.memoryCleanupCounter = 0;
    }

    // Initialize GPU if not already done
    async initializeGPU() {
        if (this.gpuInitialized) return;

        try {
            const backend = await gpuConfig.initialize();
            gpuConfig.optimizeForBackend();

            // Rebuild models on GPU backend
            if (backend !== 'cpu') {
                console.log('🔄 Rebuilding neural networks for GPU acceleration...');
                const oldQNetwork = this.qNetwork;
                const oldTargetNetwork = this.targetNetwork;

                this.qNetwork = this.buildModel();
                this.targetNetwork = this.buildModel();
                this.updateTargetNetwork();

                // Dispose old models
                if (oldQNetwork) oldQNetwork.dispose();
                if (oldTargetNetwork) oldTargetNetwork.dispose();

                console.log('✅ Neural networks rebuilt for GPU acceleration');
            }

            this.gpuInitialized = true;
            return backend;
        } catch (error) {
            console.error('❌ GPU initialization failed:', error);
            this.gpuInitialized = false;
            return 'cpu';
        }
    }

    // Build the Deep Q-Network
    buildModel() {
        const model = tf.sequential({
            layers: [
                // Input layer
                tf.layers.dense({
                    inputShape: [this.stateSize],
                    units: 128,
                    activation: 'relu',
                    kernelInitializer: 'glorotUniform'
                }),

                // Hidden layers with dropout for regularization
                tf.layers.dropout({ rate: 0.2 }),
                tf.layers.dense({
                    units: 128,
                    activation: 'relu',
                    kernelInitializer: 'glorotUniform'
                }),

                tf.layers.dropout({ rate: 0.2 }),
                tf.layers.dense({
                    units: 64,
                    activation: 'relu',
                    kernelInitializer: 'glorotUniform'
                }),

                tf.layers.dropout({ rate: 0.1 }),
                tf.layers.dense({
                    units: 32,
                    activation: 'relu',
                    kernelInitializer: 'glorotUniform'
                }),

                // Output layer - Q-values for each action
                tf.layers.dense({
                    units: this.actionSize,
                    activation: 'linear',
                    kernelInitializer: 'glorotUniform'
                })
            ]
        });

        // Compile the model
        model.compile({
            optimizer: tf.train.adam(this.learningRate),
            loss: 'meanSquaredError',
            metrics: ['mse']
        });

        return model;
    }

    // Select an action using epsilon-greedy policy
    async selectAction(state, training = true) {
        // Validate state size
        if (!Array.isArray(state) || state.length !== this.stateSize) {
            console.error(`Invalid state size: expected ${this.stateSize}, got ${state.length}`);
            console.error('State:', state);
            // Return random action as fallback
            return this.getRandomAction();
        }

        // Ensure all state values are numbers
        const validState = state.map(val => {
            const num = Number(val);
            return isNaN(num) ? 0 : num;
        });

        // Exploration vs exploitation
        if (training && Math.random() < this.epsilon) {
            return this.getRandomAction();
        }

        try {
            // Get Q-values from the network
            const stateTensor = tf.tensor2d([validState]);
            const qValues = await this.qNetwork.predict(stateTensor);
            const qValuesData = await qValues.data();

            // Clean up tensors
            stateTensor.dispose();
            qValues.dispose();

            // Select action with highest Q-value
            let maxIndex = 0;
            let maxValue = qValuesData[0];

            for (let i = 1; i < qValuesData.length; i++) {
                if (qValuesData[i] > maxValue) {
                    maxValue = qValuesData[i];
                    maxIndex = i;
                }
            }

            return maxIndex;

        } catch (error) {
            console.error('Error in selectAction:', error);
            return this.getRandomAction();
        }
    }

    // Get a random action for exploration
    getRandomAction() {
        return Math.floor(Math.random() * this.actionSize);
    }

    // Store experience in replay memory
    remember(state, action, reward, nextState, done) {
        const experience = {
            state: [...state],
            action,
            reward,
            nextState: [...nextState],
            done
        };

        this.memory.push(experience);

        // Keep memory within bounds
        if (this.memory.length > this.memorySize) {
            this.memory.shift();
        }
    }

    // Train the network on a batch of experiences (optimized for performance)
    async train() {
        // Initialize GPU if not done yet
        if (!this.gpuInitialized) {
            await this.initializeGPU();
        }

        if (this.memory.length < this.batchSize) {
            return null;
        }

        // Skip training less often for better learning (especially when plateaued)
        if (Math.random() < 0.3) { // Only skip 30% of training calls for faster learning
            return null;
        }

        // Periodic GPU memory cleanup
        this.memoryCleanupCounter++;
        if (this.memoryCleanupCounter % 50 === 0) {
            cleanupGPUMemory();
        }

        // Sample a random batch from memory
        const batch = this.sampleBatch();

        // Prepare training data
        const states = batch.map(exp => exp.state);
        const nextStates = batch.map(exp => exp.nextState);

        // Get current Q-values
        const statesTensor = tf.tensor2d(states);
        const currentQValues = await this.qNetwork.predict(statesTensor);

        // Get target Q-values from target network
        const nextStatesTensor = tf.tensor2d(nextStates);
        const nextQValues = await this.targetNetwork.predict(nextStatesTensor);

        const currentQData = await currentQValues.data();
        const nextQData = await nextQValues.data();

        // Calculate target Q-values using Bellman equation
        const targets = [];
        for (let i = 0; i < batch.length; i++) {
            const target = [...currentQData.slice(i * this.actionSize, (i + 1) * this.actionSize)];
            const experience = batch[i];

            if (experience.done) {
                target[experience.action] = experience.reward;
            } else {
                const maxNextQ = Math.max(...nextQData.slice(i * this.actionSize, (i + 1) * this.actionSize));
                target[experience.action] = experience.reward + 0.95 * maxNextQ; // 0.95 is discount factor
            }

            targets.push(target);
        }

        // Train the network with optimized settings
        const targetsTensor = tf.tensor2d(targets);
        const history = await this.qNetwork.fit(statesTensor, targetsTensor, {
            epochs: 1,
            verbose: 0,
            batchSize: Math.min(this.batchSize, 8), // Even smaller batch size for speed
            shuffle: false // Skip shuffling for performance
        });

        // Store loss for monitoring
        this.losses.push(history.history.loss[0]);

        // Clean up tensors
        statesTensor.dispose();
        nextStatesTensor.dispose();
        currentQValues.dispose();
        nextQValues.dispose();
        targetsTensor.dispose();

        // Decay epsilon for less exploration over time
        if (this.epsilon > this.epsilonMin) {
            this.epsilon *= this.epsilonDecay;
        }

        // Update target network periodically
        this.trainingStep++;
        if (this.trainingStep % this.updateTargetFrequency === 0) {
            this.updateTargetNetwork();
        }

        return history.history.loss[0];
    }

    // Sample a random batch from memory
    sampleBatch() {
        const batch = [];
        const memoryLength = this.memory.length;

        for (let i = 0; i < this.batchSize; i++) {
            const randomIndex = Math.floor(Math.random() * memoryLength);
            batch.push(this.memory[randomIndex]);
        }

        return batch;
    }

    // Update target network with weights from main network
    updateTargetNetwork() {
        const weights = this.qNetwork.getWeights();
        this.targetNetwork.setWeights(weights);
    }

    // Get confidence score for the current action
    async getActionConfidence(state, action) {
        // Validate state
        if (!Array.isArray(state) || state.length !== this.stateSize) {
            return 0.5; // Neutral confidence for invalid state
        }

        const validState = state.map(val => {
            const num = Number(val);
            return isNaN(num) ? 0 : num;
        });

        try {
            const stateTensor = tf.tensor2d([validState]);
            const qValues = await this.qNetwork.predict(stateTensor);
            const qValuesData = await qValues.data();

            // Clean up tensors
            stateTensor.dispose();
            qValues.dispose();

            // Calculate confidence as softmax of Q-values
            const maxQ = Math.max(...qValuesData);
            const minQ = Math.min(...qValuesData);
            const range = maxQ - minQ;

            if (range === 0) return 0.5; // Neutral confidence if all Q-values are equal

            const normalizedQ = (qValuesData[action] - minQ) / range;
            return normalizedQ;

        } catch (error) {
            console.error('Error in getActionConfidence:', error);
            return 0.5; // Return neutral confidence on error
        }
    }

    // Save the model
    async saveModel(name = 'sculpting_agent') {
        try {
            await this.qNetwork.save(`localstorage://${name}`);
            console.log('Model saved successfully');
            return true;
        } catch (error) {
            console.error('Error saving model:', error);
            return false;
        }
    }

    // Load a saved model
    async loadModel(name = 'sculpting_agent') {
        try {
            this.qNetwork = await tf.loadLayersModel(`localstorage://${name}`);
            this.updateTargetNetwork();
            console.log('Model loaded successfully');
            return true;
        } catch (error) {
            console.error('Error loading model:', error);
            return false;
        }
    }

    // Get training statistics
    getTrainingStats() {
        const recentRewards = this.episodeRewards.slice(-10);
        const averageReward = recentRewards.length > 0 ?
            recentRewards.reduce((a, b) => a + b, 0) / recentRewards.length : 0;

        const recentLosses = this.losses.slice(-10);
        const averageLoss = recentLosses.length > 0 ?
            recentLosses.reduce((a, b) => a + b, 0) / recentLosses.length : 0;

        return {
            totalEpisodes: this.episodeRewards.length,
            averageReward,
            averageLoss,
            epsilon: this.epsilon,
            memorySize: this.memory.length,
            trainingSteps: this.trainingStep
        };
    }

    // Add episode reward to history
    addEpisodeReward(reward) {
        this.episodeRewards.push(reward);
        this.totalReward += reward;
    }

    // Detect and handle learning plateaus
    handlePlateauDetection(completionRate) {
        const improvement = completionRate - this.lastCompletionRate;

        // If improvement is very small (less than 0.5%), increment plateau counter
        if (Math.abs(improvement) < 0.5) {
            this.plateauCounter++;
        } else {
            this.plateauCounter = 0; // Reset if we see improvement
        }

        // If we've been plateaued for 20 episodes, increase learning rate
        if (this.plateauCounter >= 20) {
            const newLearningRate = Math.min(this.baseLearningRate * 2, 0.05); // Cap at 0.05
            this.qNetwork.optimizer.learningRate = newLearningRate;
            this.learningRate = newLearningRate;
            console.log(`Plateau detected! Increasing learning rate to ${newLearningRate}`);
            this.plateauCounter = 0; // Reset counter
        }

        this.lastCompletionRate = completionRate;
    }

    // Reset for new episode
    resetForEpisode() {
        // Keep track of statistics but don't reset the neural network
    }

    // Get action name for debugging
    getActionName(action) {
        const actionNames = Object.keys(ACTIONS);
        return actionNames[action] || `Unknown(${action})`;
    }

    // Get detailed model info
    getModelInfo() {
        const gpuStatus = gpuConfig.getStatus();
        return {
            stateSize: this.stateSize,
            actionSize: this.actionSize,
            layers: this.qNetwork.layers.length,
            parameters: this.qNetwork.countParams(),
            epsilon: this.epsilon,
            learningRate: this.learningRate,
            backend: gpuStatus.backend,
            isGPUAvailable: gpuStatus.isGPUAvailable,
            gpuInfo: gpuStatus.gpuInfo,
            memoryInfo: gpuStatus.memoryInfo
        };
    }

    // Dispose of the model to free memory
    dispose() {
        if (this.qNetwork) {
            this.qNetwork.dispose();
        }
        if (this.targetNetwork) {
            this.targetNetwork.dispose();
        }
    }
}

export default SculptingAgent; 