import { describe, expect, it } from 'vitest';
import { assertOwnership } from '../src/shared/authorization/ownership.js';
import { AppError } from '../src/shared/errors/app-error.js';

describe('assertOwnership', () => {
  it('allows owners and hides resources from other users', () => {
    expect(() => assertOwnership('user-1', 'user-1')).not.toThrow();
    try {
      assertOwnership('user-1', 'user-2');
      throw new Error('Expected ownership assertion to fail.');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(AppError);
      if (error instanceof AppError) {
        expect(error.statusCode).toBe(404);
        expect(error.code).toBe('RESOURCE_NOT_FOUND');
      }
    }
  });
});
