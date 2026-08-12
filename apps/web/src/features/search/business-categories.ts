export const CATEGORY_TYPES = {
  'Food & Hospitality': ['restaurant', 'cafe', 'fast_food', 'hotel', 'bakery', 'travel_agency'],
  Healthcare: ['dentist', 'doctor', 'hospital', 'pharmacy', 'clinic', 'veterinary'],
  'Retail & Shopping': [
    'supermarket',
    'jewelry',
    'clothing',
    'electronics',
    'mobile_phone',
    'beauty',
    'salon',
    'furniture',
    'hardware',
    'car_dealer',
  ],
  'Professional Services': [
    'real_estate',
    'accountant',
    'lawyer',
    'insurance',
    'company',
    'coworking',
  ],
  Education: ['school', 'college'],
  Automotive: ['car_repair', 'fuel'],
  'Financial Services': ['bank', 'atm'],
  'Health & Fitness': ['gym'],
} as const;

export const BUSINESS_CATEGORIES = Object.values(CATEGORY_TYPES).flat();

export function formatBusinessType(value: string): string {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
