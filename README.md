# llm-envelope

**One structured-output contract across Ollama, OpenAI, and Anthropic.** Hand it any
JSON Schema — the "envelope" — and get a conforming JavaScript object back, from any
provider, through one call.

Every provider enforces structure differently: Anthropic through forced tool use, OpenAI
through Structured Outputs, Ollama through grammar-constrained sampling. `llm-envelope`
hides those three mechanisms behind a single method so your code depends on the *shape you
asked for*, not the provider you happened to use.

- **Zero dependencies.** Native `fetch`, ESM, Node 18+.
- **Bring your own schema.** No opinion about what's in the envelope — it's your JSON Schema.
- **Same call, any provider.** Switch providers by changing one config line.

## Install

```sh
npm install llm-envelope
```

## Quick start

```js
import { createClient } from 'llm-envelope';

const schema = {
  type: 'object',
  required: ['answer', 'sentiment'],
  additionalProperties: false,
  properties: {
    answer: { type: 'string' },
    sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] },
  },
};

const client = createClient({
  provider: 'anthropic',
  apiKey: process.env.ANTHROPIC_API_KEY,
  model: 'claude-sonnet-4-5',
});

const out = await client.complete({
  system: 'You classify user messages.',
  messages: [{ role: 'user', content: 'I love this, it just works!' }],
  schema,
});

console.log(out); // → { answer: '...', sentiment: 'positive' }
```

Switch provider, keep everything else:

```js
createClient({ provider: 'openai', apiKey: process.env.OPENAI_API_KEY, model: 'gpt-5' });
createClient({ provider: 'ollama', model: 'qwen3' }); // local daemon, no API key
```

## API

### `createClient(config)`

| field     | providers        | notes |
|-----------|------------------|-------|
| `provider`| all              | `'anthropic'` \| `'openai'` \| `'ollama'` |
| `model`   | all              | required |
| `apiKey`  | anthropic, openai| required for hosted providers |
| `baseURL` / `host` | all     | override the endpoint (proxy, self-host, `host` for Ollama) |
| `timeout` | all              | ms, default `300000` |
| `maxTokens` | anthropic      | default `4096` |
| `organization` | openai      | optional `OpenAI-Organization` header |
| `strict`  | openai           | default `true` (see schema requirements) |
| `numCtx`  | ollama           | context window, default `16384` |
| `fetch`   | all              | inject a `fetch` implementation (tests, Node <18) |

### `client.complete({ system, messages, schema })`

- `system` — optional system prompt (string).
- `messages` — `[{ role: 'user' | 'assistant', content: string }]`.
- `schema` — your JSON Schema. **Required.**

Returns a plain object matching `schema`. Throws `EnvelopeError` on any failure.

## Schema requirements

- **OpenAI strict mode** (default) requires the schema to set `additionalProperties: false`
  and list every property in `required`. If yours can't, pass `strict: false` to
  `createClient` (or per call) — you trade the hard guarantee for flexibility.
- **Ollama** grammar-constrains against the schema on daemon **0.5+**. Older daemons ignore
  it and fall back to free-form JSON — it degrades safely rather than erroring.
- **Anthropic** passes your schema as the `respond` tool's `input_schema`; the model is
  forced to call it, so the returned object is already schema-shaped.

## Errors

Everything throws a single `EnvelopeError` — bad config, HTTP errors (with status), or a
response that carried no parseable envelope:

```js
import { EnvelopeError } from 'llm-envelope';

try {
  await client.complete({ messages, schema });
} catch (e) {
  if (e instanceof EnvelopeError) { /* handle */ }
}
```

## Provenance

Extracted and generalized from the multi-provider client inside
[mojulo](https://github.com/zombico/mojulo), where the envelope pattern keeps a
self-hosted agent's replies structurally reliable across providers.

## License

[Apache-2.0](./LICENSE)
