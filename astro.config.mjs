// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from "@tailwindcss/vite";

import react from "@astrojs/react";

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
    server: {
      proxy: {
        '/api/chat': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/api/sessions': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/api/model': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
      watch: {
        ignored: [
          '**/data/**',
          '**/core/**',
          '**/*.db',
          '**/*.db-wal',
          '**/*.db-shm',
        ],
      },
    },
  },

  integrations: [react()],
});