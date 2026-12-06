import { Router } from 'express';
import type { FocusGroupRequest } from '../../../shared/types.js';
import { getFocusGroupRunById, listFocusGroupRuns } from '../db/repositories.js';
import { resolveProviderConfigFromHeaders } from '../llm/providerFactory.js';
import { runFocusGroup } from '../services/focusGroupService.js';

export const focusGroupsRouter = Router();

focusGroupsRouter.get('/focus-groups', (_req, res) => {
  const runs = listFocusGroupRuns();
  res.json({ runs });
});

focusGroupsRouter.get('/focus-groups/:id', (req, res) => {
  const run = getFocusGroupRunById(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Focus group run not found' });
    return;
  }
  res.json({ run });
});

focusGroupsRouter.post('/focus-groups/run', async (req, res) => {
  const body = req.body as FocusGroupRequest;
  if (!body?.variantA?.headline || !body?.variantA?.body) {
    res.status(400).json({ error: 'Variant A headline and body copy are required.' });
    return;
  }

  const providerConfig = resolveProviderConfigFromHeaders(req.headers);
  const wantsStream =
    req.query.stream === 'true' ||
    (typeof req.headers.accept === 'string' && req.headers.accept.includes('text/event-stream'));

  if (wantsStream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const run = await runFocusGroup(body, providerConfig, (progress) => {
        sendEvent('twin_result', progress);
      });
      sendEvent('run_complete', { run });
      res.end();
    } catch (err) {
      sendEvent('run_error', {
        error: err instanceof Error ? err.message : 'Focus group run failed',
      });
      res.end();
    }
    return;
  }

  try {
    const run = await runFocusGroup(body, providerConfig);
    res.status(201).json({ run });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Focus group run failed',
    });
  }
});
