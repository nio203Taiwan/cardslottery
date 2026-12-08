import React, { useEffect, useRef, useState } from 'react';
import type { Card } from '../types';
import { compressFile, cardId } from '../utils/image';

interface Props {
  cards: Card[];
  onAdd: (cs: Card[]) => Promise<void>;
  onClear: () => Promise<void>;
  tracks: string[];
  onAddMusic: (files: File[]) => Promise<void>;
  onClearMusic: () => Promise<void>;
  onNext: () => void;
}

const Importer: React.FC<Props> = ({ cards, onAdd, onClear, tracks, onAddMusic, onClearMusic, onNext }) => {
  const [prog, setProg] = useState<{ done: number; total: number; skipped: number } | null>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  useEffect(() => { folderRef.current?.setAttribute('webkitdirectory', ''); }, []);

  const handle = async (list: FileList | null) => {
    if (!list?.length) return;
    const files = Array.from(list).filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
    const have = new Set(cards.map(c => c.id));
    let skipped = 0, batch: Card[] = [];
    setProg({ done: 0, total: files.length, skipped: 0 });
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const id = cardId(f);
      if (have.has(id)) { skipped++; }
      else {
        try {
          const dataUrl = await compressFile(f);
          batch.push({ id, name: f.name, dataUrl, status: 'new', approved: false, excluded: false, drawn: false });
          have.add(id);
        } catch (e) { console.error('無法處理', f.name, e); }
      }
      if (batch.length >= 20) { await onAdd(batch); batch = []; }
      setProg({ done: i + 1, total: files.length, skipped });
      await new Promise(r => setTimeout(r, 0));
    }
    if (batch.length) await onAdd(batch);
  };

  const pct = prog ? Math.round((prog.done / Math.max(1, prog.total)) * 100) : 0;
  const busy = !!prog && prog.done < prog.total;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="bg-cream text-pine rounded-2xl p-6 md:p-8 shadow-xl">
        <h2 className="font-serif text-2xl mb-2">1. 匯入感恩卡照片</h2>
        <p className="text-pine/80 mb-5">請先從 Google 雲端硬碟把「同意公開」的感恩卡照片下載到這台電腦，再一次選取。照片只存在這台電腦的瀏覽器裡，不會上傳到網路；重新整理網頁也不會遺失。重複匯入同一張照片會自動略過，之前的判讀結果也會保留。</p>
        <div className="flex flex-wrap gap-3">
          <label className={`cursor-pointer rounded-full bg-pine text-cream px-6 py-3 text-lg ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
            選擇照片（可多選）
            <input type="file" multiple accept="image/*" className="hidden" onChange={e => { handle(e.target.files); e.target.value = ''; }} />
          </label>
          <label className={`cursor-pointer rounded-full border-2 border-pine px-6 py-3 text-lg ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
            選擇整個資料夾
            <input ref={folderRef} type="file" multiple className="hidden" onChange={e => { handle(e.target.files); e.target.value = ''; }} />
          </label>
        </div>
        {prog && (
          <div className="mt-5">
            <div className="h-3 rounded-full bg-pine/15 overflow-hidden"><div className="h-full bg-brick transition-all" style={{ width: `${pct}%` }} /></div>
            <p className="text-sm mt-2 text-pine/80">已處理 {prog.done} / {prog.total} 張{prog.skipped ? `（${prog.skipped} 張已匯入過，略過）` : ''}</p>
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-pine/15 pt-4">
          <span className="text-lg">目前共有 <b>{cards.length}</b> 張卡片</span>
          <div className="flex gap-3">
            <button className="rounded-full px-5 py-2 border border-brick text-brick" disabled={busy}
              onClick={() => { if (window.confirm('確定清空所有卡片與判讀結果？此動作無法復原。')) onClear(); }}>清空全部</button>
            <button className="rounded-full px-6 py-2 bg-brick text-white disabled:opacity-40" disabled={!cards.length || busy} onClick={onNext}>下一步：預先判讀 →</button>
          </div>
        </div>
      </section>

      <section className="bg-cream/10 rounded-2xl p-6 border border-cream/20">
        <h2 className="font-serif text-xl mb-2 text-gold">朗讀配樂（選用）</h2>
        <p className="text-cream/80 mb-4 text-sm">可匯入去年「念感恩卡背景音樂」資料夾裡的鋼琴曲 MP3。抽卡時會輕聲播放下一首，按 M 暫停或繼續，到達沸點時自動淡出。</p>
        <label className="cursor-pointer inline-block rounded-full border border-gold text-gold px-5 py-2">
          選擇 MP3
          <input type="file" multiple accept="audio/*" className="hidden" onChange={e => { if (e.target.files) onAddMusic(Array.from(e.target.files)); e.target.value = ''; }} />
        </label>
        {tracks.length > 0 && (
          <div className="mt-4">
            <ol className="list-decimal pl-6 text-cream/90 space-y-1">{tracks.map((t, i) => <li key={i}>{t}</li>)}</ol>
            <button className="mt-3 text-sm underline text-cream/70" onClick={onClearMusic}>移除配樂</button>
          </div>
        )}
      </section>
    </div>
  );
};

export default Importer;
