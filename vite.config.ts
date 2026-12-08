import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 金鑰不再打包進前端：AI 判讀改由 /api/analyze（Vercel 伺服器端）呼叫 Gemini。
export default defineConfig({
  plugins: [react()],
});
