import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, ShieldCheck } from 'lucide-react';
import { useGame } from '../store/GameContext';
import type { AnswerEvent, LearningReport, Source } from '../types/game';
import { TAG_LABELS } from '../data/riskTags';
import { AskPanel, FeedbackContent, SourceLink } from '../components/LearningFeedback';
import { AnswerJournal } from '../components/AnswerJournal';
import { RiskModal } from '../components/RiskModal';

export function SummaryPage({ onRestart, onBack }: { onRestart: () => void; onBack: () => void }) {
  const { training, getReport, score, completedRiskIds, questions, sceneTimes } = useGame();
  const [report, setReport] = useState<LearningReport>();
  const [followupCases, setFollowupCases] = useState<LearningReport['cases']>([]);
  const [review, setReview] = useState<AnswerEvent>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [assistantBusy, setAssistantBusy] = useState(false);
  const currentLoad = useRef<Promise<LearningReport> | null>(null);
  const reviewQuestion = questions.find((q) => q.versionId === review?.versionId);
  const cases = [...new Map([
    ...followupCases,
    ...(report?.feedback.cases ?? []).map((source) => ({ source, reason: '本次學習的延伸案例。' })),
    ...(report?.cases ?? []),
  ].map((item) => [item.source.id, item])).values()];

  function addFollowupCases(sources: Source[], question: string) {
    setFollowupCases((previous) => [...new Map([
      ...previous, ...sources.map((source) => ({ source, reason: `延伸自追問「${question}」` })),
    ].map((item) => [item.source.id, item])).values()]);
  }

  async function load(retry = false) {
    const task = currentLoad.current ??= getReport(retry);
    setBusy(true);
    setError('');
    try { setReport(await task); }
    catch (failure) { setError((failure as Error).message); }
    finally {
      if (currentLoad.current === task) currentLoad.current = null;
      setBusy(false);
    }
  }
  useEffect(() => { void load(); }, [training?.id]);

  const seconds = Object.values(sceneTimes).reduce((total, value) => total + value, 0);
  const duration = `${seconds >= 60 ? `${Math.floor(seconds / 60)} 分 ` : ''}${seconds % 60} 秒`;
  const completionRate = questions.length ? Math.round(completedRiskIds.length * 100 / questions.length) : 0;
  const rank = score >= 1000 ? '資安守護大師' : score >= 800 ? '資安專業家' : '資安見習生';

  return <main className="min-h-screen bg-slate-50 px-4 py-8 font-ui md:py-12">
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="rounded-[32px] border-b-4 border-indigo-100 bg-white p-5 shadow-lg md:p-8">
        <div className="flex items-center gap-4">
          <span className="rounded-2xl bg-indigo-100 p-3 text-indigo-700"><ShieldCheck className="size-8" /></span>
          <div>
            <p className="text-sm font-bold text-indigo-700">{rank}</p>
            <h1 className="font-game text-3xl text-slate-900 md:text-4xl">本次訓練結案報告</h1>
            <p className="mt-1 text-slate-600">{training?.nickname}</p>
          </div>
        </div>
        <Metrics items={[['最終得分', score], ['風險排查率', `${completionRate}%`], ['總訓練耗時', duration]]} />
      </header>
      <section className="rounded-3xl bg-white p-5 shadow-sm md:p-7">
        <h2 className="font-game text-2xl text-slate-900">本次學習回饋</h2>
        {busy && <p role="status" className="my-4 text-sm text-slate-600">正在整理訓練紀錄與教材…</p>}
        {error && <p role="alert" className="my-4 text-sm text-rose-700">{error}{' '}
          <button className="font-bold underline" onClick={() => void load(!!report)} disabled={busy}>重試</button>
        </p>}
        {report && <>
          <Metrics items={[
            ['首次正確率', `${report.stats.firstAccuracy}%（${report.stats.firstCorrect}/${report.stats.total}）`],
            ['錯誤次數', report.stats.wrong], ['重試次數', report.stats.retries],
            ['提示使用', `${report.stats.hints} 次 / ${report.stats.hintedQuestions} 題`],
          ]} />
          <div className="mt-5"><FeedbackContent feedback={report.feedback} showCases={false} /></div>
          {report.feedback.mode === 'materials' && <details className="mt-3 text-sm text-slate-600">
            <summary className="cursor-pointer">這份回饋如何產生？</summary>
            <p className="mt-2">目前顯示程式統計與審核教材整理的回饋。AI 可能暫時無法回覆或已達使用額度，可稍後補充 AI 建議。</p>
            <button type="button" disabled={busy} onClick={() => void load(true)}
              className="mt-2 font-bold text-indigo-700 underline disabled:opacity-50">{busy ? '正在整理…' : '補充 AI 學習建議'}</button>
          </details>}
          <details className="mt-5">
            <summary className="cursor-pointer font-bold text-slate-800">各風險主題的作答統計</summary>
            <p className="mt-2 text-xs text-slate-600">一題可涉及多個主題，各列可重疊。</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr>
                  {['風險主題', '首次答對', '答錯', '重試', '提示題數'].map((label) =>
                    <th key={label} scope="col" className="px-2 py-2">{label}</th>)}
                </tr></thead>
                <tbody>{report.stats.categories.map((category) => <tr key={category.tag} className="border-b border-slate-100">
                  <th scope="row" className="px-2 py-2">{TAG_LABELS[category.tag] ?? category.tag}</th>
                  <td className="px-2">{category.firstCorrect}/{category.attempted}</td>
                  <td className="px-2">{category.wrong}</td><td className="px-2">{category.retries}</td>
                  <td className="px-2">{category.hinted}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </details>
        </>}
      </section>
      {(report || cases.length > 0) && <section id="learning-cases" className="scroll-mt-5 rounded-3xl bg-white p-5 shadow-sm md:p-7">
        <h2 className="mb-4 font-game text-2xl text-slate-900">案例與延伸閱讀</h2>
        {!cases.length && <p className="text-sm text-slate-600">目前沒有與本次待加強主題相符的案例，可從下方追問取得延伸閱讀。</p>}
        <ul className="space-y-3">{cases.map(({ source, reason }) => <li key={source.id}
          className="space-y-2 rounded-2xl border border-slate-200 p-4 text-sm text-slate-700">
          <SourceLink source={source} />
          <p className="text-xs text-slate-600">{source.publisher} · <time dateTime={source.date}>{source.date}</time>
            {source.sourceVersion && ` · ${source.sourceVersion}`}</p>
          <p>{source.summary}</p><p className="font-semibold">{reason}</p><p>{source.limitation}</p>
        </li>)}</ul>
      </section>}
      <AskPanel suggested="我在哪些情境忽略了身分查證？" onCases={addFollowupCases} onBusyChange={setAssistantBusy} />
      <details className="rounded-3xl bg-white p-5 shadow-sm">
        <summary className="cursor-pointer font-game text-lg text-slate-900">查看完整安全防禦日誌</summary>
        <div className="mt-4"><AnswerJournal events={training?.events ?? []} onReview={setReview} /></div>
      </details>
      {reviewQuestion && <RiskModal key={review?.id} question={reviewQuestion} previous={review} onClose={() => setReview(undefined)} />}
      <div className="flex flex-wrap gap-3 pt-3">
        <button type="button" disabled={assistantBusy} onClick={onBack} className="flex items-center gap-2 rounded-xl bg-slate-200 px-5 py-3 font-bold disabled:opacity-50">
          <ArrowLeft className="size-5" /> 返回地圖
        </button>
        <button type="button" disabled={assistantBusy} onClick={onRestart} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-bold text-white disabled:opacity-50">
          <RotateCcw className="size-5" /> 重新開始訓練
        </button>
      </div>
    </div>
  </main>;
}

function Metrics({ items }: { items: [string, string | number][] }) {
  return <dl className={`mt-5 grid gap-2 sm:flex ${items.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
    {items.map(([label, value]) => <div key={label} className="flex-1 rounded-2xl bg-indigo-50 p-3">
      <dt className="text-xs font-bold text-indigo-900">{label}</dt>
      <dd className="mt-2 text-lg font-bold text-slate-900">{value}</dd>
    </div>)}
  </dl>;
}
