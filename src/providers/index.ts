import type { ReviewProvider } from '../engine/types.js';
import { AnthropicProvider } from './anthropic.js';
import { OpenAICompatibleProvider } from './openai-compatible.js';
import { ProviderError } from './http.js';

export { AnthropicProvider } from './anthropic.js';
export { OpenAICompatibleProvider } from './openai-compatible.js';
export { FakeProvider } from './fake.js';
export { ProviderError } from './http.js';

export type ProviderConfig = {
  provider: string;
  apiKey: string;
  model: string;
  baseUrl: string;
  maxTokens: number;
  timeoutMs: number;
};

/** Builds the provider named in config (LLM_PROVIDER). */
export function createProvider(cfg: ProviderConfig): ReviewProvider {
  switch (cfg.provider) {
    case 'anthropic':
      return new AnthropicProvider({
        apiKey: cfg.apiKey,
        ...(cfg.model ? { model: cfg.model } : {}),
        ...(cfg.baseUrl ? { baseUrl: cfg.baseUrl } : {}),
        maxTokens: cfg.maxTokens,
        timeoutMs: cfg.timeoutMs,
      });
    case 'openai-compatible':
      return new OpenAICompatibleProvider({
        apiKey: cfg.apiKey,
        baseUrl: cfg.baseUrl,
        model: cfg.model,
        timeoutMs: cfg.timeoutMs,
      });
    default:
      throw new ProviderError(
        `unknown LLM_PROVIDER "${cfg.provider}" (use anthropic or openai-compatible)`,
      );
  }
}
