/**
 * The single error type this library throws. Every failure — bad config,
 * HTTP error, missing/malformed envelope — surfaces as an EnvelopeError so
 * callers can `catch (e) { if (e instanceof EnvelopeError) ... }` uniformly.
 */
export class EnvelopeError extends Error {
  constructor(message, opts) {
    super(message, opts);
    this.name = 'EnvelopeError';
  }
}
