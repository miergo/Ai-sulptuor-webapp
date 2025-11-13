import React, { useMemo } from 'react';
import { COLORS, VOXEL_SIZE, SCULPTING_TOOL_COLORS } from '../../utils/constants';
import { voxelToWorldPosition } from '../../utils/helpers';

// Individual voxel cube component
const VoxelCube = ({ voxel, showRemovedVoxels = false }) => {
    const { position, active, toolUsed, confidence = 1.0 } = voxel;
    const [x, y, z] = position;
    const worldPosition = voxelToWorldPosition(x, y, z);

    // Don't render if voxel is removed and we're not showing removed voxels
    if (!active && !showRemovedVoxels) {
        return null;
    }

    // Choose color based on voxel state
    const getVoxelColor = () => {
        if (!active) return COLORS.voxel.removed;
        if (toolUsed) return SCULPTING_TOOL_COLORS[toolUsed] || COLORS.voxel.active;
        return COLORS.voxel.active;
    };

    const opacity = active ? 1.0 : 0.3;
    const scale = active ? 1.0 : 0.8;

    return (
        <mesh position={worldPosition} scale={[scale, scale, scale]}>
            <boxGeometry args={[VOXEL_SIZE, VOXEL_SIZE, VOXEL_SIZE]} />
            <meshLambertMaterial
                color={getVoxelColor()}
                transparent={true}
                opacity={opacity * confidence}
            />
        </mesh>
    );
};

// Main VoxelGrid component
const VoxelGrid = ({
    gridData = [],
    showRemovedVoxels = false,
    highlightedVoxels = [],
    targetGrid = null,
    showTarget = false
}) => {
    // Optimize rendering by heavily limiting voxel count for performance
    const visibleVoxels = useMemo(() => {
        const activeVoxels = gridData.filter(voxel =>
            voxel.active || (showRemovedVoxels && !voxel.active)
        );

        // Extremely aggressively limit rendered voxels for performance
        const maxVoxels = 200; // Dramatically reduced from 500

        if (activeVoxels.length > maxVoxels) {
            // Sample voxels for better representation rather than just taking first N
            const step = Math.ceil(activeVoxels.length / maxVoxels);
            return activeVoxels.filter((_, index) => index % step === 0).slice(0, maxVoxels);
        }

        return activeVoxels;
    }, [gridData, showRemovedVoxels]);

    // Create highlighted voxel set for quick lookup
    const highlightedSet = useMemo(() => {
        return new Set(highlightedVoxels.map(pos => `${pos[0]}_${pos[1]}_${pos[2]}`));
    }, [highlightedVoxels]);

    return (
        <group>
            {/* Main sculpture voxels */}
            {visibleVoxels.map((voxel) => {
                const isHighlighted = highlightedSet.has(voxel.id);
                return (
                    <group key={voxel.id}>
                        <VoxelCube
                            voxel={voxel}
                            showRemovedVoxels={showRemovedVoxels}
                        />
                        {/* Highlight effect */}
                        {isHighlighted && (
                            <mesh position={voxelToWorldPosition(...voxel.position)}>
                                <boxGeometry args={[VOXEL_SIZE * 1.1, VOXEL_SIZE * 1.1, VOXEL_SIZE * 1.1]} />
                                <meshBasicMaterial
                                    color="#ffffff"
                                    transparent={true}
                                    opacity={0.3}
                                    wireframe={true}
                                />
                            </mesh>
                        )}
                    </group>
                );
            })}

            {/* Target model overlay */}
            {showTarget && targetGrid && (
                <group>
                    {targetGrid.map((voxel) => (
                        <mesh
                            key={`target_${voxel.id}`}
                            position={voxelToWorldPosition(...voxel.position)}
                        >
                            <boxGeometry args={[VOXEL_SIZE * 0.9, VOXEL_SIZE * 0.9, VOXEL_SIZE * 0.9]} />
                            <meshBasicMaterial
                                color={COLORS.voxel.target}
                                transparent={true}
                                opacity={0.2}
                                wireframe={true}
                            />
                        </mesh>
                    ))}
                </group>
            )}
        </group>
    );
};

export default VoxelGrid; 