import type { InterviewLevel } from "@/lib/passgate/types";

export type PastQuestionCategory =
  "motivation" | "inquiry" | "personality" | "pressure";

export type PastQuestionItem = {
  id: string;
  level: InterviewLevel;
  schoolTypeLabel: string;
  category: PastQuestionCategory;
  categoryLabel: string;
  question: string;
  followUp: string;
  intent: string;
  tip: string;
};

export const PAST_QUESTION_CATEGORIES: {
  id: PastQuestionCategory | "all";
  label: string;
}[] = [
  { id: "all", label: "전체 유형" },
  { id: "motivation", label: "지원동기 · 진로" },
  { id: "inquiry", label: "자기주도 · 탐구" },
  { id: "personality", label: "인성 · 상황" },
  { id: "pressure", label: "압박 · 꼬리질문" },
];

export const PAST_QUESTIONS: PastQuestionItem[] = [
  {
    id: "pq-high-1",
    level: "high",
    schoolTypeLabel: "외고 · 국제고 공통 기출",
    category: "motivation",
    categoryLabel: "지원동기 · 진로",
    question:
      "일반고에서도 외국어나 사회 탐구를 배울 수 있는데, 굳이 우리 학교에 진학해야 하는 이유가 무엇인가요?",
    followUp:
      "우리 학교 교육과정 중 어떤 과목이나 프로그램이 본인의 목표와 가장 맞닿아 있나요?",
    intent:
      "단순 인지도나 진학 실적이 아니라 지원 학교만의 특화 커리큘럼을 실제 조사했는지 확인합니다.",
    tip: "학교의 특정 전공어 심화 수업이나 국제교류·세미나 활동 이름을 짚고, 중학교 때 해온 관심사와 연결해 2문장으로 답하세요.",
  },
  {
    id: "pq-high-2",
    level: "high",
    schoolTypeLabel: "자사고 자기주도학습전형 기출",
    category: "inquiry",
    categoryLabel: "자기주도 · 탐구",
    question:
      "중학교 때 스스로 학습 계획을 세웠다가 실패했던 경험이 있다면, 원인을 무엇으로 보고 어떻게 수정했나요?",
    followUp:
      "바꾼 공부법을 적용한 뒤 성적이나 이해도가 실제로 어떻게 달라졌는지 구체적으로 말해 보세요.",
    intent:
      "완벽한 성공담보다 실패를 진단하고 학습 전략을 스스로 고쳐 나간 메타인지 과정을 봅니다.",
    tip: "‘열심히 했다’ 대신 ‘문제집 양만 늘렸다가 오답 원인 분석 노트로 바꿨다’처럼 행동 변화를 수치나 기간과 함께 말하세요.",
  },
  {
    id: "pq-high-3",
    level: "high",
    schoolTypeLabel: "과학고 · 영재학교 구술 기출",
    category: "inquiry",
    categoryLabel: "자기주도 · 탐구",
    question:
      "자소서에 적은 실험에서 예상과 다른 결과가 나왔을 때, 오차의 원인을 실험 도구 탓이 아닌 설계 문제로 검증해 본 적이 있나요?",
    followUp:
      "변수를 하나만 남기고 나머지를 통제하기 위해 어떤 대조군을 추가로 설정했나요?",
    intent:
      "활동 나열에 그치지 않고 탐구 과정의 논리적 검증 능력을 실제로 갖췄는지 확인합니다.",
    tip: "실험 전체를 길게 설명하지 말고 ‘틀렸던 가설 → 통제한 변수 → 다시 측정한 결과’ 순으로 짧게 끊어 답하세요.",
  },
  {
    id: "pq-high-4",
    level: "high",
    schoolTypeLabel: "특목고 · 일반고 인성 면접 기출",
    category: "personality",
    categoryLabel: "인성 · 상황",
    question:
      "모둠 수행평가에서 발표 전날까지 자료를 전혀 보내지 않는 친구가 있다면, 본인이라면 당장 어떻게 행동하겠습니까?",
    followUp:
      "그 친구가 개인 사정 때문에 힘들어하고 있었다면, 점수보다 배려를 우선시할 건가요?",
    intent:
      "공동체 안에서 갈등을 회피하거나 혼자 떠안기보다, 소통·책임감·배려의 균형을 어떻게 잡는지 봅니다.",
    tip: "상황 확인(연락·원인 파악) → 마감 전 가능한 최소 역할 재조정 → 발표 후 피드백 순으로 현실적인 대처를 제시하세요.",
  },
  {
    id: "pq-high-5",
    level: "high",
    schoolTypeLabel: "자사고 · 외고 압박 기출",
    category: "pressure",
    categoryLabel: "압박 · 꼬리질문",
    question:
      "방금 말한 동아리 성과는 친구들과 함께 만든 결과 같은데, 그중에서 지원자 본인이 빠졌으면 못 했을 일은 정확히 무엇인가요?",
    followUp:
      "그렇다면 그 역할은 다른 조원이 대신 맡았어도 똑같은 결과가 나오지 않았을까요?",
    intent:
      "모둠 성과의 공을 과장하는지 검증하고, 지원자 개인의 실질적 기여도를 분리해 냅니다.",
    tip: "‘조장을 맡았다’ 같은 직책 대신, 본인이 직접 설계한 기준표·설문 문항·중재 방식 하나를 정확히 짚으세요.",
  },
  {
    id: "pq-univ-1",
    level: "univ",
    schoolTypeLabel: "서울권 주요대 학생부종합 기출",
    category: "motivation",
    categoryLabel: "지원동기 · 진로",
    question:
      "1학년 때와 3학년 때 진로 희망이 달라졌는데, 학과 선택의 기준이 바뀐 결정적 계기가 있었나요?",
    followUp:
      "이전 진로와 관련해 쌓아 온 탐구 경험은 현재 지원 전공에서 어떻게 이어질 수 있습니까?",
    intent:
      "진로 변경 자체를 감점으로 보지 않고, 변화의 맥락과 전공 탐색의 논리적 연결성을 확인합니다.",
    tip: "단순 흥미 변화가 아니라 ‘어떤 교과 수업/탐구에서 새로운 문제의식을 발견했는지’를 전환점으로 설명하세요.",
  },
  {
    id: "pq-univ-2",
    level: "univ",
    schoolTypeLabel: "자연 · 이공계열 학종 기출",
    category: "inquiry",
    categoryLabel: "자기주도 · 탐구",
    question:
      "세특에 적힌 심화 탐구 주제를 비전공자도 이해할 수 있게 핵심 원리 한 가지만 30초 안에 설명해 보세요.",
    followUp:
      "그 원리를 적용할 때 가장 크게 영향을 미치는 가정이나 한계 조건은 무엇인가요?",
    intent:
      "보고서 문장을 외운 것이 아니라 교과 개념을 자기 언어로 소화해 응용할 수 있는지 검증합니다.",
    tip: "전문 용어를 나열하지 말고 ‘핵심 질문 → 사용한 원리 → 현실에 쓰이는 이유’ 세 단계로 압축해 말하세요.",
  },
  {
    id: "pq-univ-3",
    level: "univ",
    schoolTypeLabel: "인문 · 사회계열 제시문 기출",
    category: "inquiry",
    categoryLabel: "자기주도 · 탐구",
    question:
      "본인이 탐구한 사회 현상의 해결책이 실제 정책으로 도입된다면, 가장 먼저 반발할 집단과 부작용은 무엇일까요?",
    followUp:
      "그 반발을 감수하면서까지 해당 방안을 추진해야 하는 근거가 있나요?",
    intent:
      "한쪽 주장만 옹호하지 않고 다각적 이해관계와 한계까지 고려하는 비판적 사고력을 봅니다.",
    tip: "먼저 자신의 주장에 대한 반론과 비용을 솔직히 인정한 뒤, 보완 장치를 함께 제시하면 설득력이 높아집니다.",
  },
  {
    id: "pq-univ-4",
    level: "univ",
    schoolTypeLabel: "의약학 · 사범대 인성 상황 기출",
    category: "personality",
    categoryLabel: "인성 · 상황",
    question:
      "규정상 예외를 두면 안 되는 상황에서, 절박한 사정을 호소하는 동료의 부탁을 받았다면 어떻게 판단하겠습니까?",
    followUp:
      "원칙을 지켰을 때 상대방과의 관계가 틀어지더라도 같은 선택을 유지할 수 있나요?",
    intent:
      "윤리적 딜레마 상황에서 공적 기준과 공감 능력 사이를 어떤 원칙으로 조율하는지 확인합니다.",
    tip: "원칙 준수를 분명히 밝히되, 규정 안에서 도울 수 있는 대안 경로를 함께 안내하겠다는 태도를 보여 주세요.",
  },
  {
    id: "pq-univ-5",
    level: "univ",
    schoolTypeLabel: "과기원 · 최상위권 압박 기출",
    category: "pressure",
    categoryLabel: "압박 · 꼬리질문",
    question:
      "지원자의 성적 추이를 보면 2학년 때 잠시 하락했는데, 당시 학업 관리에서 무엇이 무너졌다고 보나요?",
    followUp:
      "대학에 오면 고등학교보다 훨씬 낯설고 빠른 속도로 과목이 진행될 텐데 같은 문제가 반복되지 않을까요?",
    intent:
      "약점 지적에 변명하거나 당황하지 않고, 객관적 원인 분석과 재발 방지 근거를 제시하는지 봅니다.",
    tip: "외부 핑계를 대지 말고 ‘원인 1가지 + 3학년 때 실제로 고친 공부 방식 + 그 결과 회복된 지표’를 차분히 말하세요.",
  },
];

export function filterPastQuestions(
  query: string,
  level: InterviewLevel | "all",
  category: PastQuestionCategory | "all",
): PastQuestionItem[] {
  const clean = query.trim().toLowerCase();
  return PAST_QUESTIONS.filter((item) => {
    if (level !== "all" && item.level !== level) return false;
    if (category !== "all" && item.category !== category) return false;
    if (!clean) return true;
    const haystack = [
      item.schoolTypeLabel,
      item.categoryLabel,
      item.question,
      item.followUp,
      item.intent,
      item.tip,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(clean);
  });
}
