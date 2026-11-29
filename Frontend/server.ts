import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {createApiRouter} from './server/routes.ts';

async function startServer() {
  const app = express();
  const preferredPort = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.use(express.json({limit: '1mb'}));

  app.use('/api', createApiRouter());

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const host = '0.0.0.0';
  const maxPortAttempts = 10;

  function listenWithFallback(port: number, attemptsLeft: number): void {
    const server = app.listen(port, host, () => {
      console.log(`Scholara server running on http://${host}:${port}`);
    });

    server.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE' && attemptsLeft > 0) {
        const nextPort = port + 1;
        console.warn(`Port ${port} is busy, trying ${nextPort}...`);
        listenWithFallback(nextPort, attemptsLeft - 1);
        return;
      }
      throw error;
    });
  }

  listenWithFallback(preferredPort, maxPortAttempts);
}

startServer();
