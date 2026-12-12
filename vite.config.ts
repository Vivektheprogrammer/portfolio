import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei'],
          icons: ['lucide-react'],
        },
      },
    },
  },
  server: {
    host: true, // Expose to local network (0.0.0.0)
    port: 3000,
    allowedHosts: true, // Allow localtunnel, ngrok, pinggy and any host
  }
});
