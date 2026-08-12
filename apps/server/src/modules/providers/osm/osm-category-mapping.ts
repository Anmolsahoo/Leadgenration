export interface OsmTagFilter {
  key: string;
  value: string;
  label: string;
}

export const OSM_CATEGORY_MAPPING = {
  restaurant: { key: 'amenity', value: 'restaurant', label: 'Restaurant' },
  cafe: { key: 'amenity', value: 'cafe', label: 'Cafe' },
  fast_food: { key: 'amenity', value: 'fast_food', label: 'Fast food' },
  hotel: { key: 'tourism', value: 'hotel', label: 'Hotel' },
  hospital: { key: 'amenity', value: 'hospital', label: 'Hospital' },
  clinic: { key: 'amenity', value: 'clinic', label: 'Clinic' },
  pharmacy: { key: 'amenity', value: 'pharmacy', label: 'Pharmacy' },
  dentist: { key: 'amenity', value: 'dentist', label: 'Dentist' },
  doctor: { key: 'amenity', value: 'doctors', label: 'Doctor' },
  school: { key: 'amenity', value: 'school', label: 'School' },
  college: { key: 'amenity', value: 'college', label: 'College' },
  bank: { key: 'amenity', value: 'bank', label: 'Bank' },
  atm: { key: 'amenity', value: 'atm', label: 'ATM' },
  fuel: { key: 'amenity', value: 'fuel', label: 'Fuel station' },
  gym: { key: 'leisure', value: 'fitness_centre', label: 'Gym' },
  supermarket: { key: 'shop', value: 'supermarket', label: 'Supermarket' },
  bakery: { key: 'shop', value: 'bakery', label: 'Bakery' },
  clothing: { key: 'shop', value: 'clothes', label: 'Clothing store' },
  electronics: { key: 'shop', value: 'electronics', label: 'Electronics store' },
  mobile_phone: { key: 'shop', value: 'mobile_phone', label: 'Mobile phone store' },
  jewelry: { key: 'shop', value: 'jewelry', label: 'Jewelry store' },
  beauty: { key: 'shop', value: 'beauty', label: 'Beauty store' },
  salon: { key: 'shop', value: 'hairdresser', label: 'Hair salon' },
  furniture: { key: 'shop', value: 'furniture', label: 'Furniture store' },
  hardware: { key: 'shop', value: 'hardware', label: 'Hardware store' },
  car_repair: { key: 'shop', value: 'car_repair', label: 'Car repair' },
  car_dealer: { key: 'shop', value: 'car', label: 'Car dealer' },
  travel_agency: { key: 'shop', value: 'travel_agency', label: 'Travel agency' },
  real_estate: { key: 'office', value: 'estate_agent', label: 'Real estate agency' },
  lawyer: { key: 'office', value: 'lawyer', label: 'Lawyer' },
  accountant: { key: 'office', value: 'accountant', label: 'Accountant' },
  insurance: { key: 'office', value: 'insurance', label: 'Insurance office' },
  company: { key: 'office', value: 'company', label: 'Company' },
  coworking: { key: 'amenity', value: 'coworking_space', label: 'Coworking space' },
  veterinary: { key: 'amenity', value: 'veterinary', label: 'Veterinary clinic' },
  childcare: { key: 'amenity', value: 'childcare', label: 'Childcare' },
  marketplace: { key: 'amenity', value: 'marketplace', label: 'Marketplace' },
} as const satisfies Record<string, OsmTagFilter>;

export type OsmCategory = keyof typeof OSM_CATEGORY_MAPPING;

export function getOsmCategory(category: string): OsmTagFilter | undefined {
  return OSM_CATEGORY_MAPPING[category as OsmCategory];
}

export function getLeadSphereCategory(category: string): string {
  if (['restaurant', 'cafe', 'fast_food', 'hotel', 'bakery', 'travel_agency'].includes(category))
    return 'Food & Hospitality';
  if (['hospital', 'clinic', 'pharmacy', 'dentist', 'doctor', 'veterinary'].includes(category))
    return 'Healthcare';
  if (
    [
      'supermarket',
      'clothing',
      'electronics',
      'mobile_phone',
      'jewelry',
      'beauty',
      'salon',
      'furniture',
      'hardware',
      'car_dealer',
      'marketplace',
    ].includes(category)
  )
    return 'Retail & Shopping';
  if (
    ['lawyer', 'accountant', 'insurance', 'real_estate', 'company', 'coworking'].includes(category)
  )
    return 'Professional Services';
  if (['school', 'college', 'childcare'].includes(category)) return 'Education';
  if (['car_repair', 'fuel'].includes(category)) return 'Automotive';
  if (['bank', 'atm'].includes(category)) return 'Financial Services';
  if (category === 'gym') return 'Health & Fitness';
  return 'Other';
}
