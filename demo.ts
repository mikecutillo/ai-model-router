/**
 * demo.ts — basic usage example
 * Run: npx ts-node demo.ts
 *
 * Set whichever API keys you have in your environment:
 *   export OPENAI_API_KEY=sk-...
 *   export ANTHROPIC_API_KEY=sk-ant-...
 *   export GEMINI_API_KEY=AIza...
 */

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
    isPrimary: true,
    fallbackPriority: 1,
    displayName: 'GPT-4o',
  },
  {
    id: 'anthropic-claude-sonnet',
    provider: 'anthropic',
    modelName: 'claude-sonnet-4-6',
    apiKeyEnvVar: 'ANTHROPIC_API_KEY',
    isActive: true,
    isPrimary: false,
    fallbackPriority: 2,
    displayName: 'Claude Sonnet',
  },
  {
    id: 'google-gemini-pro',
    provider: 'google',
    modelName: 'gemini-1.5-pro',
    apiKeyEnvVar: 'GEMINI_API_KEY',
    isActive: true,
    isPrimary: false,
    fallbackPriority: 3,
    displayName: 'Gemini 1.5 Pro',
  },
]

async function main() {
  console.log('Sending prompt with automatic fallback...\n')

  const result = await generateWithFallback(
    'Summarize the benefits of multi-provider AI routing in two sentences.',
    'You are a concise technical writer.',
    registry,
    defaultExecutor,
  )

  if (result.ok) {
    console.log(`✅ Success via ${result.provider} (${result.modelId})\n`)
    console.log(result.content)
  } else {
    console.log(`❌ All providers failed: ${result.error}`)
  }

  console.log('\nAttempts:')
  result.attempts.forEach(a => {
    const icon = a.status === 'success' ? '✅' : '❌'
    console.log(`  ${icon} ${a.displayName ?? a.modelName} [${a.provider}]${a.reason ? ` — ${a.reason}` : ''}`)
  })
}

main().catch(console.error)
