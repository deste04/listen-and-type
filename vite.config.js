import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Su WSL le modifiche ai file in /mnt/c non generano eventi: serve il polling.
    watch: { usePolling: true, interval: 500 },
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
});
