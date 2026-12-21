import { EXERCISES, MUSCLES, PATTERN_LABELS, TEMPLATES, muscleName } from '../data';
import type { Exercise, Profile, Template } from '../types';

export interface PlannedExercise {
  exercise: Exercise;
  sets: number;
  reps: string;
  rpe: string;
  rest: number;
}

export interface PlanDay {
  name: string;
  items: PlannedExercise[];
}

export interface Coverage {
  key: string;
  name: string;
  sets: number;
  target: string;
}

export interface PlanResult {
  templateName: string;
  days: PlanDay[];
  coverage: Coverage[];
  warnings: string[];
}

type GoalKey = Profile['goal'];

const RX: Record<GoalKey, { c: [number, string, string]; i: [number, string, string] }> = {
  muscle_gain: { c: [4, '8-12', '7-8'], i: [3, '10-15', '8'] },
  recomp: { c: [4, '8-12', '7-8'], i: [3, '10-15', '8'] },
  strength: { c: [5, '3-6', '8-9'], i: [3, '8-10', '7-8'] },
  fat_loss: { c: [3, '12-15', '7-8'], i: [3, '15-20', '8'] },
  general: { c: [3, '10-12', '7'], i: [2, '12-15', '7'] },
};

function isIsolation(ex: Exercise): boolean {
  return ex.pattern === 'iso' || ex.pattern === 'core';
}

function rx(goal: GoalKey, ex: Exercise) {
  if (ex.id === "plank") return { sets: 3, reps: "20-30 秒", rest: 60, rpe: "自选" };
  const iso = isIsolation(ex);
  const r = iso ? RX[goal].i : RX[goal].c;
  return { sets: r[0], reps: r[1], rpe: r[2], rest: iso ? 75 : 150 };
}

function allowed(ex: Exercise, p: Profile): boolean {
  return ex.tiers.includes(p.tier) && ex.equipment.every((e) => p.equipment.includes(e));
}

function pickForPattern(pattern: string, used: Set<string>, p: Profile): Exercise | undefined {
  const maxDiff = p.tier === 'beginner' ? 2 : 3;
  let pool = EXERCISES.filter(
    (e) => e.pattern === pattern && allowed(e, p) && e.difficulty <= maxDiff && !used.has(e.id),
  );
  if (pool.length === 0) {
    pool = EXERCISES.filter((e) => e.pattern === pattern && allowed(e, p) && !used.has(e.id));
  }
  pool.sort((a, b) => a.difficulty - b.difficulty);
  return pool[0];
}

function pickForMuscle(muscle: string, used: Set<string>, p: Profile): Exercise | undefined {
  const pool = EXERCISES.filter(
    (e) => e.primary.includes(muscle) && allowed(e, p) && !used.has(e.id),
  );
  const byDiff = (a: Exercise, b: Exercise) => a.difficulty - b.difficulty;
  const compounds = pool.filter((e) => !isIsolation(e)).sort(byDiff);
  const iso = pool.filter((e) => isIsolation(e)).sort(byDiff);
  return compounds[0] ?? iso[0];
}

function pickTemplate(p: Profile): Template {
  const tierTemplates = TEMPLATES.filter((t) => t.tier === p.tier);
  if (p.tier === 'beginner') {
    return (
      tierTemplates.find((t) => t.key === (p.days <= 2 ? 'full2' : 'full3')) ?? tierTemplates[0]
    );
  }
  const keyByDays: Record<number, string> = {
    2: 'ul4',
    3: 'ppl3',
    4: 'ul4',
    5: 'ppl_ul5',
    6: 'ppl6',
  };
  return (
    tierTemplates.find((t) => t.key === keyByDays[Math.min(6, Math.max(2, p.days))]) ??
    tierTemplates[0]
  );
}

