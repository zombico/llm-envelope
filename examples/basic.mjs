// Run: ANTHROPIC_API_KEY=... node examples/basic.mjs
// Swap the provider block to try OpenAI or a local Ollama model — the rest is identical.
import { createClient } from '../src/index.js';

const schema = {
  type: 'object',
  required: ['answer', 'sentiment'],
  additionalProperties: false,
  properties: {
    answer: { type: 'string' },
    sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] },
    tags: { type: 'array', items: { type: 'string' } },
  },
};

const client = createClient({
  provider: 'anthropic',
  apiKey: process.env.ANTHROPIC_API_KEY,
  model: 'claude-sonnet-4-5',
});

// Same call shape for every provider:
//   createClient({ provider: 'openai',  apiKey: process.env.OPENAI_API_KEY, model: 'gpt-5' })
//   createClient({ provider: 'ollama',  model: 'qwen3' })   // local, no key
const out = await client.complete({
  system: 'You classify user messages. Be concise.',
  messages: [{ role: 'user', content: 'I love this thing, it just works!' }],
  schema,
});

console.log(out); // → { answer: '...', sentiment: 'positive', tags: [...] }
