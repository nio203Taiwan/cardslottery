import type { CardAnalysis } from '../types';
import { downscale } from '../utils/image';

export interface AnalyzeResult {
  analysis: CardAnalysis;
  usage: { input: number; output: number; total: number };
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function analyzeCard(dataUrl: string, accessCode: string): Promise<AnalyzeResult> {
  const small = await downscale(dataUrl);
  const r = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-code': accessCode },
    body: JSON.stringify({ image: small.split(',')[1] }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError(r.status, data.error || `HTTP ${r.status}`);
  const a = data.analysis || {};
  return {
    analysis: {
      transcript: String(a.transcript ?? ''),
      kindAction: String(a.kindAction ?? ''),
      feeling: String(a.feeling ?? ''),
      blessing: String(a.blessing ?? ''),
    },
    usage: data.usage ?? { input: 0, output: 0, total: 0 },
  };
}
