import React from 'react';
import { START_TEMP } from '../types';

const MARKS: [number, string][] = [[20, '室溫'], [37, '暖暖的'], [60, '熱烈'], [80, '快沸騰了'], [100, '沸點']];

export const stateLabel = (t: number) =>
  t >= 100 ? '沸點！' : t >= 80 ? '快沸騰了' : t >= 60 ? '熱烈' : t >= 37 ? '暖暖的' : '室溫';

const Thermometer: React.FC<{ temp: number; shared: number; planned: number }> = ({ temp, shared, planned }) => {
  const pct = Math.max(0, Math.min(100, ((temp - START_TEMP) / (100 - START_TEMP)) * 100));
  return (
    <div className="flex flex-col items-center h-full select-none">
      <div className="text-gold font-serif text-xl mb-2">暖心溫度計</div>
      <div className="flex-1 flex items-stretch gap-3 min-h-0 w-full justify-center">
        <div className="relative w-24 text-cream/80 text-sm" style={{ marginBottom: 56 }}>
          {MARKS.map(([v, l]) => (
            <span key={v} className="absolute right-0 whitespace-nowrap translate-y-1/2" style={{ bottom: `${((v - START_TEMP) / 80) * 100}%` }}>
              {v}° {l}
            </span>
          ))}
        </div>
        <div className="relative w-16">
          <div className="absolute left-3 right-3 top-0 rounded-t-full bg-cream/15 overflow-hidden border-2 border-cream/30" style={{ bottom: 44 }}>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brick to-[#e06a5a] transition-[height] duration-1000 ease-out" style={{ height: `${pct}%` }} />
          </div>
          <div className={`absolute left-0 bottom-0 w-16 h-16 rounded-full bg-brick border-4 border-cream/40 ${temp >= 100 ? 'glow' : ''}`} />
        </div>
      </div>
      <div className="mt-4 text-center">
        <div className="font-serif text-6xl text-[#f2a093] leading-none">{Math.round(temp)}°C</div>
        <div className="text-gold text-2xl font-bold mt-2">{stateLabel(temp)}</div>
        <div className="text-cream/70 mt-1">已分享 {shared} / {planned} 張</div>
      </div>
    </div>
  );
};

export default Thermometer;
