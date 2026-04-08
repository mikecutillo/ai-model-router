# ai-model-router

**Multi-provider LLM router with automatic waterfall fallback.**

Send a prompt once. If your primary provider fails — rate limit, outage, bad key — the router automatically tries the next one. No retries in your app code, no dead ends.

```
OpenAI GPT-4o  →  Claude Sonnet  →  Gemini 1.5 Pro  →  OpenRouter  →  LM Studio (local)
      ✅ success on first try                or                ✅ success on fallback
```

---

## Why This Exists

Most AI integrations call one provider and crash on failure. In production, providers go down, rate limits hit at bad moments, and model names change without warning. This router treats the failure case as a first-class concern:

- **Automatic cascade** — tries providers in priority order until one succeeds
- **Detailed attempt log** — know exactly which providers were tried and why each failed
- **Configurable** — define your own priority order, which models to use, which to skip
- **Provider-agnostic** — single interface for OpenAI, Anthropic, Google, OpenRouter, Moonshot, and local LM Studio

---

## Supported Providers

| Provider | API Compatibility | Notes |
|----------|------------------|-------|
| OpenAI | OpenAI Chat Completions | GPT-4o, GPT-4, etc. |
| Anthropic | Anthropic Messages API | Claude 3/4 family |
| Google Gemini | OpenAI-compatible endpoint | via `generativelanguage.googleapis.com` |
| OpenRouter | OpenAI-compatible | Access 100+ models via one key |
| Moonshot | OpenAI-compatible | |
| LM Studio | OpenAI-compatible (local) | `http://127.0.0.1:1234/v1` |

---

## Quick Start

```bash
git clone https://github.com/mikecutillo/ai-model-router
cd ai-model-router
npm install
cp .env.example .env   # add your API keys
npx ts-node demo.ts
```

---

## Usage

```typescript
import { generateWithFallback } from './src/model-router'
import { defaultExecutor } from './src/ai-executor'
import type { ModelConfig } from './src/types'

const registry: ModelConfig[] = [
  {
    id: 'openai-gpt-4o',
    provider: 'openai',
    modelName: 'gpt-4o',
    apiKeyEnvVar: 'OPENAI_API_KEY',
    isActive: true,
    isPrimary: true,         // tried first
    fallbackPriority: 1,
  },
  {
    id: 'claude-sonnet',
    provider: 'anthropic',
    modelName: 'claude-sonnet-4-6',
    apiKeyEnvVar: 'ANTHROPIC_API_KEY',
    isActive: true,
    isPrimary: false,
    fallbackPriority: 2,    // tried if OpenAI fails
  },
]

const result = await generateWithFallback(
  'Explain the water cycle in one paragraph.',
  'You are a science educator.',
  registry,
  defaultExecutor,
)

if (result.ok) {
  console.log(`✅ ${result.provider}: ${result.content}`)
} else {
  console.log(`❌ All providers failed: ${result.error}`)
}

// result.attempts — full log of what was tried
// [{ provider: 'openai', status: 'failed', reason: 'http-429' },
//  { provider: 'anthropic', status: 'success' }]
```

---

## Result Shape

```typescript
interface GenerateResult {
  ok: boolean           // true if any provider succeeded
  content: string       // the generated text (or fallback message on failure)
  provider?: string     // which provider succeeded
  modelId?: string      // which model entry succeeded
  attempts: Array<{     // full attempt log
    provider: string
    modelName: string
    status: 'success' | 'failed'
    reason?: string     // 'http-429', 'http-503', error message, etc.
  }>
  error?: string        // 'all-fallbacks-exhausted' | 'no-active-models'
}
```

---

## Project Structure

```
src/
  types.ts          — ModelConfig, GenerateResult, ModelExecutor interfaces
  model-router.ts   — generateWithFallback(), normalizeRegistry()
  ai-executor.ts    — defaultExecutor (routes to correct provider API)
demo.ts             — runnable example
.env.example        — API key template
```

---

## License

MIT
