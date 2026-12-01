import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import {createApiRouter} from './server/routes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

async function startServer() {
  const app = express();
  const preferredPort = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);

  const springApiUrl = process.env.SPRING_API_URL?.trim();
  console.log(`[server] SPRING_API_URL=${springApiUrl ?? '(not set)'}`);

  if (springApiUrl) {
    console.log(`[server] Proxy mode: /api -> ${springApiUrl}`);
    const targetBase = new URL(springApiUrl.replace(/\/+$/, ''));
    app.use('/api', express.raw({type: '*/*', limit: '1mb'}), async (req, res) => {
      try {
        const targetUrl = new URL(req.originalUrl, targetBase);
        const headers = new Headers();
        for (const [key, value] of Object.entries(req.headers)) {
          if (!value) continue;
          const lower = key.toLowerCase();
          if (lower === 'host' || lower === 'connection' || lower === 'content-length') continue;
          headers.set(key, Array.isArray(value) ? value.join(', ') : value);
        }

        const method = req.method.toUpperCase();
        const hasBody = method !== 'GET' && method !== 'HEAD';
        const body =
          hasBody && Buffer.isBuffer(req.body) && req.body.length > 0
            ? new Uint8Array(req.body)
            : undefined;

        const upstream = await fetch(targetUrl, {
          method,
          headers,
          body,
          redirect: 'manual',
        });

        res.status(upstream.status);
        upstream.headers.forEach((value, key) => {
          const lower = key.toLowerCase();
          if (
            lower === 'transfer-encoding' ||
            lower === 'content-encoding' ||
            lower === 'content-length' ||
            lower === 'set-cookie'
          ) {
            return;
          }
          res.setHeader(key, value);
        });
        const setCookies = upstream.headers.getSetCookie?.() ?? [];
        if (setCookies.length > 0) {
          res.setHeader('set-cookie', setCookies);
        }

        const buf = Buffer.from(await upstream.arrayBuffer());
        res.send(buf);
      } catch (err) {
        res.status(502).json({
          status: 502,
          error: 'Bad Gateway',
          message: `Failed to reach Spring Boot backend at ${targetBase.origin}`,
          detail: err instanceof Error ? err.message : 'Unknown upstream error',
        });
      }
    });
  } else {
    console.log('[server] Mock mode: using in-memory fake API');
    app.use(express.json({limit: '1mb'}));
    app.use('/api', createApiRouter());
  }

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      root: import.meta.dirname,
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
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
