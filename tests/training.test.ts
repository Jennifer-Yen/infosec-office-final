import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openLocalDatabase } from '../server/db';
import { askQuestion, checkGemini, draftScenario, getReport, redactQuestion } from '../server/learning';
import { importMaterials, loadMaterials, CASE_QUESTIONS, RETIRED_MATERIAL_IDS } from '../server/materials';
import { QUESTION_TAIWAN_SOURCES } from '../server/taiwanMaterials';
import { importQuestionBank, readQuestionBank } from '../server/questionBank';
import { changeTimer, createPlayer, playerId, readTraining, requestHint, startTraining, submitAnswer } from '../server/training';
import { ASSISTANT_PROMPTS, REPORT_ASSISTANT_PROMPTS } from '../src/data/assistantPrompts';
import { performance } from 'node:perf_hooks';
import { anchorScene, sceneElapsedMs, sceneExpired, SCENE_LEASE_MS } from '../server/sceneClock';
import { bindSceneLifecycle } from '../src/utils/sceneLifecycle';
import { readDiscussion, writeDiscussion, clearDiscussions } from '../src/utils/discussionStorage';
import { QUESTION_GUIDES } from '../server/assistantGuidance';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FeedbackContent } from '../src/components/LearningFeedback';
import type { LearningFeedback } from '../src/types/game';

test('退回來源的舊對話不顯示失效推論，保留可用的程式紀錄並提示重新提問', () => {
  const feedback: LearningFeedback = { mode: 'materials', points: [
    { text: '本次錯答一次', sourceIds: [] },
    { text: '退回來源衍生的舊推論', sourceIds: ['CARD-TW-OFFICE'] },
  ], sources: [{ id: 'CARD-TW-OFFICE', title: '已退回來源', url: 'https://example.invalid/withdrawn',
    publisher: 'test', date: '未標示', summary: '舊摘要', limitation: '' }] };
  const html = renderToStaticMarkup(createElement(FeedbackContent, { feedback }));
  assert.ok(html.includes('本次錯答一次'));
  assert.ok(!html.includes('退回來源衍生的舊推論'));
  assert.ok(!html.includes('https://example.invalid/withdrawn'));
  assert.ok(html.includes('教材已更新'));
  const generated = renderToStaticMarkup(createElement(FeedbackContent, { feedback: { ...feedback, mode: 'gemini' } }));
  assert.ok(!generated.includes('本次錯答一次'), '引用退回來源的AI舊文不重新冒充核准教材');
});

test('作者審核修訂：自己的資料、授權白板、保守風險描述與分開的 USB 情境', async () => {
  const bank = await readQuestionBank();
  const q = (id: string) => bank.find((item) => item.id === id)!;
  for (const id of ['exposed_id_card', 'printer_docs', 'whiteboard_info', 'malicious_qr', 'bait_usb', 'password_sticky', 'unlocked_pc', 'unknown_usb']) {
    assert.equal(q(id).versionId, `${id}@3`);
  }
  assert.match(q('exposed_id_card').description, /你的/);
  assert.doesNotMatch(q('exposed_id_card').knowledgeTip, /唯一/);
  assert.match(q('printer_docs').description, /你.*列印/);
  assert.match(q('whiteboard_info').choices.find((c) => c.id === q('whiteboard_info').correctChoiceId)!.text, /授權.*保留/);
  assert.match(q('whiteboard_info').knowledgeTip, /憑證|密碼/);
  assert.match(q('malicious_qr').correctExplanation, /可能/);
  assert.doesNotMatch(q('bait_usb').correctExplanation, /這通常是/);
  assert.match(q('password_sticky').description, /你自己/);
  assert.match(q('password_sticky').choices.find((c) => c.id === q('password_sticky').correctChoiceId)!.text, /更換/);
  assert.match(q('unlocked_pc').description, /你要/);
  assert.match(q('unlocked_pc').knowledgeTip, /Windows.*Win.*macOS.*Control.*Command/);
  assert.doesNotMatch(q('unknown_usb').knowledgeTip, /許多勒索/);
  assert.doesNotMatch(q('unknown_usb').incorrectExplanation, /韌體/);
  assert.notEqual(QUESTION_GUIDES.bait_usb.reason, QUESTION_GUIDES.unknown_usb.reason);
  assert.doesNotMatch(QUESTION_GUIDES.unknown_usb.reflect, /薪資|標籤/);
});

