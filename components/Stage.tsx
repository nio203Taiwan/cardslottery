import React, { useState } from 'react';
import type { Card, Settings, Thermo } from '../types';
import Thermometer from './Thermometer';

interface Props {
  current: Card[];
  settings: Settings;
  thermo: Thermo;
  remaining: number;
  drawing: boolean;
  celebrating: boolean;
  music: { has: boolean; playing: boolean; toggle: () => void };
  onDraw: () => void;
  onApplause: () => void;
  onUndo: () => void;
  onReset: () => void;
  onSettings: (s: Partial<Settings>) => void;
  onZoom: (src: string) => void;
  onAnalyzeOne: (id: string) => void;
  onDismiss: () => void;
}

const Btn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'main' | 'ghost' }> = ({ kind = 'ghost', className = '', ...r }) => (
  <button {...r} className={`rounded-full px-6 py-3 text-lg disabled:opacity-40 focus:outline-none focus-visible:ring-4 focus-visible:ring-gold ${kind === 'main' ? 'bg-brick text-white border-2 border-gold hover:bg-brick-dark' : 'border border-cream/40 text-cream hover:bg-cream/10'} ${className}`} />
);

const CardView: React.FC<{ c: Card; s: Settings; big: boolean; onZoom: (s: string) => void; onAnalyze: (id: string) => void }> = ({ c, s, big, onZoom, onAnalyze }) => {
  const a = c.approved ? c.analysis : undefined;
  return (
    <div className="pop flex flex-col min-h-0 bg-cream text-pine rounded-2xl p-3 shadow-2xl">
      <img src={c.dataUrl} alt="感恩卡" onClick={() => onZoom(c.dataUrl)}
        className={`w-full object-contain rounded-xl bg-white cursor-zoom-in ${big ? 'max-h-[58vh]' : 'max-h-[48vh]'}`} />
      <div className="px-2 pt-3 pb-1 space-y-2">
        {a ? (
          <>
            <div className="flex flex-wrap gap-2 items-baseline">
              <span className="text-sm rounded-full bg-pine text-cream px-3 py-0.5">善意行動</span>
              <span className="font-serif text-2xl xl:text-3xl">{a.kindAction}</span>
            </div>
            <div className="flex flex-wrap gap-2 items-baseline">
              <span className="text-sm rounded-full bg-brick text-white px-3 py-0.5">感受</span>
              <span className="font-serif text-2xl xl:text-3xl text-brick">{a.feeling}</span>
            </div>
            {s.showTranscript && a.transcript && <p className="whitespace-pre-line text-lg leading-relaxed border-t border-pine/15 pt-2">{a.transcript}</p>}
            {s.showBlessing && a.blessing && <p className="text-pine/80 text-lg">🎄 {a.blessing}</p>}
          </>
        ) : (
          <p className="text-pine/60 text-sm flex flex-wrap gap-3 items-center">
            {c.status === 'done' ? '這張卡的文字尚未確認，先不顯示提示。' : '這張卡尚未判讀。'}
            {c.status !== 'done' && <button className="underline" onClick={() => onAnalyze(c.id)}>現在判讀</button>}
          </p>
        )}
      </div>
    </div>
  );
};

