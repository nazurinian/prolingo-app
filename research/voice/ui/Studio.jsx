import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { AudioLines, BookOpen, ChartNoAxesCombined, ClipboardCheck } from 'lucide-react';
import { api, cachedModels, createRunner } from './runner.js';
import Acceptance from './Acceptance.jsx';
import Library from './Library.jsx';
import Statistics from './Statistics.jsx';
import Testing from './Testing.jsx';

const tabs = [
  ['studio', 'Voice Testing Studio', AudioLines], ['library', 'Research Library', BookOpen],
  ['acceptance', 'Acceptance Center', ClipboardCheck], ['statistics', 'Statistics & leaderboard', ChartNoAxesCombined]
];

export default function Studio() {
  const [data, setData] = useState(null);
  const [installed, setInstalled] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('studio');
  const [clip, setClip] = useState(null);
  const [initialRun, setInitialRun] = useState('');
  const runner = useMemo(() => createRunner(), []);
  const refresh = useCallback(async () => {
    const state = await api('/state');
    const models = await cachedModels(state.configurations);
    setData(state);
    setInstalled(models);
  }, []);
  useEffect(() => {
    const boot = setTimeout(() => refresh().catch(reason => setError(reason.message)), 0);
    const interval = setInterval(() => refresh().catch(reason => setError(reason.message)), 5000);
    return () => { clearTimeout(boot); clearInterval(interval); runner.stop(); };
  }, [refresh, runner]);
  const action = useCallback(async (logic, done) => {
    setError('');
    setNotice('');
    try { await logic(); await refresh(); if (done) setNotice(done); }
    catch (reason) { setError(reason.message); }
  }, [refresh]);
  const navigate = (id, focusHeading = false) => {
    setTab(id);
    setNotice('');
    if (focusHeading) requestAnimationFrame(() => document.querySelector('main > .section-heading h2')?.focus());
  };
  const openRun = id => { setInitialRun(id); navigate('library', true); };
  const openReview = selected => { setClip(selected); navigate('acceptance', true); };
  return <>
    <header className="app-header"><div className="frame row spread">
      <a className="brand" href="/ai-voice-studio.html"><AudioLines size={22} aria-hidden /> ProLingo Voice Research</a>
      <span className="muted">Track B · local workspace</span>
    </div></header>
    <div className="frame">
      <nav aria-label="Research surfaces">{tabs.map(([id, label, Icon]) => <button key={id}
        aria-current={tab === id ? 'page' : undefined} onClick={() => {
          if (tab !== id) {
            if (id === 'library') setInitialRun('');
            if (id === 'acceptance') setClip(null);
            navigate(id);
          }
        }}>{createElement(Icon, { size: 17, 'aria-hidden': true })}{label}</button>)}</nav>
      <main>
        {error && <p className="notice error" role="alert">{error}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {!data && !error && <p className="empty" role="status">Opening the research ledger…</p>}
        {data && <>
          <div hidden={tab !== 'studio'}><Testing data={data} installed={installed} runner={runner} refresh={refresh} action={action}
            openRun={openRun} openReview={openReview} /></div>
          {tab === 'library' && <Library data={data} action={action} review={openReview} initialRun={initialRun} />}
          {tab === 'acceptance' && <Acceptance data={data} initialClip={clip} installed={installed} action={action} />}
          {tab === 'statistics' && <Statistics data={data} />}
        </>}
      </main>
    </div>
  </>;
}
