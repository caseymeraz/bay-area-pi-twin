import type { ProviderCatalogEntry, ProviderConfig, ProviderId } from '../types.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMProvider {
  id: ProviderId;
  model: string;
  generateJSON<T>(systemPrompt: string, userPrompt: string): Promise<T>;
  chat(systemPrompt: string, messages: ChatMessage[]): Promise<string>;
  testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string }>;
}

export const PROVIDER_DEFAULTS: Record<ProviderId, { defaultModel: string; models: string[] }> = {
  offline: {
    defaultModel: 'baytwin-psychometric-v1',
    models: ['baytwin-psychometric-v1'],
  },
  openai: {
    defaultModel: 'gpt-4.1-mini',
    models: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o', 'gpt-4o-mini'],
  },
  anthropic: {
    defaultModel: 'claude-3-5-haiku-latest',
    models: ['claude-3-5-haiku-latest', 'claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest'],
  },
  gemini: {
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
  },
};

export function buildProviderCatalog(envKeys?: {
  openai?: boolean;
  anthropic?: boolean;
  gemini?: boolean;
}): ProviderCatalogEntry[] {
  return [
    {
      id: 'offline',
      name: 'Calibrated Offline Simulator',
      description:
        'Built-in psychometric & Bay Area legal-heuristic engine. Runs instantly with zero API key required.',
      requiresKey: false,
      serverKeyConfigured: true,
      defaultModel: PROVIDER_DEFAULTS.offline.defaultModel,
      models: PROVIDER_DEFAULTS.offline.models,
    },
    {
      id: 'openai',
      name: 'OpenAI (BYOK)',
      description: 'Live generative Bay Area digital twins via OpenAI Chat Completions API.',
      requiresKey: true,
      serverKeyConfigured: Boolean(envKeys?.openai),
      defaultModel: PROVIDER_DEFAULTS.openai.defaultModel,
      models: PROVIDER_DEFAULTS.openai.models,
    },
    {
      id: 'anthropic',
      name: 'Anthropic Claude (BYOK)',
      description: 'Live nuanced legal-psychology roleplay & focus groups via Anthropic Messages API.',
      requiresKey: true,
      serverKeyConfigured: Boolean(envKeys?.anthropic),
      defaultModel: PROVIDER_DEFAULTS.anthropic.defaultModel,
      models: PROVIDER_DEFAULTS.anthropic.models,
    },
    {
      id: 'gemini',
      name: 'Google Gemini (BYOK)',
      description: 'Fast multilingual Bay Area persona simulation via Google Gemini API.',
      requiresKey: true,
      serverKeyConfigured: Boolean(envKeys?.gemini),
      defaultModel: PROVIDER_DEFAULTS.gemini.defaultModel,
      models: PROVIDER_DEFAULTS.gemini.models,
    },
  ];
}

export function extractJSON<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const startObj = candidate.indexOf('{');
    const endObj = candidate.lastIndexOf('}');
    if (startObj !== -1 && endObj > startObj) {
      return JSON.parse(candidate.slice(startObj, endObj + 1)) as T;
    }
    const startArr = candidate.indexOf('[');
    const endArr = candidate.lastIndexOf(']');
    if (startArr !== -1 && endArr > startArr) {
      return JSON.parse(candidate.slice(startArr, endArr + 1)) as T;
    }
    throw new Error('Model response did not contain valid JSON');
  }
}

function isBrowserEnv(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

export class UniversalOpenAIAdapter implements LLMProvider {
  id = 'openai' as const;
  model: string;
  private apiKey: string;

  constructor(apiKey: string, model = 'gpt-4.1-mini') {
    this.apiKey = apiKey;
    this.model = model;
  }

  private async request(messages: ChatMessage[], jsonMode = false): Promise<string> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: jsonMode ? 0.5 : 0.75,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`OpenAI API error (${res.status}): ${errBody.slice(0, 220)}`);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('OpenAI returned an empty response');
    return content;
  }

  async generateJSON<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const raw = await this.request(
      [
        { role: 'system', content: `${systemPrompt}\nReturn ONLY valid JSON matching the requested schema.` },
        { role: 'user', content: userPrompt },
      ],
      true
    );
    return extractJSON<T>(raw);
  }

  async chat(systemPrompt: string, messages: ChatMessage[]): Promise<string> {
    return this.request([{ role: 'system', content: systemPrompt }, ...messages], false);
  }

  async testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = Date.now();
    try {
      await this.request(
        [
          { role: 'system', content: 'Respond with OK.' },
          { role: 'user', content: 'Ping' },
        ],
        false
      );
      return {
        ok: true,
        latencyMs: Date.now() - start,
        message: `Connected to OpenAI (${this.model})`,
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : 'OpenAI connection failed',
      };
    }
  }
}

