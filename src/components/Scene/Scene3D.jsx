import React, { Suspense, memo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Environment } from '@react-three/drei';
import VoxelGrid from './VoxelGrid';
import AIPathVisualization from './AIPathVisualization';
import { COLORS } from '../../utils/constants';

// Loading fallback component
const LoadingFallback = () => (
    <mesh>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#666666" wireframe={true} />
    </mesh>
);

// Lighting setup for the scene
const SceneLighting = () => (
    <>
        {/* Ambient light for overall illumination */}
        <ambientLight intensity={0.4} color="#ffffff" />

        {/* Main directional light */}
        <directionalLight
            position={[10, 10, 10]}
            intensity={1.0}
            color="#ffffff"
            castShadow={true}
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
        />

        {/* Fill light from the opposite direction */}
        <directionalLight
            position={[-5, 5, -5]}
            intensity={0.3}
            color="#4ade80"
        />

        {/* Point light for highlights */}
        <pointLight
            position={[0, 8, 0]}
            intensity={0.5}
            color="#06b6d4"
            distance={20}
        />
    </>
);

// Grid helper for reference
const ReferenceGrid = ({ visible = true }) => {
    if (!visible) return null;

    return (
        <Grid
            infiniteGrid={false}
            size={10}
            divisions={20}
            color={COLORS.ui.accent}
            sectionColor={COLORS.voxel.ghost}
            fadeDistance={30}
            fadeStrength={1}
            position={[0, -8, 0]}
        />
    );
};

// Main Scene3D component
const Scene3D = ({
    voxelGrid = [],
    agentPath = [],
    targetModel = null,
    viewMode = 'sculpture',
    showTarget = false,
    showPath = true,
    showGrid = true,
    showRemovedVoxels = false,
    highlightedVoxels = [],
    cameraPosition = [15, 15, 15],
    onVoxelClick = null
}) => {

    // Handle voxel clicking for manual sculpting mode
    const handleCanvasClick = (event) => {
        if (onVoxelClick && event.object) {
            const worldPos = event.point;
            onVoxelClick(worldPos);
        }
    };

    return (
        <div className="w-full h-full scene-container">
            <Canvas
                camera={{
                    position: cameraPosition,
                    fov: 50,
                    near: 0.1,
                    far: 1000
                }}
                shadows={true}
                onClick={handleCanvasClick}
                style={{ background: '#000000' }}
            >
                <Suspense fallback={<LoadingFallback />}>
                    {/* Scene lighting */}
                    <SceneLighting />

                    {/* Environment for reflections and ambient lighting */}
                    <Environment preset="warehouse" background={false} />

                    {/* Camera controls */}
                    <OrbitControls
                        enablePan={true}
                        enableZoom={true}
                        enableRotate={true}
                        minDistance={5}
                        maxDistance={50}
                        maxPolarAngle={Math.PI / 1.5}
                        autoRotate={false}
                    />

                    {/* Reference grid */}
                    <ReferenceGrid visible={showGrid} />

                    {/* Main voxel sculpture */}
                    <VoxelGrid
                        gridData={voxelGrid}
                        showRemovedVoxels={showRemovedVoxels}
                        highlightedVoxels={highlightedVoxels}
                        targetGrid={targetModel}
                        showTarget={showTarget}
                    />

                    {/* AI agent path visualization */}
                    {(viewMode === 'path' || showPath) && (
                        <AIPathVisualization
                            agentPath={agentPath}
                            showConfidence={true}
                            showPath={showPath}
                            maxPathLength={100}
                            pathOpacity={0.7}
                        />
                    )}

                    {/* Target model overlay for comparison mode */}
                    {viewMode === 'comparison' && targetModel && (
                        <group>
                            {targetModel.map((voxel) => (
                                <mesh
                                    key={`comparison_${voxel.id}`}
                                    position={[
                                        (voxel.position[0] - 16) * 0.5 + 10, // Offset to the side
                                        (voxel.position[1] - 16) * 0.5,
                                        (voxel.position[2] - 16) * 0.5
                                    ]}
                                >
                                    <boxGeometry args={[0.4, 0.4, 0.4]} />
                                    <meshLambertMaterial
                                        color={COLORS.voxel.target}
                                        transparent={true}
                                        opacity={0.8}
                                    />
                                </mesh>
                            ))}
                        </group>
                    )}

                    {/* Debug information (only in development) */}
                    {process.env.NODE_ENV === 'development' && (
                        <group position={[0, 10, 0]}>
                            {/* Coordinate system helper */}
                            <axesHelper args={[2]} />

                            {/* Performance monitor placeholder */}
                            <mesh position={[5, 0, 0]}>
                                <planeGeometry args={[2, 1]} />
                                <meshBasicMaterial color="#ffffff" transparent={true} opacity={0.1} />
                            </mesh>
                        </group>
                    )}
                </Suspense>
            </Canvas>

            {/* Scene overlay UI */}
            <div className="absolute top-4 left-4 bg-black bg-opacity-50 text-white p-2 rounded text-sm">
                <div>View Mode: {viewMode}</div>
                <div>Voxels: {voxelGrid.filter(v => v.active).length}</div>
                {agentPath.length > 0 && (
                    <div>AI Steps: {agentPath.length}</div>
                )}
            </div>

            {/* Controls overlay */}
            <div className="absolute bottom-4 right-4 bg-black bg-opacity-50 text-white p-2 rounded text-xs">
                <div>Mouse: Rotate</div>
                <div>Wheel: Zoom</div>
                <div>Right-click: Pan</div>
            </div>
        </div>
    );
};

export default memo(Scene3D); 