import { describe, expect, it } from 'vitest';
import { ArgonPasswordService } from '../src/modules/auth/password.service.js';

describe('ArgonPasswordService', () => {
  it('creates an Argon2id hash and verifies the original password', async () => {
    const passwords = new ArgonPasswordService();
    const hash = await passwords.hash('StrongPassword123');

    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(passwords.verify(hash, 'StrongPassword123')).resolves.toBe(true);
    await expect(passwords.verify(hash, 'WrongPassword123')).resolves.toBe(false);
  });
});
