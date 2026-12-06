import type { ProviderCatalogEntry, ProviderConfig, ProviderId } from '../../../shared/types.js';
import { AnthropicAdapter } from './anthropicAdapter.js';
import { GeminiAdapter } from './geminiAdapter.js';
import { OpenAIAdapter } from './openaiAdapter.js';
import type { LLMProvider } from './types.js';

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

export function getProviderCatalog(): ProviderCatalogEntry[] {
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
      serverKeyConfigured: Boolean(process.env.OPENAI_API_KEY),
      defaultModel: PROVIDER_DEFAULTS.openai.defaultModel,
      models: PROVIDER_DEFAULTS.openai.models,
    },
    {
      id: 'anthropic',
      name: 'Anthropic Claude (BYOK)',
      description: 'Live nuanced legal-psychology roleplay & focus groups via Anthropic Messages API.',
      requiresKey: true,
      serverKeyConfigured: Boolean(process.env.ANTHROPIC_API_KEY),
      defaultModel: PROVIDER_DEFAULTS.anthropic.defaultModel,
      models: PROVIDER_DEFAULTS.anthropic.models,
    },
    {
      id: 'gemini',
      name: 'Google Gemini (BYOK)',
      description: 'Fast multilingual Bay Area persona simulation via Google Gemini API.',
      requiresKey: true,
      serverKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
      defaultModel: PROVIDER_DEFAULTS.gemini.defaultModel,
      models: PROVIDER_DEFAULTS.gemini.models,
    },
  ];
}

export function resolveProviderConfigFromHeaders(
  headers: Record<string, string | string[] | undefined>,
  fallback?: Partial<ProviderConfig>
): ProviderConfig {
  const rawProvider =
    (typeof headers['x-llm-provider'] === 'string' ? headers['x-llm-provider'] : undefined) ??
    fallback?.provider ??
    'offline';

  const provider: ProviderId =
    rawProvider === 'openai' || rawProvider === 'anthropic' || rawProvider === 'gemini'
      ? rawProvider
      : 'offline';

  const model =
    (typeof headers['x-llm-model'] === 'string' && headers['x-llm-model'].trim()
      ? headers['x-llm-model'].trim()
      : undefined) ??
    fallback?.model ??
    PROVIDER_DEFAULTS[provider].defaultModel;

  const headerKey =
    typeof headers['x-llm-api-key'] === 'string' && headers['x-llm-api-key'].trim()
      ? headers['x-llm-api-key'].trim()
      : undefined;

  const envKey =
    provider === 'openai'
      ? process.env.OPENAI_API_KEY
      : provider === 'anthropic'
        ? process.env.ANTHROPIC_API_KEY
        : provider === 'gemini'
          ? process.env.GEMINI_API_KEY
          : undefined;

  return {
    provider,
    model,
    apiKey: headerKey ?? fallback?.apiKey ?? envKey,
  };
}

export function createLiveProvider(config: ProviderConfig): LLMProvider | null {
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
      return new OpenAIAdapter(apiKey, model);
    case 'anthropic':
      return new AnthropicAdapter(apiKey, model);
    case 'gemini':
      return new GeminiAdapter(apiKey, model);
  }
}
