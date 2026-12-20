import { useState } from 'react';
import Onboarding from './components/Onboarding';
import PlanPage from './pages/PlanPage';
import DietPage from './pages/DietPage';
import AnalyzePage from './pages/AnalyzePage';
import LibraryPage from './pages/LibraryPage';
import { loadProfile, saveProfile } from './store';
import type { Profile } from './types';

const TABS = ['计划', '饮食', '分析', '动作库'];

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState(false);

  if (!profile) {
    return (
      <Onboarding
        onDone={(p) => {
          saveProfile(p);
          setProfile(p);
        }}
      />
    );
  }

  if (editing) {
    return (
      <Onboarding
        initial={profile}
        onCancel={() => setEditing(false)}
        onDone={(p) => {
          saveProfile(p);
          setProfile(p);
          setEditing(false);
        }}
      />
    );
  }

  const update = (p: Profile) => {
    saveProfile(p);
    setProfile(p);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          FitCoach <span className="brand-sub">健身教练</span>
        </div>
        <div className="top-right">
          <span className={`tier-badge ${profile.tier}`}>
            {profile.tier === 'beginner' ? '新手' : '中手'}
          </span>
          <button className="btn ghost small" onClick={() => setEditing(true)}>
            资料
          </button>
        </div>
      </header>

      <nav className="tabs">
        {TABS.map((t, i) => (
          <button key={t} className={`tab ${i === tab ? 'active' : ''}`} onClick={() => setTab(i)}>
            {t}
          </button>
        ))}
      </nav>

      <main className="content">
        {tab === 0 && <PlanPage profile={profile} onChange={update} />}
        {tab === 1 && <DietPage profile={profile} onChange={update} />}
        {tab === 2 && <AnalyzePage profile={profile} />}
        {tab === 3 && <LibraryPage profile={profile} />}
      </main>
    </div>
  );
}