function buildBeginner(p: Profile, tpl: Template, warnings: string[]): PlanResult {
  const templateName = tpl.name;
  const days: PlanDay[] = [];
  const patternSets: Record<string, number> = {};
  for (let d = 0; d < p.days; d++) {
    const tday = tpl.days[d % tpl.days.length];
    const used = new Set<string>();
    const items: PlannedExercise[] = [];
    for (const slot of tday.slots) {
      const ex = pickForPattern(slot, used, p);
      if (!ex) {
        warnings.push(`没有找到可用的动作（模式：${PATTERN_LABELS[slot] ?? slot}），换个器械条件试试`);
        continue;
      }
      used.add(ex.id);
      const r = rx(p.goal, ex);
      items.push({ exercise: ex, ...r });
      patternSets[ex.pattern] = (patternSets[ex.pattern] ?? 0) + r.sets;
    }
    days.push({ name: p.days > tpl.days.length ? `${tday.name} ${d + 1}` : tday.name, items });
  }
  const coverage: Coverage[] = Object.keys(patternSets)
    .filter((k) => k !== 'iso')
    .map((k) => ({
      key: k,
      name: PATTERN_LABELS[k] ?? k,
      sets: patternSets[k],
      target: '每周 1-2 次',
    }));
  return { templateName, days, coverage, warnings };
}

function buildIntermediate(p: Profile, tpl: Template, warnings: string[]): PlanResult {
  const chosen = p.muscles.length
    ? p.muscles
    : MUSCLES.filter((m) => ['chest_mid', 'back_lats', 'shoulder_side', 'legs_quad'].includes(m.id)).map((m) => m.id);

  const dayCount = Math.min(p.days, tpl.days.length);
  const rawSlots: string[][] = tpl.days.slice(0, dayCount).map((d) => d.slots.filter((m) => chosen.includes(m)));

  // days left empty by the filter get the whole chosen list; then any chosen muscle
  // that still has no slot anywhere is appended to the lightest day
  const daySlots: string[][] = rawSlots.map((s) => (s.length > 0 ? s : [...chosen]));
  const covered = new Set(daySlots.flat());
  const missing = chosen.filter((m) => !covered.has(m));
  for (const m of missing) {
    let minIdx = 0;
    for (let i = 1; i < daySlots.length; i++) {
      if (daySlots[i].length < daySlots[minIdx].length) minIdx = i;
    }
    daySlots[minIdx].push(m);
  }

  const DAY_TARGET_ITEMS = 5;
  const days: PlanDay[] = [];
  for (let i = 0; i < dayCount; i++) {
    const used = new Set<string>();
    const items: PlannedExercise[] = [];
    const push = (ex: Exercise) => {
      used.add(ex.id);
      const r = rx(p.goal, ex);
      items.push({ exercise: ex, ...r });
    };
    for (const muscle of daySlots[i]) {
      const ex = pickForMuscle(muscle, used, p);
      if (ex) push(ex);
    }
    // top up the day: prefer muscles with the fewest exercises, at most 2 per muscle
    const pool = Array.from(new Set(daySlots[i]));
    const countOf = (m: string) => items.filter((it) => it.exercise.primary.includes(m)).length;
    let guard = 0;
    while (items.length < DAY_TARGET_ITEMS && guard < pool.length * 4) {
      guard++;
      const cands = pool.filter((m) => countOf(m) < 2).sort((a, b) => countOf(a) - countOf(b));
      let added = false;
      for (const m of cands) {
        const ex = pickForMuscle(m, used, p);
        if (ex) {
          push(ex);
          added = true;
          break;
        }
      }
      if (!added) break;
    }
    if (items.length === 0) {
      warnings.push(`第 ${i + 1} 天没有可用动作，换个器械条件或去掉该部位`);
    }
    days.push({ name: tpl.days[i].name, items });
  }

  const coverage: Coverage[] = chosen.map((m) => {
    let sets = 0;
    for (const day of days) {
      for (const it of day.items) {
        if (it.exercise.primary.includes(m)) sets += it.sets;
      }
    }
    return { key: m, name: muscleName(m), sets, target: '10-18' };
  });

  return { templateName: `${tpl.name}（${tpl.days.length} 天循环）`, days, coverage, warnings };
}

export function buildPlan(p: Profile): PlanResult {
  const tpl = pickTemplate(p);
  if (!tpl) return { templateName: '', days: [], coverage: [], warnings: ['没有匹配的模板'] };
  const warnings: string[] = [];
  const res = p.tier === 'beginner' ? buildBeginner(p, tpl, warnings) : buildIntermediate(p, tpl, warnings);
  return { ...res, warnings: Array.from(new Set(warnings)) };
}
