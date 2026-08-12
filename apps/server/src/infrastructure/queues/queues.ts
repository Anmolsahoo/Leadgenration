import { ENRICHMENT_QUEUE_NAME, EXPORT_QUEUE_NAME, SEARCH_QUEUE_NAME } from '@leadsphere/config';
import { Queue, QueueEvents } from 'bullmq';
import { env } from '../../config/env.js';

const connection = { url: env.REDIS_URL };

export const searchQueue = new Queue(SEARCH_QUEUE_NAME, {
  connection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: 'exponential', delay: 1_000 },
    removeOnComplete: { age: 86_400, count: 1_000 },
    removeOnFail: { age: 604_800, count: 5_000 },
  },
});

export const enrichmentQueue = new Queue(ENRICHMENT_QUEUE_NAME, { connection });
export const exportQueue = new Queue(EXPORT_QUEUE_NAME, { connection });

export const queueEvents = [
  new QueueEvents(SEARCH_QUEUE_NAME, { connection }),
  new QueueEvents(ENRICHMENT_QUEUE_NAME, { connection }),
  new QueueEvents(EXPORT_QUEUE_NAME, { connection }),
];

export async function closeQueues(): Promise<void> {
  await Promise.all([
    searchQueue.close(),
    enrichmentQueue.close(),
    exportQueue.close(),
    ...queueEvents.map(async (events) => events.close()),
  ]);
}
