import React from 'react';
import { formatNumber } from '../../utils/helpers';

const ProgressViewer = ({ trainingState, getModelInfo }) => {
    const modelInfo = getModelInfo();

    return (
        <div className="space-y-4">
            <div className="bg-gray-900 p-4 rounded">
                <h3 className="text-lg font-bold mb-4 text-white">Training Progress</h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                        <div className="text-2xl font-bold text-white">{trainingState.episode}</div>
                        <div className="text-sm text-gray-400">Episodes</div>
                    </div>
                    <div>
                        <div className="text-2xl font-bold text-white">{formatNumber(trainingState.averageReward)}</div>
                        <div className="text-sm text-gray-400">Avg Reward</div>
                    </div>
                    <div>
                        <div className="text-2xl font-bold text-white">{formatNumber(trainingState.completionRate)}%</div>
                        <div className="text-sm text-gray-400">Completion</div>
                    </div>
                </div>
            </div>

            <div className="bg-gray-900 p-4 rounded">
                <h3 className="text-sm font-medium text-gray-300 mb-2">Training Details</h3>
                <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                        <span className="text-gray-400">Current Step:</span>
                        <span className="font-mono text-white">{trainingState.step}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-400">Total Steps:</span>
                        <span className="font-mono text-white">{trainingState.totalSteps}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-400">Epsilon:</span>
                        <span className="font-mono text-white">{formatNumber(trainingState.epsilon, 3)}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-400">Memory Size:</span>
                        <span className="font-mono text-white">{trainingState.memorySize}</span>
                    </div>
                </div>
            </div>

            {modelInfo && (
                <div className="bg-gray-900 p-4 rounded">
                    <h3 className="text-sm font-medium text-gray-300 mb-2">Model Info</h3>
                    <div className="space-y-1 text-xs">
                        <div>Parameters: {modelInfo.parameters?.toLocaleString()}</div>
                        <div>Layers: {modelInfo.layers}</div>
                        <div>Learning Rate: {modelInfo.learningRate}</div>

                        {/* GPU Status */}
                        <div className="pt-2 border-t border-gray-700">
                            <div className="flex items-center justify-between">
                                <span>Backend:</span>
                                <span className={`font-mono ${modelInfo.isGPUAvailable ? 'text-green-400' : 'text-yellow-400'}`}>
                                    {modelInfo.backend?.toUpperCase() || 'CPU'}
                                    {modelInfo.isGPUAvailable && ' 🚀'}
                                </span>
                            </div>

                            {modelInfo.gpuInfo && (
                                <div className="mt-1">
                                    <div className="text-gray-400">GPU: {modelInfo.gpuInfo.renderer?.split(' ').slice(0, 3).join(' ') || 'Unknown'}</div>
                                </div>
                            )}

                            {modelInfo.memoryInfo && (
                                <div className="text-gray-400">
                                    Tensors: {modelInfo.memoryInfo.numTensors}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ProgressViewer; 