export class UniversalAnthropicAdapter implements LLMProvider {
  id = 'anthropic' as const;
  model: string;
  private apiKey: string;

  constructor(apiKey: string, model = 'claude-3-5-haiku-latest') {
    this.apiKey = apiKey;
    this.model = model;
  }

  private async request(systemPrompt: string, messages: ChatMessage[], temperature = 0.7): Promise<string> {
    const filtered = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      }));

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-api-key': this.apiKey,
      'anthropic-version': '2023-06-01',
    };
    if (isBrowserEnv()) {
      headers['anthropic-dangerous-direct-browser-access'] = 'true';
    }

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: this.model,
        max_tokens: 1800,
        temperature,
        system: systemPrompt,
        messages: filtered.length > 0 ? filtered : [{ role: 'user', content: 'Begin.' }],
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Anthropic API error (${res.status}): ${errBody.slice(0, 220)}`);
    }

    const data = (await res.json()) as {
      content?: { type: string; text?: string }[];
    };
    const textBlock = data.content?.find((c) => c.type === 'text')?.text;
    if (!textBlock) throw new Error('Anthropic returned an empty response');
    return textBlock;
  }

  async generateJSON<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const raw = await this.request(
      `${systemPrompt}\nReturn ONLY valid JSON with no markdown prose outside the JSON object.`,
      [{ role: 'user', content: userPrompt }],
      0.45
    );
    return extractJSON<T>(raw);
  }

  async chat(systemPrompt: string, messages: ChatMessage[]): Promise<string> {
    return this.request(systemPrompt, messages, 0.75);
  }

  async testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = Date.now();
    try {
      await this.request('Reply with OK.', [{ role: 'user', content: 'Ping' }], 0.1);
      return {
        ok: true,
        latencyMs: Date.now() - start,
        message: `Connected to Anthropic (${this.model})`,
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : 'Anthropic connection failed',
      };
    }
  }
}

export class UniversalGeminiAdapter implements LLMProvider {
  id = 'gemini' as const;
  model: string;
  private apiKey: string;

  constructor(apiKey: string, model = 'gemini-2.5-flash') {
    this.apiKey = apiKey;
    this.model = model;
  }

  private async request(
    systemPrompt: string,
    messages: ChatMessage[],
    jsonMode = false
  ): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: contents.length > 0 ? contents : [{ role: 'user', parts: [{ text: 'Begin.' }] }],
        generationConfig: {
          temperature: jsonMode ? 0.45 : 0.75,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini API error (${res.status}): ${errBody.slice(0, 220)}`);
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
    if (!text) throw new Error('Gemini returned an empty response');
    return text;
  }

  async generateJSON<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const raw = await this.request(
      `${systemPrompt}\nReturn ONLY valid JSON matching the schema.`,
      [{ role: 'user', content: userPrompt }],
      true
    );
    return extractJSON<T>(raw);
  }

  async chat(systemPrompt: string, messages: ChatMessage[]): Promise<string> {
    return this.request(systemPrompt, messages, false);
  }

  async testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = Date.now();
    try {
      await this.request('Reply with OK.', [{ role: 'user', content: 'Ping' }], false);
      return {
        ok: true,
        latencyMs: Date.now() - start,
        message: `Connected to Google Gemini (${this.model})`,
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : 'Gemini connection failed',
      };
    }
  }
}

export function createUniversalLiveProvider(config: ProviderConfig): LLMProvider | null {
  if (config.provider === 'offline') return null;

  const model = config.model || PROVIDER_DEFAULTS[config.provider].defaultModel;
  const apiKey = config.apiKey?.trim();
  if (!apiKey) {
    throw new Error(
      `No API key configured for ${config.provider}. Add your key in Settings or switch to the Calibrated Offline Simulator.`
    );
  }

  switch (config.provider) {
    case 'openai':
      return new UniversalOpenAIAdapter(apiKey, model);
    case 'anthropic':
      return new UniversalAnthropicAdapter(apiKey, model);
    case 'gemini':
      return new UniversalGeminiAdapter(apiKey, model);
  }
}
