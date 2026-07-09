import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, EnvelopeError } from '../src/index.js';

const schema = {
  type: 'object',
  required: ['answer'],
  additionalProperties: false,
  properties: { answer: { type: 'string' } },
};

// A fetch stub: records the outgoing request into `cap`, returns `response`.
function fakeFetch(response, cap = {}) {
  const fn = async (url, opts) => {
    cap.url = url;
    cap.headers = opts.headers;
    cap.body = JSON.parse(opts.body);
    return { ok: true, status: 200, text: async () => JSON.stringify(response) };
  };
  fn.cap = cap;
  return fn;
}

test('anthropic: forced tool_use, returns tool_use.input', async () => {
  const f = fakeFetch({
    content: [{ type: 'tool_use', name: 'respond', input: { answer: 'hi' } }],
    stop_reason: 'tool_use',
  });
  const client = createClient({ provider: 'anthropic', apiKey: 'k', model: 'claude', fetch: f });
  const out = await client.complete({ system: 'sys', messages: [{ role: 'user', content: 'yo' }], schema });

  assert.deepEqual(out, { answer: 'hi' });
  assert.equal(f.cap.body.tool_choice.name, 'respond');
  assert.deepEqual(f.cap.body.tools[0].input_schema, schema);
  assert.equal(f.cap.headers['x-api-key'], 'k');
  assert.match(f.cap.url, /\/v1\/messages$/);
});

test('openai: json_schema strict format, parses output_text', async () => {
  const f = fakeFetch({
    output: [{ type: 'message', content: [{ type: 'output_text', text: '{"answer":"hi"}' }] }],
  });
  const client = createClient({ provider: 'openai', apiKey: 'k', model: 'gpt', fetch: f });
  const out = await client.complete({ messages: [{ role: 'user', content: 'yo' }], schema });

  assert.deepEqual(out, { answer: 'hi' });
  assert.equal(f.cap.body.text.format.type, 'json_schema');
  assert.equal(f.cap.body.text.format.strict, true);
  assert.deepEqual(f.cap.body.text.format.schema, schema);
});

test('openai: skips a leading reasoning item (gpt-5 shape)', async () => {
  const f = fakeFetch({
    output: [
      { type: 'reasoning', content: [] },
      { type: 'message', content: [{ type: 'output_text', text: '{"answer":"ok"}' }] },
    ],
  });
  const client = createClient({ provider: 'openai', apiKey: 'k', model: 'gpt-5', fetch: f });
  assert.deepEqual(await client.complete({ messages: [], schema }), { answer: 'ok' });
});

test('ollama: format=schema, parses message.content, strips fences', async () => {
  const f = fakeFetch({ message: { content: '```json\n{"answer":"hi"}\n```' } });
  const client = createClient({ provider: 'ollama', model: 'qwen3', fetch: f });
  const out = await client.complete({ messages: [{ role: 'user', content: 'yo' }], schema });

  assert.deepEqual(out, { answer: 'hi' });
  assert.deepEqual(f.cap.body.format, schema);
  assert.equal(f.cap.body.stream, false);
});

test('unknown provider throws EnvelopeError', () => {
  assert.throws(() => createClient({ provider: 'nope', model: 'x' }), EnvelopeError);
});

test('missing schema throws EnvelopeError', async () => {
  const client = createClient({ provider: 'ollama', model: 'q', fetch: fakeFetch({}) });
  await assert.rejects(() => client.complete({ messages: [] }), EnvelopeError);
});

test('missing model throws EnvelopeError', () => {
  assert.throws(() => createClient({ provider: 'anthropic', apiKey: 'k' }), EnvelopeError);
});

test('hosted providers require an apiKey', () => {
  assert.throws(() => createClient({ provider: 'anthropic', model: 'claude' }), EnvelopeError);
  assert.throws(() => createClient({ provider: 'openai', model: 'gpt' }), EnvelopeError);
});

test('HTTP error surfaces as EnvelopeError with status', async () => {
  const f = async () => ({ ok: false, status: 429, text: async () => 'rate limited' });
  const client = createClient({ provider: 'openai', apiKey: 'k', model: 'gpt', fetch: f });
  await assert.rejects(
    () => client.complete({ messages: [], schema }),
    (e) => e instanceof EnvelopeError && /429/.test(e.message),
  );
});
