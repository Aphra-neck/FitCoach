import musclesJson from './muscles.json';
import exercisesJson from './exercises.json';
import splitsJson from './splits.json';
import foodsJson from './foods.json';
import rulesJson from './rules.json';
import type { Exercise, Food, Muscle, Template } from '../types';
import type { Rule } from '../engine/pose/core';

export const MUSCLES = musclesJson as Muscle[];
export const EXERCISES = exercisesJson as unknown as Exercise[];
export const TEMPLATES = splitsJson as unknown as Template[];
export const FOODS = foodsJson as unknown as Food[];
export const RULES = rulesJson as unknown as Rule[];

export const muscleName = (id: string): string =>
  MUSCLES.find((m) => m.id === id)?.name_zh ?? id;

export const exerciseName = (id: string): string =>
  EXERCISES.find((e) => e.id === id)?.name_zh ?? id;

export const EQUIPMENT_LABELS: Record<string, string> = {
  barbell: '杠铃',
  dumbbell: '哑铃',
  machine: '器械',
  cable: '绳索',
  bench: '凳子',
  pullup_bar: '单杠',
  bodyweight: '徒手',
  band: '弹力带',
};

export const PATTERN_LABELS: Record<string, string> = {
  squat: '蹲',
  hinge: '髋铰链',
  push_h: '水平推',
  push_v: '垂直推',
  pull_h: '水平拉',
  pull_v: '垂直拉',
  core: '核心',
  iso: '孤立',
};

export const EQUIPMENT_PRESETS: Record<string, string[]> = {
  gym: ['barbell', 'dumbbell', 'machine', 'cable', 'bench', 'pullup_bar', 'bodyweight'],
  home_db: ['dumbbell', 'bench', 'pullup_bar', 'bodyweight'],
  body: ['bodyweight'],
};
