import { SCULPTING_TOOLS, ACTIONS } from '../../utils/constants';
import {
    getVoxelId,
    isValidPosition,
    getNeighboringVoxels,
    calculateGridSimilarity
} from '../../utils/helpers';

// Dramatically reduced grid size for performance
const GRID_SIZE = 16; // Reduced from 32
const INITIAL_CUBE_SIZE = 8; // Reduced from 16

class SculptingEnvironment {
    constructor(targetModel = null) {
        this.gridSize = GRID_SIZE;
        this.targetModel = targetModel;
        this.voxelGrid = this.initializeGrid();
        this.agentPosition = [GRID_SIZE / 2, GRID_SIZE / 2, GRID_SIZE / 2];
        this.currentTool = 'fine_chisel';
        this.currentStep = 0;
        this.maxSteps = 100; // Dramatically reduced from 500
        this.episodeReward = 0;
        this.actionsHistory = [];
        this.removedVoxels = [];
    }

    // Initialize a solid cube of voxels in the center
    initializeGrid() {
        const grid = new Map();
        const center = GRID_SIZE / 2;
        const halfSize = INITIAL_CUBE_SIZE / 2;

        for (let x = center - halfSize; x < center + halfSize; x++) {
            for (let y = center - halfSize; y < center + halfSize; y++) {
                for (let z = center - halfSize; z < center + halfSize; z++) {
                    if (isValidPosition(x, y, z)) {
                        const id = getVoxelId(x, y, z);
                        grid.set(id, {
                            id,
                            position: [x, y, z],
                            active: true,
                            toolUsed: null,
                            removalStep: null,
                            confidence: 1.0
                        });
                    }
                }
            }
        }

        return grid;
    }

    // Get current state for the AI agent (exactly 64 features)
    getState() {
        // Cache expensive calculations and only update every 10 steps
        if (!this._stateCache || (this.currentStep - this._lastStateCacheStep) >= 10) {
            this._stateCache = {
                targetAtPosition: this.getTargetAtPosition(),
                distanceToTarget: this.calculateDistanceToTarget(),
                targetDirection: this.getTargetDirection(),
                targetDensity: this.getTargetDensity(),
                movementFeatures: this.getMovementFeatures(),
                sculptingContext: this.getSculptingContext()
            };
            this._lastStateCacheStep = this.currentStep;
        }

        const { targetAtPosition, distanceToTarget, targetDirection, targetDensity, movementFeatures, sculptingContext } = this._stateCache;

        // Flatten the state into exactly 64 numerical features for the neural network
        const state = [
            // Agent position (normalized) - 3 features
            ...this.agentPosition.map(coord => coord / GRID_SIZE),

            // Local voxel occupancy in a smaller 3x3x3 grid around agent - 9 features
            ...this.getCompactLocalVoxels(),

            // Target shape analysis - 10 features
            targetAtPosition ? 1 : 0,
            distanceToTarget / GRID_SIZE,
            ...targetDirection, // 3 features for direction to target (cached)
            ...targetDensity, // 5 features for target density around agent (cached)

            // Tool and episode state - 5 features
            Object.keys(SCULPTING_TOOLS).indexOf(this.currentTool) / Object.keys(SCULPTING_TOOLS).length,
            this.currentStep / this.maxSteps,
            this.getActiveVoxelCount() / (INITIAL_CUBE_SIZE ** 3),
            this.episodeReward / 100, // Normalized reward
            this.calculateSimilarityToTarget(),

            // Agent movement analysis - 6 features (cached)
            ...movementFeatures,

            // Sculpting context - 15 features (cached)
            ...sculptingContext,

            // Padding to reach exactly 64 features
            0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
        ];

        // Ensure exactly 64 features (pad with zeros if needed)
        while (state.length < 64) {
            state.push(0);
        }

        // Trim to exactly 64 if somehow longer
        const finalState = state.slice(0, 64);

        // Debug logging (only in development and much less frequent)
        if (process.env.NODE_ENV === 'development' && this.currentStep % 100 === 0) {
            console.log(`State size: ${finalState.length}, Step: ${this.currentStep}, Episode: ${Math.floor(this.currentStep / 100) + 1}`);
        }

        return finalState;
    }

    // Get compact local voxel occupancy (3x3x3 = 9 features) - reduced for performance
    getCompactLocalVoxels() {
        const localVoxels = [];
        const [ax, ay, az] = this.agentPosition;
        const radius = 1; // Reduced from 2

        for (let x = ax - radius; x <= ax + radius; x++) {
            for (let y = ay - radius; y <= ay + radius; y++) {
                for (let z = az - radius; z <= az + radius; z++) {
                    if (isValidPosition(x, y, z)) {
                        const id = getVoxelId(x, y, z);
                        const voxel = this.voxelGrid.get(id);
                        localVoxels.push(voxel && voxel.active ? 1 : 0);
                    } else {
                        localVoxels.push(0); // Out of bounds
                    }
                }
            }
        }

        return localVoxels;
    }

