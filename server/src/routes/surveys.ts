import { Router } from 'express';
import type { SurveyRequest } from '../../../shared/types.js';
import { getSurveyRunById, listSurveyRuns } from '../db/repositories.js';
import { resolveProviderConfigFromHeaders } from '../llm/providerFactory.js';
import { runSurvey, serializeSurveyToCsv } from '../services/surveyService.js';

export const surveysRouter = Router();

surveysRouter.get('/surveys', (_req, res) => {
  res.json({ runs: listSurveyRuns() });
});

surveysRouter.get('/surveys/:id', (req, res) => {
  const run = getSurveyRunById(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Survey run not found' });
    return;
  }
  res.json({ run });
});

surveysRouter.get('/surveys/:id/export.csv', (req, res) => {
  const run = getSurveyRunById(req.params.id);
  if (!run) {
    res.status(404).json({ error: 'Survey run not found' });
    return;
  }
  const csv = serializeSurveyToCsv(run);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${run.id}-survey.csv"`);
  res.send(csv);
});

surveysRouter.post('/surveys/run', async (req, res) => {
  const body = req.body as SurveyRequest;
  if (!body?.questions || !Array.isArray(body.questions) || body.questions.length === 0) {
    res.status(400).json({ error: 'Survey must include at least one question.' });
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
      const run = await runSurvey(body, providerConfig, (progress) => {
        sendEvent('twin_answer', progress);
      });
      sendEvent('run_complete', { run });
      res.end();
    } catch (err) {
      sendEvent('run_error', {
        error: err instanceof Error ? err.message : 'Survey run failed',
      });
      res.end();
    }
    return;
  }

  try {
    const run = await runSurvey(body, providerConfig);
    res.status(201).json({ run });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Survey run failed' });
  }
});
