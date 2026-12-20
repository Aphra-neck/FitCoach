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

const byId = (a: Food, b: Food) => (a.id < b.id ? -1 : 1);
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

function pickRotated(pool: Food[], start: number, exclude: Set<string>): Food | undefined {
  for (let k = 0; k < pool.length; k++) {
    const f = pool[(start + k) % pool.length];
    if (!exclude.has(f.id)) return f;
  }
  return undefined;
}

function maxGrams(f: Food): number {
  if (f.cat === 'carb') return f.max ?? 300;
  return 300;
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

  const usedDay = new Set<string>();

  return plan.map((m, idx) => {
    const kT = t.kcal * m.share;
    const pT = t.protein * m.share;
    const items: MealItem[] = [];
    const usedMeal = new Set<string>();

    if (m.tag === 'breakfast') {
      const fruits = FOODS.filter((f) => f.cat === 'fruit' && f.meal.includes('breakfast')).sort(byId);
      const fruit = pickRotated(fruits, seed + idx, usedDay) ?? fruits[0];
      if (fruit) {
        items.push(mkItem(fruit, 100));
        usedMeal.add(fruit.id);
      }

      // 2 eggs (~100g) baseline, then scale a bit with protein target
      const egg = FOODS.find((f) => f.id === 'egg');
      if (egg) {
        const raw = clamp(((pT * 0.45) / egg.protein) * 100, 50, 150);
        const g = Math.round(raw / 50) * 50;
        items.push(mkItem(egg, g));
        usedMeal.add(egg.id);
      }

      const dairyPool = FOODS.filter(
        (f) => (f.cat === 'dairy' || f.id === 'soy_milk') && f.meal.includes('breakfast'),
      ).sort(byId);
      const dairy = pickRotated(dairyPool, seed + idx + 2, usedMeal) ?? dairyPool[0];
      if (dairy) {
        const fixedP = sum(items).protein;
        const g = round5(clamp(((pT - fixedP) / dairy.protein) * 100, 50, 450));
        items.push(mkItem(dairy, g));
        usedMeal.add(dairy.id);
      }
    } else {
      const vegPool = FOODS.filter((f) => f.cat === 'veg' && f.meal.includes(m.tag)).sort(byId);
      const veg = pickRotated(vegPool, seed + idx + 3, usedMeal) ?? vegPool[0];
      if (veg) {
        items.push(mkItem(veg, 200));
        usedMeal.add(veg.id);
      }

      const protPool = FOODS.filter(
        (f) => f.cat === 'protein' && f.meal.includes(m.tag) && !usedDay.has(f.id),
      ).sort(byId);
      const fallback = FOODS.filter((f) => f.cat === 'protein' && f.meal.includes(m.tag)).sort(byId);
      const prot = pickRotated(protPool.length ? protPool : fallback, seed + idx + 1, usedMeal);
      if (prot) {
        const fixedP = sum(items).protein;
        const g = round5(clamp(((pT - fixedP) / prot.protein) * 100, 40, 300));
        items.push(mkItem(prot, g));
        usedMeal.add(prot.id);
      }
    }

    // staples: up to 2 passes; pick a food whose needed portion fits its max grams
    for (let pass = 0; pass < 2; pass++) {
      const need = kT - sum(items).kcal;
      if (need <= kT * 0.04) break;
      const pool = FOODS.filter(
        (f) => f.cat === 'carb' && f.meal.includes(m.tag) && !usedMeal.has(f.id),
      ).sort(byId);
      if (pool.length === 0) break;
      const start = (seed * 2 + idx * 3 + pass * 5) % pool.length;
      let chosen: Food | undefined;
      let grams = 0;
      for (let k = 0; k < pool.length; k++) {
        const f = pool[(start + k) % pool.length];
        const want = (need / f.kcal) * 100;
        if (want <= maxGrams(f)) {
          chosen = f;
          grams = round5(clamp(want, 15, maxGrams(f)));
          break;
        }
      }
      if (!chosen) {
        const best = pool.reduce((a, b) => (b.kcal * maxGrams(b) > a.kcal * maxGrams(a) ? b : a));
        chosen = best;
        grams = round5(maxGrams(best));
      }
      items.push(mkItem(chosen, grams));
      usedMeal.add(chosen.id);
    }

    usedMeal.forEach((id) => usedDay.add(id));
    const tot = sum(items);
    return { name: m.name, tag: m.tag, items, ...tot };
  });
}
