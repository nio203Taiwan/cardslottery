export interface CardAnalysis {
  transcript: string;
  kindAction: string;
  feeling: string;
  blessing: string;
}

export type CardStatus = 'new' | 'done' | 'error';

export interface Card {
  id: string;            // 檔名＋大小＋修改時間，重新匯入同一張照片會對到同一筆，不會重複判讀
  name: string;
  dataUrl: string;       // 壓縮後顯示用（長邊 1600px）
  status: CardStatus;
  analysis?: CardAnalysis;
  approved: boolean;     // 輔導室確認過，才會把文字提示放上大螢幕
  excluded: boolean;     // 不放入抽卡池
  drawn: boolean;
  error?: string;
}

export interface Settings {
  perDraw: 1 | 2;
  plannedCards: number;  // 彩排確定的分享張數：最後一張讀完時溫度剛好到 100°C
  showTranscript: boolean;
  showBlessing: boolean;
  autoMusic: boolean;
}

export interface Thermo {
  temp: number;
  shared: number;
  history: { temp: number; shared: number; drawIds?: string[] }[];
}

export interface Usage { calls: number; input: number; output: number; total: number }

export const DEFAULT_SETTINGS: Settings = {
  perDraw: 2,
  plannedCards: 8,
  showTranscript: false,
  showBlessing: true,
  autoMusic: true,
};

export const START_TEMP = 20;
