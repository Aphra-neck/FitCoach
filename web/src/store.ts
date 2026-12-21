import {parseProfile} from './engine/backup';
import type { Profile } from './types';

const KEY = 'fc.v1.profile';

export const DEFAULT_PROFILE: Profile = {
  tier: 'beginner',
  sex: 'male',
  age: 20,
  height: 175,
  weight: 70,
  activity: 1.55,
  goal: 'muscle_gain',
  days: 3,
  equipment: ['dumbbell', 'bench', 'pullup_bar', 'bodyweight'],
  muscles: ['chest_mid', 'back_lats', 'shoulder_side', 'legs_quad', 'abs_rectus'],
  meals: 3,
};

export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw) as Partial<Profile>;
    if (obj.tier !== 'beginner' && obj.tier !== 'intermediate') return null;
    return parseProfile({ ...DEFAULT_PROFILE, ...obj });
  } catch {
    return null;
  }
}

export function saveProfile(p: Profile): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(parseProfile(p)));
    return true;
  } catch {
    return false;
  }
}
