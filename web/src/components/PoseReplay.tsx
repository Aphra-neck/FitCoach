import { useEffect, useRef, useState } from 'react';
import type { AnalysisReport, Frame, Landmark } from '../engine/pose/core';

const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[28,30],[30,32]];
export type Review = {start:number;end:number;key:number};
export default function PoseReplay({url,frames,report,review}:{url:string;frames:Frame[];report:AnalysisReport|null;review:Review|null}) {
  const video=useRef<HTMLVideoElement>(null);
  const panel=useRef<HTMLDivElement>(null);
  const [time,setTime]=useState(0);
  const [duration,setDuration]=useState(0);
  const [shape,setShape]=useState({width:1280,height:720});
  const [overlay,setOverlay]=useState(true);
  const [speed,setSpeed]=useState('1');
  const [failed,setFailed]=useState(false);
  const segment=useRef<Review|null>(null);
  const frame=frames.length?frames.reduce((best,f)=>Math.abs(f.t-time)<Math.abs(best.t-time)?f:best,frames[0]):null;
  const active=report?.reps.find(r=>time>=r.startSec&&time<=r.endSec);
  useEffect(()=>{
    let handle=0;
    const tick=()=>{
      const el=video.current;
      if(el){
        if(segment.current && el.currentTime>=segment.current.end){el.pause();segment.current=null;}
        setTime(el.currentTime);
      }
      handle=requestAnimationFrame(tick);
    };
    handle=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(handle);
  },[]);
  useEffect(()=>{
    if(!review||!video.current)return;
    segment.current=review;
    video.current.pause();video.current.currentTime=review.start;
    setTime(review.start);
    panel.current?.scrollIntoView({block:'start'});
  },[review]);
  const jump=(value:number)=>{
    const el=video.current;if(!el)return;
    segment.current=null;el.pause();el.currentTime=Math.max(0,Math.min(duration||frames[frames.length-1]?.t||0,value));setTime(el.currentTime);
  };
  const visible=(p:Landmark|undefined)=>p && (p.visibility??1)>=0.5 && Number.isFinite(p.x) && Number.isFinite(p.y);
  const w=shape.width,h=shape.height;
  return <div className="replay" ref={panel}>
    <div className="replay-stage">
      <video ref={video} src={url} controls playsInline onError={()=>setFailed(true)} onLoadedMetadata={e=>{
        const el=e.currentTarget;setShape({width:el.videoWidth||1280,height:el.videoHeight||720});
        setDuration(Number.isFinite(el.duration)?el.duration:frames[frames.length-1]?.t??0);
      }} />
      {overlay&&frames.length>0&&<svg className="pose-overlay" aria-label="姿态骨骼叠加" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" style={{color:active?.issues.length?'#ffb35d':'#c0f36b'}}>
        {edges.map(([a,b])=>{
          const p=frame?.lm?.[a],q=frame?.lm?.[b];
          return visible(p)&&visible(q)?<line key={`${a}-${b}`} x1={p!.x*w} y1={p!.y*h} x2={q!.x*w} y2={q!.y*h}/>:null;
        })}
        {frame?.lm?.map((p,i)=>i>=11&&visible(p)?<circle key={i} cx={p.x*w} cy={p.y*h} r={Math.max(w,h)/180}/>:null)}
      </svg>}
    </div>
    {failed&&<p className="hint">视频无法回放，请换用设备支持的格式。</p>}
    {frames.length>0&&<>
      <div className="row-between replay-options"><label className="check-label"><input type="checkbox" checked={overlay} onChange={e=>setOverlay(e.target.checked)}/>显示骨骼</label>
        <label>回放速度<select value={speed} onChange={e=>{setSpeed(e.target.value);if(video.current)video.current.playbackRate=Number(e.target.value);}}><option value="1">1×</option><option value="0.5">0.5×</option><option value="0.25">0.25×</option></select></label>
      </div>
      <label className="timeline-label">回放进度<input type="range" min="0" max={duration||frames[frames.length-1].t} step="0.1" value={Math.min(time,duration||frames[frames.length-1].t)} onChange={e=>jump(Number(e.target.value))}/></label>
      <div className="row-between"><button className="btn small" onClick={()=>jump((video.current?.currentTime??0)-0.1)}>前一帧</button><span className="small">{time.toFixed(1)} / {(duration||frames[frames.length-1].t).toFixed(1)} 秒</span><button className="btn small" onClick={()=>jump((video.current?.currentTime??0)+0.1)}>后一帧</button></div>
      <p className="muted small">按 10 帧/秒识别，逐帧步进为 0.1 秒。骨骼显示最接近时刻的估计结果，低置信度点隐藏。橙色代表该次动作触发规则，不能定位疼痛或诊断损伤。</p>
      <div className="replay-issues" role="status">{!frame?.lm?'当前采样帧未识别到完整人体。':active?.issues.length?<>第 {active.index} 次 · 疑似问题{active.issues.map((issue,i)=><p key={i}>{issue.msg}{issue.cue&&` · ${issue.cue}`}</p>)}</>:active?`第 ${active.index} 次 · 当前规则未发现明显问题`:'当前画面不在已识别的完整动作区间内。'}</div>
    </>}
  </div>;
}
