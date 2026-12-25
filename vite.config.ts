import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';
import { runHandwritingOcr } from './server/ocrHandler.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_OCR_BODY_BYTES = 15 * 1024 * 1024;

function devOcrApiPlugin(): Plugin {
  return {
    name: 'farmio-dev-ocr-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        if (pathname === '/api/health' && req.method === 'GET') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: true,
              ocrConfigured: Boolean(process.env.GEMINI_API_KEY),
            })
          );
          return;
        }
        if (pathname === '/api/ocr' && req.method === 'POST') {
          const chunks: Buffer[] = [];
          let totalBytes = 0;
          let tooLarge = false;
          req.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes > MAX_OCR_BODY_BYTES) {
              tooLarge = true;
              chunks.length = 0;
              return;
            }
            chunks.push(chunk);
          });
          req.on('end', async () => {
            if (tooLarge) {
              res.statusCode = 413;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Image is too large. Please upload a smaller photo.' }));
              return;
            }
            try {
              const raw = Buffer.concat(chunks).toString('utf8');
              const payload = raw ? JSON.parse(raw) : {};
              const result = await runHandwritingOcr(payload);
              res.statusCode = result.status;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result.body));
            } catch (err) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: err instanceof Error ? err.message : 'Invalid request payload.',
                })
              );
            }
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      devOcrApiPlugin(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
