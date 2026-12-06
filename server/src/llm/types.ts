import type { ProviderId } from '../../../shared/types.js';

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
