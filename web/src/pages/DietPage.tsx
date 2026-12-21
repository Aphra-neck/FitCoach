import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChefHat, ChevronRight, Minus, Plus, RefreshCw, ShoppingBasket, Utensils, X } from 'lucide-react';
import { computeTargets } from '../engine/nutrition';
import {
  AVOID_OPTIONS, SCENES, buildDietWeek, createDietState, mealOptions, nutritionOf, recipeOptions, shoppingList,
  type DietState, type DietMeal, type MealChoice, type MealPart, type Scene,
} from '../engine/diet';
import { KEYS, loadSettings, parseSettings } from '../engine/backup';
import { localDay } from '../engine/measurements';
import { useBack } from '../engine/mobile';
import type { Profile } from '../types';
import './diet.css';

const STATE:Record<string,string>={raw:'生重 / 可食部',dry:'干重',cooked:'熟重 / 成品',liquid:'液体'};
const GOAL:Record<string,string>={muscle_gain:'增肌',recomp:'体态重组',fat_loss:'减脂',strength:'力量训练',general:'日常健康'};
const ROLE:Record<string,string>={staple:'主食',protein:'肉蛋鱼豆',vegetable:'蔬菜',fruit:'水果',drink:'奶与豆浆',nuts:'坚果',mixed:'主食与配菜'};
const dateLabel=(date:string)=>`${Number(date.slice(5,7))} 月 ${Number(date.slice(8))} 日`;
const amount=(grams:number)=>Number(grams.toFixed(1));
const weightUnit=(food:{id:string;state?:string})=>food.state==='liquid'&&food.id!=='olive_oil'?'ml':'g';
const nutrientLine=(n:{kcal:number;protein:number})=>`约 ${Math.round(n.kcal/10)*10} kcal · 蛋白 ${Math.round(n.protein)} g`;

