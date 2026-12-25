import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { runHandwritingOcr } from './server/ocrHandler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ocrConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/ocr', async (req, res) => {
  try {
    const result = await runHandwritingOcr(req.body ?? {});
    res.status(result.status).json(result.body);
  } catch (err) {
    console.error('OCR route error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'Unexpected OCR server error. Please try again.' });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object') {
    const maybeErr = err as { type?: string; status?: number };
    if (maybeErr.type === 'entity.too.large' || maybeErr.status === 413) {
      res.status(413).json({ error: 'Image is too large. Please upload a smaller photo.' });
      return;
    }
    if (maybeErr.type === 'entity.parse.failed' || maybeErr.status === 400) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
  }
  next(err);
});

const distPath = path.resolve(__dirname, 'dist');
app.use(
  express.static(distPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

app.get('*', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`FARMIO ORDER server listening on http://0.0.0.0:${PORT}`);
});

