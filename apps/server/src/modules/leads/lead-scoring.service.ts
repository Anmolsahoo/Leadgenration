import type { BusinessResult } from '@leadsphere/contracts';
import { env } from '../../config/env.js';

export interface LeadScoringRules {
  hasPhone: number;
  hasEmail: number;
  noWebsite: number;
  hasAddress: number;
  withinTwoKilometers: number;
  hasOpeningHours: number;
  namedBusiness: number;
  hasContact: number;
}

export const configuredLeadScoringRules: LeadScoringRules = {
  hasPhone: env.LEAD_SCORE_HAS_PHONE,
  hasEmail: env.LEAD_SCORE_HAS_EMAIL,
  noWebsite: env.LEAD_SCORE_NO_WEBSITE,
  hasAddress: env.LEAD_SCORE_HAS_ADDRESS,
  withinTwoKilometers: env.LEAD_SCORE_WITHIN_2KM,
  hasOpeningHours: env.LEAD_SCORE_HAS_OPENING_HOURS,
  namedBusiness: env.LEAD_SCORE_NAMED_BUSINESS,
  hasContact: env.LEAD_SCORE_HAS_CONTACT,
};

export type ScorableBusiness = Omit<BusinessResult, 'leadScore'>;

export function calculateLeadScore(
  business: ScorableBusiness,
  rules: LeadScoringRules = configuredLeadScoringRules,
): number {
  let score = 0;
  if (business.phone) score += rules.hasPhone;
  if (business.email) score += rules.hasEmail;
  if (!business.website) score += rules.noWebsite;
  if (business.address.fullAddress) score += rules.hasAddress;
  if (business.distanceMeters <= 2_000) score += rules.withinTwoKilometers;
  if (business.openingHours) score += rules.hasOpeningHours;
  if (business.name && business.name !== 'Unnamed business') score += rules.namedBusiness;
  if (business.phone || business.email || business.website) score += rules.hasContact;
  return Math.min(100, score);
}

export function classifyLeadScore(score: number): 'HOT' | 'WARM' | 'MEDIUM' | 'LOW' {
  if (score >= 80) return 'HOT';
  if (score >= 60) return 'WARM';
  if (score >= 40) return 'MEDIUM';
  return 'LOW';
}