type Picker={meal:DietMeal;part?:MealPart};
function ChoiceDialog({picker,avoid,error,onChoose,onClose}:{picker:Picker;error:string;avoid:DietState['avoid'];onChoose:(id:string)=>void;onClose:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [query,setQuery]=useState('');
  const {meal,part}=picker;
  const name=`替换${part?.recipe.name??meal.name}`;
  useEffect(()=>{
    const el=ref.current,focus=document.activeElement as HTMLElement|null;
    el?.showModal();
    return ()=>{el?.close();if(focus?.isConnected)focus.focus();};
  },[]);
  const choices=part
    ?recipeOptions(part.recipe.id,meal.tag,meal.scene,avoid).filter(r=>r.id!==part.recipe.id).map(r=>({id:r.id,name:r.name,hint:`每份 ${r.unit} · ${nutrientLine(nutritionOf(r))}`}))
    :mealOptions(meal.tag,meal.scene,avoid).filter(m=>m.id!==meal.menuId).map(m=>({id:m.id,name:m.name,hint:m.order}));
  const filtered=choices.filter(c=>c.name.includes(query.trim())||c.hint.includes(query.trim()));
  return <dialog className="diet-dialog" ref={ref} aria-label={name} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="diet-dialog-head"><div><span className="diet-eyebrow">{SCENES.find(s=>s.id===meal.scene)?.name}</span><h2>{name}</h2></div><button className="diet-icon" aria-label="关闭选择器" onClick={onClose}><X size={20}/></button></div>
    <label className="diet-search">搜索{part?'菜式':'餐单'}<input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder={part?'输入菜名或食物':'输入菜名、早餐或主食'}/></label>
    <p className="muted small">{part?'同类菜式可替换，其他菜的份数保留。':'选用后只更新这一餐，其他餐次保持原安排。'}已应用食材筛选。</p>
    {error&&<p className="hint" role="alert">{error}</p>}
    <div className="diet-choice-list">{filtered.map(c=><button key={c.id} className="diet-choice" aria-label={`选用 ${c.name}`} onClick={()=>onChoose(c.id)}><span><strong>{c.name}</strong><small>{c.hint}</small></span><ChevronRight size={18}/></button>)}
      {!filtered.length&&<p className="hint">当前没有可选替换。可以换个关键词或用餐场景。</p>}
    </div>
    <button className="btn wide" onClick={onClose}>取消</button>
  </dialog>;
}

interface Props {profile:Profile;onChange:(p:Profile)=>void}
export default function DietPage({profile,onChange}:Props) {
  const targets=useMemo(()=>computeTargets(profile),[profile]);
  const [settings,setSettings]=useState<DietState>(()=>loadSettings().diet??createDietState());
  const [date,setDate]=useState(localDay);
  const [error,setError]=useState('');
  const [picker,setPicker]=useState<Picker|null>(null);
  const [wholeWeek,setWholeWeek]=useState(false);
  const week=useMemo(()=>buildDietWeek(profile,targets,settings,date),[profile,targets,settings,date]);
  const day=week.find(d=>d.date===date)!;
  const shopping=useMemo(()=>shoppingList(wholeWeek?week:[day]),[week,day,wholeWeek]);
  const missing=day.meals.filter(m=>!m.menuId).length;
  useBack(()=>{if(!picker)return false;setPicker(null);return true;},2);
  function save(next:DietState) {
    try {
      const raw=localStorage.getItem(KEYS.settings);
      const current=raw===null?{loadStep:1}:parseSettings(JSON.parse(raw));
      // Keep only choices in the displayed week. This is a plan, with no intake history.
      const dates=new Set(week.map(d=>d.date));
      const diet={...next,overrides:Object.fromEntries(Object.entries(next.overrides).filter(([key])=>dates.has(key.split('/')[0])))};
      const stored=parseSettings({...current,diet});
      localStorage.setItem(KEYS.settings,JSON.stringify(stored));setSettings(stored.diet!);setError('');return true;
    } catch {setError('饮食设置未保存，已保留原选择。请检查存储空间或通过备份工具检查设置数据。');return false;}
  }
  function chooseMeal(meal:DietMeal,choice:MealChoice) {
    return save({...settings,overrides:{...settings.overrides,[date+'/'+meal.tag]:choice}});
  }
  function changePortion(meal:DietMeal,part:MealPart,quantity:number) {
    const current=settings.overrides[date+'/'+meal.tag]??{};
    chooseMeal(meal,{...current,scene:meal.scene,menuId:meal.menuId!,portions:{...Object.fromEntries(meal.parts.map(p=>[p.slot,p.quantity])),[part.slot]:quantity}});
  }
  function choose(id:string) {
    if(!picker)return;
    const {meal,part}=picker;
    if(part) {
      const current=settings.overrides[date+'/'+meal.tag]??{};
      const recipe=recipeOptions(part.recipe.id,meal.tag,meal.scene,settings.avoid).find(r=>r.id===id)!;
      if(chooseMeal(meal,{...current,scene:meal.scene,menuId:meal.menuId!,swaps:{...current.swaps,[part.slot]:id},
        portions:{...Object.fromEntries(meal.parts.map(p=>[p.slot,p.quantity])),[part.slot]:Math.max(recipe.min,Math.min(recipe.max,1))}}))setPicker(null);
    } else if(chooseMeal(meal,{scene:meal.scene,menuId:id}))setPicker(null);
  }
  const coverage=[
    ['主食',day.meals.some(m=>m.parts.some(p=>p.recipe.ingredients.some(i=>i.food.cat==='carb')))],
    ['肉蛋鱼豆',day.meals.some(m=>m.parts.some(p=>p.recipe.ingredients.some(i=>i.food.cat==='protein')))],
    ['蔬菜',day.meals.some(m=>m.parts.some(p=>p.recipe.ingredients.some(i=>i.food.cat==='veg')))],
    ['水果',day.meals.some(m=>m.parts.some(p=>p.recipe.ingredients.some(i=>i.food.cat==='fruit')))],
    ['奶或豆浆',day.meals.some(m=>m.parts.some(p=>p.recipe.ingredients.some(i=>i.food.cat==='dairy'||i.food.id==='soy_milk')))],
  ];
  return <div className="page diet-page">
    <section className="card diet-intro">
      <div className="diet-heading"><span className="diet-eyebrow"><Utensils size={14}/> 好好吃饭，也能练好</span><span className="diet-goal">{GOAL[profile.goal]}</span></div>
      <h1>日常饮食</h1><p className="muted">家常饭、食堂、外卖，都能安排进一周。</p>
      <div className="diet-energy"><div><span>每日热量参考</span><strong>{targets.kcal}<small> kcal</small></strong></div><div><span>蛋白质参考</span><strong>{targets.protein}<small> g</small></strong></div></div>
      <details className="diet-calculation"><summary>查看估算方式与营养目标</summary>
        <p>蛋白 / 脂肪 / 碳水 {targets.protein} / {targets.fat} / {targets.carb} g / 天</p>
        <p className="muted small">基础代谢约 {targets.bmr} kcal · 每日消耗约 {targets.tdee} kcal</p>
        <p className="muted small">蛋白 {targets.proteinPerKg.toFixed(1)} g/kg · 脂肪 {targets.fatPerKg.toFixed(1)} g/kg · 剩余给碳水
          {profile.goal==='recomp'&&' · 体态重组，接近维持热量'}{profile.goal==='muscle_gain'&&' · 增肌 +12% 热量'}{profile.goal==='fat_loss'&&' · 减脂 −18% 热量'}</p>
        <p className="muted small">沿用身体资料与活动量的公式估算，实际需要会有差异。份量采用常见生活单位，安排合计可能低于或高于参考值。测量体重不会自动修改饮食资料。</p>
      </details>
    </section>

    {error&&<p className="card warn" role="alert">{error}</p>}
    <section className="card diet-controls">
      <label>整体用餐场景<select aria-label="整体用餐场景" value={settings.scene} onChange={e=>save({...settings,scene:e.target.value as Scene,overrides:{}})}>{SCENES.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <p className="muted small">{SCENES.find(s=>s.id===settings.scene)?.hint}。每餐还可以单独换场景。更改整体场景或换一周会重置本周自选餐。</p>
      <div className="diet-frequency"><div className="seg" aria-label="正餐数量">{[3,2].map(n=><button className={`seg-btn ${profile.meals===n?'active':''}`} aria-pressed={profile.meals===n} key={n} onClick={()=>onChange({...profile,meals:n})}>{n} 餐</button>)}</div><label className="diet-check"><input type="checkbox" checked={settings.snack} onChange={e=>save({...settings,snack:e.target.checked})}/>安排加餐</label></div>
      <p className="muted small">加餐已计入全天安排，可挪到两餐之间或训练前后，不需要额外再吃一遍。</p>
      <details className="diet-preferences"><summary>饮食偏好与食材筛选</summary>
        <p className="muted small">勾选平时不吃的食材。更改筛选或整体场景后会重新生成本周安排。</p>
        <div className="diet-exclusions">{AVOID_OPTIONS.map(a=><label key={a.id} className={settings.avoid.includes(a.id)?'selected':''}><input type="checkbox" aria-label={'不吃'+a.name} checked={settings.avoid.includes(a.id)} onChange={e=>save({...settings,avoid:e.target.checked?[...settings.avoid,a.id]:settings.avoid.filter(id=>id!==a.id),overrides:{}})}/>{a.name}</label>)}</div>
        <p className="hint">筛选仅覆盖模板列出的原料。包装配料、外食调味料及交叉接触需另行核实，有食物过敏时请直接向商家确认。</p>
      </details>
    </section>

    <div className="diet-week-title"><h2 className="inline"><CalendarDays size={19}/> 这一周怎么吃</h2><button className="text-action" onClick={()=>save({...settings,seed:(settings.seed+1)%1000001,overrides:{}})}><RefreshCw size={15}/>换一周餐单</button></div>
    <div className="diet-days" aria-label="本周日期">{week.map((d,i)=><button key={d.date} aria-label={`周${'一二三四五六日'[i]} ${dateLabel(d.date)}`} aria-pressed={date===d.date} className={date===d.date?'active':''} onClick={()=>setDate(d.date)}><span>{'一二三四五六日'[i]}</span><b>{Number(d.date.slice(8))}</b><i className={d.date===localDay()?'today':''}/></button>)}</div>
    <div className="diet-day-summary" aria-live="polite">
      <div className="row-between"><strong>{dateLabel(date)} · 安排合计</strong><span>约 {Math.round(day.kcal/10)*10} kcal</span></div>
      <p className="muted small">蛋白 {day.protein} g · 碳水 {day.carb} g · 脂肪 {day.fat} g</p>
      <div className="diet-coverage">{coverage.map(([label,has])=><span className={has?'included':''} key={String(label)}>{has?'✓':'○'} {label}</span>)}</div>
      <p className="muted small">{missing?`有 ${missing} 餐尚未安排，合计不完整。`:`与估算参考相差约 ${Math.round(Math.abs(day.kcal-targets.kcal)/10)*10} kcal，可按饥饱和实际包装调整份量。`} 本页保存用餐计划，实际摄入请结合吃下的份量判断。</p>
    </div>

    {day.meals.map(meal=><section className="card everyday-meal" key={meal.tag} role="region" aria-label={meal.name+'安排'} data-meal-key={date+'/'+meal.tag}>
      <div className="diet-meal-head"><div><span className="diet-eyebrow">{meal.name}</span><h3>{meal.title}</h3></div><button className="diet-icon" aria-label={'换'+meal.name} onClick={()=>setPicker({meal})}><RefreshCw size={18}/></button></div>
      <div className="diet-meal-meta"><label className="diet-scene-label"><select aria-label={meal.name+'用餐场景'} value={meal.scene} onChange={e=>chooseMeal(meal,{scene:e.target.value as Scene})}>{SCENES.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label><span className="diet-meal-total">{nutrientLine(meal)}</span></div>
      {!meal.menuId&&<p className="hint">{meal.order}</p>}
      <div>{meal.parts.map(part=><div className="dish-row" key={part.slot}>
        <div className="dish-info"><span className="dish-role">{ROLE[part.recipe.role]}</span><strong>{part.recipe.name}</strong><small>{part.quantity} {part.recipe.unit}</small></div>
        <div className="dish-actions"><button className="diet-swap" aria-label={'替换'+part.recipe.name} onClick={()=>setPicker({meal,part})}>替换</button><div className="dish-stepper"><button aria-label={`减少${meal.name}的${part.recipe.name}份量`} disabled={part.quantity-part.recipe.step<part.recipe.min} onClick={()=>changePortion(meal,part,part.quantity-part.recipe.step)}><Minus size={14}/></button><span>{part.quantity}</span><button aria-label={`增加${meal.name}的${part.recipe.name}份量`} disabled={part.quantity+part.recipe.step>part.recipe.max} onClick={()=>changePortion(meal,part,part.quantity+part.recipe.step)}><Plus size={14}/></button></div></div>
      </div>)}</div>
      {meal.menuId&&<details className="diet-method"><summary><ChefHat size={16}/>{meal.scene==='home'?'做法与原料':meal.scene==='quick'?'简单准备':'点餐参考'}<ChevronRight size={14}/></summary>
        <p className="diet-order">{meal.order}</p>
        {meal.scene==='canteen'&&<p className="muted small">窗口没有同款菜时，用下方“替换”挑同类。先看实际肉、豆腐与蔬菜的量，盛饭后按碗的大小调整份数。</p>}
        {meal.scene==='takeout'&&<p className="muted small">下单前看菜品照片与配料说明，需要时单点青菜或蛋。可给商家备注“少油，酱汁单放，饭菜分装”，收到后再按实际份量调整。</p>}
        {(meal.scene==='canteen'||meal.scene==='takeout')&&<p className="hint">按看得见的主食、肉蛋鱼豆和蔬菜分别选。少油，酱汁单独放。下列原料仅用于配方估算，店家实际配料、用油和份量需另外核实。</p>}
        {meal.parts.map(part=><div className="diet-recipe" key={part.slot}><h4>{part.recipe.name} · 当前 {part.quantity} 份</h4><p className="muted small">{part.recipe.ingredients.map(({food,grams})=>`${food.name_zh} ${amount(grams*part.quantity)} ${weightUnit(food)}（${STATE[food.state??'raw']}）`).join('、')}</p>
          {(meal.scene==='home'||meal.scene==='quick')&&<ol>{part.recipe.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>}
        </div>)}
      </details>}
    </section>)}

    <details className="card diet-week-overview"><summary>一周总览</summary><p className="muted small">点任意一天可继续调整，已选内容保存在本机。</p>{week.map((d,i)=><button className="diet-overview-row" key={d.date} onClick={()=>{setDate(d.date);document.querySelector('.diet-days')?.scrollIntoView({block:'start',behavior:'smooth'});}}><b>周{'一二三四五六日'[i]}</b><span>{d.meals.map(m=>m.title).join(' / ')}</span><ChevronRight size={16}/></button>)}</details>

    <details className="card diet-shopping"><summary><ShoppingBasket size={18}/>采购清单</summary>
      <div className="seg diet-shopping-toggle"><button className={`seg-btn ${!wholeWeek?'active':''}`} onClick={()=>setWholeWeek(false)}>当天采购</button><button className={`seg-btn ${wholeWeek?'active':''}`} onClick={()=>setWholeWeek(true)}>一周采购</button></div>
      <p className="muted small">仅汇总自己做饭与便利速食的原料或成品，外卖和食堂原料不计入采购。总量按当前份量计算，生熟重量分别列出，包装按实际规格购买。奶和豆浆按近似体积显示，具体以包装标签为准。</p>
      {shopping.length?<ul className="diet-shopping-list">{shopping.map(({food,grams})=><li key={food.id}><span>{food.name_zh}<small>{STATE[food.state??'raw']}</small></span><strong>{amount(grams)} {weightUnit(food)}</strong></li>)}</ul>:<p className="hint">当前安排均为外食，无需按菜谱采购原料。可以切换到自己做饭或便利速食。</p>}
      <p className="muted small">清单包含配方中的油，少量盐与香辛料按需准备。鲜肉、奶类及熟食按包装与食品安全要求储存，分批采购。</p>
    </details>

    <details className="card diet-life-guide"><summary>把计划用在真实生活里</summary>
      <h3>食堂与外卖</h3><p>先想好主食，再选肉、鱼、蛋或豆制品，搭配蔬菜。盖饭、汤面也能安排，先看实际配菜，不够时另加一份。点餐备注可以写“少油，酱汁分装”。</p>
      <h3>临时聚餐</h3><p>按平常节奏吃前一餐，聚餐按饥饱选择，下一餐回到日常安排。无需通过挨饿或额外运动补偿一顿饭。</p>
      <h3>训练前后</h3><p>可把已安排的水果、奶或豆浆移到训练前后。刚吃完大餐感到不适时留出消化时间，具体按个人舒适度调整。无需为了凑数字强行加餐。</p>
      <h3>看一段时间的变化</h3><p>把饮食安排与腰围、体重趋势、训练状态一起观察。体态重组时也可以正常吃主食。热量参考与餐单均可调整，单日差异无需补偿。</p>
      <p className="muted small">结构参考中国营养学会《中国居民膳食指南（2022）》中食物多样、合理搭配及在外就餐原则。菜式为应用自拟示例，营养从现有食材库估算，未计算完整微量营养素。</p>
      <a href="https://dg.cnsoc.org/article/04/K7tlcs-UQh67DBC5XY1Jqw.html" target="_blank" rel="noreferrer">食物多样与合理搭配</a><br/><a href="https://dg.cnsoc.org/article/04/jqRp8FyyRYi2YDh3bSnLKw.html" target="_blank" rel="noreferrer">烹饪、选购与外食点餐</a>
    </details>
    <p className="disclaimer">适用于一般健康成年人的用餐安排参考。未成年人、孕哺期、有基础疾病或饮食障碍史的人群，请先咨询医生或注册营养师。外食估算不等于实测摄入量。</p>
    {picker&&<ChoiceDialog picker={picker} error={error} avoid={settings.avoid} onChoose={choose} onClose={()=>setPicker(null)}/>}
  </div>;
}
