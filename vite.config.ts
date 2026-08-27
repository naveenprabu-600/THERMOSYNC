import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: true },
  build: {
    // The charts chunk is Recharts + D3 and is intentionally split out, so the
    // default 500 kB warning is noise rather than signal here.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Recharts + D3 dominate the bundle and never change; splitting them
        // out keeps the application chunk small and cacheable.
        manualChunks: {
          charts: ['recharts'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
});
