import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

async function bundle(entry, name) {
  const outfile = resolve(`.tmp/${name}.mjs`);
  await build({ entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm' });
  return import(pathToFileURL(outfile));
}
const { computeTargets } = await bundle('src/engine/nutrition.ts', 'nutrition-goal');
const { buildPlan } = await bundle('src/engine/program.ts', 'program-goal');
const base = { tier:'beginner', sex:'male', age:20, height:175, weight:70, activity:1.55,
  days:3, equipment:['dumbbell','bench','pullup_bar','bodyweight'], muscles:[], meals:3 };
const recomp = computeTargets({...base, goal:'recomp'});
const gain = computeTargets({...base, goal:'muscle_gain'});
const cut = computeTargets({...base, goal:'fat_loss'});
assert.ok(recomp.kcal < gain.kcal && recomp.kcal > cut.kcal);
assert.equal(recomp.protein, 140);
assert.equal(recomp.fat, 56);
assert.ok(recomp.carb > 0);
const plan = buildPlan({...base, goal:'recomp'});
assert.equal(plan.days.length, 3);
assert.ok(plan.days.flatMap(d=>d.items).every(item=>item.sets > 0));
console.log('Goal checks passed');
