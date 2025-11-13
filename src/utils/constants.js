// Grid and Voxel Configuration - REDUCED FOR PERFORMANCE
export const GRID_SIZE = 16; // Reduced from 32 for better performance
export const VOXEL_SIZE = 0.5;
export const INITIAL_CUBE_SIZE = 8; // Reduced from 16 for better performance

// AI Agent Configuration
export const AI_CONFIG = {
    learningRate: 0.01, // Increased from 0.001 for faster learning
    epsilon: 1.0,
    epsilonDecay: 0.998, // Slightly faster decay to reduce exploration over time
    epsilonMin: 0.005, // Lower minimum for more focused exploitation
    batchSize: 64, // Increased batch size for more stable learning
    memorySize: 15000, // Increased memory for better experience replay
    updateTargetFrequency: 50 // More frequent target network updates
};

// Colors
export const COLORS = {
    voxel: {
        active: '#4ade80',
        removed: '#f87171',
        ghost: '#6b7280',
        target: '#06b6d4'
    },
    ai: {
        path: '#06b6d4',
        agent: '#fbbf24',
        confidence: {
            high: '#10b981',
            medium: '#f59e0b',
            low: '#ef4444'
        }
    },
    ui: {
        background: '#0f172a',
        panel: '#1e293b',
        accent: '#3b82f6'
    }
};

// Sculpting Tools
export const SCULPTING_TOOLS = {
    rough_chisel: {
        name: 'Rough Chisel',
        removeRadius: 2,
        precision: 0.7,
        speed: 1.5,
        texture: 'rough',
        color: '#f59e0b'
    },
    fine_chisel: {
        name: 'Fine Chisel',
        removeRadius: 1,
        precision: 0.95,
        speed: 0.8,
        texture: 'smooth',
        color: '#06b6d4'
    },
    grinder: {
        name: 'Grinder',
        removeRadius: 3,
        precision: 0.6,
        speed: 2.0,
        texture: 'very_rough',
        color: '#ef4444'
    }
};

// Export sculpting tools colors separately for easier access
export const SCULPTING_TOOL_COLORS = {
    rough_chisel: '#f59e0b',
    fine_chisel: '#06b6d4',
    grinder: '#ef4444'
};

// Actions for the AI Agent
export const ACTIONS = {
    // Movement actions (6 directions)
    MOVE_FORWARD: 0,
    MOVE_BACKWARD: 1,
    MOVE_LEFT: 2,
    MOVE_RIGHT: 3,
    MOVE_UP: 4,
    MOVE_DOWN: 5,

    // Tool selection (3 tools)
    SELECT_ROUGH_CHISEL: 6,
    SELECT_FINE_CHISEL: 7,
    SELECT_GRINDER: 8,

    // Sculpting actions (3 intensities)
    SCULPT_LIGHT: 9,
    SCULPT_MEDIUM: 10,
    SCULPT_HEAVY: 11
};

// Training Configuration - OPTIMIZED FOR PERFORMANCE
export const TRAINING_CONFIG = {
    maxEpisodes: 1000,
    maxStepsPerEpisode: 100, // Reduced from 500 for faster episodes
    renderEveryNthFrame: 200, // Increased from 5 for less frequent rendering
    saveModelEveryNthEpisode: 100,
    evaluationFrequency: 50
};

// Reward System
export const REWARDS = {
    unnecessaryVoxelRemoved: 10,
    necessaryVoxelRemoved: -20,
    stepPenalty: -0.1,
    completionBonus: 100,
    efficiencyBonus: 50,
    precisionBonus: 25
};

// View Modes
export const VIEW_MODES = {
    SCULPTURE: 'sculpture',
    PATH: 'path',
    COMPARISON: 'comparison',
    TARGET_OVERLAY: 'target_overlay'
};

// Target Models
export const TARGET_MODELS = {
    SPHERE: 'sphere',
    PYRAMID: 'pyramid',
    BUST: 'bust',
    CUSTOM: 'custom'
}; 