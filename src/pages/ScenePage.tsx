import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle, Clock, HelpCircle, ListCheck, Play } from 'lucide-react';
import { SCENES, sceneArtwork } from '../data/gameData';
import { ApiError, useGame } from '../store/GameContext';
import { SceneHotspots } from '../components/SceneHotspots';
import { AnswerJournal } from '../components/AnswerJournal';
import { RiskModal } from '../components/RiskModal';
import type { AnswerEvent } from '../types/game';

function formatTime(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

export function ScenePage({ sceneId, onBack }: { sceneId: string; onBack: () => void }) {
  const { training, questions, completedRiskIds, score, timerNotice, timer, hint, answer } = useGame();
  const [riskId, setRiskId] = useState<string | null>(null);
  const [review, setReview] = useState<AnswerEvent>();
  const [hintId, setHintId] = useState<string | null>(null);
  const [operation, setOperation] = useState<'start' | 'hint' | 'pause' | null>(null);
  const [error, setError] = useState('');
  const [ticker, setTicker] = useState(0);
  const [hasAnswer, setHasAnswer] = useState(false);
  const hintRequest = useRef<string | null>(null);
  const scene = SCENES.find((s) => s.id === sceneId);
  const sceneQuestions = questions.filter((q) => q.sceneId === sceneId);
  const artwork = scene ? sceneArtwork(scene, sceneQuestions) : null;
  const completed = sceneQuestions.filter((q) => completedRiskIds.includes(q.id)).length;
  const finished = sceneQuestions.length > 0 && completed === sceneQuestions.length;
  const running = training?.activeSceneId === sceneId;
  const savedSeconds = training?.sceneTimes[sceneId] ?? 0;
  const question = sceneQuestions.find((q) => q.id === riskId || q.versionId === review?.versionId);
  const events = (training?.events ?? []).filter((event) => event.sceneId === sceneId);
  const guide = !running && !finished && !question;

  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    setTicker(0);
    const tick = window.setInterval(() => setTicker(Math.floor((performance.now() - start) / 1000)), 250);
    return () => window.clearInterval(tick);
  }, [training, running]);

  useEffect(() => {
    if (!running && !review && !hasAnswer) setRiskId(null);
  }, [running, review, hasAnswer]);

  async function act(kind: 'start' | 'hint' | 'pause') {
    if (operation) return;
    setOperation(kind);
    setError('');
    try {
      if (kind === 'hint') {
        const id = hintRequest.current ??= crypto.randomUUID();
        setHintId(await hint(sceneId, id));
        hintRequest.current = null;
      } else {
        await timer(sceneId, kind === 'start');
        if (kind === 'pause') onBack();
      }
    } catch (failure) {
      if (kind === 'hint' && failure instanceof ApiError && failure.status < 500) hintRequest.current = null;
      setError((failure as Error).message);
    } finally { setOperation(null); }
  }

  if (!scene || !training) return null;

  return <div className="min-h-screen bg-slate-200 text-slate-800 font-ui">
    <div inert={guide || !!question}>
    <header className="border-b-4 border-slate-200 bg-white px-4 py-4 md:px-8">
      <div className="mx-auto max-w-[1552px] flex flex-wrap justify-between gap-4 items-center">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="返回地圖" disabled={!!operation}
            onClick={() => void act('pause')}
            className="rounded-xl bg-indigo-600 p-2.5 text-white disabled:opacity-50"><ArrowLeft className="size-5" /></button>
          <div><h1 className="text-lg font-game sm:text-xl">{scene.name}</h1><p className="text-sm text-slate-600">{training.nickname}</p></div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-bold">
          <span className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
            <Clock className="size-4" /> 本關 {formatTime(savedSeconds + (running ? ticker : 0))}
          </span>
          <span className="rounded-xl bg-slate-100 px-3 py-2">進度 {completed} / {sceneQuestions.length}</span>
          <span className="rounded-xl bg-indigo-50 px-3 py-2 text-indigo-800">積分 {score}</span>
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-[1600px] p-4 md:p-6">
      {timerNotice && <p role="status" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{timerNotice}</p>}
      <div className="grid gap-4 lg:grid-cols-4 lg:gap-6">
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-3xl bg-white p-2 shadow-lg">
            <SceneHotspots imageSrc={artwork.image}
              alignArtwork={artwork.aligned} hotspots={sceneQuestions} completedIds={completedRiskIds}
              onHotspotClick={(id) => { if (running && !operation) { setHasAnswer(false); setRiskId(id); } }}
              currentHintId={hintId} interactive={running && !operation} />
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
            {finished ? <p className="flex items-center gap-2 font-bold text-emerald-800">
              <CheckCircle className="size-5" /> 本關風險排查完成，計時已停止。
            </p> : <button type="button" onClick={() => void act('hint')} disabled={!running || !!operation}
              className="flex items-center gap-2 rounded-xl bg-amber-100 px-4 py-2.5 font-bold text-amber-900 disabled:opacity-50">
              <HelpCircle className="size-5" />{operation === 'hint' ? '正在儲存提示…' : hintRequest.current ? '重試取得提示' : '取得提示'}
            </button>}
            {!finished && <p className="w-full text-xs text-slate-600">
              每按一次提示立即扣 50 分，答錯扣 20 分，答對加 100 分，可負分。
              {hintId && ` 已提示「${sceneQuestions.find((q) => q.id === hintId)?.title ?? ''}」。`}
            </p>}
            <button type="button" onClick={() => void act('pause')} disabled={!!operation}
              className="rounded-xl bg-slate-100 px-4 py-2.5 font-bold disabled:opacity-50">
              {operation === 'pause' ? '正在儲存用時…' : '返回地圖'}
            </button>
            {error && !guide && <p role="alert" className="w-full text-sm text-rose-700">{error}</p>}
          </div>
        </div>
        <section className="rounded-3xl bg-white p-4 shadow-lg md:p-5">
          <h2 className="mb-4 flex items-center gap-2 font-game text-lg"><ListCheck className="text-indigo-600" />安全防禦日誌</h2>
          <div className="lg:max-h-[58vh] lg:overflow-y-auto pr-1">
            <AnswerJournal events={events} onReview={setReview} />
          </div>
        </section>
      </div>
    </main>
    </div>
    {guide && (
      <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm">
        <section role="dialog" aria-modal="true" aria-labelledby="mission-title"
          onKeyDown={(event) => {
            if (event.key !== 'Tab') return;
            const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
            if (event.shiftKey && document.activeElement === buttons[0]) {
              event.preventDefault(); buttons.at(-1)?.focus();
            } else if (!event.shiftKey && document.activeElement === buttons.at(-1)) {
              event.preventDefault(); buttons[0]?.focus();
            }
          }}
          className="w-full max-w-lg rounded-3xl border-4 border-indigo-50 bg-white p-6 shadow-xl md:p-8">
          <h2 id="mission-title" className="font-game text-3xl">任務說明</h2>
          <p className="my-4 leading-relaxed text-slate-700">{scene.description}請點擊可疑的人物或物件並選擇處置方式。開始或繼續排查後便會計時。</p>
          {timerNotice && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{timerNotice}</p>}
          <ul className="space-y-2 rounded-2xl bg-indigo-50 p-4 text-sm text-slate-700">
            <li>自行觀察並答對 +100 分</li>
            <li>每次取得提示立即扣 50 分</li>
            <li>答錯扣 20 分，可負分</li>
          </ul>
          {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" disabled={!!operation} onClick={() => void act('pause')} className="rounded-xl bg-slate-100 px-4 py-3 font-bold">
              {operation === 'pause' ? '正在儲存用時…' : '返回地圖'}
            </button>
            <button type="button" autoFocus disabled={!!operation} onClick={() => void act('start')}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white disabled:opacity-50">
              <Play className="size-4" />{operation === 'start' ? '正在同步…' : savedSeconds ? '繼續排查' : '開始進行排查'}
            </button>
          </div>
        </section>
      </div>
    )}
    {question && <RiskModal key={review?.id ?? question.id} previous={review} question={question}
      timerPaused={!running && !finished}
      onClose={() => { setRiskId(null); setReview(undefined); setHasAnswer(false); }}
      onAnswer={async (choiceId, id) => {
        setHasAnswer(true);
        try {
          const event = await answer(question.versionId, choiceId, id);
          if (event.correct && hintId === event.questionId) setHintId(null);
          return event;
        } catch (failure) { setHasAnswer(false); throw failure; }
      }} />}
  </div>;
}
