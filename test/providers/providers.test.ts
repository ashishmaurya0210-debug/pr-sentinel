import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AnthropicProvider,
  createProvider,
  OpenAICompatibleProvider,
  ProviderError,
} from '../../src/providers/index.js';

const request = { system: 'sys', user: 'usr' };

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('AnthropicProvider (network mocked)', () => {
  it('posts to /v1/messages with the right headers and returns the text', async () => {
    const fetchMock = mockFetch(200, {
      content: [{ type: 'text', text: '{"findings":[]}' }],
      stop_reason: 'end_turn',
    });
    const p = new AnthropicProvider({ apiKey: 'test-key' });
    expect(await p.complete(request)).toBe('{"findings":[]}');

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    const headers = init.headers as Record<string, string>;
    expect(headers['x-api-key']).toBe('test-key');
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(JSON.parse(init.body as string)).toMatchObject({
      model: 'claude-haiku-5-5',
      system: 'sys',
      messages: [{ role: 'user', content: 'usr' }],
    });
  });

  it('reports HTTP errors with status but without the key', async () => {
    mockFetch(401, { error: { message: 'invalid x-api-key' } });
    const p = new AnthropicProvider({ apiKey: 'secret-123' });
    const error = await p.complete(request).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).status).toBe(401);
    expect((error as Error).message).not.toContain('secret-123');
  });

  it('refuses to start without a key', () => {
    expect(() => new AnthropicProvider({ apiKey: '' })).toThrow('LLM_API_KEY is not set');
  });
});

describe('OpenAICompatibleProvider (network mocked)', () => {
  it('posts to {baseUrl}/chat/completions with a bearer token', async () => {
    const fetchMock = mockFetch(200, { choices: [{ message: { content: '{"findings":[]}' } }] });
    const p = new OpenAICompatibleProvider({
      apiKey: 'k',
      baseUrl: 'https://api.groq.com/openai/v1/',
      model: 'm',
    });
    expect(await p.complete(request)).toBe('{"findings":[]}');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer k');
    expect(JSON.parse(init.body as string).messages).toEqual([
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'usr' },
    ]);
  });
});

describe('createProvider', () => {
  const base = { apiKey: 'k', model: '', baseUrl: '', maxTokens: 100, timeoutMs: 1000 };

  it('builds the provider named in config', () => {
    expect(createProvider({ ...base, provider: 'anthropic' }).name).toBe(
      'anthropic:claude-haiku-5-5',
    );
    expect(
      createProvider({
        ...base,
        provider: 'openai-compatible',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-x',
      }).name,
    ).toBe('api.openai.com:gpt-x');
  });

  it('explains missing settings', () => {
    expect(() => createProvider({ ...base, provider: 'openai-compatible' })).toThrow(
      'LLM_BASE_URL is required',
    );
    expect(() => createProvider({ ...base, provider: 'nope' })).toThrow('unknown LLM_PROVIDER');
  });
});
