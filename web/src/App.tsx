import DataTools from './components/DataTools';
import TrainingStats from './components/TrainingStats';
import {recoverRestore, type BackupData} from './engine/backup';
import {useBack} from './engine/mobile';
import BodyLog from './components/BodyLog';
import { BookOpen, Dumbbell, Home, UserRound, Utensils, Activity, ArrowLeft } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import HomePage from './pages/HomePage';
import WorkoutPage, { clock, Summary } from './pages/WorkoutPage';
import { buildPlan } from './engine/program';
import { start, finish, readJournal, type Journal } from './engine/workout';
import { useState } from 'react';
import Onboarding from './components/Onboarding';
import PlanPage from './pages/PlanPage';
import DietPage from './pages/DietPage';
import AnalyzePage from './pages/AnalyzePage';
import LibraryPage from './pages/LibraryPage';
import { DEFAULT_PROFILE, loadProfile, saveProfile } from './store';
import type { Profile } from './types';

// Keep the original demo tab indices for existing links.
const tabs = [
  { id:4, label:'首页', Icon:Home }, { id:0, label:'训练', Icon:Dumbbell },
  { id:3, label:'动作库', Icon:BookOpen }, { id:1, label:'饮食', Icon:Utensils },
  { id:5, label:'我的', Icon:UserRound },
];
const KEY='fc.v1.workouts';
function loadJournal() {
  try { return readJournal(localStorage.getItem(KEY)) } catch { return null }
}

function initialProfile(): Profile | null {
  const saved = loadProfile();
  if (saved) return saved;
  const q = new URLSearchParams(location.search);
  const demo = q.get('demo');
  if (demo === 'beginner' || demo === 'intermediate') {
    return { ...DEFAULT_PROFILE, tier: demo };
  }
  if (demo === '1') return { ...DEFAULT_PROFILE, tier: 'beginner' };
  return null;
}

function initialTab(): number {
  const t = Number(new URLSearchParams(location.search).get('tab') ?? '4');
  return Number.isInteger(t) && t >= 0 && t <= 5 ? t : 4;
}

