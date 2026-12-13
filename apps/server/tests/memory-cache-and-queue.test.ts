import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryCache } from '../src/infrastructure/cache/memory-cache.js';
import { searchQueue } from '../src/infrastructure/queues/queues.js';

describe('MemoryCache', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores values with EX/PX TTL and respects NX locks', async () => {
    vi.useFakeTimers();
    const cache = new MemoryCache(10);

    await expect(cache.set('k1', 'v1', 'EX', 5)).resolves.toBe('OK');
    await expect(cache.get('k1')).resolves.toBe('v1');

    // NX should fail while key is active, then succeed once PX expires
    await expect(cache.set('lock', '1', 'PX', 500, 'NX')).resolves.toBe('OK');
    await expect(cache.set('lock', '2', 'PX', 500, 'NX')).resolves.toBeNull();

    vi.advanceTimersByTime(600);
    await expect(cache.set('lock', '2', 'PX', 500, 'NX')).resolves.toBe('OK');

    vi.advanceTimersByTime(5_000);
    await expect(cache.get('k1')).resolves.toBeNull();
  });

  it('evicts the oldest entry when exceeding maxEntries', async () => {
    const cache = new MemoryCache(2);
    await cache.set('a', '1');
    await cache.set('b', '2');
    await cache.set('c', '3');

    await expect(cache.get('a')).resolves.toBeNull();
    await expect(cache.get('b')).resolves.toBe('2');
    await expect(cache.get('c')).resolves.toBe('3');
  });
});

describe('InProcessSearchQueue', () => {
  afterEach(async () => {
    await searchQueue.close();
  });

  it('processes queued jobs, retries once on failure, and supports cancelling pending jobs', async () => {
    const attempts = new Map<string, number>();

    searchQueue.start(async (job) => {
      const count = (attempts.get(job.data.searchId) ?? 0) + 1;
      attempts.set(job.data.searchId, count);
      if (job.data.searchId === 'retry-job' && count === 1) {
        throw new Error('temporary failure');
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    await searchQueue.add('search-nearby', { searchId: 'job-1' });
    await searchQueue.add('search-nearby', { searchId: 'job-2' });
    await searchQueue.add('search-nearby', { searchId: 'job-3' });
    expect(searchQueue.cancelPending('job-3')).toBe(true);
    await searchQueue.add('search-nearby', { searchId: 'retry-job' });

    await new Promise((resolve) => setTimeout(resolve, 1_300));

    expect(attempts.get('job-1')).toBe(1);
    expect(attempts.get('job-2')).toBe(1);
    expect(attempts.get('job-3')).toBeUndefined();
    expect(attempts.get('retry-job')).toBe(2);
  });
});
