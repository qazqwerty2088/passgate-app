export type InterviewLevel = "high" | "univ";
export type LevelMeta = {
  id: InterviewLevel;
  label: string;
  subtitle: string;
  description: string;
};

export const LEVELS: LevelMeta[] = [
  {
    id: "high",
    label: "고등학교",
    subtitle: "고교 입학 면접",
    description: "중학교 생기부·자소서 기반, 학습태도·인성·가치관 중심",
  },
  {
    id: "univ",
    label: "대학교",
    subtitle: "대학 입학 면접",
    description: "고교 생기부·자소서 기반, 전공 적합성·학업 계획·인성",
  },
];

export type InterviewMode =
  | { kind: "count"; count: number }
  | { kind: "timed"; minutes: number }
  | { kind: "unlimited" };

export type QuestionDifficulty = "warmup" | "core" | "pressure" | "followup";

export type InterviewQuestion = {
  id: string;
  difficulty: QuestionDifficulty;
  text: string;
  reason?: string;
};

export type TurnStatus =
  | "asking" // AI reading question aloud
  | "thinking" // pressure countdown
  | "answering" // user speaking/typing
  | "reviewing" // AI deciding follow-up
  | "skipped"; // user couldn't answer, AI moved on

export type Turn = {
  questionId: string;
  question: string;
  difficulty: QuestionDifficulty;
  transcript: string;
  status: TurnStatus;
  skipped: boolean;
  interrupted: boolean; // interrupted mid-question or mid-answer
  interruptedByAi?: boolean; // AI cut off user mid-answer
  startedAt: number;
  endedAt?: number;
};

export type FeedbackItem = {
  question: string;
  difficulty: QuestionDifficulty;
  answer: string;
  skipped: boolean;
  scores: {
    content: number;
    clarity: number;
    attitude: number;
    total: number;
  };
  comment: string;
  exampleAnswer?: string;
  keywords: string[];
};

export type FeedbackSummary = {
  overall: number;
  strengths: string[];
  improvements: string[];
  advice: string;
  items: FeedbackItem[];
};