test('同場同題討論保存並隔離，結束使用只清除討論、不動其他儲存', () => {
  const rows = new Map<string, string>([['other', 'keep']]);
  const storage = { get length() { return rows.size; }, key: (i: number) => [...rows.keys()][i] ?? null,
    getItem: (key: string) => rows.get(key) ?? null, setItem: (key: string, value: string) => rows.set(key, value),
    removeItem: (key: string) => { rows.delete(key); }, clear: () => rows.clear() } as Storage;
  const turns = [{ id: 'one', turns: [{ question: '處置理由', feedback: { points: [] } }], draft: '', error: '' }];
  writeDiscussion('training-one:event-one', turns, storage);
  assert.deepEqual(readDiscussion('training-one:event-one', [], storage), turns);
  assert.deepEqual(readDiscussion('training-two:event-one', [], storage), []);
  clearDiscussions(storage);
  assert.deepEqual(readDiscussion('training-one:event-one', [], storage), []);
  assert.equal(storage.getItem('other'), 'keep');
});

test('切到背景與離開會暫停，返回只同步不自動開始，移除監聽後不重送', () => {
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
  const page = new EventTarget();
  const calls: string[] = [];
  const cleanup = bindSceneLifecycle(document as unknown as Document, page as unknown as Window, {
    pause: () => calls.push('pause'), restore: () => calls.push('restore'), leave: () => calls.push('save'),
  });
  document.visibilityState = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  page.dispatchEvent(new Event('pagehide'));
  document.visibilityState = 'visible';
  document.dispatchEvent(new Event('visibilitychange'));
  page.dispatchEvent(new Event('pageshow'));
  assert.deepEqual(calls, ['pause', 'pause', 'save', 'restore', 'restore']);
  cleanup();
  page.dispatchEvent(new Event('pagehide'));
  assert.equal(calls.length, 5);
});

test('計時使用單調時鐘，校時不造成跳動且失聯計時有上限', (t) => {
  let mono = 100;
  t.mock.method(performance, 'now', () => mono);
  const scene = { id: randomUUID(), elapsed_ms: 3500, started_at: new Date(100_000) };
  anchorScene(scene);
  mono += 2500;
  assert.equal(sceneElapsedMs(scene, 100_000 + 86400_000), 6000);
  assert.equal(sceneElapsedMs(scene, 1), 6000);
  assert.equal(sceneExpired(scene, 86400_000), false);
  mono += SCENE_LEASE_MS;
  assert.equal(sceneExpired(scene, 1), true);
  assert.equal(sceneElapsedMs(scene, 1), 3500 + SCENE_LEASE_MS);
  anchorScene({ ...scene, started_at: null });
  assert.equal(sceneElapsedMs({ ...scene, id: randomUUID() }, 86400_000), 3500 + SCENE_LEASE_MS);
  assert.equal(sceneExpired({ ...scene, id: randomUUID() }, 1), true);
});

test('失聯自動暫停，延遲的舊暫停與心跳不會影響新一輪計時', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'infosec-timer-'));
  const db = await openLocalDatabase(join(root, 'database'));
  t.after(async () => { await db.close(); await rm(root, { recursive: true, force: true }); });
  const versions = await importQuestionBank(db);
  const owner = (await playerId(db, await createPlayer(db)))!;
  const other = (await playerId(db, await createPlayer(db)))!;
  const id = randomUUID();
  await startTraining(db, owner, id, '計時測試', versions);
  const first = await changeTimer(db, owner, id, 'entrance', true);
  assert.ok(first.activeTimerToken);
  const renewed = await changeTimer(db, owner, id, 'entrance', false, { token: first.activeTimerToken!, heartbeat: true });
  assert.equal(renewed.activeTimerToken, first.activeTimerToken);
  await db.query(`UPDATE scene_sessions SET started_at = now() - interval '1 day' WHERE session_id = $1 AND scene_id = 'entrance'`, [id]);
  const expired = await readTraining(db, owner, id);
  assert.equal(expired.activeSceneId, null);
  assert.equal(expired.activeTimerToken, null);
  assert.ok(expired.sceneTimes.entrance <= first.sceneTimes.entrance + SCENE_LEASE_MS / 1000 + 1);
  assert.equal((await readTraining(db, owner, id)).sceneTimes.entrance, expired.sceneTimes.entrance);
  const again = await changeTimer(db, owner, id, 'entrance', true);
  assert.notEqual(again.activeTimerToken, first.activeTimerToken);
  const stale = await changeTimer(db, owner, id, 'entrance', false, { token: first.activeTimerToken! });
  assert.equal(stale.activeTimerToken, again.activeTimerToken);
  const oldBeat = await changeTimer(db, owner, id, 'entrance', false, { token: first.activeTimerToken!, heartbeat: true });
  assert.equal(oldBeat.activeTimerToken, again.activeTimerToken);
  await assert.rejects(() => changeTimer(db, other, id, 'entrance', false, { token: again.activeTimerToken! }), { status: 404 });
  const stopped = await changeTimer(db, owner, id, 'entrance', false, { token: again.activeTimerToken! });
  assert.equal(stopped.activeSceneId, null);
  const lateBeat = await changeTimer(db, owner, id, 'entrance', false, { token: again.activeTimerToken!, heartbeat: true });
  assert.equal(lateBeat.activeSceneId, null);
});

