export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

/** POST JSON with a timeout. Error messages include the status and a short body, never the key. */
export async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      throw new ProviderError(
        `${res.status} from ${new URL(url).host}: ${text.slice(0, 300)}`,
        res.status,
      );
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new ProviderError(`non-JSON response from ${new URL(url).host}`);
    }
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ProviderError(`request to ${new URL(url).host} timed out after ${timeoutMs} ms`);
    }
    throw new ProviderError(`request to ${new URL(url).host} failed: ${String(error)}`);
  } finally {
    clearTimeout(timer);
  }
}
