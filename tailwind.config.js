/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./src/**/*.{js,jsx,ts,tsx}",
        "./public/index.html"
    ],
    theme: {
        extend: {
            colors: {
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
                sculpting: {
                    primary: '#4ade80',
                    secondary: '#06b6d4',
                    accent: '#fbbf24',
                    danger: '#ef4444'
                }
            },
            animation: {
                'pulse-slow': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'fade-in': 'fadeIn 0.5s ease-in-out',
            },
            keyframes: {
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                }
            }
        },
    },
    plugins: [],
} 