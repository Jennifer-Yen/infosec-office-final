import type { LearningFeedback } from '../types/game';
import { RETIRED_MATERIAL_IDS } from '../data/materialPolicy';

// Cached conversations remain historical data, not evidence that a source is still approved.
export function reviewedFeedback(feedback: LearningFeedback): LearningFeedback {
  const retired = (id: string) => RETIRED_MATERIAL_IDS.includes(id);
  const stalePoints = feedback.points.some((point) => point.sourceIds.some(retired));
  const sources = feedback.sources.filter((source) => !retired(source.id));
  const cases = feedback.cases?.filter((source) => !retired(source.id));
  if (!stalePoints && sources.length === feedback.sources.length && cases?.length === feedback.cases?.length) return feedback;
  return { ...feedback,
    mode: stalePoints && feedback.mode === 'gemini' ? 'materials' : feedback.mode,
    points: stalePoints && feedback.mode === 'gemini' ? []
      : feedback.points.filter((point) => !point.sourceIds.some(retired)),
    sources, cases,
    limitation: '教材已更新，引用退回來源的舊回覆已隱藏。原始作答不受影響，請重新提問以取得目前教材的引導。',
  };
}
