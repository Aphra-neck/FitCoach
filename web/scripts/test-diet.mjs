import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
await build({stdin:{contents:`export * from './src/engine/diet'; export * from './src/engine/nutrition';export * from './src/engine/backup';`,resolveDir:process.cwd()},outfile:'.tmp/diet-test.mjs',bundle:true,platform:'node',format:'esm'});
const {RECIPES,MENUS,SCENES,createDietState,parseDietState,buildDietDay,buildDietWeek,mealOptions,recipeOptions,shoppingList,computeTargets,encodeBackup,decodeBackup,parseSettings}=await import(pathToFileURL(process.cwd()+'/.tmp/diet-test.mjs'));
const p={tier:'beginner',sex:'male',age:25,height:175,weight:70,activity:1.55,goal:'recomp',days:3,equipment:['dumbbell'],muscles:[],meals:3};
const target=computeTargets(p),date='2026-12-21';
const state=createDietState();
assert.equal(new Set(RECIPES.map(r=>r.id)).size,RECIPES.length);
assert.equal(new Set(MENUS.map(m=>m.id)).size,MENUS.length);
assert.ok(RECIPES.length>=40);
for(const r of RECIPES){
 assert.ok(r.steps.length&&r.ingredients.length&&r.scenes.length&&r.slots.length,r.id);
 assert.ok(r.min>0&&r.max>=r.min&&r.step>0,r.id);
 for(const i of r.ingredients)assert.ok(i.food?.id&&i.grams>0,r.id);
}
for(const m of MENUS)for(const scene of m.scenes){
 const tag=m.kind==='main'?'lunch':m.kind;
 assert.ok(mealOptions(tag,scene,[]).some(candidate=>candidate.id===m.id),`${m.id} ${scene}`);
}

for (const scene of SCENES.map(s=>s.id)) {
 const settings={...state,scene};
 const week=buildDietWeek(p,target,settings,date);
 assert.equal(week.length,7);
 assert.deepEqual(week.map(d=>d.date),['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25','2026-12-26','2026-12-27']);
 assert.ok(new Set(week.map(d=>d.meals.find(m=>m.tag==='lunch').menuId)).size>=5,scene);
 for (const day of week) {
  assert.equal(day.meals.length,4);
  assert.ok(day.meals[1].menuId!==day.meals[2].menuId,scene);
  for (const meal of day.meals) for(const part of meal.parts) {
   assert.ok(part.quantity>=part.recipe.min&&part.quantity<=part.recipe.max);
   assert.ok(Math.abs(part.quantity/part.recipe.step-Math.round(part.quantity/part.recipe.step))<1e-6);
   assert.ok(part.recipe.ingredients.every(i=>Number.isFinite(i.grams)&&i.grams>0));
  }
  assert.equal(day.kcal,day.meals.reduce((s,m)=>s+m.kcal,0));
  assert.equal(day.protein,day.meals.reduce((s,m)=>s+m.protein,0));
  assert.ok(day.kcal>target.kcal*.6&&day.kcal<target.kcal*1.45,`${scene} ${day.kcal}`);
 }
}
const original=buildDietDay(p,target,state,date);
assert.deepEqual(buildDietDay(p,target,state,date),original);
assert.ok(!buildDietDay(p,target,{...state,snack:false},date).meals.some(m=>m.tag==='snack'));
assert.deepEqual(buildDietDay({...p,meals:2},target,state,date).meals.map(m=>m.tag),['lunch','dinner','snack']);
const options=mealOptions('lunch','home',[]);
const key=date+'/lunch';
const changed={...state,overrides:{[key]:{scene:'home',menuId:options.find(m=>m.id!==original.meals[1].menuId).id}}};
const switched=buildDietDay(p,target,changed,date);
assert.notEqual(switched.meals[1].menuId,original.meals[1].menuId);
assert.deepEqual(switched.meals[0],original.meals[0]);
assert.deepEqual(buildDietDay(p,target,changed,'2026-12-22'),buildDietDay(p,target,state,'2026-12-22'));
const base=original.meals[1].parts[0],replacement=recipeOptions(base.recipe.id,'lunch','home',[]).find(r=>r.id!==base.recipe.id);
assert.ok(replacement);
const swap={...state,overrides:{[key]:{menuId:original.meals[1].menuId,swaps:{[base.slot]:replacement.id},portions:{[base.slot]:replacement.min}}}};
assert.equal(buildDietDay(p,target,swap,date).meals[1].parts[0].recipe.id,replacement.id);
assert.equal(buildDietDay(p,target,swap,date).meals[1].parts[0].quantity,replacement.min);
assert.match(buildDietDay(p,target,swap,date).meals[1].title,/自选搭配/);
assert.throws(()=>parseSettings({loadStep:1,diet:{...state,snack:'yes'}}));

for (const avoid of [['milk'],['egg','fish','shellfish'],['pork','wheat','milk','peanut','nut']]) {
 for (const day of buildDietWeek(p,target,{...state,avoid},date)) for (const meal of day.meals) {
  for (const part of meal.parts) assert.ok(part.recipe.avoidTags.every(t=>!avoid.includes(t)));
  for (const m of mealOptions(meal.tag,meal.scene,avoid)) assert.ok(m.dishes.every(id=>RECIPES.find(r=>r.id===id).avoidTags.every(t=>!avoid.includes(t))));
 }
}
const blocked={...state,avoid:['milk','egg','soy','wheat','fish','shellfish','pork','peanut','nut']};
assert.doesNotThrow(()=>buildDietDay(p,target,blocked,date));
const oldChoice={...blocked,overrides:swap.overrides};
for (const meal of buildDietDay(p,target,oldChoice,date).meals) for (const part of meal.parts) assert.ok(part.recipe.avoidTags.every(t=>!blocked.avoid.includes(t)));
const list=shoppingList([original]);assert.ok(list.length>0);
assert.ok(list.every(i=>i.grams>0));assert.equal(new Set(list.map(i=>i.food.id)).size,list.length);
const allOut=buildDietDay(p,target,{...state,scene:'takeout'},date);
assert.equal(shoppingList([allOut]).length,0);
assert.throws(()=>parseDietState({...state,scene:'missing'}));
assert.throws(()=>parseDietState({...state,seed:-1}));
assert.throws(()=>parseDietState({...state,avoid:['bad']}));
assert.throws(()=>parseDietState({...state,overrides:{'2026-02-30/lunch':{}}}));
assert.throws(()=>parseDietState({...state,overrides:{[key]:{portions:{bad:-1}}}}));
assert.deepEqual(parseSettings({loadStep:1}),{loadStep:1});
const data={profile:p,journal:{active:null,history:[]},measurements:{entries:[]},settings:{loadStep:1,diet:swap}};
assert.deepEqual(decodeBackup(encodeBackup(data)).data.settings.diet,swap);
const reduced=buildDietDay(p,target,{...state,overrides:{[key]:{menuId:original.meals[1].menuId,portions:{[base.slot]:base.recipe.min}}}},date);
assert.equal(reduced.meals[1].parts[0].quantity,base.recipe.min);
console.log('Everyday diet templates, weekly variety, swaps, portions, exclusions, shopping and backup checks passed');
