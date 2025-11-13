import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { COLORS, SCULPTING_TOOL_COLORS } from '../../utils/constants';
import { voxelToWorldPosition, confidenceToColor } from '../../utils/helpers';

// Individual agent position marker
const AgentMarker = ({ step, index, showConfidence = true }) => {
    const { position, confidence = 1.0, action, tool } = step;
    const worldPosition = voxelToWorldPosition(...position);

    const markerColor = showConfidence ?
        confidenceToColor(confidence) :
        COLORS.ai.agent;

    const markerSize = 0.1 + (confidence * 0.1); // Size based on confidence

    return (
        <group>
            {/* Agent position sphere */}
            <mesh position={worldPosition}>
                <sphereGeometry args={[markerSize, 8, 6]} />
                <meshBasicMaterial color={markerColor} />
            </mesh>

            {/* Action indicator */}
            {action && (
                <mesh position={[worldPosition[0], worldPosition[1] + 0.3, worldPosition[2]]}>
                    <cylinderGeometry args={[0.02, 0.02, 0.2]} />
                    <meshBasicMaterial color={COLORS.ai.path} />
                </mesh>
            )}

            {/* Tool indicator */}
            {tool && (
                <mesh position={[worldPosition[0], worldPosition[1] - 0.3, worldPosition[2]]}>
                    <boxGeometry args={[0.1, 0.05, 0.1]} />
                    <meshBasicMaterial color={SCULPTING_TOOL_COLORS[tool] || '#ffffff'} />
                </mesh>
            )}

            {/* Step number (for debugging) */}
            {process.env.NODE_ENV === 'development' && (
                <mesh position={[worldPosition[0] + 0.2, worldPosition[1], worldPosition[2]]}>
                    <planeGeometry args={[0.2, 0.1]} />
                    <meshBasicMaterial color="#ffffff" />
                </mesh>
            )}
        </group>
    );
};

// Path line component
const PathLine = ({ fromStep, toStep, opacity = 0.7 }) => {
    const fromPos = voxelToWorldPosition(...fromStep.position);
    const toPos = voxelToWorldPosition(...toStep.position);

    // Color based on average confidence
    const avgConfidence = (fromStep.confidence + toStep.confidence) / 2;
    const lineColor = confidenceToColor(avgConfidence);

    return (
        <Line
            points={[fromPos, toPos]}
            color={lineColor}
            lineWidth={2}
            transparent={true}
            opacity={opacity}
        />
    );
};

// Main AI Path Visualization component
const AIPathVisualization = ({
    agentPath = [],
    showConfidence = true,
    showPath = true,
    maxPathLength = 100,
    pathOpacity = 0.7
}) => {
    // Limit path length for performance
    const limitedPath = useMemo(() => {
        return agentPath.slice(-maxPathLength);
    }, [agentPath, maxPathLength]);

    // Calculate path statistics for debugging
    const pathStats = useMemo(() => {
        if (limitedPath.length === 0) return null;

        const totalConfidence = limitedPath.reduce((sum, step) => sum + step.confidence, 0);
        const avgConfidence = totalConfidence / limitedPath.length;
        const highConfidenceSteps = limitedPath.filter(step => step.confidence > 0.8).length;

        return {
            totalSteps: limitedPath.length,
            avgConfidence,
            highConfidenceSteps,
            successRate: highConfidenceSteps / limitedPath.length
        };
    }, [limitedPath]);

    if (limitedPath.length === 0) {
        return null;
    }

    return (
        <group>
            {/* Agent position markers */}
            {limitedPath.map((step, index) => (
                <AgentMarker
                    key={index}
                    step={step}
                    index={index}
                    showConfidence={showConfidence}
                />
            ))}

            {/* Path lines connecting positions */}
            {showPath && limitedPath.length > 1 && limitedPath.map((step, index) => {
                if (index === limitedPath.length - 1) return null;

                return (
                    <PathLine
                        key={`path_${index}`}
                        fromStep={step}
                        toStep={limitedPath[index + 1]}
                        opacity={pathOpacity}
                    />
                );
            })}

            {/* Current agent position (larger marker) */}
            {limitedPath.length > 0 && (
                <mesh position={voxelToWorldPosition(...limitedPath[limitedPath.length - 1].position)}>
                    <sphereGeometry args={[0.2, 16, 12]} />
                    <meshBasicMaterial
                        color={COLORS.ai.agent}
                        transparent={true}
                        opacity={0.8}
                    />
                </mesh>
            )}

            {/* Confidence heat map overlay */}
            {showConfidence && limitedPath.map((step, index) => {
                if (step.confidence < 0.3) return null; // Only show high confidence areas

                const worldPos = voxelToWorldPosition(...step.position);
                const heatIntensity = step.confidence;

                return (
                    <mesh
                        key={`heat_${index}`}
                        position={[worldPos[0], worldPos[1] + 0.1, worldPos[2]]}
                    >
                        <planeGeometry args={[0.5, 0.5]} />
                        <meshBasicMaterial
                            color={confidenceToColor(heatIntensity)}
                            transparent={true}
                            opacity={heatIntensity * 0.3}
                        />
                    </mesh>
                );
            })}

            {/* Development stats display */}
            {process.env.NODE_ENV === 'development' && pathStats && (
                <group position={[5, 5, 0]}>
                    {/* This would typically be a text mesh in a real Three.js app */}
                    <mesh>
                        <planeGeometry args={[2, 1]} />
                        <meshBasicMaterial color="#000000" transparent={true} opacity={0.7} />
                    </mesh>
                </group>
            )}
        </group>
    );
};

export default AIPathVisualization; 