const Stage: React.FC<Props> = (p) => {
  const [open, setOpen] = useState(false);
  const s = p.settings;
  const full = () => { const d = document; d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen().catch(() => {}); };

  return (
    <div className="relative h-[calc(100vh-64px)] flex flex-col px-4 lg:px-8 pb-4">
      <div className="flex items-center justify-between gap-4 py-3">
        <div>
          <div className="font-serif text-2xl lg:text-4xl text-cream">因為有你，心更溫暖</div>
          <div className="text-cream/60 text-sm">Warm Heart, Warm Hand・剩餘 {p.remaining} 張可抽</div>
        </div>
        <div className="flex gap-2">
          {p.music.has && <Btn onClick={p.music.toggle} title="M">{p.music.playing ? '暫停配樂' : '播放配樂'}</Btn>}
          <Btn onClick={full} title="F">全螢幕</Btn>
          <Btn onClick={() => setOpen(!open)}>設定</Btn>
        </div>
      </div>

      {open && (
        <div className="absolute right-8 top-20 z-30 w-80 bg-cream text-pine rounded-2xl p-5 shadow-2xl space-y-3">
          <label className="flex justify-between items-center">每次抽幾張
            <select className="border rounded px-2 py-1" value={s.perDraw} onChange={e => p.onSettings({ perDraw: Number(e.target.value) as 1 | 2 })}><option value={1}>1</option><option value={2}>2</option></select>
          </label>
          <label className="flex justify-between items-center gap-2">預計分享張數（到沸點）
            <input type="number" min={1} max={100} className="border rounded px-2 py-1 w-20" value={s.plannedCards} onChange={e => p.onSettings({ plannedCards: Math.max(1, Number(e.target.value) || 1) })} />
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.showTranscript} onChange={e => p.onSettings({ showTranscript: e.target.checked })} />顯示卡片全文</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.showBlessing} onChange={e => p.onSettings({ showBlessing: e.target.checked })} />顯示聖誕祝福</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.autoMusic} onChange={e => p.onSettings({ autoMusic: e.target.checked })} />抽卡時自動播放配樂</label>
          <button className="w-full rounded-full border border-brick text-brick py-2"
            onClick={() => { if (window.confirm('重設溫度計並把所有卡片放回抽卡池？（彩排完、正式開始前使用）')) { p.onReset(); setOpen(false); } }}>重設溫度計與抽卡紀錄</button>
          <p className="text-xs text-pine/60">快捷鍵：空白鍵 抽卡・H 暖心手勢加溫・U 復原上一步・M 配樂・F 全螢幕</p>
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-[1fr_auto] gap-6">
        <div className="min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 flex items-center justify-center">
            {p.drawing ? (
              <div className="text-center">
                <div className="w-24 h-24 mx-auto border-8 border-gold border-t-transparent rounded-full animate-spin" />
                <p className="mt-6 font-serif text-3xl">正在挑選感恩卡…</p>
              </div>
            ) : p.current.length ? (
              <div className={`w-full grid gap-6 ${p.current.length > 1 ? 'grid-cols-2' : 'grid-cols-1 max-w-4xl'}`}>
                {p.current.map(c => <CardView key={c.id} c={c} s={s} big={p.current.length === 1} onZoom={p.onZoom} onAnalyze={p.onAnalyzeOne} />)}
              </div>
            ) : (
              <button onClick={p.onDraw} disabled={!p.remaining}
                className="rounded-full bg-brick text-white font-serif text-5xl lg:text-6xl px-16 py-8 border-4 border-gold shadow-2xl hover:scale-105 transition-transform disabled:opacity-40">
                抽出感恩卡
              </button>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-4">
            {p.current.length > 0 && <Btn kind="main" onClick={p.onDraw} disabled={!p.remaining || p.drawing}>抽下一輪（空白鍵）</Btn>}
            <Btn onClick={p.onApplause} disabled={!p.thermo.shared || p.thermo.temp >= 100}>暖心手勢加溫（H）</Btn>
            <Btn onClick={p.onUndo} disabled={!p.thermo.history.length}>復原（U）</Btn>
          </div>
        </div>
        <aside className="w-[260px] xl:w-[300px] min-h-0 bg-pine-2/70 rounded-2xl p-5 border border-cream/15">
          <Thermometer temp={p.thermo.temp} shared={p.thermo.shared} planned={s.plannedCards} />
        </aside>
      </div>

      {p.celebrating && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-pine/90 cursor-pointer" onClick={p.onDismiss}>
          <div className="text-center pop">
            <div className="mx-auto mb-8 w-40 h-40 rounded-full bg-brick glow flex items-center justify-center font-serif text-5xl text-white">100°</div>
            <div className="font-serif text-6xl lg:text-8xl text-gold mb-6">沸點！</div>
            <div className="font-serif text-4xl lg:text-6xl text-cream">全場一起說：謝謝你！</div>
            <p className="mt-10 text-cream/60">按任意鍵或點一下，繼續大合唱</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Stage;
