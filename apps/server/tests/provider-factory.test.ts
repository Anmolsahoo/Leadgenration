import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { createBusinessDataProvider } from '../src/modules/providers/provider.factory.js';

describe('business provider selection', () => {
  it('selects configured business data provider based on environment settings', () => {
    const expected = env.BUSINESS_DATA_PROVIDER === 'google' ? 'GOOGLE' : 'OPENSTREETMAP';
    expect(createBusinessDataProvider().name).toBe(expected);
  });
});
