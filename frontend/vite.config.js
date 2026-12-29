import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' supaya hasil build bisa dipasang di root domain maupun subfolder hosting.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  server: {
    port: 5173,
    proxy: {
      // Saat `npm run dev`, request /api diteruskan ke backend PHP.
      '/api': {
        target: process.env.BN_API || 'http://127.0.0.1:8099',
        changeOrigin: true,
      },
    },
  },
});
