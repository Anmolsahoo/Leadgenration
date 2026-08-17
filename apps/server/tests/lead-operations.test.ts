import { describe, expect, it } from 'vitest';
import {
  leadActivityTypeSchema,
  leadAssignmentStatusSchema,
  leadPrioritySchema,
  leadStageSchema,
  leadStatusSchema,
  leadVisitOutcomeSchema,
} from '@leadsphere/contracts';

describe('Lead Operations contracts and schema validation', () => {
  it('validates lead stages and statuses correctly', () => {
    expect(leadStageSchema.parse('NEW')).toBe('NEW');
    expect(leadStageSchema.parse('QUALIFIED')).toBe('QUALIFIED');
    expect(leadStageSchema.parse('MEETING_SCHEDULED')).toBe('MEETING_SCHEDULED');
    expect(leadStageSchema.parse('PROPOSAL')).toBe('PROPOSAL');
    expect(leadStageSchema.parse('WON')).toBe('WON');
    expect(leadStageSchema.parse('LOST')).toBe('LOST');

    expect(leadStatusSchema.parse('OPEN')).toBe('OPEN');
    expect(leadStatusSchema.parse('ACTIVE')).toBe('ACTIVE');
    expect(leadStatusSchema.parse('FOLLOW_UP')).toBe('FOLLOW_UP');
  });

  it('validates lead assignment statuses and types', () => {
    expect(leadAssignmentStatusSchema.parse('ACTIVE')).toBe('ACTIVE');
    expect(leadAssignmentStatusSchema.parse('REASSIGNED')).toBe('REASSIGNED');
    expect(leadAssignmentStatusSchema.parse('COMPLETED')).toBe('COMPLETED');
  });

  it('validates lead activity types', () => {
    expect(leadActivityTypeSchema.parse('CALL')).toBe('CALL');
    expect(leadActivityTypeSchema.parse('VISIT')).toBe('VISIT');
    expect(leadActivityTypeSchema.parse('EMAIL')).toBe('EMAIL');
    expect(leadActivityTypeSchema.parse('WHATSAPP')).toBe('WHATSAPP');
    expect(leadActivityTypeSchema.parse('MEETING')).toBe('MEETING');
    expect(leadActivityTypeSchema.parse('STAGE_CHANGED')).toBe('STAGE_CHANGED');
    expect(leadActivityTypeSchema.parse('ASSIGNED')).toBe('ASSIGNED');
    expect(leadActivityTypeSchema.parse('REASSIGNED')).toBe('REASSIGNED');
  });

  it('validates field visit outcomes', () => {
    expect(leadVisitOutcomeSchema.parse('SUCCESSFUL')).toBe('SUCCESSFUL');
    expect(leadVisitOutcomeSchema.parse('FOLLOW_UP_REQUIRED')).toBe('FOLLOW_UP_REQUIRED');
    expect(leadVisitOutcomeSchema.parse('PROPOSAL_REQUESTED')).toBe('PROPOSAL_REQUESTED');
    expect(leadVisitOutcomeSchema.parse('CLOSED_WON')).toBe('CLOSED_WON');
  });

  it('validates lead priorities', () => {
    expect(leadPrioritySchema.parse('LOW')).toBe('LOW');
    expect(leadPrioritySchema.parse('MEDIUM')).toBe('MEDIUM');
    expect(leadPrioritySchema.parse('HIGH')).toBe('HIGH');
    expect(leadPrioritySchema.parse('CRITICAL')).toBe('CRITICAL');
  });
});
