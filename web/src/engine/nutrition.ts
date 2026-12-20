import { FOODS } from '../data';
import type { Food, Profile } from '../types';

export interface Targets {
  bmr: number;
  tdee: number;
  kcal: number;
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
  const protein = Math.round(1.8 * p.weight);
  const fat = Math.round(0.9 * p.weight);
  const carb = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, fat, carb };
}

export interface MealItem {
  food: Food;
  grams: number;
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
}

export interface Meal {
  name: string;
  tag: string;
  items: MealItem[];
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round5 = (v: number) => Math.round(v / 5) * 5;

function mkItem(food: Food, grams: number): MealItem {
  const k = grams / 100;
  return {
    food,
    grams,
    kcal: Math.round(food.kcal * k),
    protein: Math.round(food.protein * k * 10) / 10,
    carb: Math.round(food.carb * k * 10) / 10,
    fat: Math.round(food.fat * k * 10) / 10,
  };
}

function pickFood(cat: string[], mealTag: string, seed: number, offset: number): Food | undefined {
  const pool = FOODS.filter((f) => f.meal.includes(mealTag) && cat.includes(f.cat)).sort((a, b) =>
    a.id < b.id ? -1 : 1,
  );
  if (pool.length === 0) return undefined;
  return pool[Math.abs(seed + offset) % pool.length];
}

function sum(items: MealItem[]) {
  return items.reduce(
    (acc, it) => ({
      kcal: acc.kcal + it.kcal,
      protein: acc.protein + it.protein,
      carb: acc.carb + it.carb,
      fat: acc.fat + it.fat,
    }),
    { kcal: 0, protein: 0, carb: 0, fat: 0 },
  );
}

export function buildMeals(p: Profile, t: Targets, seed: number): Meal[] {
  const plan: { name: string; tag: string; share: number }[] =
    p.meals === 2
      ? [
          { name: '午餐', tag: 'lunch', share: 0.45 },
          { name: '晚餐', tag: 'dinner', share: 0.55 },
        ]
      : [
          { name: '早餐', tag: 'breakfast', share: 0.3 },
          { name: '午餐', tag: 'lunch', share: 0.4 },
          { name: '晚餐', tag: 'dinner', share: 0.3 },
        ];

  return plan.map((m, idx) => {
    const kT = t.kcal * m.share;
    const pT = t.protein * m.share;
    const items: MealItem[] = [];

    if (m.tag === 'breakfast') {
      const fruit = pickFood(['fruit'], 'breakfast', seed, idx);
      if (fruit) items.push(mkItem(fruit, 100));
    } else {
      const veg = pickFood(['veg'], m.tag, seed, idx + 3);
      if (veg) items.push(mkItem(veg, 200));
    }

    const fixed = sum(items);

    const proteinCats = m.tag === 'breakfast' ? ['protein', 'dairy'] : ['protein'];
    const proteinFood = pickFood(proteinCats, m.tag, seed, idx + 1);
    let proteinKcal = 0;
    if (proteinFood && proteinFood.protein > 0) {
      let grams = ((pT - fixed.protein) / proteinFood.protein) * 100;
      grams = round5(clamp(grams, 40, 350));
      const it = mkItem(proteinFood, grams);
      items.push(it);
      proteinKcal = it.kcal;
    }

    const carbFood = pickFood(['carb'], m.tag, seed, idx + 7);
    if (carbFood && carbFood.kcal > 0) {
      let grams = ((kT - fixed.kcal - proteinKcal) / carbFood.kcal) * 100;
      grams = round5(clamp(grams, 15, 450));
      items.push(mkItem(carbFood, grams));
    }

    const tot = sum(items);
    return { name: m.name, tag: m.tag, items, ...tot };
  });
}
