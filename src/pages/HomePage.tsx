import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Shield, ArrowRight, Play } from 'lucide-react';
import { useGame } from '../store/GameContext';

interface HomePageProps {
  onStart: (nickname: string) => Promise<void>;
  onResume: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onStart, onResume }) => {
  const { training, loading, restoreError, canRestore, synchronize, endDeviceSession } = useGame();
  const reduceMotion = useReducedMotion();
  const [nickname, setNickname] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);

  async function endUse() {
    setEnding(true);
    setError('');
    try { await endDeviceSession(); setConfirmEnd(false); }
    catch (failure) { setError((failure as Error).message); }
    finally { setEnding(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!nickname.trim() || pending) return;
    setPending(true);
    setError('');
    try { await onStart(nickname.trim()); }
    catch (failure) { setError((failure as Error).message); }
    finally { setPending(false); }
  }
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 relative overflow-hidden font-ui">
      {/* Background patterns */}
      <div className="absolute top-0 left-0 w-full h-full opacity-5 pointer-events-none">
        <div className="absolute top-10 left-10 w-64 h-64 border-8 border-indigo-600 rounded-full" />
        <div className="absolute bottom-20 right-20 w-96 h-96 border-8 border-indigo-600 rounded-full" />
      </div>

      <motion.div 
        initial={reduceMotion ? false : { opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="max-w-4xl w-full text-center z-10"
      >
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-full mb-8 border-2 border-indigo-100">
          <Shield className="w-5 h-5 shrink-0" />
          <span className="font-bold tracking-tight font-ui">互動式資安風險管理訓練</span>
        </div>
        
        <h1 className="text-[clamp(2.4rem,11vw,6rem)] font-game text-slate-800 mb-6 tracking-tight">
          InfoSec<span className="text-indigo-600">.</span>Office
        </h1>
        
        <p className="text-xl md:text-2xl text-slate-500 mb-4 max-w-2xl mx-auto leading-relaxed font-ui font-medium">
          辦公室隱藏著許多不為人知的資安陷阱。你有信心能找出所有的漏洞，並成為合格的資安守護者嗎？
        </p>

        <a href="https://youtu.be/p7rNWw3iMUQ" target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-2 mb-8 font-semibold text-indigo-700 underline underline-offset-4 hover:text-indigo-900">
          <Play aria-hidden="true" className="h-4 w-4" />
          觀看三分鐘專案介紹（YouTube）
        </a>

        <form onSubmit={submit} className="mx-auto max-w-sm flex flex-col gap-4 items-center">
          <div className="w-full text-left">
            <label htmlFor="nickname" className="block mb-2 font-bold text-slate-700">訓練暱稱</label>
            <input id="nickname" value={nickname} maxLength={24} required disabled={pending}
              onChange={(event) => setNickname(event.target.value)}
              className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 focus:border-indigo-500 focus:outline-none"
              placeholder="輸入 1–24 字的暱稱" />
            <p className="mt-2 text-xs leading-relaxed text-slate-600">開始挑戰會建立新場次。要接續原場次，請按下方「繼續上次訓練」。暱稱供顯示，紀錄由此瀏覽器的匿名身分保護。</p>
          </div>
          <button
            type="submit" disabled={!nickname.trim() || loading || pending || ending}
            className="group px-10 py-5 bg-indigo-600 text-white text-2xl font-game rounded-[32px] shadow-[0_20px_50px_rgba(79,70,229,0.3)] border-b-8 border-indigo-800 hover:bg-indigo-700 transition-all flex items-center gap-3 transform hover:scale-105 active:scale-95 disabled:opacity-50"
          >
            <Play className="w-6 h-6 fill-current" />
            {pending ? '正在建立訓練…' : error ? '重試開始挑戰' : '開始挑戰'}
            <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
          </button>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        </form>
        {training && !pending && <section className="mx-auto mt-6 max-w-sm rounded-2xl border border-indigo-100 bg-white p-4 text-left">
          <p className="mb-2 text-sm text-slate-700">這台瀏覽器保留了「{training.nickname}」的匿名身分。共用裝置的下一位使用者也可能接續。</p>
          <button type="button" onClick={onResume} disabled={ending || loading}
            className="mt-6 font-bold text-indigo-700 hover:underline">
            {training.finished ? '查看上一場結案' : '繼續上次訓練'}（{training.nickname}）
          </button>
          <button type="button" disabled={ending || loading} onClick={() => setConfirmEnd(true)}
            className="mt-3 block text-sm font-bold text-slate-700 underline">結束此裝置使用</button>
          {confirmEnd && <div className="mt-3 space-y-3 border-t border-slate-200 pt-3 text-sm">
            <p>結束後會移除此裝置的續訓憑證。已保存紀錄仍在資料庫，這台瀏覽器將無法再取回。確認結束？</p>
            <div className="flex gap-3">
              <button type="button" disabled={ending} onClick={() => void endUse()} className="rounded-lg bg-slate-800 px-3 py-2 text-white">
                {ending ? '處理中…' : '確認結束使用'}
              </button>
              <button type="button" disabled={ending} onClick={() => setConfirmEnd(false)} className="underline">保留續訓</button>
            </div>
          </div>}
        </section>}
        {loading && <p role="status" className="mt-4 text-slate-600">正在同步訓練紀錄…</p>}
        {restoreError && <div role="alert" className="mt-4 text-sm text-rose-700">
          {restoreError} {canRestore && <button type="button" onClick={() => void synchronize()} className="underline">重新同步</button>}
        </div>}

      </motion.div>

      {/* Feature section */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5, duration: 1 }}
        className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl w-full"
      >
        {[
          { title: '觀察辦公室', desc: '探索三個場景，點擊可疑人物或物件，找出十項日常資安風險。', icon: '🔍' },
          { title: '練習做決定', desc: '選擇處置方式、閱讀正誤理由。答錯後可重試，逐次作答都會留下紀錄。', icon: '🛡️' },
          { title: '從案例中學習', desc: '向 AI 追問教材依據，搭配真實案例理解風險，結案後查看個人化回饋。', icon: '💡' }
        ].map((f, i) => (
          <div key={i} className="bg-white p-8 rounded-[32px] shadow-sm border-b-4 border-slate-200 text-center hover:translate-y-[-4px] transition-transform">
            <div className="text-4xl mb-4">{f.icon}</div>
            <h3 className="text-xl font-game text-slate-800 mb-2">{f.title}</h3>
            <p className="text-slate-500 font-ui font-medium">{f.desc}</p>
          </div>
        ))}
      </motion.div>

      <footer className="w-full text-center text-slate-400 text-sm mt-auto pt-8 pb-4 z-10">
        © 2026 互動式資安風險管理團隊 | Designed by 顏均慈
      </footer>
    </div>
  );
};
