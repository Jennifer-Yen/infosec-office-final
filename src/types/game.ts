export interface ChoiceOption {
  id: string;
  text: string;
}

export interface RiskQuestion {
  id: string;
  versionId: string;
  sceneId: string;
  title: string;
  type: 'Password' | 'Social Engineering' | 'Physical Security' | 'Data Protection';
  description: string;
  choices: ChoiceOption[];


  // 🎯 核心修改：讓每一題從 Excel 讀出來時，都能直接帶有自己的熱點座標與標籤
  x: number;      // 0 ~ 1 的純數值
  y: number;      // 0 ~ 1 的純數值
  width: number;  // 0 ~ 1 的純數值
  height: number; // 0 ~ 1 的純數值
  label: string;  // 熱點懸停時顯示的文字
  objectImage?: string;
}

export interface Hotspot {
  id: string; // matches RiskQuestion.id
  x: number; // 0 to 1
  y: number; // 0 to 1
  width: number; // 0 to 1
  height: number; // 0 to 1
  label?: string;
  objectImage?: string;
}

export interface Scene {
  id: string;
  name: string;
  description: string;
  image: string;
  hotspots: Hotspot[];
  thumbnail: string;
}

export interface AnswerEvent {
  id: string;
  questionId: string;
  versionId: string;
  sceneId: string;
  title: string;
  choice: string;
  correct: boolean;
  hinted: boolean;
  attempt: number;
  elapsedSeconds: number;
  submittedAt: string;
  delta: number;
  score: number;
  explanation: string;
  tip: string;
}

export interface Training {
  id: string;
  nickname: string;
  questions: RiskQuestion[];
  events: AnswerEvent[];
  completedRiskIds: string[];
  hintedRiskIds: string[];
  score: number;
  sceneTimes: Record<string, number>;
  activeSceneId: string | null;
  activeTimerToken: string | null;
  finished: boolean;
}

export interface Source {
  id: string;
  title: string;
  publisher: string;
  date: string;
  sourceVersion?: string;
  url: string;
  summary: string;
  limitation: string;
}

export interface LearningFeedback {
  mode: 'gemini' | 'materials';
  points: { text: string; sourceIds: string[] }[];
  sources: Source[];
  limitation?: string;
  cases?: Source[];
  fallbackReason?: 'timeout' | 'validation' | 'provider' | 'quota' | 'unconfigured';
  validationReason?: 'citation' | 'format' | 'teaching';
}

export interface ChatTurn {
  question: string;
  answer: string;
}

export interface LearningStats {
  total: number;
  completed: number;
  firstCorrect: number;
  firstAccuracy: number;
  wrong: number;
  retries: number;
  hints: number;
  hintedQuestions: number;
  categories: { tag: string; attempted: number; firstCorrect: number; wrong: number; retries: number; hinted: number }[];
}

export interface LearningReport {
  stats: LearningStats;
  feedback: LearningFeedback;
  cases: { source: Source; reason: string }[];
  readings?: Source[];
}
