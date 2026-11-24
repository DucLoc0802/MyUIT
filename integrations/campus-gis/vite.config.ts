import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/gis/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const path = id.replace(/\\/g, '/');
          // Do not let the shared CommonJS helper pull the entire panorama
          // renderer into the initial map through a vendor-chunk dependency.
          if (path.includes('commonjsHelpers')) return 'runtime';
          if (path.includes('/node_modules/@google/model-viewer/'))
            return 'model-viewer';
          if (path.includes('/node_modules/marzipano/')) return 'panorama';
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // server: {
  //   proxy: {
  //     "/api/uit": {
  //       target: "https://daa.uit.edu.vn",
  //       changeOrigin: true,
  //       secure: true,
  //       rewrite: (path) => path.replace(/^\/api\/uit/, ""),
  //     },
  //   },
  // },
});
