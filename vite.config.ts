import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import { gogCatalog } from './server/gog';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), {
      name: 'gog-catalog',
      configureServer(server) { server.middlewares.use('/api/gog/catalog', gogCatalog); },
      configurePreviewServer(server) { server.middlewares.use('/api/gog/catalog', gogCatalog); },
    }],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
