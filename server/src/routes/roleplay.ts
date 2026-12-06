import { Router } from 'express';
import type { RoleplayLanguageMode, RoleplayMode } from '../../../shared/types.js';
import { getRoleplaySessionById, listRoleplaySessions } from '../db/repositories.js';
import { resolveProviderConfigFromHeaders } from '../llm/providerFactory.js';
import {
  generateRoleplayScorecard,
  sendRoleplayMessage,
  startRoleplaySession,
} from '../services/roleplayService.js';

export const roleplayRouter = Router();

roleplayRouter.get('/roleplay/sessions', (_req, res) => {
  res.json({ sessions: listRoleplaySessions() });
});

roleplayRouter.get('/roleplay/sessions/:id', (req, res) => {
  const session = getRoleplaySessionById(req.params.id);
  if (!session) {
    res.status(404).json({ error: 'Roleplay session not found' });
    return;
  }
  res.json({ session });
});

roleplayRouter.post('/roleplay/sessions', async (req, res) => {
  const { personaId, mode = 'intake_screening', languageMode = 'english' } = (req.body ?? {}) as {
    personaId?: string;
    mode?: RoleplayMode;
    languageMode?: RoleplayLanguageMode;
  };
  if (!personaId) {
    res.status(400).json({ error: 'personaId is required' });
    return;
  }
  try {
    const providerConfig = resolveProviderConfigFromHeaders(req.headers);
    const session = await startRoleplaySession({ personaId, mode, languageMode }, providerConfig);
    res.status(201).json({ session });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not start session' });
  }
});

roleplayRouter.post('/roleplay/sessions/:id/message', async (req, res) => {
  const { message } = (req.body ?? {}) as { message?: string };
  if (!message || !message.trim()) {
    res.status(400).json({ error: 'Message cannot be empty' });
    return;
  }
  try {
    const providerConfig = resolveProviderConfigFromHeaders(req.headers);
    const result = await sendRoleplayMessage(req.params.id, message, providerConfig);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Message failed' });
  }
});

roleplayRouter.post('/roleplay/sessions/:id/scorecard', async (req, res) => {
  try {
    const providerConfig = resolveProviderConfigFromHeaders(req.headers);
    const session = await generateRoleplayScorecard(req.params.id, providerConfig);
    res.json({ session });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Scorecard generation failed' });
  }
});
