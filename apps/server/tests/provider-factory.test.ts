import { describe, expect, it } from 'vitest';
import { createBusinessDataProvider } from '../src/modules/providers/provider.factory.js';

describe('business provider selection', () => {
  it('selects OpenStreetMap by default without Google credentials', () => {
    expect(createBusinessDataProvider().name).toBe('OPENSTREETMAP');
  });
});
