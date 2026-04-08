export type Provider = 'openai' | 'anthropic' | 'google' | 'openrouter' | 'lmstudio' | 'moonshot' | 'other'

export interface ModelConfig {
  /** Unique identifier for this model entry */
  id: string
  /** AI provider */
  provider: Provider
  /** Exact model name to pass in the API call */
  modelName: string
  /** Environment variable name holding the API key */
  apiKeyEnvVar: string
  /** Whether this model is active / eligible for fallback */
  isActive: boolean
  /** The primary model — tried first */
  isPrimary: boolean
  /** Lower number = higher priority in fallback chain */
  fallbackPriority: number
  /** Human-readable display name */
  displayName?: string
}

export interface GenerateAttempt {
  modelId: string
  provider: string
  modelName: string
  status: 'success' | 'failed'
  reason?: string
}

export interface GenerateResult {
  ok: boolean
  content: string
  modelId?: string
  provider?: string
  attempts: GenerateAttempt[]
  error?: string
}

export type ModelExecutor = (
  entry: ModelConfig,
  payload: { prompt: string; systemContext?: string }
) => Promise<string>
