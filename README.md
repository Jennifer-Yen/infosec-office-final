# InfoSec.Office 辦公室逃脫

[正式網站](https://infosec-office-final.vercel.app/) · [三分鐘專案介紹](https://youtu.be/p7rNWw3iMUQ) · [正式站操作 Demo](https://youtu.be/p3oOuj-UHm0)


生成式 AI 課程期末專案。三個場景共十題，支援匿名訓練、重試、日誌、教材追問及結案案例。

## 本機執行

使用 Node.js 22 LTS 或更新版本。依序執行 npm ci 與 npm run dev，再開啟終端顯示的本機網址。本機預設以 PGlite 保存資料。若要啟用 Gemini，將 .env.example 複製為 .env 並填入自己的 GEMINI_API_KEY。

## 正式部署

Vercel 使用伺服器端 DATABASE_URL 連接 Supabase PostgreSQL。GEMINI_API_KEY 只設於伺服器環境。匿名場次使用應用程式的瀏覽器憑證；同一瀏覽器可續玩，尚無跨裝置帳號登入或場次認領。

## 驗證

npm run lint、npm test、npm run build。測試使用隔離資料庫及模擬模型。
