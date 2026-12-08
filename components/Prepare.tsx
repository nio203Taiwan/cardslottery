import React, { useMemo, useState } from 'react';
import type { Card, CardAnalysis, Usage } from '../types';

type Filter = 'all' | 'new' | 'review' | 'approved' | 'excluded' | 'error';
const PAGE = 20;

interface Props {
  cards: Card[];
  usage: Usage;
  running: boolean;
  progress: { done: number; total: number };
  accessCode: string;
  setAccessCode: (v: string) => void;
  onRun: () => void;
  onStop: () => void;
  onAnalyzeOne: (id: string) => void;
  onUpdate: (id: string, patch: Partial<Card>) => void;
  onApproveAll: () => void;
  onExport: () => void;
  onImportJson: (f: File) => void;
  onZoom: (src: string) => void;
  onNext: () => void;
}

const Field: React.FC<{ label: string; value: string; onSave: (v: string) => void; area?: boolean }> = ({ label, value, onSave, area }) => {
  const [v, setV] = useState(value);
  React.useEffect(() => setV(value), [value]);
  const cls = 'w-full rounded-lg border border-pine/25 bg-white px-3 py-2 text-base text-pine focus:outline-none focus:ring-2 focus:ring-gold';
  return (
    <label className="block">
      <span className="text-xs text-pine/60">{label}</span>
      {area
        ? <textarea className={cls} rows={3} value={v} onChange={e => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} />
        : <input className={cls} value={v} onChange={e => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} />}
    </label>
  );
};

