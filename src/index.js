import { AnthropicAdapter } from './adapters/anthropic.js';
import { OpenAIAdapter } from './adapters/openai.js';
import { OllamaAdapter } from './adapters/ollama.js';
import { EnvelopeError } from './errors.js';

const ADAPTERS = {
  anthropic: AnthropicAdapter,
  openai: OpenAIAdapter,
  ollama: OllamaAdapter,
};

/**
 * Create a provider client. Give it a provider + model (+ apiKey for the hosted
 * providers); call `.complete({ system, messages, schema })` and get back a
 * plain object matching your JSON Schema — the same contract on every provider.
 *
 *   const client = createClient({ provider: 'anthropic', apiKey, model });
 *   const out = await client.complete({ messages: [{ role: 'user', content: 'hi' }], schema });
 */
export function createClient(config = {}) {
  const Adapter = ADAPTERS[config.provider];
  if (!Adapter) {
    throw new EnvelopeError(
      `Unsupported provider: ${config.provider}. Use one of: ${Object.keys(ADAPTERS).join(', ')}`,
    );
  }
  return new Adapter(config);
}

export { EnvelopeError, AnthropicAdapter, OpenAIAdapter, OllamaAdapter };
