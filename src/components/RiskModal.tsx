import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Lightbulb, X } from 'lucide-react';
import type { AnswerEvent, RiskQuestion } from '../types/game';
import { ApiError } from '../store/GameContext';
import { AskPanel } from './LearningFeedback';
import { cn } from '../utils/cn';

interface RiskModalProps {
  question: RiskQuestion;
  previous?: AnswerEvent;
  timerPaused?: boolean;
  onClose: () => void;
  onAnswer?: (choiceId: string, requestId: string) => Promise<AnswerEvent>;
}

export function RiskModal({ question, previous, timerPaused = false, onClose, onAnswer }: RiskModalProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState(previous);
  const request = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [needsSync, setNeedsSync] = useState(false);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const canClose = !busy && !unconfirmed && !assistantBusy;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (before?.isConnected) before.focus();
    };
  }, []);

  async function submit() {
    if (!selected || !onAnswer || busy || needsSync) return;
    const id = request.current ??= crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      setResult(await onAnswer(selected, id));
      setUnconfirmed(false);
    } catch (failure) {
      const status = failure instanceof ApiError ? failure.status : 503;
      setError((failure as Error).message);
      setUnconfirmed(status >= 500);
      setNeedsSync(status === 401 || status === 404 || status === 409);
      if (status < 500) request.current = null;
    } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-4 bg-slate-900/80 backdrop-blur-sm">
      <motion.div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && canClose) onClose();
          if (event.key === 'Tab' && dialog.current) {
            const items = [...dialog.current.querySelectorAll<HTMLElement>(
              'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), summary'
            )].filter((item) => item.getClientRects().length);
            if (!items.length || (event.shiftKey && (document.activeElement === items[0] || document.activeElement === dialog.current))
              || (!event.shiftKey && document.activeElement === items.at(-1))) {
              event.preventDefault();
              (event.shiftKey ? items.at(-1) : items[0])?.focus();
            }
          }
        }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92dvh] focus:outline-none">
        <header className="p-4 md:p-6 bg-amber-50 flex gap-3 items-center border-b border-amber-100">
          <span aria-hidden="true" className="bg-amber-100 rounded-xl p-2 text-xl">{result?.correct ? '✅' : '⚠️'}</span>
          <h2 id={titleId} className="flex-1 text-lg md:text-2xl font-game text-amber-900">{question.title}</h2>
          {canClose && <button type="button" aria-label="關閉題目" onClick={onClose}
            className="rounded-lg p-2 text-slate-600 hover:bg-amber-100"><X className="h-5 w-5" /></button>}
        </header>
        <div className="p-4 md:p-7 overflow-y-auto space-y-4">
          {timerPaused && result && <p role="status" className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">
            關卡計時已暫停，可繼續閱讀與討論。返回場景後按「繼續排查」再開始計時。
          </p>}
          {!result ? <>
            <p className="whitespace-pre-line text-base leading-relaxed font-semibold text-slate-700">{question.description}</p>
            <fieldset aria-label="處置選項" disabled={busy || unconfirmed || needsSync} className="space-y-3">
              {question.choices.map((choice) => (
                <label key={choice.id} className={cn('flex cursor-pointer gap-3 rounded-2xl border-2 p-4 text-slate-700',
                  selected === choice.id ? 'border-indigo-400 bg-indigo-50' : 'border-slate-100 bg-slate-50')}>
                  <input type="radio" name={titleId} value={choice.id} checked={choice.id === selected}
                    onChange={() => setSelected(choice.id)} className="mt-1 accent-indigo-600" />
                  <span>{choice.text}</span>
                </label>
              ))}
            </fieldset>
          </> : <>
            <div className={cn('p-4 md:p-6 rounded-2xl flex gap-3 border', result.correct
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900')}>
              {result.correct ? <CheckCircle2 className="size-7 shrink-0" /> : <AlertCircle className="size-7 shrink-0" />}
              <div>
                <h3 className="text-lg font-bold">{result.correct ? '處置正確' : '這個處置可能帶來風險'}</h3>
                <p className="my-2 text-sm">第 {result.attempt} 次 · {result.hinted ? '已使用提示' : '未使用提示'}
                  {' · '}{result.delta > 0 ? '+' : ''}{result.delta} 分</p>
                <p className="break-words text-sm font-semibold">你的選擇：{result.choice}</p>
                <p className="mt-2 leading-relaxed">{result.explanation}</p>
              </div>
            </div>
            <div className="flex gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-amber-900">
              <Lightbulb className="size-6 shrink-0" />
              <div><h3 className="font-bold">資安小撇步</h3><p className="mt-1 text-sm leading-relaxed">{result.tip}</p></div>
            </div>
            <AskPanel eventId={result.id} onBusyChange={setAssistantBusy} suggested={question.id === 'fake_maintenance'
              ? '穿制服是否足以證明身分？' : '這題的處置理由是什麼？'} />
          </>}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        </div>
        <footer className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50 p-4 md:p-5">
          {(unconfirmed || needsSync) && <button type="button" disabled={busy} onClick={() => window.location.reload()}
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-bold text-slate-700">重新整理並同步</button>}
          {result ? <button type="button" disabled={!canClose} onClick={onClose}
            className="flex-1 rounded-xl bg-slate-800 px-4 py-3 font-bold text-white disabled:opacity-50">
            {assistantBusy ? '等待回答，或先取消等待' : previous ? '返回日誌' : result.correct ? '清除風險並繼續' : '返回場景重試'}
          </button> : <button type="button" onClick={() => void submit()} disabled={!selected || busy || needsSync}
            className="flex-1 rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white disabled:opacity-50">
            {busy ? '正在儲存作答…' : unconfirmed ? '重試儲存作答' : '送出作答'}
          </button>}
        </footer>
      </motion.div>
    </div>
  );
}
