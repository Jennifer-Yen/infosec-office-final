import { ShieldCheck, ShieldAlert } from 'lucide-react';
import type { AnswerEvent } from '../types/game';

const dateTime = new Intl.DateTimeFormat('zh-TW', { dateStyle: 'short', timeStyle: 'medium' });

export function AnswerJournal({ events, onReview }: { events: AnswerEvent[]; onReview: (event: AnswerEvent) => void }) {
  if (!events.length) return <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600">
    完成第一次送出後，這裡會顯示每次作答。
  </p>;
  return <ol className="space-y-3">
    {[...events].reverse().map((event) => (
      <li key={event.id} className={`rounded-2xl border p-3 text-sm ${event.correct
        ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}>
        <button type="button" onClick={() => onReview(event)} className="w-full text-left">
          <span className="flex items-start gap-2 font-bold text-slate-900">
            {event.correct
              ? <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0 text-emerald-700" />
              : <ShieldAlert aria-hidden="true" className="h-5 w-5 shrink-0 text-rose-700" />}
            {event.title}
          </span>
          <span className="mt-1 block text-xs font-bold text-slate-700">
            第 {event.attempt} 次 · {event.correct ? '正確' : '錯誤'} · {event.hinted ? '已提示' : '未提示'}
            {' · '}{event.delta > 0 ? '+' : ''}{event.delta} 分
          </span>
          <span className="mt-1 block break-words text-slate-700">{event.choice}</span>
          <span className="mt-1 block text-xs text-slate-600">{dateTime.format(new Date(event.submittedAt))}
            {' · '}本關 {event.elapsedSeconds} 秒 · 累計 {event.score} 分</span>
          <span className="mt-1 block text-xs font-semibold text-indigo-700 underline">查看回饋與追問</span>
        </button>
      </li>
    ))}
  </ol>;
}
