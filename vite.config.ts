import 'dotenv/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import type { RequestListener } from 'node:http';

function trainingApi(): Plugin {
  const mount = async (server: ViteDevServer | PreviewServer) => {
    const { createApp } = await import('./server/http');
    const app = createApp();
    const handle = app as unknown as RequestListener;
    server.httpServer?.once('close', () => void app.locals.closeTrainingDatabase());
    server.middlewares.use((req, res, next) => {
      if (req.url?.startsWith('/api/')) handle(req, res);
      else next();
    });
  };
  return { name: 'infosec-training-api', configureServer: mount, configurePreviewServer: mount };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), trainingApi()],
  server: {
    host: '127.0.0.1',
    hmr: process.env.DISABLE_HMR !== 'true',
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.infosec-db/**',
      '**/server/**', '**/api/**', '**/scripts/**', '**/tests/**'] },
  },
});
