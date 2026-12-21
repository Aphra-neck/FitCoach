import { ArrowRight, ChevronRight, Dumbbell, ScanLine, Utensils } from 'lucide-react';
import type { PlanDay } from '../engine/program';
import { nextDay, type Journal } from '../engine/workout';
import { motions } from '../components/Demo';
import { computeTargets } from '../engine/nutrition';
import {WeekSummary} from '../components/TrainingStats';
import type { Profile } from '../types';

interface Props {
  profile:Profile;
  days:PlanDay[];
  journal:Journal;
  begin:(index:number)=>void;
  navigate:(tab:number)=>void;
}
export default function HomePage({profile,days,journal:{active,history},begin,navigate}:Props){
  const index=nextDay(days,history);
  const day=days[index];
  const items=active?.items??day?.items.map(i=>({id:i.exercise.id,name:i.exercise.name_zh,sets:i.sets,target:i.reps}))??[];
  const photo=items.find(i=>motions.has(i.id))?.id;
  const today=new Date();
  const week=new Date(today);week.setHours(0,0,0,0);week.setDate(week.getDate()-(week.getDay()+6)%7);
  const trained=new Set(history.filter(h=>h.ended>=week.getTime()).map(h=>new Date(h.ended).getDay()));
  const targets=computeTargets(profile);
  return <>
    <div className="row-between intro"><h1>今天练什么？</h1><span className="muted">{today.getMonth()+1} 月 {today.getDate()} 日</span></div>
    <div className="week">{'一二三四五六日'.split('').map((s,i)=>{
      const date=new Date(week);date.setDate(date.getDate()+i);
      return <div key={s} className={date.getDay()===today.getDay()?'today':''}><span>{s}</span><b>{date.getDate()}</b>{trained.has(date.getDay())&&<i/>}</div>;
    })}</div>
    <section className="hero">
      {photo&&<img src={`/motion/${photo}.jpg`} alt=""/>}
      <div className="hero-copy">
        <div className="inline kicker"><Dumbbell size={17}/> {active?'训练进行中':'下一次训练'}</div>
        <h2>{active?.name??day?.name??'选择训练部位'}</h2>
        <span>{items.length} 个动作 · {active?`已记 ${active.sets.length}`:`共 ${items.reduce((n,i)=>n+i.sets,0)}`} 组</span>
        <button className="btn primary" onClick={()=>items.length?begin(index):navigate(0)}>{active?'继续训练':day?'开始训练':'设置计划'} <ArrowRight size={18}/></button>
      </div>
    </section>
    <div className="row-between"><h2>训练安排</h2><button className="text-action" onClick={()=>navigate(0)}>全部计划 <ChevronRight size={16}/></button></div>
    <section className="card agenda">
      {items.map((m,i)=><div className="agenda-item" key={i}>
        <span className="num">{String(i+1).padStart(2,'0')}</span><strong>{m.name} {motions.has(m.id)&&<small className="tag">3D</small>}</strong>
        <span className="muted small">{m.sets} × {m.target}</span>
      </div>)}
      {!items.length&&<p>当前条件没有可用动作，请调整资料或训练部位。</p>}
    </section>
    <div className="pair quick">
      <button className="card" onClick={()=>navigate(2)}><ScanLine/><strong>动作分析</strong><span>本机录像回看</span></button>
      <button className="card" onClick={()=>navigate(1)}><Utensils/><strong>饮食目标</strong><span>{targets.kcal} kcal / 天</span></button>
    </div>
    <WeekSummary history={history} compact/>
    <p className="muted small">本周已训练 {trained.size} 天 · 每周目标 {profile.days} 天</p>
  </>;
}
