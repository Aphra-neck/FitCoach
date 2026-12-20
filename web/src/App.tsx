import { useState } from 'react';
import Onboarding from './components/Onboarding';
import PlanPage from './pages/PlanPage';
import DietPage from './pages/DietPage';
import AnalyzePage from './pages/AnalyzePage';
import LibraryPage from './pages/LibraryPage';
import { DEFAULT_PROFILE, loadProfile, saveProfile } from './store';
import type { Profile } from './types';

const TABS = ['计划', '饮食', '分析', '动作库'];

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
  const t = Number(new URLSearchParams(location.search).get('tab') ?? '0');
  return Number.isInteger(t) && t >= 0 && t < TABS.length ? t : 0;
}

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(() => initialProfile());
  const [tab, setTab] = useState(() => initialTab());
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