test('每題的簡短處置追問在沒有 AI 時仍有題目解說', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'infosec-explanation-'));
  const db = await openLocalDatabase(join(directory, 'database'));
  const key = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  t.after(async () => {
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
    await db.close();
    await rm(directory, { recursive: true, force: true });
  });
  const bank = await readQuestionBank();
  const versions = await importQuestionBank(db);
  await importMaterials(db);
  const owner = (await playerId(db, await createPlayer(db)))!;
  const id = randomUUID();
  await startTraining(db, owner, id, '解說測試', versions);
  const materials = await loadMaterials(db);
  assert.ok(materials.every((source) => !RETIRED_MATERIAL_IDS.includes(source.id)));
  assert.ok(!CASE_QUESTIONS['CASE-LASTPASS-2025'].includes('unlocked_pc'));
  assert.equal(QUESTION_GUIDES.password_sticky.sourceId, 'CARD-TW-NCCU-PASSWORD');
  assert.equal(QUESTION_GUIDES.malicious_qr.sourceId, 'CARD-QR-VERIFY');
  const material = (id: string) => materials.find((source) => source.id === id)!;
  assert.doesNotMatch(material('CARD-VISITORS').summary, /櫃台|代刷|尾隨/);
  assert.doesNotMatch(material('CARD-VERIFY').summary, /制服|工單|總務|櫃台/);
  assert.doesNotMatch(material('CARD-USB').summary, /記錄.*位置|位置.*時間|移交/);
  assert.doesNotMatch(material('CARD-DESK').summary, /清除|授權整理|他人資料/);
  assert.doesNotMatch(material('CARD-SCREEN').summary, /提醒|通報/);
  assert.doesNotMatch(material('CARD-CREDENTIALS').summary, /便條|白板|貼螢幕/);
  for (const question of bank) {
    assert.ok(QUESTION_TAIWAN_SOURCES[question.id]?.some((id) => materials.some((m) => m.id === id && m.locale === 'zh-TW')), `${question.id} 應有可用臺灣教材`);
  }
  for (const question of bank) {
    await changeTimer(db, owner, id, question.sceneId, true);
    const wrongChoice = question.choices.find((choice) => choice.id !== question.correctChoiceId)!;
    const { event } = await submitAnswer(db, owner, id, question.versionId, wrongChoice.id, randomUUID());
    for (const prompt of new Set(['處置理由', '怎麼處理', '風險是什麼', '為什麼', ...ASSISTANT_PROMPTS, '如何安全記錄密碼？'])) {
      if (prompt === '如何安全記錄密碼？' && question.id !== 'password_sticky') continue;
      const feedback = await askQuestion(db, owner, id, prompt, event.id);
      assert.ok(feedback.points.length > 0, `${question.id}: ${prompt} 不應是空回答`);
      assert.ok(feedback.points.some((p) => /[？?]/.test(p.text)) || (/案例|新聞/.test(prompt) && feedback.cases?.length), `${question.id}: 應引導思考或直接提供所問案例`);
      assert.ok(feedback.points.every((p) => !p.text.includes(question.correctExplanation)), `${question.id}: 不應直接貼答題評語`);
      assert.ok(feedback.points.every((p) => !p.text.includes('建議處置：')), `${question.id}: 不應直接列出答案`);
      assert.doesNotMatch(feedback.limitation ?? '', /教材不足/);
      assert.ok(feedback.sources.length > 0 || (/案例|新聞/.test(prompt) && feedback.cases?.length), `${question.id}: 引導需要有教材依據或可查閱案例`);
      assert.ok(feedback.points.every((p) => p.sourceIds.every((sourceId) => feedback.sources.some((s) => s.id === sourceId))));
    }
    const firstTurn = await askQuestion(db, owner, id, '處置理由', event.id);
    if (['bait_usb', 'unknown_usb'].includes(question.id)) {
      const incident = await askQuestion(db, owner, id, '我已經插了這個USB，現在該怎麼辦？', event.id);
      const text = incident.points.map((point) => point.text).join(' ');
      assert.match(text, /資訊窗口/);
      assert.doesNotMatch(text, /立刻斷|立即斷|先斷|拔掉|關機/);
      assert.match(text, /不能代替事故應變程序/);
      assert.ok(incident.sources.some((source) => source.id === QUESTION_GUIDES[question.id].sourceId));
      assert.ok(incident.sources.some((source) => source.id === 'CARD-TW-USB'));
    }
    if (question.id === 'tailgating') {
      const reporting = await askQuestion(db, owner, id, '有哪些通報重點要記下來？', event.id,
        [{ question: '我已經讓他進來了，下一步呢？', answer: '請依公司程序通報。' }]);
      assert.ok(reporting.points.some((p) => /時間|位置/.test(p.text)), '合理通報追問應有具體解說');
      assert.doesNotMatch(reporting.limitation ?? '', /超出/);
      const cases = await askQuestion(db, owner, id, '有哪些相關案例？', event.id);
      assert.ok(cases.cases?.every((source) => !source.id.includes('QR')), '尾隨不可套用 QR 海報案例');
      const afterReporting = await askQuestion(db, owner, id, '有哪些相關案例？', event.id,
        [{ question: '有哪些通報重點要記下來？', answer: reporting.points.map((p) => p.text).join('\n') }]);
      assert.ok(afterReporting.cases?.length, '通報後詢問案例仍應保留原題上下文');
      assert.doesNotMatch(afterReporting.limitation ?? '', /超出/);
    }
    const followup = await askQuestion(db, owner, id, '下一步該怎麼做', event.id, [{ question: '處置理由', answer: firstTurn.points.map((p) => p.text).join('\n') }]);
    assert.notEqual(firstTurn.points[0].text, followup.points[0].text, `${question.id}: 追問下一步應有不同回應`);
    await submitAnswer(db, owner, id, question.versionId, question.correctChoiceId, randomUUID());
  }
});