    // Get direction vector to nearest target (3 features)
    getTargetDirection() {
        if (!this.targetModel || this.targetModel.length === 0) return [0, 0, 0];

        const [ax, ay, az] = this.agentPosition;
        let nearestTarget = null;
        let minDistance = Infinity;

        for (const targetVoxel of this.targetModel) {
            if (targetVoxel.active) {
                const [tx, ty, tz] = targetVoxel.position;
                const distance = Math.sqrt((ax - tx) ** 2 + (ay - ty) ** 2 + (az - tz) ** 2);
                if (distance < minDistance) {
                    minDistance = distance;
                    nearestTarget = targetVoxel;
                }
            }
        }

        if (!nearestTarget || minDistance === 0) return [0, 0, 0];

        const [tx, ty, tz] = nearestTarget.position;
        return [
            (tx - ax) / minDistance,
            (ty - ay) / minDistance,
            (tz - az) / minDistance
        ];
    }

    // Get target density around agent (5 features)
    getTargetDensity() {
        if (!this.targetModel) return [0, 0, 0, 0, 0];

        const [ax, ay, az] = this.agentPosition;
        const radii = [1, 2, 3, 4, 5];

        return radii.map(radius => {
            let targetCount = 0;
            let totalCount = 0;

            for (let x = ax - radius; x <= ax + radius; x++) {
                for (let y = ay - radius; y <= ay + radius; y++) {
                    for (let z = az - radius; z <= az + radius; z++) {
                        if (isValidPosition(x, y, z)) {
                            totalCount++;
                            const id = getVoxelId(x, y, z);
                            if (this.targetModel.some(v => v.id === id && v.active)) {
                                targetCount++;
                            }
                        }
                    }
                }
            }

            return totalCount > 0 ? targetCount / totalCount : 0;
        });
    }

    // Get movement-related features (6 features)
    getMovementFeatures() {
        const [ax, ay, az] = this.agentPosition;
        const center = GRID_SIZE / 2;

        return [
            // Distance from center (normalized)
            Math.sqrt((ax - center) ** 2 + (ay - center) ** 2 + (az - center) ** 2) / (GRID_SIZE / 2),

            // Available movement directions (4 features)
            isValidPosition(ax + 1, ay, az) ? 1 : 0, // Can move right
            isValidPosition(ax - 1, ay, az) ? 1 : 0, // Can move left
            isValidPosition(ax, ay + 1, az) ? 1 : 0, // Can move up
            isValidPosition(ax, ay - 1, az) ? 1 : 0, // Can move down

            // Vertical position (normalized)
            ay / GRID_SIZE
        ];
    }

    // Get sculpting context features (15 features)
    getSculptingContext() {
        const [ax, ay, az] = this.agentPosition;
        const features = [];

        // Voxel density around agent at different radii (5 features)
        const radii = [1, 2, 3, 4, 5];
        for (const radius of radii) {
            let activeCount = 0;
            let totalCount = 0;

            for (let x = ax - radius; x <= ax + radius; x++) {
                for (let y = ay - radius; y <= ay + radius; y++) {
                    for (let z = az - radius; z <= az + radius; z++) {
                        if (isValidPosition(x, y, z)) {
                            totalCount++;
                            const id = getVoxelId(x, y, z);
                            const voxel = this.voxelGrid.get(id);
                            if (voxel && voxel.active) {
                                activeCount++;
                            }
                        }
                    }
                }
            }

            features.push(totalCount > 0 ? activeCount / totalCount : 0);
        }

        // Recent sculpting success (5 features)
        const recentActions = this.actionsHistory.slice(-5);
        while (recentActions.length < 5) {
            recentActions.unshift({ reward: 0 });
        }
        features.push(...recentActions.map(action => Math.max(0, action.reward) / 10));

        // Tool effectiveness (3 features)
        const toolStats = this.getToolEffectiveness();
        features.push(...toolStats);

        // Surface exposure (2 features)
        const surfaceFeatures = this.getSurfaceFeatures();
        features.push(...surfaceFeatures);

        return features;
    }

    // Get tool effectiveness statistics (3 features)
    getToolEffectiveness() {
        const toolNames = Object.keys(SCULPTING_TOOLS);
        const recentSculpting = this.actionsHistory
            .filter(action => action.action >= ACTIONS.SCULPT_LIGHT)
            .slice(-10);

        if (recentSculpting.length === 0) return [0, 0, 0];

        const currentToolIndex = toolNames.indexOf(this.currentTool);
        const avgReward = recentSculpting.reduce((sum, action) => sum + action.reward, 0) / recentSculpting.length;
        const successRate = recentSculpting.filter(action => action.reward > 0).length / recentSculpting.length;

        return [
            currentToolIndex / toolNames.length,
            Math.max(0, avgReward) / 10,
            successRate
        ];
    }

