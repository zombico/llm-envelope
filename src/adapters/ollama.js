import { Adapter } from './base.js';
import { EnvelopeError } from '../errors.js';

/**
 * Ollama /api/chat.
 *
 * Reliability mechanism: the `format` parameter. Ollama 0.5+ compiles your
 * schema to a GBNF grammar via llama.cpp and rejects tokens that would break
 * it, so the model literally cannot emit a non-conforming envelope. Older
 * daemons ignore the schema and behave as `format: 'json'` — it degrades
 * safely to free-form JSON rather than failing.
 *
 * No API key. Defaults to a local daemon on 127.0.0.1:11434.
 */
export class OllamaAdapter extends Adapter {
  provider = 'ollama';

  constructor(config = {}) {
    super(config);
    this.host = config.host ?? config.baseURL ?? 'http://127.0.0.1:11434';
    this.numCtx = config.numCtx ?? 16384;
  }

  async complete({ system, messages = [], schema } = {}) {
    if (!schema) throw new EnvelopeError('complete() requires a schema');

    const msgs = [];
    if (system) msgs.push({ role: 'system', content: system });
    for (const m of messages) msgs.push({ role: m.role, content: m.content });

    const data = await this._post(`${this.host}/api/chat`, {
      model: this.model,
      messages: msgs,
      format: schema,
      stream: false,
      // Suppress hybrid-reasoning scratchpads (e.g. qwen3 <think> blocks) that
      // can leak alongside constrained output on some daemon versions.
      think: false,
      options: { num_ctx: this.numCtx },
    });

    const raw = data.message?.content || '';
    return this._parse(raw.replace(/```json|```/g, '').trim());
  }
}
