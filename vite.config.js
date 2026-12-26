import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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
                manualChunks: {
                    three: ['three', '@react-three/fiber', '@react-three/drei'],
                    motion: ['framer-motion'],
                    mediapipe: ['@mediapipe/tasks-vision'],
                    vendor: ['react', 'react-dom', 'socket.io-client'],
                },
            },
        },
    },
})
