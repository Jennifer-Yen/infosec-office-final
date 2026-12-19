export { AskPanel } from './AskPanel';
import { ExternalLink } from 'lucide-react';

import type { LearningFeedback, Source } from '../types/game';
import { reviewedFeedback } from '../utils/reviewedFeedback';

export function SourceLink({ source }: { source: Source }) {
  return <a href={source.url} target="_blank" rel="noopener noreferrer"
    className="inline-flex items-center gap-1 font-bold text-indigo-700 underline underline-offset-2">
    {source.title}<ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
  </a>;
}

export function FeedbackContent({ feedback: original, showCases = true, showMode = true, showLimitation = true, conversational = false }: {
  feedback: LearningFeedback; showCases?: boolean; showMode?: boolean; showLimitation?: boolean; conversational?: boolean;
}) {
  const feedback = reviewedFeedback(original);
  const sourceIds = new Set(feedback.points.flatMap((point) => point.sourceIds));
  const sources = feedback.sources.filter((source) => sourceIds.has(source.id));
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-700">
      {showMode && <p className="text-xs font-bold text-indigo-700">{feedback.mode === 'gemini' ? 'AI 教材解說' : '教材解說'}</p>}
      {feedback.points.length > 0 && <ul className="space-y-3">
        {feedback.points.map((point, i) => <li key={i} className={conversational ? 'whitespace-pre-line' : 'rounded-xl bg-slate-50 p-3'}>
          {point.text}
        </li>)}
      </ul>}
      {!!sources.length && <details className="text-xs">
        <summary className="cursor-pointer font-bold text-indigo-700">查看教材來源（{sources.length}）</summary>
        <ul className="mt-2 space-y-3">{sources.map((source) => <li key={source.id} className="space-y-1">
          <SourceLink source={source} />
          <p>{source.publisher} · {source.date}{source.sourceVersion && ` · ${source.sourceVersion}`}</p>
          <p><span className="font-bold">原文摘要：</span>{source.summary}</p>
          {source.limitation && <p className="text-slate-600">{source.limitation}</p>}
        </li>)}</ul>
      </details>}
      {(showLimitation || feedback !== original) && feedback.limitation && <p className="text-slate-600">{feedback.limitation}</p>}
      {showCases && !!feedback.cases?.length && <div className="space-y-3 border-t border-slate-200 pt-3">
        <h4 className="font-bold text-slate-900">案例與延伸閱讀</h4>
        {feedback.cases.map((source) => <article key={source.id} className="space-y-1 rounded-xl bg-indigo-50 p-3">
          <SourceLink source={source} /><p className="text-xs">{source.publisher} · {source.date}</p>
          <p>{source.summary}</p><p className="text-xs text-slate-600">{source.limitation}</p>
        </article>)}
      </div>}
    </div>
  );
}

