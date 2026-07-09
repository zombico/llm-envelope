import { EnvelopeError } from '../errors.js';

/**
 * Shared plumbing for every provider adapter: config validation, a
 * timeout-guarded POST over native fetch, and JSON parsing with a typed error.
 * Subclasses implement `provider` and `complete()`.
 */
export class Adapter {
  constructor(config = {}) {
    this.model = config.model;
    this.timeout = config.timeout ?? 300000;
    this._fetch = config.fetch ?? globalThis.fetch;
    if (!this._fetch) {
      throw new EnvelopeError('No fetch available. Use Node 18+, or pass config.fetch.');
    }
    if (!this.model) {
      throw new EnvelopeError('config.model is required');
    }
  }

  async _post(url, body, headers = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    let res;
    try {
      res = await this._fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      throw new EnvelopeError(`${this.provider} request failed: ${err.message}`, { cause: err });
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    if (!res.ok) {
      throw new EnvelopeError(`${this.provider} HTTP ${res.status}: ${text.slice(0, 500)}`);
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new EnvelopeError(`${this.provider} returned a non-JSON body`);
    }
  }

  _parse(jsonString) {
    try {
      return JSON.parse(jsonString);
    } catch (err) {
      throw new EnvelopeError(`Failed to parse ${this.provider} envelope JSON: ${err.message}`);
    }
  }

  async complete() {
    throw new EnvelopeError('complete() must be implemented by the adapter');
  }
}
