import React, { useState } from 'react';
import Scene3D from './components/Scene/Scene3D';
import ControlPanel from './components/UI/ControlPanel';
import ProgressViewer from './components/UI/ProgressViewer';
import PerformanceMonitor from './components/UI/PerformanceMonitor';
import useAITraining from './hooks/useAITraining';
import { VIEW_MODES } from './utils/constants';

// View mode selector component
const ViewModeSelector = ({ currentMode, onModeChange }) => (
  <div className="bg-gray-800 p-4 rounded-lg">
    <h3 className="text-sm font-medium text-gray-300 mb-3">View Mode</h3>
    <div className="grid grid-cols-2 gap-2">
      {Object.entries(VIEW_MODES).map(([key, value]) => (
        <button
          key={key}
          onClick={() => onModeChange(value)}
          className={`px-3 py-2 rounded text-sm font-medium transition-colors ${currentMode === value
            ? 'bg-blue-600 text-white'
            : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
        >
          {key.charAt(0) + key.slice(1).toLowerCase().replace('_', ' ')}
        </button>
      ))}
    </div>
  </div>
);

function App() {
  const {
    trainingState,
    currentSculpture,
    agentPath,
    targetModel,
    hyperparams,
    startTraining,
    stopTraining,
    pauseTraining,
    resetEnvironment,
    stepOnce,
    changeTargetModel,
    setHyperparams,
    getModelInfo,
    getAvailableModels,
    loadModel,
    deleteModel
  } = useAITraining();

  const [viewMode, setViewMode] = useState(VIEW_MODES.SCULPTURE);
  const [showTarget, setShowTarget] = useState(false);
  const [showPath, setShowPath] = useState(true);
  const [showGrid, setShowGrid] = useState(true);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">AI Sculpting Webapp</h1>
            <p className="text-gray-400 text-sm">
              Watch AI learn to sculpt 3D shapes using reinforcement learning
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-300">
              {trainingState.isTraining ? (
                <span className="flex items-center">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse mr-2"></div>
                  Training Active
                </span>
              ) : (
                <span className="flex items-center">
                  <div className="w-2 h-2 bg-gray-500 rounded-full mr-2"></div>
                  Ready to Train
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-6">
        <div className="grid grid-cols-12 gap-6">
          {/* 3D Viewport - Takes up most of the screen */}
          <div className="col-span-8">
            <div className="bg-black rounded-lg overflow-hidden" style={{ height: '70vh' }}>
              <Scene3D
                voxelGrid={currentSculpture}
                agentPath={agentPath}
                targetModel={targetModel}
                viewMode={viewMode}
                showTarget={showTarget || viewMode === VIEW_MODES.COMPARISON}
                showPath={showPath || viewMode === VIEW_MODES.PATH}
                showGrid={showGrid}
                showRemovedVoxels={false}
                highlightedVoxels={[]}
                cameraPosition={[15, 15, 15]}
              />
            </div>

            {/* View Controls */}
            <div className="mt-4 flex items-center justify-between">
              <ViewModeSelector
                currentMode={viewMode}
                onModeChange={setViewMode}
              />

              <div className="flex items-center space-x-4">
                <label className="flex items-center space-x-2 text-sm">
                  <input
                    type="checkbox"
                    checked={showTarget}
                    onChange={(e) => setShowTarget(e.target.checked)}
                    className="rounded"
                  />
                  <span>Show Target</span>
                </label>

                <label className="flex items-center space-x-2 text-sm">
                  <input
                    type="checkbox"
                    checked={showPath}
                    onChange={(e) => setShowPath(e.target.checked)}
                    className="rounded"
                  />
                  <span>Show AI Path</span>
                </label>

                <label className="flex items-center space-x-2 text-sm">
                  <input
                    type="checkbox"
                    checked={showGrid}
                    onChange={(e) => setShowGrid(e.target.checked)}
                    className="rounded"
                  />
                  <span>Show Grid</span>
                </label>
              </div>
            </div>
          </div>

          {/* Control Panel and Progress */}
          <div className="col-span-4 space-y-6">
            <ControlPanel
              onStartTraining={startTraining}
              onStopTraining={stopTraining}
              onPauseTraining={pauseTraining}
              onResetEnvironment={resetEnvironment}
              onChangeTargetModel={changeTargetModel}
              onStepOnce={stepOnce}
              trainingState={trainingState}
              hyperparams={hyperparams}
              setHyperparams={setHyperparams}
              getAvailableModels={getAvailableModels}
              loadModel={loadModel}
              deleteModel={deleteModel}
            />

            <ProgressViewer
              trainingState={trainingState}
              getModelInfo={getModelInfo}
            />
          </div>
        </div>
      </div>

      {/* Performance Monitor (development only) */}
      <PerformanceMonitor trainingState={trainingState} />

      {/* Footer */}
      <footer className="bg-gray-800 border-t border-gray-700 p-4 mt-8">
        <div className="max-w-7xl mx-auto text-center text-gray-400 text-sm">
          <p>
            AI Sculpting Webapp - Demonstrating reinforcement learning in 3D space
          </p>
          <p className="mt-1">
            Built with React, Three.js, and TensorFlow.js
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
