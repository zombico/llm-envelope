import { Adapter } from './base.js';
import { EnvelopeError } from '../errors.js';

/**
 * OpenAI Responses API with Structured Outputs.
 *
 * Reliability mechanism: `text.format = { type: 'json_schema', strict: true }`.
 * The model is constrained to emit JSON matching your envelope. Strict mode
 * requires the schema to set `additionalProperties: false` and mark every
 * property `required` — pass `strict: false` to relax if your schema can't.
 */
export class OpenAIAdapter extends Adapter {
  provider = 'openai';

  constructor(config = {}) {
    super(config);
    if (!config.apiKey) throw new EnvelopeError('OpenAI requires config.apiKey');
    this.apiKey = config.apiKey;
    this.baseURL = config.baseURL ?? 'https://api.openai.com/v1';
    this.organization = config.organization;
    this.schemaName = config.schemaName ?? 'envelope';
    this.strict = config.strict ?? true;
  }

  async complete({ system, messages = [], schema, strict } = {}) {
    if (!schema) throw new EnvelopeError('complete() requires a schema');

    const input = [];
    if (system) input.push({ role: 'system', content: system });
    for (const m of messages) input.push({ role: m.role, content: m.content });

    const body = {
      model: this.model,
      input,
      text: {
        format: {
          type: 'json_schema',
          name: this.schemaName,
          schema,
          strict: strict ?? this.strict,
        },
      },
    };

    const headers = { authorization: `Bearer ${this.apiKey}` };
    if (this.organization) headers['openai-organization'] = this.organization;

    const data = await this._post(`${this.baseURL}/responses`, body, headers);

    // gpt-5 prepends a `reasoning` item before the `message`; scan by type
    // rather than indexing so every model shape works.
    const message = (data.output || []).find((o) => o.type === 'message');
    const part = message?.content?.find(
      (c) => c.type === 'output_text' && typeof c.text === 'string',
    );
    if (!part) throw new EnvelopeError('OpenAI response contained no output_text');
    return this._parse(part.text);
  }
}
