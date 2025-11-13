import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgl';
import '@tensorflow/tfjs-backend-webgpu';

// GPU configuration and detection utility
class GPUConfig {
    constructor() {
        this.isGPUAvailable = false;
        this.currentBackend = 'cpu';
        this.gpuInfo = null;
    }

    // Initialize and detect best available backend
    async initialize() {
        console.log('🔍 Detecting available TensorFlow.js backends...');

        try {
            // Try WebGPU first (experimental but fastest)
            if (await this.tryWebGPU()) {
                this.currentBackend = 'webgpu';
                this.isGPUAvailable = true;
                console.log('🚀 Using WebGPU backend for maximum performance!');
                return 'webgpu';
            }

            // Fallback to WebGL (widely supported)
            if (await this.tryWebGL()) {
                this.currentBackend = 'webgl';
                this.isGPUAvailable = true;
                console.log('⚡ Using WebGL backend for GPU acceleration!');
                return 'webgl';
            }

            // Fallback to CPU
            await tf.setBackend('cpu');
            this.currentBackend = 'cpu';
            this.isGPUAvailable = false;
            console.log('⚠️ Using CPU backend (no GPU acceleration available)');
            return 'cpu';

        } catch (error) {
            console.error('Error initializing GPU backend:', error);
            await tf.setBackend('cpu');
            this.currentBackend = 'cpu';
            this.isGPUAvailable = false;
            return 'cpu';
        }
    }

    // Try WebGPU backend
    async tryWebGPU() {
        try {
            // Check if WebGPU is supported
            if (!navigator.gpu) {
                console.log('❌ WebGPU not supported in this browser');
                return false;
            }

            await tf.setBackend('webgpu');
            await tf.ready();

            // Test with a simple operation
            const testTensor = tf.tensor2d([[1, 2], [3, 4]]);
            const result = testTensor.mul(testTensor);
            await result.data();

            testTensor.dispose();
            result.dispose();

            console.log('✅ WebGPU backend test successful');
            return true;
        } catch (error) {
            console.log('❌ WebGPU backend failed:', error.message);
            return false;
        }
    }

    // Try WebGL backend
    async tryWebGL() {
        try {
            await tf.setBackend('webgl');
            await tf.ready();

            // Test with a simple operation
            const testTensor = tf.tensor2d([[1, 2], [3, 4]]);
            const result = testTensor.mul(testTensor);
            await result.data();

            testTensor.dispose();
            result.dispose();

            // Get WebGL info
            this.gpuInfo = this.getWebGLInfo();
            console.log('✅ WebGL backend test successful');
            console.log('🎮 GPU Info:', this.gpuInfo);
            return true;
        } catch (error) {
            console.log('❌ WebGL backend failed:', error.message);
            return false;
        }
    }

    // Get WebGL/GPU information
    getWebGLInfo() {
        try {
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');

            if (!gl) return null;

            const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
            return {
                vendor: debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : 'Unknown',
                renderer: debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : 'Unknown',
                version: gl.getParameter(gl.VERSION),
                shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
                maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
                maxTextureUnits: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)
            };
        } catch (error) {
            return null;
        }
    }

    // Get current status
    getStatus() {
        return {
            backend: this.currentBackend,
            isGPUAvailable: this.isGPUAvailable,
            gpuInfo: this.gpuInfo,
            memoryInfo: tf.memory()
        };
    }

    // Optimize TensorFlow.js for the current backend
    optimizeForBackend() {
        if (this.isGPUAvailable) {
            // Enable GPU memory growth (prevent memory leaks)
            tf.ENV.set('WEBGL_DELETE_TEXTURE_THRESHOLD', 0);
            tf.ENV.set('WEBGL_FLUSH_THRESHOLD', -1);

            // Optimize for training
            tf.ENV.set('WEBGL_PACK', true);
            tf.ENV.set('WEBGL_CONV_IM2COL', true);

            console.log('🔧 Applied GPU optimizations');
        } else {
            // CPU optimizations
            tf.ENV.set('IS_BROWSER', true);
            console.log('🔧 Applied CPU optimizations');
        }
    }

    // Clean up GPU memory
    cleanupMemory() {
        if (this.isGPUAvailable) {
            // Force garbage collection
            tf.disposeVariables();

            // Log memory usage
            const memInfo = tf.memory();
            console.log('🧹 GPU Memory cleanup:', memInfo);
        }
    }

    // Get performance recommendations
    getPerformanceRecommendations() {
        const recommendations = [];

        if (!this.isGPUAvailable) {
            recommendations.push({
                type: 'warning',
                message: 'No GPU acceleration available. Training will be slower on CPU.',
                action: 'Consider using a browser with WebGL support or updating your graphics drivers.'
            });
        }

        if (this.currentBackend === 'webgl' && this.gpuInfo) {
            if (this.gpuInfo.renderer.includes('Intel')) {
                recommendations.push({
                    type: 'info',
                    message: 'Using integrated graphics. Dedicated GPU would provide better performance.',
                    action: 'Consider using a device with dedicated GPU for faster training.'
                });
            }
        }

        const memInfo = tf.memory();
        if (memInfo.numTensors > 100) {
            recommendations.push({
                type: 'warning',
                message: `High tensor count (${memInfo.numTensors}). Possible memory leak.`,
                action: 'Monitor tensor disposal and call cleanupMemory() periodically.'
            });
        }

        return recommendations;
    }
}

// Export singleton instance
export const gpuConfig = new GPUConfig();

// Convenience functions
export const initializeGPU = () => gpuConfig.initialize();
export const getGPUStatus = () => gpuConfig.getStatus();
export const cleanupGPUMemory = () => gpuConfig.cleanupMemory();
export const getPerformanceRecommendations = () => gpuConfig.getPerformanceRecommendations();

export default gpuConfig; 