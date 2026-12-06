import { extractJSON, type ChatMessage, type LLMProvider } from './types.js';

export class GeminiAdapter implements LLMProvider {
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
