export type Tier = 'beginner' | 'intermediate';
export type Goal = 'muscle_gain' | 'recomp' | 'strength' | 'fat_loss' | 'general';
export type Sex = 'male' | 'female';

export interface Profile {
  tier: Tier;
  sex: Sex;
  age: number;
  height: number;
  weight: number;
  activity: number;
  goal: Goal;
  days: number;
  equipment: string[];
  muscles: string[];
  meals: number;
}

export interface Muscle {
  id: string;
  name_zh: string;
  group: string;
}

export interface Exercise {
  id: string;
  name_zh: string;
  tiers: Tier[];
  primary: string[];
  secondary: string[];
  equipment: string[];
  pattern: string;
  difficulty: number;
  alternatives: string[];
  cues_beginner?: string[];
  cues_intermediate?: string[];
  mistakes: string[];
  source: { ep: string; t: number } | null;
}

export interface TemplateDay {
  name: string;
  slots: string[];
}

export interface Template {
  key: string;
  tier: Tier;
  name: string;
  slotType: 'pattern' | 'muscle';
  days: TemplateDay[];
}

export interface Food {
  id: string;
  name_zh: string;
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
  cat: string;
  state?: string;
  meal: string[];
  max?: number;
}
