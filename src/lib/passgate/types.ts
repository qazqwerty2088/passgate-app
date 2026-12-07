export type InterviewLevel = "high" | "univ";
export type InterviewerId = "warm_mentor" | "strict_officer" | "pressure_prof";
export type InterviewTone = "formal" | "conversational";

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

export type PreviousTurnContext = {
  question: string;
  answer: string;
};

export type SchoolBriefing = {
  schoolName: string;
  category: string;
  location: string;
  summary: string;
  foundingPhilosophy?: string;
  keyFacts: string[];
  commonMisconceptions: string[];
  departments?: string[];
  talentProfile?: string;
  signaturePrograms?: string[];
  curriculumHighlights?: string[];
  admissionFocus?: string[];
  recentTrends?: string[];
  sampleSchoolQuestions?: string[];
  source: "ai" | "local";
};

export type VerifySchoolResult = {
  exists: boolean;
  canonical: string;
  level: InterviewLevel;
  category: string;
  location: string;
  shortLocation: string;
  reason?: string;
};

export type PreselectedSchool = {
  canonical: string;
  level: InterviewLevel;
  category?: string;
  location: string;
  shortLocation?: string;
  summary?: string;
  talentProfile?: string;
  departments?: string[];
  signaturePrograms?: string[];
  keyFacts?: string[];
};

export type AcademicGradeRow = {
  id: string;
  term: string;
  subject: string;
  grade: string;
  note: string;
  excluded?: boolean;
};

export type AcademicRecords = {
  gradeRows: AcademicGradeRow[];
  subjectNotes: string;
  creativeActivities: string;
  behaviorReading: string;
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
  praiseLine?: string;
  urgentFixLine?: string;
  intent?: string;
  actionTip?: string;
  comment: string;
  exampleAnswer?: string;
  keywords: string[];
};

export type FeedbackSummary = {
  overall: number;
  praiseLine?: string;
  urgentFixLine?: string;
  strengths: string[];
  improvements: string[];
  advice: string;
  items: FeedbackItem[];
};

export type InterviewRunStats = {
  answeredCount: number;
  totalQuestions: number;
  finalStars: number;
  timeToFiveStarsSec: number | null;
  elapsedSec: number;
  interviewerId: InterviewerId;
  questionScores: { question: string; score: number }[];
};

export type InterviewHistoryItemSummary = {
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
  praiseLine?: string;
  urgentFixLine?: string;
  comment: string;
  exampleAnswer?: string;
};

export type InterviewHistoryEntry = {
  id: string;
  completedAt: number;
  targetSchool: string;
  level: InterviewLevel;
  interviewerId: InterviewerId;
  modeLabel: string;
  durationSec: number;
  overallScore: number;
  contentAvg: number;
  clarityAvg: number;
  attitudeAvg: number;
  answeredCount: number;
  totalCount: number;
  skippedCount: number;
  source: "ai" | "local";
  praiseLine: string;
  urgentFixLine: string;
  advice: string;
  items: InterviewHistoryItemSummary[];
};

export type DailyQuestItem = {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardXp: number;
  rewardCoins: number;
  claimed: boolean;
};

export type WeeklyLeagueEntry = {
  rank: number;
  username: string;
  level: number;
  weeklyXp: number;
  avatarId: string;
  bgId: string;
  equippedBadge?: string;
  petId?: string;
  online?: boolean;
  isMe?: boolean;
};

export type WeeklyLeagueInfo = {
  weekKey: string;
  weekLabel: string;
  tierName: string;
  cohortNumber: number;
  maxSlots: number;
  myRank: number;
  myWeeklyXp: number;
  entries: WeeklyLeagueEntry[];
};

export type PlayerPublicProfile = {
  username: string;
  level: number;
  xp: number;
  coins?: number;
  totalQuestions: number;
  bestFiveStarTimeSec: number | null;
  bestOverallScore?: number;
  interviewsCompleted: number;
  avatarId: string;
  bgId: string;
  equippedBadge?: string;
  petId?: string;
  propId?: string;
  soundPackId?: string;
  fxId?: string;
  battleWins?: number;
  achievements?: string[];
  bio: string;
  online?: boolean;
  updatedAt: number;
};

export type ShopRotationSlot = {
  itemId: string;
  spawnChancePct: number;
  rarity: "common" | "rare" | "epic" | "mystery";
  featuredDiscountPct?: number;
};

export type ShopRotationState = {
  slotIndex: number;
  rotationMs: number;
  startedAt: number;
  nextRefreshAt: number;
  featuredItems: ShopRotationSlot[];
  mysteryAvailable: boolean;
  mysteryChancePct: number;
};

export type PlayerSelfState = {
  profile: PlayerPublicProfile;
  coins: number;
  bananaCount: number;
  ownedItems: string[];
  equippedBadge: string;
  petId: string;
  propId: string;
  soundPackId: string;
  fxId: string;
  battleWins: number;
  battleStreak: number;
  achievements: string[];
  bestOverallScore: number;
  friends: string[];
  incomingRequests: string[];
  outgoingRequests: string[];
  dailyQuests: DailyQuestItem[];
  weeklyLeague: WeeklyLeagueInfo;
};

export type LeaderboardData = {
  mostQuestions: PlayerPublicProfile[];
  fastestFiveStars: PlayerPublicProfile[];
  highestLevel: PlayerPublicProfile[];
};

export type ChatMessage = {
  id: string;
  channel: string;
  from: string;
  fromAvatarId: string;
  fromBgId: string;
  fromLevel: number;
  text: string;
  createdAt: number;
};
