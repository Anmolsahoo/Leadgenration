import type { SearchStatus } from '@leadsphere/contracts';
import { AppError } from '../../shared/errors/app-error.js';

const transitions: Readonly<Record<SearchStatus, readonly SearchStatus[]>> = {
  QUEUED: ['SEARCHING', 'CANCELLED', 'FAILED'],
  SEARCHING: ['PROCESSING', 'DEDUPLICATING', 'QUEUED', 'PARTIAL', 'FAILED', 'CANCELLED'],
  PROCESSING: ['DEDUPLICATING', 'FILTERING', 'QUEUED', 'PARTIAL', 'FAILED', 'CANCELLED'],
  DEDUPLICATING: ['FILTERING', 'SCORING', 'QUEUED', 'PARTIAL', 'FAILED', 'CANCELLED'],
  FILTERING: ['SCORING', 'QUEUED', 'PARTIAL', 'FAILED', 'CANCELLED'],
  SCORING: ['ENRICHING', 'COMPLETED', 'QUEUED', 'PARTIAL', 'FAILED', 'CANCELLED'],
  ENRICHING: ['COMPLETED', 'QUEUED', 'PARTIAL', 'FAILED', 'CANCELLED'],
  COMPLETED: [],
  PARTIAL: [],
  FAILED: [],
  CANCELLED: [],
};

export function canTransitionSearch(from: SearchStatus, to: SearchStatus): boolean {
  return transitions[from].includes(to);
}

export function assertSearchTransition(from: SearchStatus, to: SearchStatus): void {
  if (!canTransitionSearch(from, to)) {
    throw new AppError(
      409,
      'INVALID_SEARCH_TRANSITION',
      `Search cannot transition from ${from} to ${to}.`,
    );
  }
}
