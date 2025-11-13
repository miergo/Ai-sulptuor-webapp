import { useState, useRef, useCallback, useEffect } from 'react';
import SculptingAgent from '../components/AI/AIAgent';
import SculptingEnvironment from '../components/AI/Environment';
import { generateSphere, generatePyramid } from '../utils/helpers';
import { TRAINING_CONFIG, TARGET_MODELS } from '../utils/constants';
import { initializeGPU, getGPUStatus, getPerformanceRecommendations } from '../utils/gpuConfig';

const useAITraining = () => {
    // Training state
    const [trainingState, setTrainingState] = useState({
        isTraining: false,
        isPaused: false,
        episode: 0,
        step: 0,
        totalSteps: 0,
        averageReward: 0,
        rewardHistory: [],
        lossHistory: [],
        completionRate: 0,
        currentTargetModel: TARGET_MODELS.SPHERE,
        epsilon: 1.0,
        memorySize: 0
    });

    // Current sculpture and visualization state
    const [currentSculpture, setCurrentSculpture] = useState([]);
    const [agentPath, setAgentPath] = useState([]);
    const [targetModel, setTargetModel] = useState(null);

    // References to maintain across renders
    const agentRef = useRef(null);
    const environmentRef = useRef(null);
    const trainingIntervalRef = useRef(null);
    const animationFrameRef = useRef(null);

    // Training hyperparameters
    const [hyperparams, setHyperparams] = useState({
        maxEpisodes: TRAINING_CONFIG.maxEpisodes,
        maxStepsPerEpisode: 100, // Dramatically reduced from 500
        renderEveryNthFrame: 200, // Much less frequent rendering for speed
        saveModelEveryNthEpisode: TRAINING_CONFIG.saveModelEveryNthEpisode,
        targetModelType: TARGET_MODELS.SPHERE,
        enableVisualization: false, // Start with visualization disabled for speed
        useThrottling: true
    });

    // Update 3D visualization (heavily throttled for performance)
    const lastVisualizationUpdate = useRef(0);
    const updateVisualization = useCallback(() => {
        if (!environmentRef.current || !hyperparams.enableVisualization) return;

        // Throttle visualization updates to max once per 500ms
        const now = Date.now();
        if (now - lastVisualizationUpdate.current < 500) return;
        lastVisualizationUpdate.current = now;

        const environment = environmentRef.current;

        // Use requestIdleCallback for non-blocking updates
        if (window.requestIdleCallback) {
            window.requestIdleCallback(() => {
                // Batch updates to avoid multiple re-renders
                const newSculpture = environment.getGridForRendering();
                const newPath = environment.getAgentPath();

                // Only update if there are significant changes
                setCurrentSculpture(prev => {
                    const activeDiff = Math.abs(newSculpture.filter(v => v.active).length - prev.filter(v => v.active).length);
                    return activeDiff > 10 ? newSculpture : prev; // Only update if 10+ voxels changed
                });

                // Update agent path less frequently (last 10 steps only)
                setAgentPath(newPath.slice(-10));
            });
        } else {
            // Fallback for browsers without requestIdleCallback
            setTimeout(() => {
                const newSculpture = environment.getGridForRendering();
                const newPath = environment.getAgentPath();

                setCurrentSculpture(prev => {
                    const activeDiff = Math.abs(newSculpture.filter(v => v.active).length - prev.filter(v => v.active).length);
                    return activeDiff > 10 ? newSculpture : prev;
                });

                setAgentPath(newPath.slice(-10));
            }, 1);
        }
    }, [hyperparams.enableVisualization]);

    // Initialize AI components
    const initializeAI = useCallback(async () => {
        try {
            // Initialize GPU acceleration first
            console.log('🚀 Initializing GPU acceleration...');
            const backend = await initializeGPU();
            const gpuStatus = getGPUStatus();
            const recommendations = getPerformanceRecommendations();

            console.log('🎮 GPU Status:', gpuStatus);
            if (recommendations.length > 0) {
                console.log('💡 Performance Recommendations:', recommendations);
            }

            // Create target model
            let target;
            switch (hyperparams.targetModelType) {
                case TARGET_MODELS.SPHERE:
                    target = generateSphere(16, 16, 16, 6);
                    break;
                case TARGET_MODELS.PYRAMID:
                    target = generatePyramid(8, 12);
                    break;
                default:
                    target = generateSphere(16, 16, 16, 6);
            }

            setTargetModel(target);

            // Initialize environment and agent
            environmentRef.current = new SculptingEnvironment(target);
            agentRef.current = new SculptingAgent(64, 12); // 64 state features, 12 actions

            // Initialize GPU for the agent
            await agentRef.current.initializeGPU();

            // Set initial sculpture
            setCurrentSculpture(environmentRef.current.getGridForRendering());

            const backendMessage = gpuStatus.isGPUAvailable ?
                `✅ AI components initialized with ${backend.toUpperCase()} acceleration!` :
                '⚠️ AI components initialized with CPU backend (no GPU acceleration)';
            console.log(backendMessage);

            return true;
        } catch (error) {
            console.error('Error initializing AI components:', error);
            return false;
        }
    }, [hyperparams.targetModelType]);

    // Training control ref to avoid stale closures
    const trainingControlRef = useRef({
        isTraining: false,
        isPaused: false,
        currentEpisode: 0
    });

    // Main training loop
    const startTrainingLoop = useCallback(() => {
        const runEpisode = async () => {
            if (!environmentRef.current || !agentRef.current) {
                console.error('Environment or agent not initialized');
                return;
            }

            const environment = environmentRef.current;
            const agent = agentRef.current;

            try {
                // Reset environment for new episode
                let state = environment.reset();
                let totalReward = 0;
                let stepCount = 0;

                // Log episode start (much less frequently)
                if (trainingControlRef.current.currentEpisode % 10 === 0) {
                    console.log(`Starting episode ${trainingControlRef.current.currentEpisode + 1}`);
                }

                // Run episode with better performance control
                while (stepCount < hyperparams.maxStepsPerEpisode &&
                    trainingControlRef.current.isTraining &&
                    !trainingControlRef.current.isPaused) {
                    try {
                        // Select action
                        const action = await agent.selectAction(state, true);

                        // Execute action in environment
                        const result = environment.step(action);
                        const { state: nextState, reward, done } = result;

                        // Store experience in agent's memory
                        agent.remember(state, action, reward, nextState, done);

                        // Train the agent more frequently for better learning
                        if (stepCount % 10 === 0) { // More frequent training for faster convergence
                            await agent.train();
                        }

                        totalReward += reward;
                        state = nextState;
                        stepCount++;

                        // Update visualization much less frequently for better performance
                        if (stepCount % hyperparams.renderEveryNthFrame === 0) {
                            updateVisualization();
                        }

                        // Longer delay to prevent complete UI blocking and rapid looping
                        if (hyperparams.useThrottling && stepCount % 10 === 0) {
                            await new Promise(resolve => setTimeout(resolve, 10)); // Even longer delay to prevent freezing
                        }

                        // Check if episode is done
                        if (done) break;

                    } catch (error) {
                        console.error('Error in training step:', error);
                        break;
                    }
                }

                // Episode completed
                agent.addEpisodeReward(totalReward);
                const stats = agent.getTrainingStats();

                // Handle plateau detection
                const completionRate = environment.calculateSimilarityToTarget() * 100;
                agent.handlePlateauDetection(completionRate);

                // Update episode counter
                trainingControlRef.current.currentEpisode++;

                // Update training state
                setTrainingState(prev => ({
                    ...prev,
                    episode: trainingControlRef.current.currentEpisode,
                    step: stepCount,
                    totalSteps: prev.totalSteps + stepCount,
                    averageReward: stats.averageReward,
                    epsilon: stats.epsilon,
                    memorySize: stats.memorySize,
                    rewardHistory: [...prev.rewardHistory.slice(-99), totalReward], // Keep last 100
                    lossHistory: [...prev.lossHistory.slice(-99), stats.averageLoss || 0],
                    completionRate: environment.calculateSimilarityToTarget() * 100
                }));

                // Save model periodically
                if (trainingControlRef.current.currentEpisode % hyperparams.saveModelEveryNthEpisode === 0) {
                    try {
                        console.log(`🔄 Attempting to save model at episode ${trainingControlRef.current.currentEpisode}...`);
                        const modelName = `sculpting_agent_episode_${trainingControlRef.current.currentEpisode}`;
                        const saved = await agent.saveModel(modelName);
                        if (saved) {
                            console.log(`✅ Model saved successfully: ${modelName}`);
                        } else {
                            console.error(`❌ Failed to save model: ${modelName}`);
                        }
                    } catch (error) {
                        console.error('Error saving model:', error);
                    }
                }

                // Continue training if not stopped (use setTimeout for better control)
                if (trainingControlRef.current.isTraining &&
                    trainingControlRef.current.currentEpisode < hyperparams.maxEpisodes) {
                    // Even longer delay between episodes to prevent rapid looping
                    animationFrameRef.current = setTimeout(runEpisode, hyperparams.useThrottling ? 200 : 100);
                }

            } catch (error) {
                console.error('Error in episode:', error);
                trainingControlRef.current.isTraining = false;
                setTrainingState(prev => ({ ...prev, isTraining: false }));
            }
        };

        // Start first episode
        runEpisode();
    }, [hyperparams, updateVisualization]);

    // Start training
    const startTraining = useCallback(async (newHyperparams = {}) => {
        if (trainingControlRef.current.isTraining) {
            console.log('Training already in progress, ignoring start request');
            return;
        }

        // Update hyperparameters
        setHyperparams(prev => ({ ...prev, ...newHyperparams }));

        // Initialize AI if not already done
        const initialized = await initializeAI();
        if (!initialized) {
            console.error('Failed to initialize AI components');
            return;
        }

        // Update training control ref
        trainingControlRef.current.isTraining = true;
        trainingControlRef.current.isPaused = false;
        trainingControlRef.current.currentEpisode = 0;

        setTrainingState(prev => ({
            ...prev,
            isTraining: true,
            isPaused: false,
            episode: 0,
            step: 0,
            totalSteps: 0
        }));

        // Start training loop
        startTrainingLoop();
    }, [initializeAI, startTrainingLoop]);

    // Stop training
    const stopTraining = useCallback(() => {
        // Update training control ref
        trainingControlRef.current.isTraining = false;
        trainingControlRef.current.isPaused = false;

        setTrainingState(prev => ({
            ...prev,
            isTraining: false,
            isPaused: false
        }));

        if (trainingIntervalRef.current) {
            clearInterval(trainingIntervalRef.current);
            trainingIntervalRef.current = null;
        }

        if (animationFrameRef.current) {
            clearTimeout(animationFrameRef.current);
            animationFrameRef.current = null;
        }
    }, []);

    // Pause/resume training
    const pauseTraining = useCallback(() => {
        trainingControlRef.current.isPaused = !trainingControlRef.current.isPaused;

        setTrainingState(prev => ({
            ...prev,
            isPaused: trainingControlRef.current.isPaused
        }));
    }, []);

    // Reset environment manually
    const resetEnvironment = useCallback(() => {
        // Stop training first
        trainingControlRef.current.isTraining = false;
        trainingControlRef.current.isPaused = false;
        trainingControlRef.current.currentEpisode = 0;

        if (environmentRef.current) {
            environmentRef.current.reset();
        }

        // Update visualization
        if (environmentRef.current) {
            const environment = environmentRef.current;
            setCurrentSculpture(environment.getGridForRendering());
            setAgentPath(environment.getAgentPath());
        }

        setTrainingState(prev => ({
            ...prev,
            isTraining: false,
            isPaused: false,
            episode: 0,
            step: 0,
            totalSteps: 0,
            averageReward: 0,
            rewardHistory: [],
            lossHistory: [],
            completionRate: 0
        }));
    }, []);

    // Manual step for debugging
    const stepOnce = useCallback(async () => {
        if (!environmentRef.current || !agentRef.current || trainingControlRef.current.isTraining) return;

        const environment = environmentRef.current;
        const agent = agentRef.current;

        try {
            const state = environment.getState();
            const action = await agent.selectAction(state, false); // No exploration
            const result = environment.step(action);

            updateVisualization();

            return {
                action: agent.getActionName(action),
                reward: result.reward,
                done: result.done,
                info: result.info
            };
        } catch (error) {
            console.error('Error in stepOnce:', error);
            return null;
        }
    }, [updateVisualization]);

    // Load a pre-trained model
    const loadModel = useCallback(async (modelName) => {
        if (!agentRef.current) {
            await initializeAI();
        }

        try {
            const loaded = await agentRef.current.loadModel(modelName);
            if (loaded) {
                console.log(`Model ${modelName} loaded successfully`);
                updateVisualization();
            }
            return loaded;
        } catch (error) {
            console.error('Error loading model:', error);
            return false;
        }
    }, [initializeAI, updateVisualization]);

    // Get list of saved models
    const getAvailableModels = useCallback(() => {
        console.log('🔍 Scanning localStorage for saved models...');
        console.log(`📊 Total localStorage items: ${localStorage.length}`);

        const models = [];
        const allKeys = [];

        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            allKeys.push(key);

            if (key && key.includes('sculpting_agent_episode_')) {
                console.log(`🎯 Found potential model key: ${key}`);
                const episodeNum = key.replace('sculpting_agent_episode_', '').replace('_info', '');
                if (!key.includes('_info') && !isNaN(episodeNum)) {
                    models.push({
                        name: key,
                        episode: parseInt(episodeNum),
                        size: (localStorage.getItem(key)?.length || 0) / 1024 // Size in KB
                    });
                    console.log(`✅ Added model: Episode ${episodeNum}`);
                }
            }
        }

        console.log(`📋 All localStorage keys:`, allKeys);
        console.log(`🎮 Found ${models.length} saved models:`, models);
        return models.sort((a, b) => b.episode - a.episode); // Sort by episode (newest first)
    }, []);

    // Delete a saved model
    const deleteModel = useCallback((modelName) => {
        try {
            // TensorFlow.js saves models with additional metadata keys
            const keysToDelete = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.includes(modelName)) {
                    keysToDelete.push(key);
                }
            }

            keysToDelete.forEach(key => localStorage.removeItem(key));
            console.log(`Model ${modelName} deleted successfully`);
            return true;
        } catch (error) {
            console.error('Error deleting model:', error);
            return false;
        }
    }, []);

    // Get AI model info
    const getModelInfo = useCallback(() => {
        if (!agentRef.current) return null;
        return agentRef.current.getModelInfo();
    }, []);

    // Change target model
    const changeTargetModel = useCallback(async (newTargetType) => {
        setHyperparams(prev => ({ ...prev, targetModelType: newTargetType }));

        // Recreate target model
        let newTarget;
        switch (newTargetType) {
            case TARGET_MODELS.SPHERE:
                newTarget = generateSphere(16, 16, 16, 6);
                break;
            case TARGET_MODELS.PYRAMID:
                newTarget = generatePyramid(8, 12);
                break;
            default:
                newTarget = generateSphere(16, 16, 16, 6);
        }

        setTargetModel(newTarget);

        // Reset environment with new target
        if (environmentRef.current) {
            environmentRef.current.reset(newTarget);
            updateVisualization();
        }
    }, [updateVisualization]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopTraining();
            if (agentRef.current) {
                agentRef.current.dispose();
            }
        };
    }, [stopTraining]);

    // Initialize on mount
    useEffect(() => {
        initializeAI();
    }, [initializeAI]);

    return {
        // State
        trainingState,
        currentSculpture,
        agentPath,
        targetModel,
        hyperparams,

        // Actions
        startTraining,
        stopTraining,
        pauseTraining,
        resetEnvironment,
        stepOnce,
        loadModel,
        changeTargetModel,
        setHyperparams,

        // Info
        getModelInfo,
        updateVisualization,
        getAvailableModels,
        deleteModel
    };
};

export default useAITraining; 