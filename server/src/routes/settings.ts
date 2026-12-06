import { Router } from 'express';
import type { ProviderConfig } from '../../../shared/types.js';
import {
  createLiveProvider,
  getProviderCatalog,
  resolveProviderConfigFromHeaders,
} from '../llm/providerFactory.js';

export const settingsRouter = Router();

settingsRouter.get('/settings/providers', (_req, res) => {
  res.json({ providers: getProviderCatalog() });
});

settingsRouter.post('/settings/test', async (req, res) => {
  const body = (req.body ?? {}) as Partial<ProviderConfig>;
  const config = resolveProviderConfigFromHeaders(req.headers, body);

  if (config.provider === 'offline') {
    res.json({
      ok: true,
      provider: 'offline',
      model: config.model,
      latencyMs: 1,
      message: 'Calibrated Offline Psychometric Simulator is ready (zero API key required).',
    });
    return;
  }

  try {
    const live = createLiveProvider(config);
    if (!live) {
      res.status(400).json({ ok: false, message: 'Unable to initialize provider.' });
      return;
    }
    const result = await live.testConnection();
    res.status(result.ok ? 200 : 400).json({
      ...result,
      provider: config.provider,
      model: config.model,
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      provider: config.provider,
      model: config.model,
      latencyMs: 0,
      message: err instanceof Error ? err.message : 'Provider test failed',
    });
  }
});
