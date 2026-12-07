import type {
  CityPrior,
  CrawledPageResult,
  ExportRequest,
  ExportResult,
  FocusGroupPreset,
  FocusGroupRequest,
  FocusGroupRun,
  GenerateCohortRequest,
  LegalContextRule,
  PersonaProfile,
  ProviderCatalogEntry,
  ProviderConfig,
  RoleplayLanguageMode,
  RoleplayMessage,
  RoleplayMode,
  RoleplaySession,
  SurveyRequest,
  SurveyRun,
  SurveyTemplate,
  TwinFocusGroupResponse,
  TwinSurveyResponse,
} from '../../../shared/types';
import { serializeSurveyToCsv } from '../../../shared/engine/surveyCsv';
import {
  browserCreateRoleplaySession,
  browserDeletePersona,
  browserFetchFocusGroupRuns,
  browserFetchPersonas,
  browserFetchPriors,
  browserFetchProviderCatalog,
  browserFetchRoleplaySession,
  browserFetchRoleplaySessions,
  browserFetchSurveyRuns,
  browserGenerateCohort,
  browserGenerateExport,
  browserPostRoleplayMessage,
  browserRequestRoleplayScorecard,
  browserStreamFocusGroupRun,
  browserStreamSurveyRun,
  browserTestProviderConfig,
} from './browserRuntime';

export const IS_STATIC_ONLINE_MODE = import.meta.env.VITE_STATIC_MODE === 'true';

const STORAGE_KEY = 'baytwin_pi_provider_config';

export function loadProviderConfig(): ProviderConfig {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as ProviderConfig;
    }
  } catch {
    // ignore storage failures
  }
  return { provider: 'offline', model: 'baytwin-psychometric-v1' };
}

export function saveProviderConfig(config: ProviderConfig): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage failures
  }
}

function buildHeaders(config?: ProviderConfig, extra?: Record<string, string>): Record<string, string> {
  const active = config ?? loadProviderConfig();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-llm-provider': active.provider,
    ...(extra ?? {}),
  };
  if (active.model) headers['x-llm-model'] = active.model;
  if (active.apiKey) headers['x-llm-api-key'] = active.apiKey;
  return headers;
}

async function requestJSON<T>(url: string, init?: RequestInit, config?: ProviderConfig): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...buildHeaders(config),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string; message?: string }).error ||
        (data as { message?: string }).message ||
        `Request failed (${res.status})`
    );
  }
  return data as T;
}

export async function fetchPriors(): Promise<{
  cities: CityPrior[];
  legalRules: LegalContextRule[];
  focusGroupPresets: FocusGroupPreset[];
  surveyTemplates: SurveyTemplate[];
}> {
  if (IS_STATIC_ONLINE_MODE) return browserFetchPriors();
  return requestJSON('/api/priors');
}

export async function fetchPersonas(params?: Record<string, string>): Promise<{
  personas: PersonaProfile[];
  total: number;
}> {
  if (IS_STATIC_ONLINE_MODE) return browserFetchPersonas();
  const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
  return requestJSON(`/api/personas${qs}`);
}

export async function generateCohort(req: GenerateCohortRequest): Promise<{
  generated: PersonaProfile[];
  count: number;
}> {
  if (IS_STATIC_ONLINE_MODE) return browserGenerateCohort(req);
  return requestJSON('/api/personas/generate', {
    method: 'POST',
    body: JSON.stringify(req),
  });
}

