import type { CompletionRequest, ReviewProvider } from '../engine/types.js';

/** Returns canned replies. For tests and offline demos: no key, no network, no cost. */
export class FakeProvider implements ReviewProvider {
  readonly name = 'fake';
  readonly calls: CompletionRequest[] = [];

  constructor(private readonly reply: string | ((request: CompletionRequest) => string)) {}

  async complete(request: CompletionRequest): Promise<string> {
    this.calls.push(request);
    return typeof this.reply === 'function' ? this.reply(request) : this.reply;
  }
}
