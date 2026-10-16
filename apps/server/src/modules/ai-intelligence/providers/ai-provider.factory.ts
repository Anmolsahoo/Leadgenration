import { env } from '../../../config/env.js';
import { logger } from '../../../infrastructure/logging/logger.js';
import type { AiProvider } from './ai-provider.interface.js';
import { GeminiAiProvider } from './gemini-ai.provider.js';
import { MockAiProvider } from './mock-ai.provider.js';
import { OpenAiProvider } from './openai-ai.provider.js';

export function createAiProvider(overrideType?: 'gemini' | 'openai' | 'mock'): AiProvider {
  const providerType = overrideType || (process.env.AI_PROVIDER as any) || env.AI_PROVIDER;
  const enableFallback = env.AI_ENABLE_MOCK_FALLBACK;

  if (providerType === 'gemini') {
    const key = env.GEMINI_API_KEY || env.AI_API_KEY;
    if (key) {
      logger.info({ model: env.AI_MODEL }, 'Using GeminiAiProvider for AI Business Intelligence');
      return new GeminiAiProvider(key, env.AI_MODEL, enableFallback);
    }
    if (enableFallback) {
      logger.warn('GEMINI_API_KEY is not configured; using MockAiProvider fallback');
      return new MockAiProvider();
    }
    throw new Error('GEMINI_API_KEY is required when AI_PROVIDER is set to "gemini"');
  }

  if (providerType === 'openai') {
    const key = env.OPENAI_API_KEY || env.AI_API_KEY;
    if (key) {
      logger.info({ model: env.AI_MODEL }, 'Using OpenAiProvider for AI Business Intelligence');
      return new OpenAiProvider(key, env.AI_MODEL, enableFallback);
    }
    if (enableFallback) {
      logger.warn('OPENAI_API_KEY is not configured; using MockAiProvider fallback');
      return new MockAiProvider();
    }
    throw new Error('OPENAI_API_KEY is required when AI_PROVIDER is set to "openai"');
  }

  logger.info('Using MockAiProvider for AI Business Intelligence (zero-cost deterministic mode)');
  return new MockAiProvider();
}