test('匿名場次、計時、逐次作答、報告與有來源的追問', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'infosec-test-'));
  const directory = join(root, 'database');
  let db = await openLocalDatabase(directory);
  const originalKey = process.env.GEMINI_API_KEY;
  const originalLimit = process.env.AI_DAILY_LIMIT;
  delete process.env.GEMINI_API_KEY;
  delete process.env.AI_DAILY_LIMIT;
  t.after(async () => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    if (originalLimit === undefined) delete process.env.AI_DAILY_LIMIT;
    else process.env.AI_DAILY_LIMIT = originalLimit;
    await db.close();
    await rm(root, { recursive: true, force: true });
  });

  const bank = await readQuestionBank();
  const versionIds = await importQuestionBank(db);
  await importMaterials(db);
  assert.equal(bank.length, 10);
  const token = await createPlayer(db);
  const owner = (await playerId(db, token))!;
  const other = (await playerId(db, await createPlayer(db)))!;
  assert.notEqual(owner, other);
  assert.equal(await playerId(db, owner), null);
  const id = randomUUID();
  const nickname = '同名學員（測試）';
  const initial = await startTraining(db, owner, id, nickname, versionIds);
  await startTraining(db, other, randomUUID(), nickname, versionIds);
  assert.equal(initial.nickname, nickname);
  assert.ok(initial.questions.every((q) => !Object.hasOwn(q, 'correctChoiceId') &&
    !q.choices.some((choice) => Object.hasOwn(choice, 'isCorrect'))));
  await assert.rejects(() => readTraining(db, other, id), { status: 404 });
  await assert.rejects(() => getReport(db, owner, id, false), { status: 409 });

  const choose = (questionId: string, correct = true, requestId = randomUUID()) => {
    const q = bank.find((item) => item.id === questionId)!;
    const choice = correct ? q.correctChoiceId : q.choices.find((c) => c.id !== q.correctChoiceId)!.id;
    return submitAnswer(db, owner, id, q.versionId, choice, requestId);
  };
  await assert.rejects(() => choose('tailgating'), { status: 409 });
  await changeTimer(db, owner, id, 'entrance', true);
  const firstId = randomUUID();
  const [first, duplicate] = await Promise.all([choose('tailgating', true, firstId), choose('tailgating', true, firstId)]);
  assert.equal(first.event.score, 100);
  assert.equal(duplicate.event.id, first.event.id);
  await assert.rejects(() => choose('tailgating', false, firstId), { status: 409 });
  await assert.rejects(() => choose('tailgating'), { status: 409 });
  const wrong = await choose('fake_maintenance', false);
  assert.equal(wrong.event.delta, -20);
  assert.equal(wrong.event.score, 80);
  assert.equal(wrong.event.attempt, 1);
  assert.equal(wrong.training.events.length, 2);
  await assert.rejects(() => askQuestion(db, other, id, '穿制服是否足以證明身分？', wrong.event.id), { status: 404 });
  const perQuestion = await askQuestion(db, owner, id, '穿制服是否足以證明身分？', wrong.event.id);
  assert.ok(perQuestion.sources.some((s) => s.id === 'CARD-VERIFY'));
  assert.equal(perQuestion.fallbackReason, 'unconfigured');
  assert.ok(perQuestion.cases?.some((source) => source.id === 'CASE-MA-2025'));
  assert.ok(perQuestion.cases?.every((source) => !source.id.includes('QR')));
  assert.ok(perQuestion.points.some((p) => p.text.includes('獨立') || p.text.includes('制服')));
  assert.equal((await askQuestion(db, owner, id, '宇宙有多大？', wrong.event.id)).sources.length, 0);

  await db.query(`UPDATE scene_sessions SET started_at = now() - interval '15 seconds'
    WHERE session_id = $1 AND scene_id = 'entrance'`, [id]);
  const paused = await changeTimer(db, owner, id, 'entrance', false);
  assert.equal(paused.activeSceneId, null);
  assert.ok(paused.sceneTimes.entrance >= 15);
  const continued = await changeTimer(db, owner, id, 'entrance', true);
  assert.ok(continued.sceneTimes.entrance >= paused.sceneTimes.entrance);
  assert.ok((await readTraining(db, owner, id)).sceneTimes.entrance >= paused.sceneTimes.entrance);
  const corrected = await choose('fake_maintenance');
  assert.equal(corrected.event.attempt, 2);
  assert.ok(corrected.training.events.some((e) => e.id === wrong.event.id && !e.correct));
  const hintId = randomUUID();
  const hinted = await requestHint(db, owner, id, 'entrance', hintId);
  assert.equal(hinted.riskId, 'exposed_id_card');
  assert.equal(hinted.training.score, 130);
  const repeatedHint = await requestHint(db, owner, id, 'entrance', hintId);
  assert.equal(repeatedHint.riskId, hinted.riskId);
  assert.equal(repeatedHint.training.score, 130);
  const awarded = await choose(hinted.riskId);
  assert.equal(awarded.event.delta, 100);
  assert.equal(awarded.training.activeSceneId, null);
  assert.equal((await changeTimer(db, owner, id, 'entrance', true)).activeSceneId, null);
  for (const sceneId of ['public', 'personal']) {
    await changeTimer(db, owner, id, sceneId, true);
    for (const q of bank.filter((q) => q.sceneId === sceneId)) await choose(q.id);
  }
  const complete = await readTraining(db, owner, id);
  assert.equal(complete.score, 930);
  assert.equal(complete.finished, true);
  assert.equal(complete.events.length, 11);
  assert.equal(complete.activeSceneId, null);
  assert.equal(complete.completedRiskIds.length, 10);
  const report = await getReport(db, owner, id, false);
  assert.equal(report.stats.completed, 10);
  assert.equal(report.stats.firstAccuracy, 90);
  assert.equal(report.stats.wrong, 1);
  assert.equal(report.stats.retries, 1);
  assert.equal(report.stats.hints, 1);
  assert.ok(report.cases.some((c) => c.source.id === 'CASE-MA-2025' && c.reason.includes('假冒維修人員')));
  const outdated = structuredClone(report.feedback);
  assert.ok(outdated.sources.length > 0);
  const outdatedSourceId = outdated.sources[0].id;
  outdated.sources[0].summary = '已撤回的教材摘要';
  outdated.points.push({ text: '已撤回的教材摘要', sourceIds: [outdatedSourceId] });
  await db.query('UPDATE learning_reports SET feedback=$2::jsonb WHERE session_id=$1', [id, JSON.stringify(outdated)]);
  const revised = await getReport(db, owner, id, false);
  assert.ok(revised.feedback.points.every((point) => !point.text.includes('已撤回的教材摘要')));
  assert.equal(revised.stats.firstAccuracy, 90);
  assert.match(revised.feedback.limitation!, /教材已修訂/);
  await db.query('UPDATE learning_reports SET feedback=$2::jsonb WHERE session_id=$1', [id, JSON.stringify({ ...outdated, mode: 'gemini' })]);
  const outdatedAI = await getReport(db, owner, id, false);
  assert.equal(outdatedAI.feedback.mode, 'materials');
  assert.equal(outdatedAI.feedback.points.length, 0, '舊來源的生成評論不可冒充目前審核教材');
  const refreshed = await getReport(db, owner, id, true);
  assert.ok(refreshed.feedback.points.length > 0, '來源已變更時可重新建立報告，即使舊報告是 Gemini');
  assert.equal(refreshed.stats.firstAccuracy, 90);
  const wrongScope = { ...refreshed.feedback,
    limitation: '本次資料中僅有部分身分驗證與授權相關的答題紀錄與對應教材，未涵蓋所有資安主題的檢視。' };
  await db.query('UPDATE learning_reports SET feedback=$2::jsonb WHERE session_id=$1', [id, JSON.stringify(wrongScope)]);
  const correctedScope = await getReport(db, owner, id, false);
  assert.match(correctedScope.feedback.limitation!, /涵蓋全部 10 題/);
  assert.doesNotMatch(correctedScope.feedback.limitation!, /僅有部分/);
  const realSourceLimit = '白板原文僅支持遮蓋，未提供授權清除的具體步驟。';
  await db.query('UPDATE learning_reports SET feedback=$2::jsonb WHERE session_id=$1', [id, JSON.stringify({ ...refreshed.feedback, limitation: realSourceLimit })]);
  assert.equal((await getReport(db, owner, id, false)).feedback.limitation, realSourceLimit, '不能隱藏真正的來源限制');
  const review = await askQuestion(db, owner, id, '我在哪些情境忽略了身分查證？');
  assert.ok(review.points.some((p) => p.text.includes('假冒維修人員')));
  assert.ok(review.points.length <= 3, '弱項追問只談實際錯答與一組引導，避免重複教材');
  assert.ok(!review.cases?.some((source) => source.id === 'CASE-TW-QR-2021'), '身分弱項不應附上首次答對QR題的案例');
  const companyCases = await askQuestion(db, owner, id, '有沒有臺灣企業的真實案例可以看？');
  assert.equal(companyCases.cases?.length, 0, '沒有直接相關企業案例時不硬配台積電');
  assert.match(companyCases.points.map((point) => point.text).join(' '), /目前沒有/);
  const taiwanCases = await askQuestion(db, owner, id, '有哪些臺灣 QR Code 案例？');
  assert.ok(taiwanCases.cases?.some((source) => source.id === 'CASE-TW-QR-2021'));
  const reopened = await getReport(db, owner, id, false);
  assert.ok(reopened.cases.some((item) => item.source.id === 'CASE-TW-QR-2021'), '重新載入報告應保留追問案例');
  const polite = await askQuestion(db, owner, id, '如果對方說他認識主管，我怎麼回覆比較禮貌？', wrong.event.id);
  assert.ok(polite.points.some((point) => point.text.includes('可以說：')));
  assert.ok(polite.sources.some((source) => source.id === 'CARD-VERIFY'));
  for (const prompt of REPORT_ASSISTANT_PROMPTS) {
    const response = await askQuestion(db, owner, id, prompt);
    assert.ok(response.points.length > 0, `結案建議問句應可回覆：${prompt}`);
  }

  process.env.GEMINI_API_KEY = 'simulated-gemini-key';
  let embeddingCalls = 0;
  let sawSanitizedQuestion = false;
  const transport = t.mock.method(globalThis, 'fetch', async (url, init) => {
    // All provider requests are simulated. No real account, network or API quota is used.
    const endpoint = String(url);
    const body = JSON.parse(String(init?.body));
    if (endpoint.includes('EmbedContents')) {
      embeddingCalls++;
      return Response.json({ embeddings: body.requests.map(() => ({ values: [0.5, 0.2, 0.1] })) });
    }
    assert.ok(endpoint.includes(':generateContent'));
    assert.ok(Number(new Headers(init?.headers).get('x-server-timeout')) >= 10,
      'Gemini 生成服務要求伺服器 deadline 至少 10 秒');
    const context = JSON.parse(body.contents[0].parts[0].text);
    if (context.question === '請說明風險理由') throw new DOMException('timed out', 'TimeoutError');
    if (context.question === '這題有風險嗎') throw new Error('provider offline');
    assert.equal(JSON.stringify(context).includes(nickname), false);
    if (context.question === '處置理由') {
      return Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify({
        points: [], limitation: '目前教材不足以直接回答。', cases: [],
      }) }] }, finishReason: 'STOP' }] });
    }
    let result: object;
    if (context.material) {
      result = { summary: '透過已知窗口查證來訪維修人員的身分與授權。' };
    } else if (context.topic) {
      result = { background: '新進員工在櫃台接待訪客。', dialogue: ['您好，請稍候，我會向總務查證。'],
        question: '如何核對維修授權？', options: ['聯繫總務', '直接放行', '請對方稍後再來'], correctIndex: 0,
        explanation: '依組織程序確認工單與授權。' };
    } else {
      const source = context.sources.find((s) => s.id === 'CARD-VERIFY') ?? context.sources[0];
      const event = context.events.find((e) => e.id === wrong.event.id) ?? context.events[0];
      const selected = context.caseCandidates.find((c) => c.id === 'CASE-MA-2025');
      if (context.question.includes('[已移除暱稱]')) {
        assert.equal(context.question.includes('secret@example.org'), false);
        sawSanitizedQuestion = true;
      }
      result = {
        points: [{ text: '依既有內部管道確認工作授權。', sourceId: source.id, evidence: source.summary.slice(0, 14), eventId: event.id }],
        limitation: '',
        cases: selected ? [{ id: selected.id, eventId: selected.eventIds[0], reason: '可練習從正式窗口核對授權。' }] : [],
      };
      if (context.question === '這題的處置理由是什麼？'.normalize('NFKC')) {
        (result as { points: { text: string }[] }).points[0].text = '正確答案是直接選擇聯繫總務。';
      }
      if (context.question === '回顧本次維修：後來如何處理？'.normalize('NFKC')) {
        const maintenance = bank.find((question) => question.id === 'fake_maintenance')!;
        (result as { points: { text: string }[] }).points[0].text = `回顧本次紀錄，你後來採取「${maintenance.choices.find((choice) => choice.id === maintenance.correctChoiceId)!.text}」，重點是先查證授權。`;
      }
    }
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(result) }] },
      finishReason: 'STOP' }] });
  });
  await assert.rejects(() => askQuestion(db, owner, id, '聯絡方式 secret@example.org', wrong.event.id), { status: 400 });
  const generated = await askQuestion(db, owner, id, `${nickname}：穿制服是否足以證明身分？`, wrong.event.id);
  assert.equal(generated.mode, 'gemini');
  assert.ok(generated.points.some((point) => /[？?]/.test(point.text)), 'AI 回覆也應包含引導思考');
  assert.ok(sawSanitizedQuestion);
  assert.ok(embeddingCalls >= 2);
  assert.ok(generated.sources.some((source) => source.id === 'CARD-VERIFY'));
  const completedReview = await askQuestion(db, owner, id, '回顧本次維修：後來如何處理？');
  assert.equal(completedReview.mode, 'gemini', '已完成場次的真實處置回顧不可被題內防洩答案規則誤擋');
  const quizReview = await askQuestion(db, owner, id, '回顧本次維修：後來如何處理？', wrong.event.id);
  assert.equal(quizReview.mode, 'materials');
  assert.equal(quizReview.validationReason, 'teaching', '題內仍保留不直接貼最佳處置的教學限制');
  const emptyModel = await askQuestion(db, owner, id, '處置理由', wrong.event.id);
  assert.equal(emptyModel.mode, 'materials');
  assert.equal(emptyModel.fallbackReason, 'validation');
  assert.ok(emptyModel.points.some((point) => /[？?]/.test(point.text)));
  assert.doesNotMatch(emptyModel.limitation ?? '', /教材不足/);
  const directModel = await askQuestion(db, owner, id, '這題的處置理由是什麼？', wrong.event.id);
  assert.equal(directModel.mode, 'materials');
  assert.ok(directModel.points.some((point) => /[？?]/.test(point.text)));
  assert.ok(directModel.points.every((point) => !point.text.includes('正確答案')));
  const timedOut = await askQuestion(db, owner, id, '請說明風險理由', wrong.event.id);
  assert.equal(timedOut.fallbackReason, 'timeout');
  assert.match(timedOut.limitation!, /超過等待時間/);
  const unavailable = await askQuestion(db, owner, id, '這題有風險嗎', wrong.event.id);
  assert.equal(unavailable.fallbackReason, 'provider');
  assert.match(unavailable.limitation!, /服務暫時/);
  const health = await checkGemini();
  assert.equal(health.dimensions, 3);
  const enhanced = await getReport(db, owner, id, true);
  assert.equal(enhanced.feedback.mode, 'gemini');
  const maintenanceCase = enhanced.cases.find((item) => item.source.id === 'CASE-MA-2025');
  assert.ok(maintenanceCase);
  assert.match(maintenanceCase.reason, /假冒維修人員.*曾答錯/);
  assert.ok(enhanced.cases.some((item) => item.source.id === 'CASE-TW-QR-2021'), '重新產生評論也應保留追問案例');
  const draft = await draftScenario(db, 'entrance', '身分查證');
  assert.equal(draft.reviewStatus, 'draft');
  assert.equal((await readQuestionBank()).length, 10);
  transport.mock.restore();
  delete process.env.GEMINI_API_KEY;

  await db.close();
  db = await openLocalDatabase(directory);
  assert.equal(await playerId(db, token), owner);
  assert.deepEqual((await readTraining(db, owner, id)).events, complete.events);
  assert.deepEqual(await getReport(db, owner, id, false), enhanced);
  const fresh = await startTraining(db, owner, randomUUID(), nickname, versionIds);
  assert.equal(fresh.events.length, 0);
  await changeTimer(db, owner, fresh.id, 'entrance', true);
  const floor = await submitAnswer(db, owner, fresh.id, bank.find((q) => q.id === 'fake_maintenance')!.versionId, 'a', randomUUID());
  assert.equal(floor.event.score, -20);
  assert.equal(floor.event.delta, -20);
  const belowZero = await requestHint(db, owner, fresh.id, 'entrance', randomUUID());
  assert.equal(belowZero.training.score, -70);
});

