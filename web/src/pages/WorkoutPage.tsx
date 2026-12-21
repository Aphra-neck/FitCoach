import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Timer, Undo2 } from 'lucide-react';
import { Guide } from '../components/Demo';
import { logSet, remaining, undo, validSet, type RecordDay, type Workout } from '../engine/workout';
import { latestSets, suggestLoad } from '../engine/progress';
import { loadSettings } from '../engine/backup';
import type { Tier } from '../types';

export const clock = (seconds:number) => `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;

export function Summary({w}:{w:Workout}) {
  return <>{w.items.map((item,i)=>{
    const entries=w.sets.filter(s=>s.index===i);
    return entries.length>0 && <div className="set-line" key={i}>
      <strong>{item.name}</strong>
      <div className="muted">{entries.map(s=>`${s.kg?`${s.kg} kg × `:''}${s.count} ${item.unit}${s.rir!==undefined?` · RIR ${s.rir}`:''}${s.pain?' · 疼痛':''}`).join('  /  ')}</div>
    </div>;
  })}</>;
}

interface Props {
  w: Workout;
  tier: Tier;
  history: RecordDay[];
  update:(w:Workout)=>void;
  end:()=>void;
  back:()=>void;
  analyze:(id:string)=>void;
}

export default function WorkoutPage({w,tier,history,update,end,back,analyze}:Props) {
  const [now,setNow]=useState(Date.now);
  const [confirm,setConfirm]=useState(false);
  useEffect(()=>{
    const tick=()=>setNow(Date.now());
    const timer=setInterval(tick,500);
    document.addEventListener('visibilitychange',tick);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
  },[]);
  useEffect(()=>{window.scrollTo(0,0)},[w.index]);
  const rest=remaining(w,now);
  const item=w.items[w.index];
  const completed=w.sets.filter(s=>s.index===w.index);
  const prior=item?latestSets(item,history):[];
  const last=prior[completed.length]??prior[prior.length-1];
  const recent=completed[completed.length-1]??last;
  const [rir,setRir]=useState('');
  const [pain,setPain]=useState(false);
  const painRecorded = completed.some(set => set.pain);
  const suggestion = painRecorded
    ? {action:'stop' as const, reason:'本次训练已记录疼痛，请停止这个动作，先评估原因。'}
    : item && !pain ? suggestLoad(item,history,loadSettings().loadStep) : null;
  const [kg,setKg]=useState('');
  const [count,setCount]=useState('');
  useEffect(()=>{
    setRir('');setPain(false);
    setKg(String(recent?.kg??0)); setCount(String(recent?.count??(parseInt(item?.target||'0')||'')));
  },[w.index,completed.length]);
  const ok=kg.trim()!=='' && validSet(Number(kg), Number(count));
  const undoLast=()=>{setConfirm(false);update(undo(w))};
  return <section className="session">
    <div className="row-between">
      <button className="text-action" onClick={back}><ArrowLeft size={18}/> 暂离</button>
      <strong>{w.name} · {clock(Math.max(0,Math.floor((now-w.started)/1000)))}</strong>
      <button className="text-action" onClick={()=>setConfirm(true)}>结束</button>
    </div>
    {confirm || !item ? <div className="card recap">
      <h2>{!item?'已完成全部动作':w.sets.length?'提前结束训练？':'退出本次训练？'}</h2>
      <p>已记录 {w.sets.length} 组{!w.sets.length?'，退出后不会写入历史。':'。'}</p>
      <Summary w={w}/>
      <button className="btn primary wide" onClick={end}>{w.sets.length?'保存训练记录':'确认退出'}</button>
      {item && <button className="btn wide" onClick={()=>setConfirm(false)}>继续训练</button>}
      {!item && <button className="text-action" onClick={undoLast}>撤销上一组</button>}
    </div> : <>
      <div className="progress"><i style={{width:`${100*w.sets.length/w.items.reduce((n,m)=>n+m.sets,0)}%`}}/></div>
      <div className="row-between"><h2>{item.name}</h2><span className="muted">动作 {w.index+1} / {w.items.length}</span></div>
      <div className="card lift">
        {rest>0 ? <div className="row-between">
          <div><div className="inline"><Timer size={17}/> 组间休息</div><strong className="timer">{clock(rest)}</strong></div>
          <button className="btn" onClick={()=>update({...w,restUntil:0})}>跳过休息</button>
        </div> : <>
          <div className="row-between"><b>第 {completed.length+1} / {item.sets} 组</b><span>目标 {item.target}{item.unit==='次'?' 次':''}</span></div>
          <p className="muted small">{last?`上次记录 ${last.kg} kg × ${last.count} ${item.unit}`:'徒手填 0，哑铃按单只重量记录'}</p>
          {suggestion && <div className={`load-advice ${suggestion.action==='stop'?'warn':''}`}>
            <b>{suggestion.action==='increase'?'下一步重量参考':suggestion.action==='stop'?'疼痛记录提醒':'训练参考'}</b>
            <p className="small">{suggestion.reason}</p>
            {suggestion.action==='increase'&&<button className="btn small" onClick={()=>setKg(String(suggestion.kg))}>采用 {suggestion.kg} kg</button>}
          </div>}
          <div className="pair">
            <label>重量 (kg)<input type="number" min="0" inputMode="decimal" step="any" value={kg} onChange={e=>setKg(e.target.value)} onFocus={e=>e.target.select()}/></label>
            <label>{item.unit==='秒'?'时长 (秒)':'次数'}<input type="number" min="1" inputMode="numeric" value={count} onChange={e=>setCount(e.target.value)} onFocus={e=>e.target.select()}/></label>
          </div>
          <div className="set-feedback">
            <label>剩余次数 RIR<select value={rir} onChange={e=>setRir(e.target.value)}>
              <option value="">未填写</option>{[0,1,2,3,4,5].map(n=><option key={n} value={n}>{n===5?'5 或更多':n} 次</option>)}
            </select></label>
            <p className="muted small">完成本组后，估计还能保持动作质量做几次。不确定可以留空。</p>
            <label className="check-label"><input type="checkbox" checked={pain} onChange={e=>setPain(e.target.checked)}/>本组出现疼痛</label>
            {pain&&<p className="hint">请停止当前动作，先评估疼痛原因。记录仅用于提醒，不构成诊断。</p>}
          </div>
          <button className="btn primary wide" disabled={!ok} onClick={()=>{
            const time=Date.now();setNow(time);update(logSet(w,Number(kg),Number(count),time,{rir:rir===''?undefined:Number(rir),pain}));
          }}><Check size={20}/> 完成本组</button>
        </>}
        {w.sets.length>0 && <div className="row-between small"><span>已完成 {w.sets.length} 组</span><button className="text-action" onClick={undoLast}><Undo2 size={14}/> 撤销上一组</button></div>}
      </div>
      <div className="card guide"><Guide id={item.id} tier={tier} analyze={analyze}/></div>
      <details className="card"><summary>本次训练明细</summary><Summary w={w}/></details>
    </>}
  </section>;
}