export async function deletePersonaById(id: string): Promise<{ deleted: boolean }> {
  if (IS_STATIC_ONLINE_MODE) return browserDeletePersona(id);
  return requestJSON(`/api/personas/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchFocusGroupRuns(): Promise<{ runs: FocusGroupRun[] }> {
  if (IS_STATIC_ONLINE_MODE) return browserFetchFocusGroupRuns();
  return requestJSON('/api/focus-groups');
}

export async function streamFocusGroupRun(
  req: FocusGroupRequest,
  onProgress: (ev: { index: number; total: number; response: TwinFocusGroupResponse }) => void
): Promise<FocusGroupRun> {
  if (IS_STATIC_ONLINE_MODE) {
    return browserStreamFocusGroupRun(req, loadProviderConfig(), onProgress);
  }

  const res = await fetch('/api/focus-groups/run?stream=true', {
    method: 'POST',
    headers: buildHeaders(undefined, { Accept: 'text/event-stream' }),
    body: JSON.stringify(req),
  });

  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({ error: 'Focus group stream failed' }));
    throw new Error((err as { error?: string }).error || 'Focus group stream failed');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let completedRun: FocusGroupRun | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      let eventName = 'message';
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (!dataLine) continue;
      const parsed = JSON.parse(dataLine);
      if (eventName === 'twin_result') {
        onProgress(parsed as { index: number; total: number; response: TwinFocusGroupResponse });
      } else if (eventName === 'run_complete') {
        completedRun = (parsed as { run: FocusGroupRun }).run;
      } else if (eventName === 'run_error') {
        throw new Error((parsed as { error?: string }).error || 'Focus group error');
      }
    }
  }

  if (!completedRun) {
    throw new Error('Focus group stream ended without a completed run');
  }
  return completedRun;
}

export async function fetchRoleplaySessions(): Promise<{
  sessions: Omit<RoleplaySession, 'messages'>[];
}> {
  if (IS_STATIC_ONLINE_MODE) return browserFetchRoleplaySessions();
  return requestJSON('/api/roleplay/sessions');
}

export async function fetchRoleplaySession(id: string): Promise<{ session: RoleplaySession }> {
  if (IS_STATIC_ONLINE_MODE) return browserFetchRoleplaySession(id);
  return requestJSON(`/api/roleplay/sessions/${encodeURIComponent(id)}`);
}

export async function createRoleplaySession(params: {
  personaId: string;
  mode: RoleplayMode;
  languageMode: RoleplayLanguageMode;
}): Promise<{ session: RoleplaySession }> {
  if (IS_STATIC_ONLINE_MODE) return browserCreateRoleplaySession(params, loadProviderConfig());
  return requestJSON('/api/roleplay/sessions', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function postRoleplayMessage(
  sessionId: string,
  message: string
): Promise<{ session: RoleplaySession; twinMessage: RoleplayMessage }> {
  if (IS_STATIC_ONLINE_MODE) {
    return browserPostRoleplayMessage(sessionId, message, loadProviderConfig());
  }
  return requestJSON(`/api/roleplay/sessions/${encodeURIComponent(sessionId)}/message`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}

export async function requestRoleplayScorecard(
  sessionId: string
): Promise<{ session: RoleplaySession }> {
  if (IS_STATIC_ONLINE_MODE) {
    return browserRequestRoleplayScorecard(sessionId, loadProviderConfig());
  }
  return requestJSON(`/api/roleplay/sessions/${encodeURIComponent(sessionId)}/scorecard`, {
    method: 'POST',
  });
}

export async function fetchSurveyRuns(): Promise<{ runs: SurveyRun[] }> {
  if (IS_STATIC_ONLINE_MODE) return browserFetchSurveyRuns();
  return requestJSON('/api/surveys');
}

export async function streamSurveyRun(
  req: SurveyRequest,
  onProgress: (ev: { index: number; total: number; response: TwinSurveyResponse }) => void
): Promise<SurveyRun> {
  if (IS_STATIC_ONLINE_MODE) {
    return browserStreamSurveyRun(req, loadProviderConfig(), onProgress);
  }

  const res = await fetch('/api/surveys/run?stream=true', {
    method: 'POST',
    headers: buildHeaders(undefined, { Accept: 'text/event-stream' }),
    body: JSON.stringify(req),
  });

  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({ error: 'Survey stream failed' }));
    throw new Error((err as { error?: string }).error || 'Survey stream failed');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let completedRun: SurveyRun | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      let eventName = 'message';
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (!dataLine) continue;
      const parsed = JSON.parse(dataLine);
      if (eventName === 'twin_answer') {
        onProgress(parsed as { index: number; total: number; response: TwinSurveyResponse });
      } else if (eventName === 'run_complete') {
        completedRun = (parsed as { run: SurveyRun }).run;
      } else if (eventName === 'run_error') {
        throw new Error((parsed as { error?: string }).error || 'Survey execution failed');
      }
    }
  }

  if (!completedRun) {
    throw new Error('Survey stream ended without a completed run');
  }
  return completedRun;
}

export function downloadSurveyCsv(run: SurveyRun): void {
  const csv = serializeSurveyToCsv(run);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${run.id}-survey.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function generateExportArtifact(req: ExportRequest): Promise<{ export: ExportResult }> {
  if (IS_STATIC_ONLINE_MODE) return browserGenerateExport(req);
  return requestJSON('/api/exports/generate', {
    method: 'POST',
    body: JSON.stringify(req),
  });
}

export async function fetchProviderCatalog(): Promise<{ providers: ProviderCatalogEntry[] }> {
  if (IS_STATIC_ONLINE_MODE) return browserFetchProviderCatalog();
  return requestJSON('/api/settings/providers');
}

export async function testProviderConfig(config: ProviderConfig): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
}> {
  if (IS_STATIC_ONLINE_MODE) return browserTestProviderConfig(config);
  const res = await fetch('/api/settings/test', {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(config),
  });
  return (await res.json()) as { ok: boolean; latencyMs: number; message: string };
}

const CLOUDFLARE_CRAWL_FALLBACK = 'https://bay-area-pi-twin.cmeraz.workers.dev/api/crawl-url';

export async function crawlPageUrl(url: string): Promise<{ page: CrawledPageResult }> {
  const payload = JSON.stringify({ url });
  const headers = { 'Content-Type': 'application/json' };

  const primaryRes = await fetch('/api/crawl-url', {
    method: 'POST',
    headers,
    body: payload,
  }).catch(() => null);

  if (primaryRes && primaryRes.headers.get('content-type')?.includes('application/json')) {
    const data = (await primaryRes.json()) as { page?: CrawledPageResult; error?: string };
    if (!primaryRes.ok || !data.page) {
      throw new Error(data.error || `Crawl failed (${primaryRes.status})`);
    }
    return { page: data.page };
  }

  // Fallback for static GitHub Pages mirror where same-origin /api/crawl-url does not exist
  const fallbackRes = await fetch(CLOUDFLARE_CRAWL_FALLBACK, {
    method: 'POST',
    headers,
    body: payload,
  });
  const data = (await fallbackRes.json().catch(() => ({}))) as {
    page?: CrawledPageResult;
    error?: string;
  };
  if (!fallbackRes.ok || !data.page) {
    throw new Error(data.error || `Crawl failed (${fallbackRes.status})`);
  }
  return { page: data.page };
}

