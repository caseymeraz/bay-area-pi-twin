import { Router } from 'express';
import type { ExportRequest } from '../../../shared/types.js';
import { generateExport } from '../services/exportService.js';

export const exportsRouter = Router();

exportsRouter.post('/exports/generate', (req, res) => {
  const body = req.body as ExportRequest;
  if (!body?.format) {
    res.status(400).json({ error: 'Export format is required' });
    return;
  }
  try {
    const result = generateExport(body);
    res.json({ export: result });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Export generation failed' });
  }
});
