import React, { useState, useEffect, memo } from 'react';
import { getGPUStatus } from '../../utils/gpuConfig';

const PerformanceMonitor = ({ trainingState }) => {
    const [performanceStats, setPerformanceStats] = useState({
        stepsPerSecond: 0,
        avgRenderTime: 0,
        lastUpdateTime: Date.now()
    });

    const [gpuStatus, setGpuStatus] = useState(null);

    useEffect(() => {
        const now = Date.now();
        const timeDiff = (now - performanceStats.lastUpdateTime) / 1000;

        if (timeDiff > 1) { // Update every second
            const stepsDiff = trainingState.totalSteps - (performanceStats.lastTotalSteps || 0);
            const stepsPerSecond = stepsDiff / timeDiff;

            setPerformanceStats(prev => ({
                ...prev,
                stepsPerSecond: Math.round(stepsPerSecond * 10) / 10,
                lastUpdateTime: now,
                lastTotalSteps: trainingState.totalSteps
            }));

            // Update GPU status periodically
            setGpuStatus(getGPUStatus());
        }
    }, [trainingState.totalSteps, performanceStats.lastUpdateTime, performanceStats.lastTotalSteps]);

    if (process.env.NODE_ENV !== 'development') {
        return null; // Only show in development
    }

    return (
        <div className="fixed bottom-4 left-4 bg-black bg-opacity-75 text-white p-3 rounded text-sm max-w-xs">
            <div className="font-bold mb-2 text-blue-300">Performance Monitor</div>
            <div className="text-xs text-gray-300 mb-2">🔧 Optimized: 16x16x16 grid, 100 steps/episode</div>

            {/* GPU Status */}
            {gpuStatus && (
                <div className="mb-2 pb-2 border-b border-gray-600">
                    <div className={`text-xs ${gpuStatus.isGPUAvailable ? 'text-green-400' : 'text-yellow-400'}`}>
                        {gpuStatus.isGPUAvailable ? '🚀' : '⚠️'} Backend: {gpuStatus.backend?.toUpperCase()}
                    </div>
                    {gpuStatus.memoryInfo && (
                        <div className="text-xs text-gray-400">
                            Tensors: {gpuStatus.memoryInfo.numTensors}
                        </div>
                    )}
                </div>
            )}

            <div>Steps/sec: <span className={performanceStats.stepsPerSecond < 1 ? 'text-red-400' : performanceStats.stepsPerSecond < 5 ? 'text-yellow-400' : 'text-green-400'}>{performanceStats.stepsPerSecond}</span></div>
            <div>Total Steps: {trainingState.totalSteps}</div>
            <div>Episode: {trainingState.episode}</div>
            <div>Memory: {trainingState.memorySize}</div>
            {trainingState.isTraining ? (
                <div className="text-green-400 mt-1">● Training Active</div>
            ) : (
                <div className="text-red-400 mt-1">● Training Stopped</div>
            )}
            {performanceStats.stepsPerSecond < 1 && trainingState.isTraining && (
                <div className="text-red-400 text-xs mt-2 border-t border-gray-600 pt-2">
                    ⚠️ Still freezing!<br />
                    Use "Ultra Fast" mode (no visuals) for best performance.
                </div>
            )}
            {!gpuStatus?.isGPUAvailable && (
                <div className="text-yellow-400 text-xs mt-2 border-t border-gray-600 pt-2">
                    💡 No GPU acceleration detected.<br />
                    Training may be slower on CPU.
                </div>
            )}
        </div>
    );
};

export default memo(PerformanceMonitor); 