test('自由文字只傳送去除明顯識別資訊後的內容', () => {
  const sample = redactQuestion('想練習通報。email jane@example.com；帳號：employee90；密碼=example!8；手機 0912-345-678；A123456789');
  for (const unavailable of ['jane@example.com', 'employee90', 'example!8', '0912-345-678', 'A123456789']) {
    assert.equal(sample.includes(unavailable), false);
  }
  assert.match(sample, /想練習通報/);
});

test('遮蔽敏感欄位後保留清楚分開的問句，不洩漏含標點或引號的秘密', () => {
  const separated = redactQuestion('測試用 password: EXAMPLE-ONLY-123，為什麼不該張貼？');
  assert.match(separated, /為什麼不該張貼/);
  assert.doesNotMatch(separated, /EXAMPLE-ONLY-123/);
  const quoted = redactQuestion('密碼：「alpha,beta!8」，請問如何改善？');
  assert.match(quoted, /請問如何改善/);
  assert.doesNotMatch(quoted, /alpha|beta/);
  const commaInSecret = redactQuestion('password: alpha,beta!8;gamma');
  assert.doesNotMatch(commaInSecret, /alpha|beta|gamma/);
  const quotedQuestion = redactQuestion('password: "alpha,為什麼這也是密碼"，如何保管？');
  assert.doesNotMatch(quotedQuestion, /alpha|這也是密碼/);
  assert.match(quotedQuestion, /如何保管/);
});