    // Get surface exposure features (2 features)  
    getSurfaceFeatures() {
        const [ax, ay, az] = this.agentPosition;
        const currentId = getVoxelId(ax, ay, az);
        const currentVoxel = this.voxelGrid.get(currentId);

        if (!currentVoxel || !currentVoxel.active) return [0, 0];

        // Count exposed faces
        let exposedFaces = 0;
        const neighbors = [
            [ax + 1, ay, az], [ax - 1, ay, az],
            [ax, ay + 1, az], [ax, ay - 1, az],
            [ax, ay, az + 1], [ax, ay, az - 1]
        ];

        for (const [nx, ny, nz] of neighbors) {
            if (!isValidPosition(nx, ny, nz)) {
                exposedFaces++;
            } else {
                const neighborId = getVoxelId(nx, ny, nz);
                const neighborVoxel = this.voxelGrid.get(neighborId);
                if (!neighborVoxel || !neighborVoxel.active) {
                    exposedFaces++;
                }
            }
        }

        return [
            exposedFaces / 6, // Normalized exposure
            currentVoxel.active ? 1 : 0 // Current voxel state
        ];
    }

    // Get local voxel occupancy around agent position (legacy method, keep for compatibility)
    getLocalVoxels(radius = 2) {
        return this.getCompactLocalVoxels();
    }

    // Check if target shape exists at current position
    getTargetAtPosition() {
        if (!this.targetModel) return false;

        const currentId = getVoxelId(...this.agentPosition);
        return this.targetModel.some(voxel => voxel.id === currentId && voxel.active);
    }

    // Calculate distance to the nearest target voxel
    calculateDistanceToTarget() {
        if (!this.targetModel) return 0;

        let minDistance = Infinity;
        const [ax, ay, az] = this.agentPosition;

        for (const targetVoxel of this.targetModel) {
            if (targetVoxel.active) {
                const [tx, ty, tz] = targetVoxel.position;
                const distance = Math.sqrt((ax - tx) ** 2 + (ay - ty) ** 2 + (az - tz) ** 2);
                minDistance = Math.min(minDistance, distance);
            }
        }

        return minDistance === Infinity ? 0 : minDistance;
    }

    // Execute an action and return the new state, reward, and done status
    step(action) {
        this.currentStep++;

        const reward = this.executeAction(action);
        this.episodeReward += reward;

        // Record action in history
        this.actionsHistory.push({
            step: this.currentStep,
            action,
            position: [...this.agentPosition],
            tool: this.currentTool,
            reward
        });

        const newState = this.getState();
        const done = this.isEpisodeComplete();

        return {
            state: newState,
            reward,
            done,
            info: {
                step: this.currentStep,
                totalReward: this.episodeReward,
                activeVoxels: this.getActiveVoxelCount(),
                similarity: this.calculateSimilarityToTarget()
            }
        };
    }

    // Execute a specific action
    executeAction(action) {
        let reward = 0;

        // Movement actions
        if (action >= ACTIONS.MOVE_FORWARD && action <= ACTIONS.MOVE_DOWN) {
            reward += this.moveAgent(action);
        }
        // Tool selection actions
        else if (action >= ACTIONS.SELECT_ROUGH_CHISEL && action <= ACTIONS.SELECT_GRINDER) {
            this.selectTool(action);
            reward -= 0.01; // Small penalty for tool changes
        }
        // Sculpting actions
        else if (action >= ACTIONS.SCULPT_LIGHT && action <= ACTIONS.SCULPT_HEAVY) {
            reward += this.sculptVoxels(action);
        }

        // Small step penalty to encourage efficiency
        reward -= 0.1;

        return reward;
    }

    // Move the agent in the specified direction
    moveAgent(action) {
        const [x, y, z] = this.agentPosition;
        let newPosition;

        switch (action) {
            case ACTIONS.MOVE_FORWARD:
                newPosition = [x, y, z + 1];
                break;
            case ACTIONS.MOVE_BACKWARD:
                newPosition = [x, y, z - 1];
                break;
            case ACTIONS.MOVE_LEFT:
                newPosition = [x - 1, y, z];
                break;
            case ACTIONS.MOVE_RIGHT:
                newPosition = [x + 1, y, z];
                break;
            case ACTIONS.MOVE_UP:
                newPosition = [x, y + 1, z];
                break;
            case ACTIONS.MOVE_DOWN:
                newPosition = [x, y - 1, z];
                break;
            default:
                return 0;
        }

        // Check if the new position is valid
        if (isValidPosition(...newPosition)) {
            this.agentPosition = newPosition;
            return 0.01; // Small reward for valid movement
        }

        return -0.1; // Penalty for invalid movement
    }

