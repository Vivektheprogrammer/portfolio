import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Start downloading the 3D scene with the page instead of after the app has run. */
const preloadWatchScene = (): Plugin => ({
  name: 'preload-watch-scene',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const scene = Object.values(bundle ?? {}).find((c) => c.type === 'chunk' && c.name === 'WatchScene');
      if (!scene || scene.type !== 'chunk') return [];
      return [scene.fileName, ...scene.imports].filter((file) => !html.includes(file)).map((file) => ({
        tag: 'link',
        attrs: { rel: 'modulepreload', crossorigin: true, href: `/${file}` },
        injectTo: 'head' as const,
      }));
    },
  },
});

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), preloadWatchScene()],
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
