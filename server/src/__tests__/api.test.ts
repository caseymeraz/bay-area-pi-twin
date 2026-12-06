import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../app.js';
import { FOCUS_GROUP_PRESETS, SURVEY_TEMPLATES } from '../data/templates.js';
import { initDatabase, setDbForTesting } from '../db/database.js';

let server: http.Server;
let baseUrl = '';

async function apiFetch<T>(path: string, init?: RequestInit): Promise<{ status: number; data: T }> {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  const data = (res.headers.get('content-type')?.includes('application/json')
    ? JSON.parse(text)
    : text) as T;
  return { status: res.status, data };
}

describe('BayTwin PI REST & SSE API Integration', () => {
  before(async () => {
    const db = initDatabase(':memory:');
    setDbForTesting(db);
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    setDbForTesting(null);
  });

  it('seeds 18 flagship Bay Area personas (6 Oakland, 6 San Jose, 6 San Francisco) and serves priors', async () => {
    const { status, data } = await apiFetch<{ personas: { city: string }[]; total: number }>('/api/personas');
    assert.equal(status, 200);
    assert.equal(data.total, 18);
    assert.equal(data.personas.filter((p) => p.city === 'Oakland').length, 6);
    assert.equal(data.personas.filter((p) => p.city === 'San Jose').length, 6);
    assert.equal(data.personas.filter((p) => p.city === 'San Francisco').length, 6);

    const priorsRes = await apiFetch<{ cities: unknown[]; legalRules: unknown[] }>('/api/priors');
    assert.equal(priorsRes.status, 200);
    assert.equal(priorsRes.data.cities.length, 3);
    assert.ok(priorsRes.data.legalRules.length >= 6);
  });

  it('generates and deletes synthetic personas while protecting flagship personas', async () => {
    const genRes = await apiFetch<{ generated: { id: string }[]; count: number }>('/api/personas/generate', {
      method: 'POST',
      body: JSON.stringify({ count: 3, city: 'Oakland', language: 'es' }),
    });
    assert.equal(genRes.status, 201);
    assert.equal(genRes.data.count, 3);

    const createdId = genRes.data.generated[0].id;
    const delGenerated = await apiFetch<{ deleted: boolean }>(`/api/personas/${createdId}`, {
      method: 'DELETE',
    });
    assert.equal(delGenerated.status, 200);
    assert.equal(delGenerated.data.deleted, true);

    const delFlagship = await apiFetch<{ error: string }>('/api/personas/oak-carlos-mendoza', {
      method: 'DELETE',
    });
    assert.equal(delFlagship.status, 400);
  });

  it('executes an A/B Focus Group run via SSE stream and persists it in SQLite', async () => {
    const preset = FOCUS_GROUP_PRESETS[0];
    const res = await fetch(`${baseUrl}/api/focus-groups/run?stream=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({
        title: preset.name,
        assetType: preset.assetType,
        mode: preset.mode,
        variantA: preset.variantA,
        variantB: preset.variantB,
        personaIds: ['oak-carlos-mendoza', 'oak-maya-chen-patel', 'sj-wei-zhang', 'sf-claire-kessler'],
        includeNativeLanguage: true,
      }),
    });
    assert.equal(res.status, 200);
    const sseBody = await res.text();
    assert.ok(sseBody.includes('event: twin_result'));
    assert.ok(sseBody.includes('event: run_complete'));

    const listRes = await apiFetch<{ runs: { id: string; aggregate: { winner: string } }[] }>('/api/focus-groups');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.runs.length, 1);
    assert.equal(listRes.data.runs[0].aggregate.winner, 'B');
  });

  it('runs a full bilingual 1-on-1 intake roleplay session and generates a coaching scorecard', async () => {
    const startRes = await apiFetch<{ session: { id: string; messages: unknown[]; currentTrustScore: number } }>(
      '/api/roleplay/sessions',
      {
        method: 'POST',
        body: JSON.stringify({
          personaId: 'oak-carlos-mendoza',
          mode: 'intake_screening',
          languageMode: 'native_with_translation',
        }),
      }
    );
    assert.equal(startRes.status, 201);
    const sessionId = startRes.data.session.id;
    assert.equal(startRes.data.session.messages.length, 1);

    const msgRes = await apiFetch<{
      session: { currentTrustScore: number; messages: unknown[] };
      twinMessage: { englishTranslation?: string; trustDelta?: number };
    }>(`/api/roleplay/sessions/${sessionId}/message`, {
      method: 'POST',
      body: JSON.stringify({
        message:
          'I am sorry about your I-880 crash Carlos. First, under California Evidence Code 351.2 your family privacy and immigration status are completely protected, we have fluent Spanish attorneys in Oakland, we arrange MRI care with $0 upfront, and our transparent fee is 33.3% with no pressure to sign today.',
      }),
    });
    assert.equal(msgRes.status, 200);
    assert.ok(msgRes.data.twinMessage.englishTranslation, 'Expected English translation in bilingual mode');
    assert.ok((msgRes.data.twinMessage.trustDelta ?? 0) > 0);
    assert.equal(msgRes.data.session.messages.length, 3);

    const scoreRes = await apiFetch<{ session: { status: string; scorecard: { overallScore: number } } }>(
      `/api/roleplay/sessions/${sessionId}/scorecard`,
      { method: 'POST' }
    );
    assert.equal(scoreRes.status, 200);
    assert.equal(scoreRes.data.session.status, 'completed');
    assert.ok(scoreRes.data.session.scorecard.overallScore >= 60);
  });

  it('runs a calibrated synthetic survey and exports CSV', async () => {
    const tpl = SURVEY_TEMPLATES[0];
    const runRes = await apiFetch<{ run: { id: string; responses: unknown[] } }>('/api/surveys/run', {
      method: 'POST',
      body: JSON.stringify({
        title: tpl.title,
        description: tpl.description,
        questions: tpl.questions,
        personaIds: ['oak-carlos-mendoza', 'sj-linh-nguyen', 'sf-claire-kessler'],
      }),
    });
    assert.equal(runRes.status, 201);
    assert.equal(runRes.data.run.responses.length, 3);

    const csvRes = await apiFetch<string>(`/api/surveys/${runRes.data.run.id}/export.csv`);
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.data.includes('persona_id,persona_name,city'));
    assert.ok(csvRes.data.includes('Linh Nguyen'));
  });

  it('generates LLM prompt packs, Voice AI configs, and tests offline provider', async () => {
    const voiceRes = await apiFetch<{ export: { filename: string; content: string } }>('/api/exports/generate', {
      method: 'POST',
      body: JSON.stringify({
        format: 'voice_agent_config',
        personaIds: ['oak-darius-washington', 'sf-claire-kessler'],
      }),
    });
    assert.equal(voiceRes.status, 200);
    assert.ok(voiceRes.data.export.content.includes('Vapi'));
    assert.ok(voiceRes.data.export.content.includes('Darius Washington'));

    const settingsRes = await apiFetch<{ ok: boolean; provider: string }>('/api/settings/test', {
      method: 'POST',
      body: JSON.stringify({ provider: 'offline' }),
    });
    assert.equal(settingsRes.status, 200);
    assert.equal(settingsRes.data.ok, true);
  });
});