    // Select a sculpting tool
    selectTool(action) {
        const tools = Object.keys(SCULPTING_TOOLS);
        const toolIndex = action - ACTIONS.SELECT_ROUGH_CHISEL;

        if (toolIndex >= 0 && toolIndex < tools.length) {
            this.currentTool = tools[toolIndex];
        }
    }

    // Sculpt voxels around the current position
    sculptVoxels(action) {
        const tool = SCULPTING_TOOLS[this.currentTool];
        if (!tool) return -1;

        // Determine sculpting intensity
        let intensity;
        switch (action) {
            case ACTIONS.SCULPT_LIGHT:
                intensity = 0.3;
                break;
            case ACTIONS.SCULPT_MEDIUM:
                intensity = 0.6;
                break;
            case ACTIONS.SCULPT_HEAVY:
                intensity = 1.0;
                break;
            default:
                return 0;
        }

        const radius = tool.removeRadius * intensity;
        const neighbors = getNeighboringVoxels(this.agentPosition, radius);

        let reward = 0;
        let voxelsRemoved = 0;

        for (const neighbor of neighbors) {
            const { position, distance } = neighbor;
            const id = getVoxelId(...position);
            const voxel = this.voxelGrid.get(id);

            if (voxel && voxel.active) {
                // Calculate removal probability based on distance and tool precision
                const removalProbability = tool.precision * (1 - distance / radius) * intensity;

                if (Math.random() < removalProbability) {
                    // Remove the voxel
                    voxel.active = false;
                    voxel.toolUsed = this.currentTool;
                    voxel.removalStep = this.currentStep;

                    this.removedVoxels.push({
                        ...voxel,
                        removalStep: this.currentStep
                    });

                    voxelsRemoved++;

                    // Calculate reward based on whether this voxel should be removed
                    const shouldBeRemoved = this.shouldVoxelBeRemoved(position);
                    if (shouldBeRemoved) {
                        reward += 10; // Reward for correct removal
                    } else {
                        reward -= 20; // Penalty for incorrect removal
                    }
                }
            }
        }

        // Bonus reward for efficient sculpting
        if (voxelsRemoved > 0) {
            reward += voxelsRemoved * 2;
        }

        return reward;
    }

    // Check if a voxel should be removed based on target model
    shouldVoxelBeRemoved(position) {
        if (!this.targetModel) return true; // If no target, any removal is valid

        const id = getVoxelId(...position);
        const targetVoxel = this.targetModel.find(v => v.id === id);

        // Voxel should be removed if it's not in the target model or is inactive in target
        return !targetVoxel || !targetVoxel.active;
    }

    // Check if the episode is complete
    isEpisodeComplete() {
        // Episode complete if max steps reached
        if (this.currentStep >= this.maxSteps) return true;

        // Episode complete if target similarity is high enough
        if (this.targetModel) {
            const similarity = this.calculateSimilarityToTarget();
            if (similarity > 0.95) return true;
        }

        return false;
    }

    // Calculate similarity to target model
    calculateSimilarityToTarget() {
        if (!this.targetModel) return 0;

        const currentGrid = Array.from(this.voxelGrid.values());
        return calculateGridSimilarity(currentGrid, this.targetModel);
    }

    // Get count of active voxels
    getActiveVoxelCount() {
        return Array.from(this.voxelGrid.values()).filter(voxel => voxel.active).length;
    }

    // Reset the environment for a new episode
    reset(newTargetModel = null) {
        if (newTargetModel) {
            this.targetModel = newTargetModel;
        }

        this.voxelGrid = this.initializeGrid();
        this.agentPosition = [GRID_SIZE / 2, GRID_SIZE / 2, GRID_SIZE / 2];
        this.currentTool = 'fine_chisel';
        this.currentStep = 0;
        this.episodeReward = 0;
        this.actionsHistory = [];
        this.removedVoxels = [];

        return this.getState();
    }

    // Get current grid as array for rendering
    getGridForRendering() {
        return Array.from(this.voxelGrid.values());
    }

    // Get agent path for visualization (optimized)
    getAgentPath() {
        // Only return last 10 actions for performance
        const recentActions = this.actionsHistory.slice(-10);
        return recentActions.map(action => ({
            position: action.position,
            confidence: 0.8, // Use fixed confidence for performance
            action: action.action,
            tool: action.tool,
            step: action.step
        }));
    }
}

export default SculptingEnvironment; 