import { useRef, useState } from 'react';
import { CirclePause, CirclePlay, ScanLine } from 'lucide-react';
import { EXERCISES, RULES } from '../data';
import type { Tier } from '../types';

export const motions = new Set(['goblet_squat','bodyweight_squat','db_rdl','db_shoulder_press','db_bicep_curl','lateral_raise','db_bench_press','db_bent_over_row','push_up','plank','barbell_squat','barbell_rdl']);
const variants: Record<string,string> = {
  goblet_squat:'barbell_squat', bodyweight_squat:'barbell_squat', db_bench_press:'barbell_bench_press',
};

export function Demo({id}: {id:string}) {
  const video = useRef<HTMLVideoElement>(null);
  const [slow,setSlow] = useState(false);
  const [playing,setPlaying] = useState(false);
  const [failed,setFailed] = useState(false);
  if (!motions.has(id)) return null;
  if (failed) return <p className="hint">演示暂不可用，请查看文字要点。</p>;
  return <div className="demo">
    <video ref={video} src={`/motion/${id}.mp4`} poster={`/motion/${id}.jpg`} playsInline loop muted
      autoPlay={!matchMedia('(prefers-reduced-motion: reduce)').matches} onError={()=>setFailed(true)}
      onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} />
    <span>原创 3D 示意{id==='plank'?' · 静态保持':''}</span>
    <button className="play" aria-label={playing?'暂停演示':'播放演示'} onClick={()=>{
      const el=video.current!;
      if (el.paused) el.play().catch(()=>setFailed(true)); else el.pause();
    }}>{playing?<CirclePause/>:<CirclePlay/>}</button>
    <button className="speed" aria-label="切换播放速度" onClick={()=>{
      video.current!.playbackRate=slow?1:0.5; setSlow(!slow);
    }}>{slow?'0.5×':'1×'}</button>
  </div>;
}

export function Guide({id,tier,analyze}:{id:string;tier:Tier;analyze:(id:string)=>void}) {
  const exercise=EXERCISES.find(e=>e.id===id);
  if (!exercise) return null;
  const rule=RULES.find(r=>r.exercise===(variants[id]??id));
  const cues=tier==='beginner'?exercise.cues_beginner:exercise.cues_intermediate;
  return <>
    <Demo id={id} key={id}/>
    <div className="lib-block"><b>动作要点</b><ul>{(cues??exercise.cues_beginner??exercise.cues_intermediate)?.map(c=><li key={c}>{c}</li>)}</ul></div>
    <div className="lib-block"><b>常见错误</b><ul>{exercise.mistakes.map(c=><li key={c}>{c}</li>)}</ul></div>
    {rule && <button className="btn inline" onClick={()=>analyze(rule.exercise)}><ScanLine size={18}/>录像分析</button>}
  </>;
}
