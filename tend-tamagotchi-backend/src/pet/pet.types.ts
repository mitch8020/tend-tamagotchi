export const SPECIES = ['blob', 'catblob', 'bunnyblob'] as const;
export type Species = (typeof SPECIES)[number];

export const CARE_ACTIONS = ['feed', 'play', 'clean', 'rest'] as const;
export type CareAction = (typeof CARE_ACTIONS)[number];

export const PET_STAT_NAMES = [
  'hunger',
  'happiness',
  'energy',
  'cleanliness',
] as const;
export type PetStatName = (typeof PET_STAT_NAMES)[number];

export const MOODS = [
  'ecstatic',
  'content',
  'neutral',
  'grumpy',
  'miserable',
] as const;
export type Mood = (typeof MOODS)[number];
