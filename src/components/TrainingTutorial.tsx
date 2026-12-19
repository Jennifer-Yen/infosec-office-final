import { useState } from 'react';
import { ArrowLeft, ArrowRight, Search, ShieldCheck, MessageSquare } from 'lucide-react';

const steps = [
  { title: '觀察，再點擊', icon: Search,
    text: '進入場景後先閱讀任務，再開始計時。觀察人物與物件，點擊你覺得可疑的位置。',
    detail: '試著自己找線索。每按一次提示會立即扣 50 分，分數可以低於 0。' },
  { title: '選擇你的處置', icon: ShieldCheck,
    text: '選好答案再送出。答對加 100 分、答錯扣 20 分。答錯後可返回場景重新嘗試。',
    detail: '每次作答都會存入安全防禦日誌。返回地圖會保存用時，之後可繼續排查。' },
  { title: '追問，理解理由', icon: MessageSquare,
    text: '作答後可追問原因，查看教材來源與真實案例。完成十題後，在地圖開啟結案報告。',
    detail: '可在同一瀏覽器接續訓練。共用裝置請在首頁使用「結束此裝置使用」。' },
];

export function TrainingTutorial({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0);
  const current = steps[step];
  const Icon = current.icon;
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5 font-ui">
    <section aria-labelledby="tutorial-title" className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-lg md:p-9">
      <p className="mb-5 text-sm font-bold text-indigo-700">操作教學 · {step + 1} / {steps.length}</p>
      <Icon className="mb-4 size-10 text-indigo-600" aria-hidden="true" />
      <h1 id="tutorial-title" className="mb-4 text-3xl font-game text-slate-900">{current.title}</h1>
      <p className="leading-relaxed text-slate-700">{current.text}</p>
      <p className="mt-4 rounded-xl bg-indigo-50 p-4 text-sm leading-relaxed text-indigo-950">{current.detail}</p>
      <div className="mt-6 flex flex-wrap justify-between gap-3">
        <button type="button" onClick={() => step ? setStep(step - 1) : onComplete()}
          className="flex items-center gap-1 rounded-xl px-3 py-3 font-bold text-slate-600">
          <ArrowLeft className="size-4" />{step ? '上一步' : '略過教學'}
        </button>
        <button type="button" onClick={() => step === steps.length - 1 ? onComplete() : setStep(step + 1)}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-bold text-white">
          {step === steps.length - 1 ? '前往訓練地圖' : '下一步'}<ArrowRight className="size-4" />
        </button>
      </div>
    </section>
  </main>;
}
