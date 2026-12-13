import { logger } from '../logging/logger.js';

export interface SearchJobContext {
  id: string;
  data: { searchId: string };
  attemptsMade: number;
  opts: { attempts: number };
}

export type SearchJobHandler = (job: SearchJobContext) => Promise<void>;

interface QueuedSearchTask {
  searchId: string;
  attemptsMade: number;
}

class InProcessSearchQueue {
  private readonly concurrency = 2;
  private readonly maxAttempts = 2;
  private readonly baseBackoffMs = 1_000;
  private readonly pending: QueuedSearchTask[] = [];
  private readonly active = new Map<string, Promise<void>>();
  private readonly retryTimers = new Map<string, NodeJS.Timeout>();
  private handler: SearchJobHandler | null = null;
  private closing = false;

  public start(handler: SearchJobHandler): void {
    this.closing = false;
    this.handler = handler;
    this.drain();
  }

  public async add(
    _name: string,
    data: { searchId: string },
    _options?: { jobId?: string },
  ): Promise<void> {
    if (this.closing) {
      throw new Error('Search queue is shutting down.');
    }

    const { searchId } = data;
    if (
      this.active.has(searchId) ||
      this.retryTimers.has(searchId) ||
      this.pending.some((item) => item.searchId === searchId)
    ) {
      return;
    }

    this.pending.push({ searchId, attemptsMade: 0 });
    this.drain();
  }

  public cancelPending(searchId: string): boolean {
    const pendingIndex = this.pending.findIndex((item) => item.searchId === searchId);
    if (pendingIndex !== -1) {
      this.pending.splice(pendingIndex, 1);
      return true;
    }

    const timer = this.retryTimers.get(searchId);
    if (timer) {
      clearTimeout(timer);
      this.retryTimers.delete(searchId);
      return true;
    }

    return false;
  }

  public async close(): Promise<void> {
    this.closing = true;
    this.pending.length = 0;

    for (const timer of this.retryTimers.values()) {
      clearTimeout(timer);
    }
    this.retryTimers.clear();

    await Promise.allSettled([...this.active.values()]);
    this.handler = null;
  }

  private drain(): void {
    if (this.closing || !this.handler) return;

    while (this.active.size < this.concurrency && this.pending.length > 0) {
      const next = this.pending.shift();
      if (!next) break;
      this.runTask(next);
    }
  }

  private runTask(task: QueuedSearchTask): void {
    const handler = this.handler;
    if (!handler) return;

    const job: SearchJobContext = {
      id: task.searchId,
      data: { searchId: task.searchId },
      attemptsMade: task.attemptsMade,
      opts: { attempts: this.maxAttempts },
    };

    const execution = handler(job)
      .catch((error: unknown) => {
        const nextAttempt = task.attemptsMade + 1;
        if (!this.closing && nextAttempt < this.maxAttempts) {
          const delayMs = this.baseBackoffMs * 2 ** task.attemptsMade;
          const timer = setTimeout(() => {
            this.retryTimers.delete(task.searchId);
            if (!this.closing) {
              this.pending.push({ searchId: task.searchId, attemptsMade: nextAttempt });
              this.drain();
            }
          }, delayMs);
          timer.unref?.();
          this.retryTimers.set(task.searchId, timer);
          return;
        }
        logger.error({ err: error, searchId: task.searchId }, 'In-process search job exhausted retries');
      })
      .finally(() => {
        this.active.delete(task.searchId);
        this.drain();
      });

    this.active.set(task.searchId, execution);
  }
}

export const searchQueue = new InProcessSearchQueue();

export async function closeQueues(): Promise<void> {
  await searchQueue.close();
}
