import type { ModelConfig, ModelExecutor, GenerateAttempt, GenerateResult } from './types'

const FALLBACK_MESSAGE = 'All AI providers are currently unavailable. Please try again in a moment.'

/**
 * Normalize a registry: sort by fallbackPriority, re-index priorities,
 * and ensure exactly one isPrimary flag is set.
 */
export function normalizeRegistry(registry: ModelConfig[]): ModelConfig[] {
  const rows = [...registry].sort((a, b) => a.fallbackPriority - b.fallbackPriority)
  const activePrimary = rows.find(r => r.isPrimary && r.isActive)
  return rows.map((row, index) => ({
    ...row,
    fallbackPriority: index + 1,
    isPrimary: activePrimary ? row.id === activePrimary.id : index === 0,
  }))
}

/**
 * Attempt generation with automatic fallback across all active providers.
 *
 * Tries models in priority order (isPrimary first, then by fallbackPriority).
 * On any failure, logs the attempt and moves to the next provider.
 * Returns a detailed result including which providers were tried.
 *
 * @param prompt      The user prompt to send
 * @param system      Optional system context / instructions
 * @param registry    Array of ModelConfig entries to try
 * @param executor    Function that calls the actual provider API
 */
export async function generateWithFallback(
  prompt: string,
  system: string,
  registry: ModelConfig[],
  executor: ModelExecutor,
): Promise<GenerateResult> {
  const active = normalizeRegistry(registry)
    .filter(m => m.isActive)
    .sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1
      if (b.isPrimary && !a.isPrimary) return 1
      return a.fallbackPriority - b.fallbackPriority
    })

  const attempts: GenerateAttempt[] = []

  if (!active.length) {
    return { ok: false, content: FALLBACK_MESSAGE, attempts, error: 'no-active-models' }
  }

  for (const model of active) {
    try {
      const content = await executor(model, { prompt, systemContext: system })
      attempts.push({ modelId: model.id, provider: model.provider, modelName: model.modelName, status: 'success' })
      return { ok: true, content, modelId: model.id, provider: model.provider, attempts }
    } catch (err) {
      const status = typeof err === 'object' && err && 'status' in err
        ? Number((err as { status?: number }).status)
        : undefined
      const reason = status
        ? `http-${status}`
        : err instanceof Error ? err.message : 'unknown-error'
      attempts.push({ modelId: model.id, provider: model.provider, modelName: model.modelName, status: 'failed', reason })
      console.warn(`[model-router] ${model.displayName ?? model.modelName} failed (${reason}) — trying next provider`)
    }
  }

  return { ok: false, content: FALLBACK_MESSAGE, attempts, error: 'all-fallbacks-exhausted' }
}
