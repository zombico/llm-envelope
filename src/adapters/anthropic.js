import { Adapter } from './base.js';
import { EnvelopeError } from '../errors.js';

/**
 * Anthropic Messages API.
 *
 * Reliability mechanism: forced tool use. The model must call a single
 * `respond` tool whose `input_schema` is your envelope, so a prose-not-JSON
 * reply is structurally impossible — the returned `tool_use.input` is already
 * a schema-shaped object.
 */
export class AnthropicAdapter extends Adapter {
  provider = 'anthropic';

  constructor(config = {}) {
    super(config);
    if (!config.apiKey) throw new EnvelopeError('Anthropic requires config.apiKey');
    this.apiKey = config.apiKey;
    this.baseURL = config.baseURL ?? 'https://api.anthropic.com';
    this.version = config.anthropicVersion ?? '2023-06-01';
    this.maxTokens = config.maxTokens ?? 4096;
  }

  async complete({ system, messages = [], schema, maxTokens } = {}) {
    if (!schema) throw new EnvelopeError('complete() requires a schema');

    const body = {
      model: this.model,
      max_tokens: maxTokens ?? this.maxTokens,
      tools: [{
        name: 'respond',
        description: 'Return your reply as a single structured object matching the schema.',
        input_schema: schema,
      }],
      tool_choice: { type: 'tool', name: 'respond' },
      messages,
    };
    if (system) body.system = system;

    const data = await this._post(`${this.baseURL}/v1/messages`, body, {
      'x-api-key': this.apiKey,
      'anthropic-version': this.version,
    });

    const block = (data.content || []).find(
      (c) => c.type === 'tool_use' && c.name === 'respond',
    );
    if (data.stop_reason === 'max_tokens' && !block) {
      throw new EnvelopeError('Anthropic hit max_tokens before completing the envelope');
    }
    if (!block) {
      throw new EnvelopeError('Anthropic response contained no respond() tool_use block');
    }
    return block.input;
  }
}
