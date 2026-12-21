import { RECIPES, MENUS, SCENES, AVOID_OPTIONS, type Scene, type MealTag, type Avoid, type Recipe, type Menu } from '../data/recipes';
import type { Profile, Food } from '../types';
import type { Targets } from './nutrition';
import { validDate } from './measurements';
export { RECIPES, MENUS, SCENES, AVOID_OPTIONS };
export type { Scene, MealTag, Avoid, Recipe, Menu };
export type Nutrients = {kcal:number;protein:number;carb:number;fat:number};
export interface MealChoice {scene?:Scene;menuId?:string;swaps?:Record<string,string>;portions?:Record<string,number>}
export interface DietState {scene:Scene;seed:number;snack:boolean;avoid:Avoid[];overrides:Record<string,MealChoice>}
export interface MealPart extends Nutrients {slot:string;recipe:Recipe;quantity:number}
export interface DietMeal extends Nutrients {
  tag:MealTag;name:string;scene:Scene;menuId:string|null;title:string;order:string;parts:MealPart[];
}
export interface DietDay extends Nutrients {date:string;meals:DietMeal[]}
const recipes=new Map(RECIPES.map(r=>[r.id,r]));
const menus=new Map(MENUS.map(m=>[m.id,m]));
const sceneIds=new Set(SCENES.map(s=>s.id));
const avoidIds=new Set(AVOID_OPTIONS.map(a=>a.id));
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function createDietState():DietState {return {scene:'home',seed:0,snack:true,avoid:[],overrides:{}};}
export function parseDietState(value:unknown):DietState {
  if(!object(value)||!sceneIds.has(value.scene as Scene)||!Number.isSafeInteger(value.seed)||Number(value.seed)<0||Number(value.seed)>1000000||
    typeof value.snack!=='boolean'||!Array.isArray(value.avoid)||value.avoid.length>AVOID_OPTIONS.length||
    !value.avoid.every(a=>avoidIds.has(a))||new Set(value.avoid).size!==value.avoid.length||!object(value.overrides)||Object.keys(value.overrides).length>200) throw new Error('饮食设置格式无效');
  const overrides:Record<string,MealChoice>={};
  for(const [key,raw] of Object.entries(value.overrides)) {
    const [date,tag,...rest]=key.split('/');
    if(rest.length||!validDate(date)||!['breakfast','lunch','dinner','snack'].includes(tag)||!object(raw)||
      (raw.scene!==undefined&&!sceneIds.has(raw.scene as Scene))||(raw.menuId!==undefined&&!menus.has(String(raw.menuId))))throw new Error('餐单选择格式无效');
    const choice:MealChoice={};
    if(raw.scene!==undefined)choice.scene=raw.scene as Scene;
    if(raw.menuId!==undefined)choice.menuId=raw.menuId as string;
    if(raw.swaps!==undefined){
      if(!object(raw.swaps)||Object.keys(raw.swaps).length>10||!Object.entries(raw.swaps).every(([k,v])=>recipes.has(k)&&typeof v==='string'&&recipes.has(v)))throw new Error('菜式替换格式无效');
      choice.swaps={...raw.swaps} as Record<string,string>;
    }
    if(raw.portions!==undefined){
      if(!object(raw.portions)||Object.keys(raw.portions).length>10||!Object.entries(raw.portions).every(([k,v])=>recipes.has(k)&&typeof v==='number'&&Number.isFinite(v)&&v>=0.5&&v<=3&&Number.isInteger(v*2)))throw new Error('菜式份量格式无效');
      choice.portions={...raw.portions} as Record<string,number>;
    }
    overrides[key]=choice;
  }
  return {scene:value.scene as Scene,seed:value.seed as number,snack:value.snack,avoid:value.avoid as Avoid[],overrides};
}
const zero=():Nutrients=>({kcal:0,protein:0,carb:0,fat:0});
export function nutritionOf(recipe:Recipe,quantity=1):Nutrients {
  const total=zero();
  for(const {food,grams} of recipe.ingredients)for(const key of Object.keys(total) as (keyof Nutrients)[])total[key]+=food[key]*grams*quantity/100;
  return total;
}
function sum(items:Nutrients[],round=false):Nutrients {
  const total=zero();
  for(const item of items)for(const key of Object.keys(total) as (keyof Nutrients)[])total[key]+=item[key];
  if(round)for(const key of Object.keys(total) as (keyof Nutrients)[])total[key]=Math.round(total[key]);
  return total;
}
const allowed=(r:Recipe,avoid:Avoid[])=>r.avoidTags.every(t=>!avoid.includes(t));
export function mealOptions(tag:MealTag,scene:Scene,avoid:Avoid[]):Menu[] {
  return MENUS.filter(m=>m.kind===(tag==='lunch'||tag==='dinner'?'main':tag)&&m.scenes.includes(scene)&&
    m.dishes.every(id=>{const r=recipes.get(id);return !!r&&r.slots.includes(tag)&&r.scenes.includes(scene)&&allowed(r,avoid);}));
}
export function recipeOptions(id:string,tag:MealTag,scene:Scene,avoid:Avoid[]):Recipe[] {
  const recipe=recipes.get(id);
  return recipe?RECIPES.filter(r=>r.role===recipe.role&&r.slots.includes(tag)&&r.scenes.includes(scene)&&allowed(r,avoid)):[];
}
export function weekDates(date:string):string[] {
  if(!validDate(date))throw new Error('日期无效');
  const start=new Date(date+'T12:00:00Z');start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
  return Array.from({length:7},(_,i)=>{const d=new Date(start);d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10);});
}
function quantities(parts:Recipe[],target:Nutrients):number[] {
  const q=parts.map(r=>Math.max(r.min,Math.min(r.max,1)));
  const loss=(quantities:number[])=>{
    const total=sum(parts.map((r,i)=>nutritionOf(r,quantities[i])));
    const relative=(actual:number,want:number)=>(actual-want)/Math.max(1,want);
    return 2.5*relative(total.kcal,target.kcal)**2+relative(total.protein,target.protein)**2+
      0.12*relative(total.fat,target.fat)**2+quantities.reduce((s,n)=>s+(n-1)**2*0.025,0);
  };
  for(let pass=0;pass<4;pass++)for(let i=0;i<parts.length;i++) {
    let best=q[i],score=loss(q);
    for(let n=parts[i].min;n<=parts[i].max;n+=parts[i].step){const candidate=[...q];candidate[i]=n;const next=loss(candidate);if(next<score){best=n;score=next;}}
    q[i]=best;
  }
  return q;
}
export function buildDietDay(p:Profile,t:Targets,state:DietState,date:string):DietDay {
  if(!validDate(date))throw new Error('日期无效');
  const labels:Record<MealTag,string>={breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'加餐'};
  const tags:MealTag[]=p.meals===2?['lunch','dinner']:['breakfast','lunch','dinner'];
  if(state.snack)tags.push('snack');
  const shares:Record<MealTag,number>=p.meals===2?{breakfast:0,lunch:.48,dinner:.52,snack:0}:{breakfast:.27,lunch:.38,dinner:.35,snack:0};
  if(state.snack){for(const tag of tags)shares[tag]*=.88;shares.snack=.12;}
  const ordinal=Math.floor(Date.parse(date+'T12:00:00Z')/86400000);
  const meals=tags.map((tag):DietMeal=>{
    const choice=state.overrides[date+'/'+tag]??{},scene=choice.scene??state.scene;
    const options=mealOptions(tag,scene,state.avoid);
    const gcd=(a:number,b:number):number=>b?gcd(b,a%b):a;
    let stride=2;
    while(options.length>1&&gcd(stride,options.length)!==1)stride++;
    const index=((tag==='lunch'||tag==='dinner'?ordinal*stride+(tag==='dinner'?1:0):ordinal)+state.seed)%Math.max(1,options.length);
    const selected=options.find(m=>m.id===choice.menuId)??options[index];
    if(!selected)return {...zero(),tag,name:labels[tag],scene,menuId:null,title:'当前筛选下没有可用组合',order:'试试其他用餐场景，或调整不吃的食材。不会自动放回已排除的原料。',parts:[]};
    const dishRecipes=selected.dishes.map(id=>{
      const replacement=choice.swaps?.[id];
      return recipeOptions(id,tag,scene,state.avoid).find(r=>r.id===replacement)??recipes.get(id)!;
    });
    const target={kcal:t.kcal*shares[tag],protein:t.protein*shares[tag],carb:t.carb*shares[tag],fat:t.fat*shares[tag]};
    const q=quantities(dishRecipes,target);
    const parts=dishRecipes.map((recipe,i):MealPart=>{
      const given=choice.portions?.[selected.dishes[i]];
      const quantity=given!==undefined&&given>=recipe.min&&given<=recipe.max&&Math.abs(given/recipe.step-Math.round(given/recipe.step))<1e-6?given:q[i];
      return {slot:selected.dishes[i],recipe,quantity,...nutritionOf(recipe,quantity)};
    });
    const swapped = parts.some(part=>part.recipe.id!==part.slot);
    const title = swapped ? '自选搭配 · '+parts[0].recipe.name : selected.name;
    const order = swapped ? '已替换部分菜式。按下方当前原料准备，外购时核实实际配料、份量与调味。' : selected.order;
    return {tag,name:labels[tag],scene,menuId:selected.id,title,order,parts,...sum(parts,true)};
  });
  return {date,meals,...sum(meals)};
}
export function buildDietWeek(p:Profile,t:Targets,state:DietState,date:string):DietDay[] {
  return weekDates(date).map(date=>buildDietDay(p,t,state,date));
}
export function shoppingList(days:DietDay[]):{food:Food;grams:number}[] {
  const map=new Map<string,{food:Food;grams:number}>();
  for(const day of days)for(const meal of day.meals)if(meal.scene==='home'||meal.scene==='quick')for(const part of meal.parts)for(const item of part.recipe.ingredients){
    const prior=map.get(item.food.id);map.set(item.food.id,{food:item.food,grams:(prior?.grams??0)+item.grams*part.quantity});
  }
  return [...map.values()].map(item=>({...item,grams:Math.round(item.grams*10)/10})).sort((a,b)=>a.food.cat.localeCompare(b.food.cat)||a.food.id.localeCompare(b.food.id));
}
