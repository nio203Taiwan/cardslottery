// Vercel 伺服器端函式：金鑰只存在伺服器，不會出現在前端程式碼
// 每次只判讀「一張」卡片，結果由前端存起來重複使用（同一張卡永遠只付一次 token）
import { GoogleGenAI, Type, ThinkingLevel, MediaResolution } from '@google/genai';

const PROMPT = `這是一張國小學生手寫的聖誕感恩卡照片。請依卡片內容填寫 JSON：
- transcript：逐字抄錄卡片上的手寫文字，保留原本的分行。看不清楚的字用□表示，不要自行補寫或修飾。若只有圖畫，寫「（圖畫卡）」。
- kindAction：用 15 字以內寫出「對方做了什麼善意舉動」，例如「下雨天借我雨傘」。不要寫出任何人的全名。
- feeling：寫卡人的感受，1 到 2 個情緒詞，例如「安心、感動」。卡片沒寫就選最貼近內容的一個。
- blessing：給寫卡人與收卡人的一句聖誕祝福，30 字以內，溫暖自然，不寫全名。`;

const RES: Record<string, MediaResolution> = {
  LOW: MediaResolution.MEDIA_RESOLUTION_LOW,
  MEDIUM: MediaResolution.MEDIA_RESOLUTION_MEDIUM,
  HIGH: MediaResolution.MEDIA_RESOLUTION_HIGH,
};

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const need = process.env.ACCESS_CODE;
  if (need && req.headers['x-access-code'] !== need) {
    return res.status(401).json({ error: '通關密語不正確' });
  }

  // 沿用去年在 Vercel 設定的 API_KEY；也接受 GEMINI_API_KEY
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) return res.status(500).json({ error: '伺服器尚未設定 API_KEY' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const image: unknown = body?.image;
  if (typeof image !== 'string' || image.length < 100 || image.length > 3_000_000) {
    return res.status(400).json({ error: '圖片資料不正確' });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const r = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
      contents: [{ role: 'user', parts: [{ text: PROMPT }, { inlineData: { mimeType: 'image/jpeg', data: image } }] }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: { type: Type.STRING },
            kindAction: { type: Type.STRING },
            feeling: { type: Type.STRING },
            blessing: { type: Type.STRING },
          },
          required: ['transcript', 'kindAction', 'feeling', 'blessing'],
          propertyOrdering: ['transcript', 'kindAction', 'feeling', 'blessing'],
        },
        // 省 token 的兩個關鍵：不讓模型長時間「思考」、圖片用中等解析度
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        mediaResolution: RES[(process.env.MEDIA_RESOLUTION || 'MEDIUM').toUpperCase()] ?? RES.MEDIUM,
        maxOutputTokens: 800,
      },
    });

    const analysis = JSON.parse(r.text || '{}');
    const u = r.usageMetadata;
    return res.status(200).json({
      analysis,
      usage: {
        input: u?.promptTokenCount ?? 0,
        output: (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0),
        total: u?.totalTokenCount ?? 0,
      },
    });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = /429|RESOURCE_EXHAUSTED/.test(msg) ? 429 : 502;
    return res.status(status).json({ error: msg.slice(0, 300) });
  }
}