export default function App() {
  const [recoveryError,setRecoveryError] = useState(()=>{try{recoverRestore(localStorage);return '';}catch{return '上次恢复尚未完成。请释放存储空间后重新打开，或先导出原始数据。';}});
  const [revision,setRevision] = useState(0);
  const [profile, setProfile] = useState<Profile | null>(() => initialProfile());
  const [tab, setTab] = useState(() => initialTab());
  const [editing, setEditing] = useState(false);

  const [journal,setJournal]=useState(loadJournal);
  const [error,setError]=useState('');
  const [rule,setRule]=useState('');
  const [origin,setOrigin]=useState(4);
  const days=useMemo(()=>profile && (profile.tier==='beginner'||profile.muscles.length) ? buildPlan(profile).days : [],[profile]);
  useEffect(()=>{window.scrollTo(0,0)},[tab,editing]);
  function restored(data:BackupData) {
    setProfile(data.profile);setJournal(data.journal);setRevision(n=>n+1);setTab(5);setError('');setRecoveryError('');
  }
  useBack(()=>{
    if(editing){setEditing(false);return true;}
    if(tab===6){setTab(4);return true;}
    if(tab===2){setTab(origin===2?4:origin);return true;}
    if(tab!==4){setTab(4);return true;}
    return false;
  },0);
  const tools=<DataTools profile={profile} onRestore={restored}/>;
  if(recoveryError) return <div className="app"><p role="alert" className="card warn">{recoveryError}</p>{tools}</div>;
  if (!profile) {
    return <>
      <Onboarding onDone={p=>{if(saveProfile(p)){setProfile(p);setError('');}else setError('资料未保存，请检查存储空间。');}} />
      {error&&<p className="hint" role="alert">{error}</p>}
      <div className="app">{tools}</div>
    </>;
  }

  if (editing) {
    return (
      <>
      {error&&<p className="card warn" role="alert">{error}</p>}
      <Onboarding
        initial={profile}
        onCancel={() => setEditing(false)}
        onDone={(p) => {
          if(saveProfile(p)){setProfile(p);setEditing(false);setError('');}else setError('资料未保存，请检查存储空间。');
        }}
      />
      </>
    );
  }

  const update = (p: Profile) => {
    if(saveProfile(p)){setProfile(p);setError('');}else setError('资料未保存，请检查存储空间。');
  };

  if (!journal) return <div className="app"><div className="card warn">无法读取本机记录，已停止写入以保护数据。请先导出原始数据，或从备份恢复。</div>{tools}</div>;
  const {active,history}=journal;
  function save(next:Journal) {
    try {
      localStorage.setItem(KEY,JSON.stringify(next));setJournal(next);setError('');return true;
    } catch {setError('记录未保存，请检查剩余空间后重试。');return false}
  }
  const begin=(index:number)=>{
    if(active || (days[index]?.items.length && save({active:start(days[index],Date.now()),history}))) setTab(6);
  };
  const analyze=(id:string)=>{setRule(id);setOrigin(tab);setTab(2)};
  const navigate=(id:number)=>id===2?analyze(''):setTab(id);
  return (
    <div className="app">
      {error&&<div className="card warn" role="alert">{error}</div>}
      {tab!==6 && <header className="topbar">
        <div className="brand inline"><Activity/> FitCoach</div>
        <button className="chip clickable" onClick={()=>setEditing(true)}>{profile.tier==='beginner'?'新手':'中手'} · 资料</button>
      </header>}
      {active&&tab!==6&&tab!==4&&<button className="resume" onClick={()=>setTab(6)}>继续训练 · {active.name} →</button>}
      <main className="content" key={revision}>
        {tab===4&&<HomePage profile={profile} days={days} journal={journal} begin={begin} navigate={navigate}/>}
        {tab===0&&<PlanPage profile={profile} onChange={update} onStart={begin} active={!!active}/>}
        {tab===1&&<DietPage profile={profile} onChange={update}/>}
        {tab===2&&<><button className="text-action" onClick={()=>setTab(origin)}><ArrowLeft size={16}/> 返回</button><AnalyzePage profile={profile} initialRule={rule}/></>}
        {tab===3&&<LibraryPage profile={profile} analyze={analyze}/>}
        {tab===5&&<>
          <div className="card row-between"><div><strong>个人资料</strong><div className="muted">{profile.height} cm · {profile.weight} kg · 每周 {profile.days} 天</div></div><button className="btn" onClick={()=>setEditing(true)}>编辑</button></div>
          <BodyLog />
          <TrainingStats history={history}/>
          {tools}
          <h2>训练历史</h2>
          <p className="muted small">记录只保存在这台设备上。卸载应用或清除数据会删除记录。</p>
          {!history.length && <div className="card">保存第一次训练后，就能在这里回看每组重量和次数。</div>}
          {history.map((w,i)=><details className="card" key={w.started} open={i===0}>
            <summary>{w.name} · {w.sets.length} 组 · {clock(Math.floor((w.ended-w.started)/1000))}</summary>
            <div className="muted small">{new Date(w.ended).toLocaleString('zh-CN')}</div>
            <Summary w={w}/>
          </details>)}
        </>}
        {tab===6&&active&&<WorkoutPage w={active} tier={profile.tier} history={history} analyze={analyze}
          update={w=>save({active:w,history})} back={()=>setTab(4)} end={()=>{
            const record=finish(active,Date.now());
            if(save({active:null,history:record?[record,...history]:history}))setTab(record?5:4);
          }}/>}
      </main>
      {tab!==6 && <nav className="dock">{tabs.map(({id,Icon,label})=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={21}/>{label}</button>)}</nav>}
    </div>
  );
}
