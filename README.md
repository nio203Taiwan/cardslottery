# 暖心抽卡 2026（cardslottery 改版）

去年版本每抽一次，就把兩張 2048px 的照片連同「描述氛圍、寫 150 字」的提示送給 `gemini-3-flash-preview`，而且沒有限制模型的思考量（Gemini 3 預設思考程度為 high）。重抽、測試、彩排都會重新付費，同一張卡可能被判讀很多次。

今年改成：

| | 去年 | 今年 |
|---|---|---|
| 何時呼叫 AI | 每次抽卡都呼叫（現場即時） | 活動前判讀一次，結果存在電腦；現場抽卡 **0 次** |
| 同一張卡 | 每被抽到、每次測試都重算 | 永遠只判讀一次；重新匯入同一張照片也不重算 |
| 送出的圖片 | 2 張、2048px、預設解析度 | 1 張、1024px、`MEDIA_RESOLUTION_MEDIUM` |
| 模型思考 | 預設（high） | `thinkingLevel: MINIMAL` |
| 輸出 | 約 150 字自由文字 | JSON 四個短欄位，上限 800 tokens |
| 模型 | gemini-3-flash-preview | 預設 gemini-3.1-flash-lite（可用 `GEMINI_MODEL` 換） |
| API 金鑰 | 打包進前端 JS，任何人都看得到 | 只存在 Vercel 伺服器（`/api/analyze`） |

判讀頁面會即時顯示「已呼叫幾次、共用多少 tokens、平均每張多少」，可以自己對照。

## 新功能

- **暖心溫度計**：大螢幕右側。每抽出一張卡依「預計分享張數」自動升溫，最後一張讀完剛好 100°C；按 H（暖心手勢）每次 +1.5°C，但在最後一張之前最多到 96°C，不會提前沸騰。到達沸點跳出「全場一起說：謝謝你！」。
- **預先判讀與人工確認**：AI 只整理「善意行動、感受詞、卡片全文、祝福」；輔導室勾選「可上螢幕」的卡，才會在大螢幕顯示提示。
- **資料不怕 F5**：照片、判讀結果、抽卡紀錄、溫度都存在這台電腦的瀏覽器（IndexedDB）。
- **朗讀配樂**：可匯入「念感恩卡背景音樂」的 MP3，抽卡時自動淡入，沸點時淡出。
- **復原**：按錯手勢或多抽一輪，按 U 退回上一步（抽出的卡會放回）。
- **換電腦**：判讀頁可匯出／匯入 JSON；在活動中心電腦匯入同一批照片後，再匯入 JSON 即可，不必重新判讀。

## 現場快捷鍵（抽卡舞台）

空白鍵／Enter 抽卡・H 暖心手勢加溫・U 復原・M 配樂・F 全螢幕・Esc 關閉放大圖

## 更新到原本的 cardslottery 專案

1. 到 GitHub 的 `cardslottery` 儲存庫，刪除舊檔（`services/geminiService.ts`、`utils/imageUtils.ts`、`components/ProgressBar.tsx`、`metadata.json`），再把本資料夾全部檔案上傳覆蓋（不要上傳 `node_modules`、`dist`）。
2. Vercel 會自動重新部署。**原本的環境變數 `API_KEY` 不用改**，伺服器端會直接讀它。
3. 建議（選用）在 Vercel → Settings → Environment Variables 新增 `ACCESS_CODE`（通關密語），存檔後 Redeploy。之後判讀頁要輸入同一組密語才能呼叫 AI，網址外流也不會被盜刷。
4. **建議換一把新的 Gemini API Key**：去年的金鑰被打包在公開的 JS 裡，可能已被別人取得。到 Google AI Studio 建新金鑰、刪舊金鑰，再更新 Vercel 的 `API_KEY` 並 Redeploy。
5. 活動中心電腦請開正式網址 **https://cardslottery.vercel.app**（校網首頁也連這個）。帶亂碼的部署網址（例如 `cardslottery-1q6pzw5zx-…vercel.app`）會要求登入 Vercel。

## 活動前流程（建議）

1. 輔導室把同意公開的卡拍照（請用 JPG；iPhone 的 HEIC 請先轉檔），放進 Drive 資料夾。
2. 在要上台的那台電腦開正式網址 →「1 匯入」選整個資料夾。
3. 「2 預先判讀」→ 按「判讀尚未完成的 N 張」，等進度跑完。
4. 輔導室逐張檢查文字，勾「可上螢幕」；不適合的卡勾「排除」。
5. 「3 抽卡舞台」→ 設定「每次抽幾張」與「預計分享張數」→ 彩排。
6. 彩排完按「設定 → 重設溫度計與抽卡紀錄」，正式開始。

## 本機開發

```bash
npm install
npm run dev          # 介面（不含 AI）
npx vercel dev       # 含 /api/analyze，需在 .env 放 API_KEY
npm run build        # 打包
```

## 檔案

```
api/analyze.ts            伺服器端：呼叫 Gemini（一次一張、JSON 輸出）
App.tsx                   狀態與流程：匯入、判讀、抽卡、溫度計、配樂
components/Importer.tsx   1 匯入（含配樂）
components/Prepare.tsx    2 預先判讀與確認
components/Stage.tsx      3 抽卡舞台
components/Thermometer.tsx 暖心溫度計
components/Snowfall.tsx   飄雪（修正去年速度公式）
components/ImageModal.tsx 放大檢視
services/db.ts            IndexedDB
services/analyze.ts       前端呼叫 /api/analyze
utils/image.ts            壓縮（顯示 1600px／AI 1024px）
```
