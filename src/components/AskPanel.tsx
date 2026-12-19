import { useEffect, useId, useRef, useState } from 'react';
import { MessageSquare, Plus, Send } from 'lucide-react';
import { useGame } from '../store/GameContext';
import type { LearningFeedback, Source } from '../types/game';
import { hasSensitiveInput, redactQuestion } from '../utils/questionPrivacy';
import { FeedbackContent } from './LearningFeedback';
import { ASSISTANT_PROMPTS, REPORT_ASSISTANT_PROMPTS } from '../data/assistantPrompts';
import { readDiscussion, writeDiscussion } from '../utils/discussionStorage';
import { MATERIAL_REVIEW_REVISION } from '../data/materialPolicy';
import { reviewedFeedback } from '../utils/reviewedFeedback';

type Turn = { question: string; feedback: LearningFeedback };
type Conversation = { id: string; turns: Turn[]; draft: string; error: string };

const emptyConversation = (): Conversation => ({ id: crypto.randomUUID(), turns: [], draft: '', error: '' });

export function AskPanel({ eventId, suggested, onCases, onBusyChange }: {
  eventId?: string;
  suggested: string;
  onCases?: (sources: Source[], question: string) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { ask, training } = useGame();
  const storageKey = `${MATERIAL_REVIEW_REVISION}:${training?.id}:${eventId ?? 'report'}`;
  const fieldId = useId();
  const [conversations, setConversations] = useState<Conversation[]>(() => readDiscussion(storageKey, [emptyConversation()]));
  const [activeId, setActiveId] = useState(() => '');
  const active = conversations.find((item) => item.id === activeId) ?? conversations[0];
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const request = useRef<AbortController | null>(null);
  const [seconds, setSeconds] = useState(0);
  const transcript = useRef<HTMLDivElement>(null);
  const count = [...active.draft].length;
  const exhausted = active.turns.length >= 5;
  const latestStored = active.turns.at(-1)?.feedback;
  const latest = latestStored && reviewedFeedback(latestStored);
  useEffect(() => () => { request.current?.abort(); onBusyChange?.(false); }, [onBusyChange]);
  useEffect(() => {
    writeDiscussion(storageKey, conversations.map((item) => ({ ...item, draft: '', error: '' })));
  }, [storageKey, conversations]);

  function updateConversation(id: string, change: Partial<Conversation>) {
    setConversations((items) => items.map((item) => item.id === id ? { ...item, ...change } : item));
  }

  useEffect(() => {
    if (!busy) return;
    const started = performance.now();
    setSeconds(0);
    const interval = window.setInterval(() => setSeconds(Math.floor((performance.now() - started) / 1000)), 1000);
    return () => window.clearInterval(interval);
  }, [busy]);

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [active.id, active.turns.length, busy]);

  function openConversation() {
    if (busy || conversations.length >= 3 || !active.turns.length) return;
    const next = emptyConversation();
    setConversations((items) => [...items, next]);
    setActiveId(next.id);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!active.draft.trim() || sending.current || exhausted || count > 500) return;
    if (hasSensitiveInput(active.draft)) {
      updateConversation(active.id, { draft: redactQuestion(active.draft),
        error: '已遮蔽疑似帳密或個資，尚未送出。請確認保留的問句不含真實秘密，再按送出。' });
      return;
    }
    const question = redactQuestion(active.draft);
    if (!question.replace(/\[已移除[^\]]*\]/g, '').trim()) {
      updateConversation(active.id, { error: '請輸入不含敏感資訊的資安問題。' });
      return;
    }
    const id = active.id;
    sending.current = true;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    onBusyChange?.(true);
    updateConversation(id, { error: '' });
    try {
      const history = active.turns.map((turn) => {
        const current = reviewedFeedback(turn.feedback);
        return { question: turn.question,
          answer: [...current.points.map((point) => point.text), current.limitation ?? ''].join('\n').slice(0, 2200) };
      });
      const feedback = await ask(question, eventId, history, controller.signal);
      if (feedback.cases?.length) onCases?.(feedback.cases, question);
      updateConversation(id, { turns: [...active.turns, { question, feedback }], draft: '' });
    } catch (failure) {
      updateConversation(id, { error: controller.signal.aborted ? '已取消等待，本次未加入對話。' : (failure as Error).message });
    } finally {
      sending.current = false;
      request.current = null;
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return <section className="rounded-2xl border border-indigo-100 bg-white p-4 md:p-5" aria-labelledby={`${fieldId}-title`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 id={`${fieldId}-title`} className="flex items-center gap-2 font-bold text-indigo-900">
        <MessageSquare className="h-5 w-5" />{eventId ? '和助手討論這題' : '和助手討論本次訓練'}
      </h3>
      <span className="text-xs text-slate-600">本對話 {active.turns.length} / 5 次</span>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {conversations.length > 1 && conversations.map((item, index) => <button type="button" key={item.id} disabled={busy}
        aria-pressed={item.id === active.id} onClick={() => setActiveId(item.id)}
        className={`max-w-full truncate rounded-lg px-3 py-2 text-sm font-bold ${item.id === active.id
          ? 'bg-indigo-100 text-indigo-900' : 'bg-slate-100 text-slate-600'}`}>
        對話 {index + 1}{item.turns[0] ? ` · ${item.turns[0].question.slice(0, 12)}` : ''}
      </button>)}
      {active.turns.length > 0 && conversations.length < 3 && <button type="button" onClick={openConversation}
        disabled={busy} className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-bold text-indigo-700 disabled:opacity-50">
        <Plus className="size-4" />開啟新對話（{conversations.length} / 3）
      </button>}
    </div>
    {active.turns.length > 0 && !exhausted && <p className="mt-2 text-xs text-slate-600">
      同一主題可直接追問；想討論其他主題時，再開啟新對話。
    </p>}
    <p className="mt-2 text-xs text-slate-500">{eventId ? '同一作答' : '本次訓練'}最多三段對話、每段五次；已完成的問答可在關閉視窗或重新整理後接續。</p>
    <div ref={transcript} role="log" aria-label="對話紀錄" aria-live="polite"
      className="mt-3 max-h-[28rem] space-y-4 overflow-y-auto rounded-xl bg-slate-50 p-3 md:p-4">
      {!active.turns.length && <p className="py-3 text-sm leading-relaxed text-slate-600">
        {eventId ? '可以問處置理由、下一步該怎麼做，或有哪些相關案例。' : '可以討論本次作答，也可以接著追問資安觀念。'}
      </p>}
      {active.turns.map((turn, index) => {
        const feedback = reviewedFeedback(turn.feedback);
        const cases = feedback.cases ?? [];
        return <article key={index} className="space-y-3">
        <p className="ml-8 break-words whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-indigo-600 p-3 text-sm text-white">{turn.question}</p>
        <div className="mr-3 rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-3 md:mr-8">
          <p className="mb-2 text-xs font-bold text-indigo-700">{feedback.mode === 'gemini' ? 'AI 助手' : '助手 · 教材引導'}</p>
          <FeedbackContent feedback={feedback} conversational showCases={!onCases && /案例|新聞/.test(turn.question)} showMode={false}
            showLimitation={feedback !== turn.feedback || !feedback.points.length} />
          {onCases && /案例|新聞|延伸閱讀/.test(turn.question) && cases.length > 0 &&
            <a href="#learning-cases" className="mt-3 inline-block text-sm font-bold text-indigo-700 underline">查看這次推薦的 {cases.length} 則案例</a>}
        </div>
      </article>; })}
      {busy && <div className="flex flex-wrap items-center gap-3"><p role="status" className="text-xs text-indigo-700">正在整理回答… {seconds} 秒</p>
        <button type="button" onClick={() => request.current?.abort()} className="rounded-lg px-3 py-2 text-sm font-bold text-slate-700 underline">取消等待</button></div>}
    </div>
    {latest?.mode === 'materials' && latest.points.length > 0 && latest.limitation &&
      <details className="mt-2 text-xs text-slate-600"><summary className="cursor-pointer">為什麼使用教材引導？</summary><p className="mt-2">{latest.limitation}</p></details>}
    {exhausted ? <p className="mt-4 rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">
      本對話已完成五次提問。{conversations.length < 3 ? '需要換個主題時，可開啟新對話。' : '本次最多三個對話，仍可切換回看回答。'}
    </p> : <form onSubmit={submit} className="mt-4 space-y-2">
      <label htmlFor={fieldId} className="block text-sm font-bold text-slate-700">{active.turns.length ? '接著追問' : '你的問題'}</label>
      <div className="flex flex-wrap gap-2">{[...new Set([suggested, ...(eventId ? ASSISTANT_PROMPTS : REPORT_ASSISTANT_PROMPTS)])].map((prompt) =>
        <button key={prompt} type="button" disabled={busy}
          onClick={() => updateConversation(active.id, { draft: prompt, error: '' })}
          className="rounded-lg bg-indigo-50 px-2 py-1 text-left text-xs font-medium text-indigo-700 disabled:opacity-50">{prompt}</button>)}</div>
      <textarea id={fieldId} value={active.draft} rows={2} maxLength={1000} disabled={busy}
        onChange={(event) => updateConversation(active.id, { draft: event.target.value, error: '' })}
        aria-describedby={`${fieldId}-description`}
        className="block w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-indigo-500" />
      <p id={`${fieldId}-description`} className="text-xs text-slate-600">請勿輸入真實帳密、個資或機密。對話保存在本分頁，關閉分頁或結束裝置使用後清除。</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`text-xs ${count > 500 ? 'text-rose-700' : 'text-slate-600'}`}>{count} / 500 字</span>
        <button type="submit" disabled={busy || !active.draft.trim() || count > 500}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
          <Send className="size-4" />{busy ? '回覆中…' : active.draft.includes('[已移除') ? '確認內容並送出' : active.turns.length ? '送出追問' : '送出問題'}
        </button>
      </div>
      {active.error && <p role="alert" className="text-sm text-rose-700">{active.error}</p>}
    </form>}
  </section>;
}

