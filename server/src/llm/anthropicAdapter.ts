import { extractJSON, type ChatMessage, type LLMProvider } from './types.js';

export class AnthropicAdapter implements LLMProvider {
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

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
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
