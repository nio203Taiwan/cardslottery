import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, START_TEMP } from './types';
import type { Card, Settings, Thermo, Usage } from './types';
import * as db from './services/db';
import { analyzeCard, HttpError } from './services/analyze';
import Snowfall from './components/Snowfall';
import ImageModal from './components/ImageModal';
import Importer from './components/Importer';
import Prepare from './components/Prepare';
import Stage from './components/Stage';

type Tab = 'import' | 'prepare' | 'stage';
interface Track { name: string; blob: Blob }

const EMPTY_THERMO: Thermo = { temp: START_TEMP, shared: 0, history: [] };
const EMPTY_USAGE: Usage = { calls: 0, input: 0, output: 0, total: 0 };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const lsGet = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

const App: React.FC = () => {
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>('import');
  const [cards, setCards] = useState<Card[]>([]);
  const cardsRef = useRef<Card[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [thermo, setThermo] = useState<Thermo>(EMPTY_THERMO);
  const [usage, setUsage] = useState<Usage>(EMPTY_USAGE);
  const [currentIds, setCurrentIds] = useState<string[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const [accessCode, setAccessCodeState] = useState(lsGet('accessCode'));
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const stopRef = useRef(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackIdx = useRef(0);

  const commitCards = (next: Card[]) => { cardsRef.current = next; setCards(next); };

  // ---------- 載入 ----------
  useEffect(() => {
    (async () => {
      try {
        const [cs, st, th, us, tr, cur] = await Promise.all([
          db.getAllCards(), db.getKV<Settings>('settings'), db.getKV<Thermo>('thermo'),
          db.getKV<Usage>('usage'), db.getKV<Track[]>('music'), db.getKV<string[]>('current'),
        ]);
        cs.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant', { numeric: true }));
        commitCards(cs);
        if (st) setSettings({ ...DEFAULT_SETTINGS, ...st });
        if (th) setThermo(th);
        if (us) setUsage(us);
        if (tr) setTracks(tr);
        if (cur) setCurrentIds(cur);
        if (cs.length) setTab(cs.some(c => c.status === 'done') ? 'stage' : 'prepare');
      } catch (e) {
        console.error(e);
        alert('瀏覽器資料庫無法使用（可能是無痕模式）。照片仍可匯入，但重新整理後會遺失。');
      }
      setLoaded(true);
    })();
  }, []);

  const saveThermo = (t: Thermo) => { setThermo(t); db.setKV('thermo', t); };
  const saveCurrent = (ids: string[]) => { setCurrentIds(ids); db.setKV('current', ids); };
  const setAccessCode = (v: string) => { setAccessCodeState(v); lsSet('accessCode', v); };

  const updateCard = useCallback((id: string, patch: Partial<Card>) => {
    const next = cardsRef.current.map(c => (c.id === id ? { ...c, ...patch } : c));
    commitCards(next);
    const c = next.find(x => x.id === id);
    if (c) db.putCard(c);
  }, []);

  // ---------- 匯入 ----------
  const addCards = async (cs: Card[]) => {
    await db.putCards(cs);
    const next = [...cardsRef.current, ...cs].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant', { numeric: true }));
    commitCards(next);
  };
  const clearAll = async () => {
    await db.clearCards();
    commitCards([]);
    saveThermo(EMPTY_THERMO);
    saveCurrent([]);
  };

  // ---------- AI 判讀（一張只判讀一次） ----------
  const addUsage = (u: { input: number; output: number; total: number }) => {
    setUsage(prev => {
      const n = { calls: prev.calls + 1, input: prev.input + u.input, output: prev.output + u.output, total: prev.total + u.total };
      db.setKV('usage', n);
      return n;
    });
  };

  const analyzeOne = useCallback(async (id: string): Promise<'ok' | 'fail' | 'auth'> => {
    const card = cardsRef.current.find(c => c.id === id);
    if (!card) return 'fail';
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = await analyzeCard(card.dataUrl, accessCode);
        addUsage(r.usage);
        updateCard(id, { analysis: r.analysis, status: 'done', error: undefined });
        return 'ok';
      } catch (e) {
        const status = e instanceof HttpError ? e.status : 0;
        const msg = e instanceof Error ? e.message : String(e);
        if (status === 401) { updateCard(id, { status: 'error', error: msg }); return 'auth'; }
        if ((status === 429 || status >= 500 || status === 0) && attempt < 3) { await sleep(4000 * attempt); continue; }
        updateCard(id, { status: 'error', error: msg });
        return 'fail';
      }
    }
    return 'fail';
  }, [accessCode, updateCard]);

  const runBatch = async () => {
    const queue = cardsRef.current.filter(c => c.status !== 'done' && !c.excluded).map(c => c.id);
    if (!queue.length) return;
    stopRef.current = false;
    setRunning(true);
    setProgress({ done: 0, total: queue.length });
    let i = 0, done = 0, authFail = false;
    const worker = async () => {
      while (!stopRef.current && i < queue.length) {
        const id = queue[i++];
        const r = await analyzeOne(id);
        done++;
        setProgress({ done, total: queue.length });
        if (r === 'auth') { authFail = true; stopRef.current = true; }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    setRunning(false);
    if (authFail) alert('通關密語不正確，請確認後再按一次判讀。');
  };

  const approveAll = () => {
    const next = cardsRef.current.map(c => (c.status === 'done' && !c.excluded ? { ...c, approved: true } : c));
    commitCards(next);
    db.putCards(next);
  };

  const exportJson = () => {
    const data = {
      app: 'warm-heart-cards-2026', exportedAt: new Date().toISOString(),
      cards: cardsRef.current.map(({ id, name, status, analysis, approved, excluded }) => ({ id, name, status, analysis, approved, excluded })),
    };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `感恩卡判讀結果_${new Date().toLocaleDateString('sv')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const importJson = async (f: File) => {
    try {
      const data = JSON.parse(await f.text());
      const rows: Partial<Card>[] = data.cards ?? [];
      const byId = new Map(rows.map(r => [r.id, r]));
      const byName = new Map(rows.map(r => [r.name, r]));
      let hit = 0;
      const next = cardsRef.current.map(c => {
        const r = byId.get(c.id) ?? byName.get(c.name);
        if (!r) return c;
        hit++;
        return { ...c, analysis: r.analysis ?? c.analysis, status: r.status ?? c.status, approved: !!r.approved, excluded: !!r.excluded };
      });
      commitCards(next);
      await db.putCards(next);
      alert(`已套用 ${hit} 張卡片的判讀結果（共 ${rows.length} 筆）。`);
    } catch {
      alert('檔案格式不正確。');
    }
  };

  // ---------- 配樂 ----------
  const fadeTo = (target: number, ms = 1200, then?: () => void) => {
    const a = audioRef.current;
    if (!a) return;
    const start = a.volume, t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      a.volume = start + (target - start) * k;
      if (k < 1) requestAnimationFrame(step); else then?.();
    };
    step();
  };
  const playNext = () => {
    if (!tracks.length) return;
    if (!audioRef.current) audioRef.current = new Audio();
    const a = audioRef.current;
    if (a.src) URL.revokeObjectURL(a.src);
    a.src = URL.createObjectURL(tracks[trackIdx.current % tracks.length].blob);
    trackIdx.current++;
    a.volume = 0;
    a.loop = true;
    a.play().then(() => { setPlaying(true); fadeTo(0.5); }).catch(() => setPlaying(false));
  };
  const stopMusic = () => fadeTo(0, 1500, () => { audioRef.current?.pause(); setPlaying(false); });
  const toggleMusic = () => {
    const a = audioRef.current;
    if (playing) stopMusic();
    else if (a?.src) { a.play().then(() => { setPlaying(true); fadeTo(0.5); }).catch(() => {}); }
    else playNext();
  };
  const addMusic = async (files: File[]) => {
    const next = [...tracks, ...files.map(f => ({ name: f.name, blob: f as Blob }))];
    setTracks(next);
    await db.setKV('music', next);
  };
  const clearMusic = async () => { audioRef.current?.pause(); setPlaying(false); setTracks([]); await db.setKV('music', []); };

  // ---------- 抽卡與溫度計 ----------
  const step = (100 - START_TEMP) * 0.85 / Math.max(1, settings.plannedCards);

  const draw = useCallback(() => {
    if (drawing) return;
    const pool = cardsRef.current.filter(c => !c.excluded && !c.drawn);
    if (!pool.length) return;
    const k = Math.min(settings.perDraw, pool.length);
    const picked: Card[] = [];
    const tmp = [...pool];
    for (let i = 0; i < k; i++) picked.push(tmp.splice(Math.floor(Math.random() * tmp.length), 1)[0]);

    setDrawing(true);
    if (settings.autoMusic) playNext();
    setTimeout(() => {
      const ids = picked.map(c => c.id);
      const next = cardsRef.current.map(c => (ids.includes(c.id) ? { ...c, drawn: true } : c));
      commitCards(next);
      db.putCards(next.filter(c => ids.includes(c.id)));
      saveCurrent(ids);
      setThermo(prev => {
        const shared = prev.shared + k;
        const temp = shared >= settings.plannedCards || pool.length === k ? 100 : Math.min(96, prev.temp + step * k);
        const t: Thermo = { temp, shared, history: [...prev.history, { temp: prev.temp, shared: prev.shared, drawIds: ids }].slice(-50) };
        db.setKV('thermo', t);
        if (temp >= 100 && prev.temp < 100) setTimeout(() => { setCelebrating(true); stopMusic(); }, 1600);
        return t;
      });
      setDrawing(false);
    }, 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing, settings, step, tracks]);

  const applause = useCallback(() => {
    setThermo(prev => {
      if (!prev.shared || prev.temp >= 100) return prev;
      const t: Thermo = { ...prev, temp: Math.min(96, prev.temp + 1.5), history: [...prev.history, { temp: prev.temp, shared: prev.shared }].slice(-50) };
      db.setKV('thermo', t);
      return t;
    });
  }, []);

  const undo = useCallback(() => {
    setThermo(prev => {
      const last = prev.history[prev.history.length - 1];
      if (!last) return prev;
      if (last.drawIds?.length) {
        const ids = last.drawIds;
        const next = cardsRef.current.map(c => (ids.includes(c.id) ? { ...c, drawn: false } : c));
        commitCards(next);
        db.putCards(next.filter(c => ids.includes(c.id)));
        saveCurrent([]);
      }
      const t: Thermo = { temp: last.temp, shared: last.shared, history: prev.history.slice(0, -1) };
      db.setKV('thermo', t);
      return t;
    });
  }, []);

  const resetStage = () => {
    const next = cardsRef.current.map(c => ({ ...c, drawn: false }));
    commitCards(next);
    db.putCards(next);
    saveThermo(EMPTY_THERMO);
    saveCurrent([]);
    setCelebrating(false);
  };

  const changeSettings = (s: Partial<Settings>) => {
    setSettings(prev => { const n = { ...prev, ...s }; db.setKV('settings', n); return n; });
  };

  // ---------- 快捷鍵（只在抽卡舞台） ----------
  useEffect(() => {
    if (tab !== 'stage') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select')) return;
      if (zoom) return;
      if (celebrating) { setCelebrating(false); return; }
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'enter') { e.preventDefault(); draw(); }
      else if (k === 'h') applause();
      else if (k === 'u') undo();
      else if (k === 'm') toggleMusic();
      else if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!loaded) return <div className="min-h-screen flex items-center justify-center text-xl">載入中…</div>;

  const current = currentIds.map(id => cards.find(c => c.id === id)).filter(Boolean) as Card[];
  const remaining = cards.filter(c => !c.excluded && !c.drawn).length;
  const tabs: [Tab, string][] = [['import', '1 匯入'], ['prepare', '2 預先判讀'], ['stage', '3 抽卡舞台']];

  return (
    <div className="min-h-screen relative">
      <Snowfall />
      <nav className="relative z-10 h-16 flex items-center justify-between px-4 lg:px-8 bg-pine-2/80 border-b border-gold/40">
        <div className="font-serif text-lg lg:text-xl text-gold whitespace-nowrap">暖心抽卡・馬公國小</div>
        <div className="flex gap-1 lg:gap-2">
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`rounded-full px-3 lg:px-5 py-2 text-sm lg:text-base ${tab === k ? 'bg-gold text-pine font-bold' : 'text-cream/80 hover:bg-cream/10'}`}>{l}</button>
          ))}
        </div>
      </nav>
      <main className={`relative z-10 ${tab === 'stage' ? '' : 'p-4 lg:p-8'}`}>
        {tab === 'import' && (
          <Importer cards={cards} onAdd={addCards} onClear={clearAll} tracks={tracks.map(t => t.name)}
            onAddMusic={addMusic} onClearMusic={clearMusic} onNext={() => setTab('prepare')} />
        )}
        {tab === 'prepare' && (
          <Prepare cards={cards} usage={usage} running={running} progress={progress}
            accessCode={accessCode} setAccessCode={setAccessCode}
            onRun={runBatch} onStop={() => { stopRef.current = true; }}
            onAnalyzeOne={id => { analyzeOne(id).then(r => { if (r === 'auth') alert('通關密語不正確。'); }); }}
            onUpdate={updateCard} onApproveAll={approveAll}
            onExport={exportJson} onImportJson={importJson} onZoom={setZoom} onNext={() => setTab('stage')} />
        )}
        {tab === 'stage' && (
          <Stage current={current} settings={settings} thermo={thermo} remaining={remaining}
            drawing={drawing} celebrating={celebrating}
            music={{ has: tracks.length > 0, playing, toggle: toggleMusic }}
            onDraw={draw} onApplause={applause} onUndo={undo} onReset={resetStage}
            onSettings={changeSettings} onZoom={setZoom}
            onAnalyzeOne={id => { analyzeOne(id); }} onDismiss={() => setCelebrating(false)} />
        )}
      </main>
      <ImageModal src={zoom} onClose={() => setZoom(null)} />
    </div>
  );
};

export default App;
