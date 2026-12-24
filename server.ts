import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { runHandwritingOcr } from './server/ocrHandler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ocrConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/ocr', async (req, res) => {
  const result = await runHandwritingOcr(req.body ?? {});
  res.status(result.status).json(result.body);
});

const distPath = path.resolve(__dirname, 'dist');
app.use(express.static(distPath));

app.get('*', (_req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`FARMIO ORDER server listening on http://0.0.0.0:${PORT}`);
});
