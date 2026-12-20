import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));

const muscles = read('muscles.json');
const exercises = read('exercises.json');
const templates = read('splits.json');
const foods = read('foods.json');

const errors = [];
const muscleIds = new Set(muscles.map((m) => m.id));
const exIds = new Set(exercises.map((e) => e.id));

if (muscles.length < 17) errors.push(`muscles: ${muscles.length} < 17`);
if (exercises.length < 40) errors.push(`exercises: ${exercises.length} < 40`);
if (foods.length < 45) errors.push(`foods: ${foods.length} < 45`);
if (templates.length < 6) errors.push(`templates: ${templates.length} < 6`);

const begCount = exercises.filter((e) => e.tiers.includes('beginner')).length;
const intCount = exercises.filter((e) => e.tiers.includes('intermediate')).length;
if (begCount < 15) errors.push(`beginner exercises: ${begCount} < 15`);
if (intCount < 25) errors.push(`intermediate exercises: ${intCount} < 25`);

const PATTERNS = ['squat', 'hinge', 'push_h', 'push_v', 'pull_h', 'pull_v', 'core', 'iso'];
const EQUIP = ['barbell', 'dumbbell', 'machine', 'cable', 'bench', 'pullup_bar', 'bodyweight', 'band'];
const seen = new Set();
for (const e of exercises) {
  if (seen.has(e.id)) errors.push(`dup exercise id: ${e.id}`);
  seen.add(e.id);
  for (const m of [...e.primary, ...e.secondary]) {
    if (!muscleIds.has(m)) errors.push(`${e.id}: unknown muscle ${m}`);
  }
  if (!PATTERNS.includes(e.pattern)) errors.push(`${e.id}: unknown pattern ${e.pattern}`);
  for (const q of e.equipment) if (!EQUIP.includes(q)) errors.push(`${e.id}: unknown equipment ${q}`);
  for (const a of e.alternatives) if (!exIds.has(a)) errors.push(`${e.id}: unknown alternative ${a}`);
  if (!e.tiers.length) errors.push(`${e.id}: no tier`);
}

for (const t of templates) {
  for (const d of t.days) {
    for (const s of d.slots) {
      if (t.slotType === 'muscle' && !muscleIds.has(s)) errors.push(`template ${t.key}: unknown muscle ${s}`);
      if (t.slotType === 'pattern' && !PATTERNS.includes(s)) errors.push(`template ${t.key}: unknown pattern ${s}`);
    }
  }
}

const CATS = ['protein', 'carb', 'veg', 'fruit', 'dairy', 'fat'];
const MEALS = ['breakfast', 'lunch', 'dinner'];
const fseen = new Set();
for (const f of foods) {
  if (fseen.has(f.id)) errors.push(`dup food id: ${f.id}`);
  fseen.add(f.id);
  if (!CATS.includes(f.cat)) errors.push(`${f.id}: unknown cat ${f.cat}`);
  for (const m of f.meal) if (!MEALS.includes(m)) errors.push(`${f.id}: unknown meal ${m}`);
  if (f.protein * 4 + f.carb * 4 + f.fat * 9 > f.kcal * 1.25 + 30) errors.push(`${f.id}: macro/kcal mismatch`);
}

const rules = read('rules.json');
const SIGNALS = ['knee', 'elbow', 'hip', 'arm_down'];
const CHECK_CODES = ['rom', 'tempo', 'trunk', 'symmetry', 'swing'];
if (rules.length < 4) errors.push(`rules: ${rules.length} < 4`);
for (const r of rules) {
  if (!exIds.has(r.exercise)) errors.push(`rule: unknown exercise ${r.exercise}`);
  if (!SIGNALS.includes(r.signal)) errors.push(`rule ${r.exercise}: unknown signal ${r.signal}`);
  for (const c of r.checks) {
    if (!CHECK_CODES.includes(c.code)) errors.push(`rule ${r.exercise}: unknown check ${c.code}`);
  }
}

console.log(`muscles: ${muscles.length}`);
console.log(`exercises: ${exercises.length} (beginner ${begCount}, intermediate ${intCount})`);
console.log(`templates: ${templates.length}`);
console.log(`foods: ${foods.length}`);
console.log(`rules: ${rules.length}`);

if (errors.length) {
  console.error('\nERRORS:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('data OK');