const Prepare: React.FC<Props> = (p) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(0);

  const counts = useMemo(() => ({
    all: p.cards.length,
    new: p.cards.filter(c => c.status === 'new' && !c.excluded).length,
    review: p.cards.filter(c => c.status === 'done' && !c.approved && !c.excluded).length,
    approved: p.cards.filter(c => c.approved && !c.excluded).length,
    excluded: p.cards.filter(c => c.excluded).length,
    error: p.cards.filter(c => c.status === 'error' && !c.excluded).length,
  }), [p.cards]);

  const list = useMemo(() => p.cards.filter(c => {
    switch (filter) {
      case 'new': return c.status === 'new' && !c.excluded;
      case 'review': return c.status === 'done' && !c.approved && !c.excluded;
      case 'approved': return c.approved && !c.excluded;
      case 'excluded': return c.excluded;
      case 'error': return c.status === 'error' && !c.excluded;
      default: return true;
    }
  }), [p.cards, filter]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const view = list.slice(page * PAGE, page * PAGE + PAGE);
  const pending = counts.new + counts.error;
  const avg = p.usage.calls ? Math.round(p.usage.total / p.usage.calls) : 0;

  const setA = (c: Card, k: keyof CardAnalysis, v: string) => {
    const a: CardAnalysis = { transcript: '', kindAction: '', feeling: '', blessing: '', ...c.analysis, [k]: v };
    p.onUpdate(c.id, { analysis: a, status: 'done' });
  };

  const tabs: [Filter, string][] = [['all', '全部'], ['new', '未判讀'], ['review', '待確認'], ['approved', '已確認'], ['error', '判讀失敗'], ['excluded', '已排除']];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <section className="bg-cream text-pine rounded-2xl p-6 shadow-xl">
        <h2 className="font-serif text-2xl mb-1">2. 預先判讀與確認</h2>
        <p className="text-pine/80 mb-4">活動前一次判讀所有卡片，結果存在這台電腦；活動當天抽卡完全不再呼叫 AI。判讀後請輔導室逐張確認文字，勾選「可上螢幕」的卡片才會在大螢幕顯示善意行動與感受詞。</p>
        <div className="grid md:grid-cols-[1fr_auto] gap-4 items-end">
          <div className="flex flex-wrap gap-3 items-end">
            <label className="block">
              <span className="text-xs text-pine/60">通關密語（Vercel 有設定 ACCESS_CODE 才需要）</span>
              <input type="password" className="block rounded-lg border border-pine/25 px-3 py-2 w-56" value={p.accessCode} onChange={e => p.setAccessCode(e.target.value)} />
            </label>
            {!p.running
              ? <button className="rounded-full bg-pine text-cream px-6 py-3 disabled:opacity-40" disabled={!pending} onClick={p.onRun}>判讀尚未完成的 {pending} 張</button>
              : <button className="rounded-full bg-brick text-white px-6 py-3" onClick={p.onStop}>暫停判讀（{p.progress.done}/{p.progress.total}）</button>}
            <button className="rounded-full border-2 border-pine px-5 py-2.5 disabled:opacity-40" disabled={!counts.review} onClick={p.onApproveAll}>待確認的全部標為可上螢幕</button>
          </div>
          <div className="text-sm text-pine/80 md:text-right">
            已呼叫 AI <b>{p.usage.calls}</b> 次・共 <b>{p.usage.total.toLocaleString()}</b> tokens{avg ? `・平均每張 ${avg}` : ''}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <button className="underline" onClick={p.onExport}>匯出判讀結果（JSON，換電腦時用）</button>
          <label className="underline cursor-pointer">匯入判讀結果<input type="file" accept="application/json" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) p.onImportJson(f); e.target.value = ''; }} /></label>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => { setFilter(k); setPage(0); }}
            className={`rounded-full px-4 py-2 border ${filter === k ? 'bg-gold text-pine border-gold' : 'border-cream/30 text-cream'}`}>{l} {counts[k]}</button>
        ))}
      </div>

      <div className="space-y-3">
        {view.map(c => (
          <article key={c.id} className={`bg-cream text-pine rounded-xl p-4 grid md:grid-cols-[220px_1fr] gap-4 ${c.excluded ? 'opacity-50' : ''}`}>
            <div>
              <img src={c.dataUrl} alt={c.name} loading="lazy" className="w-full aspect-[4/3] object-cover rounded-lg cursor-zoom-in bg-white" onClick={() => p.onZoom(c.dataUrl)} />
              <div className="text-xs text-pine/60 mt-1 break-all">{c.name}</div>
            </div>
            <div className="space-y-2">
              {c.status === 'new' && <p className="text-pine/60">尚未判讀。也可以直接在下面手動輸入。</p>}
              {c.status === 'error' && <p className="text-brick text-sm">判讀失敗：{c.error}</p>}
              <div className="grid sm:grid-cols-2 gap-2">
                <Field label="善意行動（對方做了什麼）" value={c.analysis?.kindAction ?? ''} onSave={v => setA(c, 'kindAction', v)} />
                <Field label="感受詞" value={c.analysis?.feeling ?? ''} onSave={v => setA(c, 'feeling', v)} />
              </div>
              <Field label="卡片文字（AI 抄錄，可修正）" value={c.analysis?.transcript ?? ''} onSave={v => setA(c, 'transcript', v)} area />
              <Field label="聖誕祝福" value={c.analysis?.blessing ?? ''} onSave={v => setA(c, 'blessing', v)} />
              <div className="flex flex-wrap gap-4 items-center pt-1">
                <label className="flex items-center gap-2"><input type="checkbox" className="w-5 h-5 accent-pine" checked={c.approved} onChange={e => p.onUpdate(c.id, { approved: e.target.checked })} />可上螢幕</label>
                <label className="flex items-center gap-2"><input type="checkbox" className="w-5 h-5 accent-brick" checked={c.excluded} onChange={e => p.onUpdate(c.id, { excluded: e.target.checked })} />排除（不抽這張）</label>
                <button className="text-sm underline disabled:opacity-40" disabled={p.running} onClick={() => p.onAnalyzeOne(c.id)}>{c.status === 'done' ? '重新判讀' : '只判讀這張'}</button>
              </div>
            </div>
          </article>
        ))}
        {!view.length && <p className="text-cream/70 text-center py-10">這個分類目前沒有卡片。</p>}
      </div>

      {pages > 1 && (
        <div className="flex justify-center items-center gap-4">
          <button className="rounded-full border border-cream/40 px-4 py-2 disabled:opacity-30" disabled={page === 0} onClick={() => setPage(page - 1)}>上一頁</button>
          <span>{page + 1} / {pages}</span>
          <button className="rounded-full border border-cream/40 px-4 py-2 disabled:opacity-30" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>下一頁</button>
        </div>
      )}

      <div className="text-center pb-6">
        <button className="rounded-full bg-brick text-white px-8 py-3 text-lg" onClick={p.onNext}>下一步：抽卡舞台 →</button>
      </div>
    </div>
  );
};

export default Prepare;
