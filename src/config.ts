import 'dotenv/config';

// All config comes from environment variables. Secrets never live in code.
function int(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (Number.isNaN(value)) throw new Error(`${name} must be an integer, got "${raw}"`);
  return value;
}

const str = (name: string, fallback = '') => process.env[name]?.trim() || fallback;

export const config = {
  port: int('PORT', 3000),
  nodeEnv: str('NODE_ENV', 'development'),
  llm: {
    provider: str('LLM_PROVIDER', 'anthropic'), // anthropic | openai-compatible
    apiKey: str('LLM_API_KEY'),
    model: str('LLM_MODEL'),
    baseUrl: str('LLM_BASE_URL'), // required for openai-compatible
    maxTokens: int('LLM_MAX_TOKENS', 2000),
    timeoutMs: int('LLM_TIMEOUT_MS', 60_000),
  },
} as const;

export type LlmConfig = typeof config.llm;
