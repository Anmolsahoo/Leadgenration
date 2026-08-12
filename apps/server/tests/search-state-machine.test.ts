import { describe, expect, it } from 'vitest';
import {
  assertSearchTransition,
  canTransitionSearch,
} from '../src/modules/searches/search-state-machine.js';

describe('search state machine', () => {
  it('allows the normal OSM search lifecycle and controlled recovery', () => {
    expect(canTransitionSearch('QUEUED', 'SEARCHING')).toBe(true);
    expect(canTransitionSearch('SEARCHING', 'DEDUPLICATING')).toBe(true);
    expect(canTransitionSearch('DEDUPLICATING', 'SCORING')).toBe(true);
    expect(canTransitionSearch('SCORING', 'COMPLETED')).toBe(true);
    expect(canTransitionSearch('SEARCHING', 'QUEUED')).toBe(true);
  });

  it('keeps terminal states terminal', () => {
    expect(() => assertSearchTransition('COMPLETED', 'SEARCHING')).toThrowError(
      /cannot transition/i,
    );
    expect(canTransitionSearch('CANCELLED', 'QUEUED')).toBe(false);
    expect(canTransitionSearch('PARTIAL', 'COMPLETED')).toBe(false);
  });
});
