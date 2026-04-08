import type { ModelConfig, ModelExecutor } from './types'

// ── OpenAI-compatible (OpenAI, Gemini, OpenRouter, Moonshot, LM Studio) ──────

async function callOpenAICompatible(
  entry: ModelConfig,
  payload: { prompt: string; systemContext?: string },
  options?: { baseURL?: string },
): Promise<string> {
  const apiKey = process.env[entry.apiKeyEnvVar]
  if (!apiKey) {
    const err = new Error(`Missing env var: ${entry.apiKeyEnvVar}`) as Error & { status?: number }
    err.status = 503
    throw err
  }

  const baseURL = options?.baseURL ?? 'https://api.openai.com/v1'
  const response = await fetch(`${baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: entry.modelName,
      messages: [
        { role: 'system', content: payload.systemContext ?? 'You are a helpful assistant.' },
        { role: 'user', content: payload.prompt },
      ],
      temperature: 0.4,
      max_tokens: 1400,
    }),
    signal: AbortSignal.timeout(30_000),
  })

  if (!response.ok) {
    const err = new Error(await response.text()) as Error & { status?: number }
    err.status = response.status
    throw err
  }

  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
  return data.choices?.[0]?.message?.content?.trim() ?? ''
}

// ── Anthropic native API ──────────────────────────────────────────────────────

async function callAnthropic(
  entry: ModelConfig,
  payload: { prompt: string; systemContext?: string },
): Promise<string> {
  const apiKey = process.env[entry.apiKeyEnvVar]
  if (!apiKey) {
    const err = new Error(`Missing env var: ${entry.apiKeyEnvVar}`) as Error & { status?: number }
    err.status = 503
    throw err
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: entry.modelName,
      system: payload.systemContext ?? 'You are a helpful assistant.',
      max_tokens: 1400,
      messages: [{ role: 'user', content: payload.prompt }],
    }),
    signal: AbortSignal.timeout(30_000),
  })

  if (!response.ok) {
    const err = new Error(await response.text()) as Error & { status?: number }
    err.status = response.status
    throw err
  }

  const data = await response.json() as { content?: Array<{ type?: string; text?: string }> }
  return data.content?.find(b => b.type === 'text')?.text?.trim() ?? ''
}

// ── Unified executor ──────────────────────────────────────────────────────────

/**
 * Routes a generation request to the correct provider API based on entry.provider.
 * Drop this in as the `executor` argument to `generateWithFallback`.
 */
export const defaultExecutor: ModelExecutor = async (entry, payload) => {
  switch (entry.provider) {
    case 'openai':
      return callOpenAICompatible(entry, payload)
    case 'anthropic':
      return callAnthropic(entry, payload)
    case 'google':
      return callOpenAICompatible(entry, payload, {
        baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai',
      })
    case 'openrouter':
      return callOpenAICompatible(entry, payload, { baseURL: 'https://openrouter.ai/api/v1' })
    case 'moonshot':
      return callOpenAICompatible(entry, payload, { baseURL: 'https://api.moonshot.ai/v1' })
    case 'lmstudio':
      return callOpenAICompatible(entry, payload, { baseURL: 'http://127.0.0.1:1234/v1' })
    default: {
      const err = new Error(`Provider "${entry.provider}" is not supported`) as Error & { status?: number }
      err.status = 503
      throw err
    }
  }
}
