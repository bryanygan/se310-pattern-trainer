export type Domain =
  | 'vehicles' | 'restaurant' | 'smarthome' | 'publishing' | 'maze'
  | 'survey' | 'shopping' | 'documents' | 'weather' | 'coffee';

export const DOMAINS: readonly Domain[] = [
  'vehicles', 'restaurant', 'smarthome', 'publishing', 'maze',
  'survey', 'shopping', 'documents', 'weather', 'coffee',
];

export const DOMAIN_LABELS: Record<Domain, string> = {
  vehicles: 'Vehicles & City',
  restaurant: 'Restaurant',
  smarthome: 'Smart Home',
  publishing: 'Publishing',
  maze: 'Maze Game',
  survey: 'Survey & Test',
  shopping: 'Shopping & Payments',
  documents: 'Document Processing',
  weather: 'Weather Station',
  coffee: 'Coffee Shop',
};
