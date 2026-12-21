import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { curriculumApiPlugin } from './server/apiPlugin.ts';

export default defineConfig({
  plugins: [react(), tailwindcss(), curriculumApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  appType: 'spa',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
    open: process.env.NO_OPEN !== '1',
    watch: {
      ignored: [
        '**/curriculum/**',
        '**/.venv/**',
        '**/.git/**',
        '**/playground/**',
        '**/lessons/**',
        '**/progress.json',
        '**/placement-result.json',
        '**/papers-cache.json',
        '**/LEARNING.md',
        '**/.agents/**',
      ],
    },
  },
  build: {
    chunkSizeWarningLimit: 2500,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: false,
    open: process.env.NO_OPEN !== '1',
  },
});
