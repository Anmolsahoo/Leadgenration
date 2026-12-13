export const CATEGORY_TYPES = {
  'Solar & Energy': [
    'solar_energy_company',
    'solar_panel_installer',
    'solar_panel_dealer',
    'solar_epc_contractor',
    'solar_equipment_supplier',
    'solar_inverter_dealer',
    'rooftop_solar_provider',
    'solar_water_heater_dealer',
    'solar_maintenance_service',
    'renewable_energy_company',
  ],
  'Industrial & Commercial': [
    'factory',
    'warehouse',
    'cold_storage',
    'manufacturing_company',
    'shopping_mall',
    'resort',
    'logistics_company',
  ],
  'Food & Hospitality': ['restaurant', 'cafe', 'fast_food', 'hotel', 'bakery', 'travel_agency'],
  Healthcare: ['dentist', 'doctor', 'hospital', 'pharmacy', 'clinic', 'veterinary'],
  'Retail & Shopping': [
    'clothing_store',
    'footwear_store',
    'electrical_store',
    'hardware_store',
    'supermarket',
    'jewelry',
    'electronics',
    'mobile_phone',
    'beauty',
    'salon',
    'furniture',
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
  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/\bEpc\b/g, 'EPC');
}
