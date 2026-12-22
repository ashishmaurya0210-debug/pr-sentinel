const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface RetryOptions {
  attempts?: number;
  delayMs?: number;
  onError?: (error: unknown, attempt: number) => void;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T | undefined> {
  const { attempts = 3, delayMs = 200, onError } = options;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      onError?.(error, attempt);
      if (attempt < attempts) await sleep(delayMs * attempt);
    }
  }
  return undefined;
}
