import type { Profile } from '../types';

export interface Targets {
  bmr: number;
  tdee: number;
  kcal: number;
  proteinPerKg: number;
  fatPerKg: number;
  protein: number;
  fat: number;
  carb: number;
}

export function computeTargets(p: Profile): Targets {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  const tdee = bmr * p.activity;
  let kcal = tdee;
  if (p.goal === 'muscle_gain') kcal = tdee * 1.12;
  if (p.goal === 'fat_loss') kcal = Math.max(tdee * 0.82, bmr * 1.1);
  kcal = Math.round(kcal / 10) * 10;
  const proteinPerKg = p.goal === 'recomp' ? 2 : 1.8;
  const fatPerKg = p.goal === 'recomp' ? 0.8 : 0.9;
  const protein = Math.round(proteinPerKg * p.weight);
  const fat = Math.round(fatPerKg * p.weight);
  const carb = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, proteinPerKg, fatPerKg, protein, fat, carb };
}
