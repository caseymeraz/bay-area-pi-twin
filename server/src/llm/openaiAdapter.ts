import { extractJSON, type ChatMessage, type LLMProvider } from './types.js';

export class OpenAIAdapter implements LLMProvider {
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
