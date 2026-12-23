import type { CompletionRequest, ReviewProvider } from '../engine/types.js';
import { postJson, ProviderError } from './http.js';

export type OpenAICompatibleOptions = {
  apiKey: string;
  baseUrl: string; // e.g. https://api.openai.com/v1
  model: string;
  timeoutMs?: number;
};

/** Any API that speaks OpenAI's POST /chat/completions (OpenAI, Groq, Gemini's compatible endpoint, ...). */
export class OpenAICompatibleProvider implements ReviewProvider {
  readonly name: string;
  private readonly opts: Required<OpenAICompatibleOptions>;

  constructor(options: OpenAICompatibleOptions) {
    if (!options.apiKey) throw new ProviderError('LLM_API_KEY is not set');
    if (!options.baseUrl) throw new ProviderError('LLM_BASE_URL is required for openai-compatible');
    if (!options.model) throw new ProviderError('LLM_MODEL is required for openai-compatible');
    this.opts = { timeoutMs: 60_000, ...options };
    this.name = `${new URL(this.opts.baseUrl).host}:${this.opts.model}`;
  }

  async complete({ system, user }: CompletionRequest): Promise<string> {
    const data = (await postJson(
      `${this.opts.baseUrl.replace(/\/$/, '')}/chat/completions`,
      { authorization: `Bearer ${this.opts.apiKey}` },
      {
        model: this.opts.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      },
      this.opts.timeoutMs,
    )) as { choices?: { message?: { content?: string | null } }[] };

    const text = data.choices?.[0]?.message?.content ?? '';
    if (text === '') throw new ProviderError('empty reply');
    return text;
  }
}
