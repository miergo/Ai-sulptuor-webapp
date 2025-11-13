import React, { useState, memo } from 'react';
import { TARGET_MODELS } from '../../utils/constants';
import { formatNumber } from '../../utils/helpers';

const ControlPanel = ({
    onStartTraining,
    onStopTraining,
    onPauseTraining,
    onResetEnvironment,
    onChangeTargetModel,
    onStepOnce,
    trainingState,
    hyperparams,
    setHyperparams,
    getAvailableModels,
    loadModel,
    deleteModel
}) => {
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [showModels, setShowModels] = useState(false);
    const [availableModels, setAvailableModels] = useState([]);

    const handleHyperparamChange = (key, value) => {
        setHyperparams(prev => ({
            ...prev,
            [key]: value
        }));
    };

    const handleStartTraining = () => {
        onStartTraining(hyperparams);
    };

    const refreshAvailableModels = () => {
        if (getAvailableModels) {
            setAvailableModels(getAvailableModels());
        }
    };

    const debugLocalStorage = () => {
        console.log('🔧 Manual localStorage Debug:');
        console.log('Total items:', localStorage.length);

        const allItems = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            const value = localStorage.getItem(key);
            allItems[key] = {
                size: value ? (value.length / 1024).toFixed(2) + ' KB' : '0 KB',
                preview: value ? value.substring(0, 100) + '...' : 'null'
            };
        }

        console.table(allItems);

        // Also show TensorFlow.js specific items
        const tfKeys = Object.keys(localStorage).filter(key =>
            key.includes('tensorflowjs') ||
            key.includes('sculpting_agent') ||
            key.includes('model')
        );
        console.log('🧠 TensorFlow.js/Model related keys:', tfKeys);
    };

    const handleLoadModel = async (modelName) => {
        if (loadModel) {
            const success = await loadModel(modelName);
            if (success) {
                alert(`Model ${modelName} loaded successfully!`);
            } else {
                alert(`Failed to load model ${modelName}`);
            }
        }
    };

    const handleDeleteModel = (modelName) => {
        if (window.confirm(`Are you sure you want to delete ${modelName}?`)) {
            if (deleteModel && deleteModel(modelName)) {
                refreshAvailableModels();
                alert(`Model ${modelName} deleted successfully!`);
            }
        }
    };

    return (
        <div className="bg-gray-800 p-6 rounded-lg space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">AI Training Controls</h2>
                <div className="flex items-center space-x-2">
                    <div className={`w-3 h-3 rounded-full ${trainingState.isTraining ? 'bg-green-500 animate-pulse' :
                        trainingState.isPaused ? 'bg-yellow-500' : 'bg-red-500'
                        }`}></div>
                    <span className="text-sm text-gray-300">
                        {trainingState.isTraining ? 'Training' :
                            trainingState.isPaused ? 'Paused' : 'Stopped'}
                    </span>
                </div>
            </div>

            {/* Target Model Selection */}
            <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-300">Target Shape</label>
                <select
                    value={hyperparams.targetModelType}
                    onChange={(e) => {
                        handleHyperparamChange('targetModelType', e.target.value);
                        onChangeTargetModel(e.target.value);
                    }}
                    className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white"
                    disabled={trainingState.isTraining}
                >
                    <option value={TARGET_MODELS.SPHERE}>Sphere</option>
                    <option value={TARGET_MODELS.PYRAMID}>Pyramid</option>
                    <option value={TARGET_MODELS.BUST}>Bust (Future)</option>
                    <option value={TARGET_MODELS.CUSTOM}>Custom (Future)</option>
                </select>
            </div>

            {/* Basic Training Parameters */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">Max Episodes</label>
                    <input
                        type="number"
                        min="1"
                        max="10000"
                        value={hyperparams.maxEpisodes}
                        onChange={(e) => handleHyperparamChange('maxEpisodes', parseInt(e.target.value))}
                        className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white"
                        disabled={trainingState.isTraining}
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">Steps per Episode</label>
                    <input
                        type="number"
                        min="50"
                        max="2000"
                        value={hyperparams.maxStepsPerEpisode}
                        onChange={(e) => handleHyperparamChange('maxStepsPerEpisode', parseInt(e.target.value))}
                        className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white"
                        disabled={trainingState.isTraining}
                    />
                </div>
            </div>

            {/* Performance Mode */}
            <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-300">Performance Mode</label>
                <select
                    value={!hyperparams.enableVisualization ? 'ultra-fast' : hyperparams.renderEveryNthFrame >= 100 ? 'fast' : hyperparams.renderEveryNthFrame >= 50 ? 'balanced' : 'quality'}
                    onChange={(e) => {
                        const mode = e.target.value;
                        if (mode === 'ultra-fast') {
                            handleHyperparamChange('renderEveryNthFrame', 200);
                            handleHyperparamChange('enableVisualization', false);
                        } else if (mode === 'fast') {
                            handleHyperparamChange('renderEveryNthFrame', 100);
                            handleHyperparamChange('enableVisualization', true);
                        } else if (mode === 'balanced') {
                            handleHyperparamChange('renderEveryNthFrame', 50);
                            handleHyperparamChange('enableVisualization', true);
                        } else {
                            handleHyperparamChange('renderEveryNthFrame', 20);
                            handleHyperparamChange('enableVisualization', true);
                        }
                    }}
                    className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white"
                    disabled={trainingState.isTraining}
                >
                    <option value="ultra-fast">Ultra Fast (No Visuals) - Recommended</option>
                    <option value="fast">Fast Training (Minimal Visuals)</option>
                    <option value="balanced">Balanced</option>
                    <option value="quality">High Quality (Very Slow)</option>
                </select>
            </div>

            {/* Visualization Settings */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium text-gray-300">Enable Visualization</label>
                    <input
                        type="checkbox"
                        checked={hyperparams.enableVisualization}
                        onChange={(e) => handleHyperparamChange('enableVisualization', e.target.checked)}
                        className="rounded bg-gray-700 border-gray-600"
                        disabled={trainingState.isTraining}
                    />
                </div>

                {hyperparams.enableVisualization && (
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">
                            Render Every N Frames: {hyperparams.renderEveryNthFrame}
                        </label>
                        <input
                            type="range"
                            min="10"
                            max="100"
                            value={hyperparams.renderEveryNthFrame}
                            onChange={(e) => handleHyperparamChange('renderEveryNthFrame', parseInt(e.target.value))}
                            className="w-full"
                            disabled={trainingState.isTraining}
                        />
                    </div>
                )}
            </div>

            {/* Performance Tips */}
            <div className="bg-blue-900 bg-opacity-30 border border-blue-600 rounded p-3">
                <h4 className="text-sm font-medium text-blue-300 mb-2">Performance Tips:</h4>
                <ul className="text-xs text-blue-200 space-y-1">
                    <li>• ⚡ Use "Ultra Fast" mode (no visuals) for best performance</li>
                    <li>• 🎯 Start with sphere target for easier learning</li>
                    <li>• 📊 Performance monitor shows steps/sec</li>
                    <li>• 🔄 Grid size reduced to 16x16x16 for speed</li>
                    <li>• 📉 Episode length reduced to 100 steps</li>
                </ul>
            </div>

            {/* Advanced Settings Toggle */}
            <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full p-2 text-left text-sm text-gray-400 hover:text-white border border-gray-600 rounded"
            >
                Advanced Settings {showAdvanced ? '▲' : '▼'}
            </button>

            {/* Saved Models Section */}
            <button
                onClick={() => {
                    setShowModels(!showModels);
                    if (!showModels) refreshAvailableModels();
                }}
                className="w-full p-2 text-left text-sm text-gray-400 hover:text-white border border-gray-600 rounded"
            >
                💾 Saved Models ({availableModels.length}) {showModels ? '▲' : '▼'}
            </button>

            {showModels && (
                <div className="space-y-2 border border-gray-600 rounded p-3">
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-gray-300">Available Models</span>
                        <div className="flex space-x-1">
                            <button
                                onClick={refreshAvailableModels}
                                className="text-xs px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
                            >
                                🔄 Refresh
                            </button>
                            <button
                                onClick={debugLocalStorage}
                                className="text-xs px-2 py-1 bg-purple-600 text-white rounded hover:bg-purple-700"
                                title="Debug localStorage contents"
                            >
                                🔧 Debug
                            </button>
                        </div>
                    </div>

                    {availableModels.length === 0 ? (
                        <div className="text-sm text-gray-500 text-center py-4">
                            No saved models found.<br />
                            Train for 100+ episodes to save a model.
                        </div>
                    ) : (
                        <div className="max-h-40 overflow-y-auto space-y-2">
                            {availableModels.map((model) => (
                                <div key={model.name} className="flex items-center justify-between bg-gray-700 p-2 rounded">
                                    <div className="flex-1">
                                        <div className="text-xs font-medium text-white">Episode {model.episode}</div>
                                        <div className="text-xs text-gray-400">{model.size.toFixed(1)} KB</div>
                                    </div>
                                    <div className="flex space-x-1">
                                        <button
                                            onClick={() => handleLoadModel(model.name)}
                                            disabled={trainingState.isTraining}
                                            className="text-xs px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700 disabled:bg-gray-600"
                                        >
                                            Load
                                        </button>
                                        <button
                                            onClick={() => handleDeleteModel(model.name)}
                                            disabled={trainingState.isTraining}
                                            className="text-xs px-2 py-1 bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-gray-600"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="text-xs text-gray-400 mt-2 pt-2 border-t border-gray-600">
                        💡 Models are automatically saved every 100 episodes to your browser's localStorage
                    </div>
                </div>
            )}

            {showAdvanced && (
                <div className="space-y-4 border-t border-gray-600 pt-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">Save Model Every N Episodes</label>
                        <input
                            type="number"
                            min="10"
                            max="1000"
                            value={hyperparams.saveModelEveryNthEpisode}
                            onChange={(e) => handleHyperparamChange('saveModelEveryNthEpisode', parseInt(e.target.value))}
                            className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white"
                            disabled={trainingState.isTraining}
                        />
                    </div>
                </div>
            )}

            {/* Training Controls */}
            <div className="space-y-3">
                <div className="flex gap-2">
                    <button
                        onClick={handleStartTraining}
                        disabled={trainingState.isTraining}
                        className={`flex-1 px-4 py-2 rounded font-medium ${trainingState.isTraining
                            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                            }`}
                    >
                        {trainingState.isTraining ? 'Training...' : 'Start Training'}
                    </button>

                    <button
                        onClick={onPauseTraining}
                        disabled={!trainingState.isTraining}
                        className={`px-4 py-2 rounded font-medium ${!trainingState.isTraining
                            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                            : trainingState.isPaused
                                ? 'bg-green-600 hover:bg-green-700 text-white'
                                : 'bg-yellow-600 hover:bg-yellow-700 text-white'
                            }`}
                    >
                        {trainingState.isPaused ? 'Resume' : 'Pause'}
                    </button>

                    <button
                        onClick={onStopTraining}
                        disabled={!trainingState.isTraining}
                        className={`px-4 py-2 rounded font-medium ${!trainingState.isTraining
                            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                            : 'bg-red-600 hover:bg-red-700 text-white'
                            }`}
                    >
                        Stop
                    </button>
                </div>

                {/* Manual Controls */}
                <div className="flex gap-2">
                    <button
                        onClick={onStepOnce}
                        disabled={trainingState.isTraining}
                        className={`flex-1 px-4 py-2 rounded font-medium text-sm ${trainingState.isTraining
                            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                            : 'bg-purple-600 hover:bg-purple-700 text-white'
                            }`}
                    >
                        Step Once
                    </button>

                    <button
                        onClick={onResetEnvironment}
                        disabled={trainingState.isTraining}
                        className={`flex-1 px-4 py-2 rounded font-medium text-sm ${trainingState.isTraining
                            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                            : 'bg-gray-600 hover:bg-gray-500 text-white'
                            }`}
                    >
                        Reset
                    </button>
                </div>
            </div>

            {/* Quick Stats */}
            <div className="bg-gray-900 p-4 rounded">
                <h3 className="text-sm font-medium text-gray-300 mb-2">Current Session</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                        <span className="text-gray-400">Episode:</span>
                        <span className="ml-2 font-mono text-white">{trainingState.episode}</span>
                    </div>
                    <div>
                        <span className="text-gray-400">Step:</span>
                        <span className="ml-2 font-mono text-white">{trainingState.step}</span>
                    </div>
                    <div>
                        <span className="text-gray-400">Avg Reward:</span>
                        <span className="ml-2 font-mono text-white">{formatNumber(trainingState.averageReward)}</span>
                    </div>
                    <div>
                        <span className="text-gray-400">Completion:</span>
                        <span className="ml-2 font-mono text-white">{formatNumber(trainingState.completionRate)}%</span>
                    </div>
                    <div>
                        <span className="text-gray-400">Epsilon:</span>
                        <span className="ml-2 font-mono text-white">{formatNumber(trainingState.epsilon, 3)}</span>
                    </div>
                    <div>
                        <span className="text-gray-400">Memory:</span>
                        <span className="ml-2 font-mono text-white">{trainingState.memorySize}</span>
                    </div>
                </div>
            </div>

            {/* Tips */}
            <div className="bg-blue-900 bg-opacity-30 p-3 rounded text-xs text-blue-200">
                <strong>Tips:</strong>
                <ul className="mt-1 space-y-1">
                    <li>• Start with a sphere target for easier learning</li>
                    <li>• Lower render frequency for faster training</li>
                    <li>• Use "Step Once" to debug AI behavior</li>
                    <li>• Watch the epsilon value decrease over time</li>
                </ul>
            </div>
        </div>
    );
};

export default memo(ControlPanel); 