import type { CompletionRequest, ReviewProvider } from '../engine/types.js';
import { postJson, ProviderError } from './http.js';

export type AnthropicOptions = {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  maxTokens?: number;
  timeoutMs?: number;
};

export const ANTHROPIC_DEFAULT_MODEL = 'claude-haiku-5-5';

/** Claude via the Messages API (POST /v1/messages). */
export class AnthropicProvider implements ReviewProvider {
  readonly name: string;
  private readonly opts: Required<AnthropicOptions>;

  constructor(options: AnthropicOptions) {
    if (!options.apiKey) throw new ProviderError('LLM_API_KEY is not set');
    this.opts = {
      model: ANTHROPIC_DEFAULT_MODEL,
      baseUrl: 'https://api.anthropic.com',
      maxTokens: 2000,
      timeoutMs: 60_000,
      ...options,
    };
    this.name = `anthropic:${this.opts.model}`;
  }

  async complete({ system, user }: CompletionRequest): Promise<string> {
    const data = (await postJson(
      `${this.opts.baseUrl.replace(/\/$/, '')}/v1/messages`,
      { 'x-api-key': this.opts.apiKey, 'anthropic-version': '2023-06-01' },
      {
        model: this.opts.model,
        max_tokens: this.opts.maxTokens,
        system,
        messages: [{ role: 'user', content: user }],
      },
      this.opts.timeoutMs,
    )) as { content?: { type: string; text?: string }[]; stop_reason?: string };

    const text = (data.content ?? [])
      .filter((block) => block.type === 'text')
      .map((block) => block.text ?? '')
      .join('');
    if (text === '')
      throw new ProviderError(`empty reply (stop_reason: ${data.stop_reason ?? 'unknown'})`);
    return text;
  }
}
