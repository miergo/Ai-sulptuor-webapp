import { GRID_SIZE, VOXEL_SIZE } from './constants';

// Generate a unique ID for a voxel based on its position
export const getVoxelId = (x, y, z) => `${x}_${y}_${z}`;

// Convert voxel coordinates to world position
export const voxelToWorldPosition = (x, y, z) => [
    (x - GRID_SIZE / 2) * VOXEL_SIZE,
    (y - GRID_SIZE / 2) * VOXEL_SIZE,
    (z - GRID_SIZE / 2) * VOXEL_SIZE
];

// Convert world position to voxel coordinates
export const worldToVoxelPosition = (worldX, worldY, worldZ) => [
    Math.round(worldX / VOXEL_SIZE + GRID_SIZE / 2),
    Math.round(worldY / VOXEL_SIZE + GRID_SIZE / 2),
    Math.round(worldZ / VOXEL_SIZE + GRID_SIZE / 2)
];

// Calculate distance between two voxel positions
export const getVoxelDistance = (pos1, pos2) => {
    const [x1, y1, z1] = pos1;
    const [x2, y2, z2] = pos2;
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2 + (z2 - z1) ** 2);
};

// Get neighboring voxels within a given radius
export const getNeighboringVoxels = (centerPos, radius) => {
    const [cx, cy, cz] = centerPos;
    const neighbors = [];

    for (let x = cx - radius; x <= cx + radius; x++) {
        for (let y = cy - radius; y <= cy + radius; y++) {
            for (let z = cz - radius; z <= cz + radius; z++) {
                if (x >= 0 && x < GRID_SIZE &&
                    y >= 0 && y < GRID_SIZE &&
                    z >= 0 && z < GRID_SIZE) {
                    const distance = getVoxelDistance([cx, cy, cz], [x, y, z]);
                    if (distance <= radius) {
                        neighbors.push({ position: [x, y, z], distance });
                    }
                }
            }
        }
    }

    return neighbors;
};

// Check if a position is within the grid bounds
export const isValidPosition = (x, y, z) => {
    return x >= 0 && x < GRID_SIZE &&
        y >= 0 && y < GRID_SIZE &&
        z >= 0 && z < GRID_SIZE;
};

// Calculate the similarity between two voxel grids
export const calculateGridSimilarity = (grid1, grid2) => {
    let matches = 0;
    let total = 0;

    for (let x = 0; x < GRID_SIZE; x++) {
        for (let y = 0; y < GRID_SIZE; y++) {
            for (let z = 0; z < GRID_SIZE; z++) {
                const id = getVoxelId(x, y, z);
                const voxel1 = grid1.find(v => v.id === id);
                const voxel2 = grid2.find(v => v.id === id);

                const active1 = voxel1 ? voxel1.active : false;
                const active2 = voxel2 ? voxel2.active : false;

                if (active1 === active2) matches++;
                total++;
            }
        }
    }

    return matches / total;
};

// Generate random position within grid bounds
export const getRandomPosition = () => [
    Math.floor(Math.random() * GRID_SIZE),
    Math.floor(Math.random() * GRID_SIZE),
    Math.floor(Math.random() * GRID_SIZE)
];

// Clamp value between min and max
export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

// Linear interpolation
export const lerp = (a, b, t) => a + (b - a) * t;

// Convert confidence value to color
export const confidenceToColor = (confidence) => {
    if (confidence >= 0.8) return '#10b981'; // High confidence - green
    if (confidence >= 0.5) return '#f59e0b'; // Medium confidence - yellow
    return '#ef4444'; // Low confidence - red
};

// Format number for display
export const formatNumber = (num, decimals = 2) => {
    return Number(num.toFixed(decimals));
};

// Calculate completion percentage based on target shape
export const calculateCompletionPercentage = (currentGrid, targetGrid) => {
    const similarity = calculateGridSimilarity(currentGrid, targetGrid);
    return Math.round(similarity * 100);
};

// Generate a sphere shape for target models
export const generateSphere = (centerX, centerY, centerZ, radius) => {
    const voxels = [];

    for (let x = 0; x < GRID_SIZE; x++) {
        for (let y = 0; y < GRID_SIZE; y++) {
            for (let z = 0; z < GRID_SIZE; z++) {
                const distance = getVoxelDistance([x, y, z], [centerX, centerY, centerZ]);
                if (distance <= radius) {
                    voxels.push({
                        id: getVoxelId(x, y, z),
                        position: [x, y, z],
                        active: true
                    });
                }
            }
        }
    }

    return voxels;
};

// Generate a pyramid shape for target models
export const generatePyramid = (baseSize, height) => {
    const voxels = [];
    const centerX = GRID_SIZE / 2;
    const centerZ = GRID_SIZE / 2;
    const baseY = 5;

    for (let y = 0; y < height; y++) {
        const currentSize = baseSize * (1 - y / height);
        const halfSize = currentSize / 2;

        for (let x = centerX - halfSize; x <= centerX + halfSize; x++) {
            for (let z = centerZ - halfSize; z <= centerZ + halfSize; z++) {
                if (isValidPosition(Math.round(x), baseY + y, Math.round(z))) {
                    voxels.push({
                        id: getVoxelId(Math.round(x), baseY + y, Math.round(z)),
                        position: [Math.round(x), baseY + y, Math.round(z)],
                        active: true
                    });
                }
            }
        }
    }

    return voxels;
};

// Throttle function for performance optimization
export const throttle = (func, limit) => {
    let inThrottle;
    return function () {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
};

// Debounce function for performance optimization
export const debounce = (func, wait) => {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}; 