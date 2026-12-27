import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    base: './', // Important for Electron
    server: {
        host: '127.0.0.1',
        port: 5173,
    },
    build: {
        rollupOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        { name: 'three', test: /[\\/]node_modules[\\/](three|@react-three)[\\/]/ },
                        { name: 'motion', test: /[\\/]node_modules[\\/]framer-motion[\\/]/ },
                        { name: 'mediapipe', test: /[\\/]node_modules[\\/]@mediapipe[\\/]tasks-vision[\\/]/ },
                        { name: 'vendor', test: /[\\/]node_modules[\\/](react|react-dom|socket\.io-client)[\\/]/ },
                    ],
                },
            },
        },
    },
});
