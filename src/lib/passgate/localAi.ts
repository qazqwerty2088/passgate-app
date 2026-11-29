/**
 * Local AI engine — 100% browser-side fallback when GEMINI_API_KEY is absent.
 * Generates resume-tailored interview questions, mid-answer interrupt heuristics,
 * hard-to-answer follow-up (꼬리질문) probes for abstract/off-topic answers,
 * and feedback using Korean keyword/theme analysis.
 */

import type { Analysis, AnswerScore } from "@/lib/passgate/analyzer";
import {
  analyzeText,
  scoreAnswer,
  THEME_LABELS,
  tokenize,
} from "@/lib/passgate/analyzer";
import type {
  FeedbackItem,
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
  InterviewerId,
  PreviousTurnContext,
  QuestionDifficulty,
  SchoolBriefing,
} from "@/lib/passgate/types";
import {
  detectLocalSchoolClaimIssue,
  isAccurateSchoolExplanation,
} from "@/lib/passgate/schoolKnowledge";

// ---------- Resume-based question generation ----------

type QuestionTemplate = {
  difficulty: QuestionDifficulty;
  build: (a: Analysis, level: InterviewLevel) => string | null;
};

const TEMPLATES: QuestionTemplate[] = [
  {
    difficulty: "warmup",
    build: (_a, level) =>
      level === "high"
        ? "자기소개서에 쓴 내용으로 본인을 한 번 더 간략히 소개해 보세요."
        : "자기소개서를 바탕으로, 본인을 1분 이내로 소개해 보십시오.",
  },
  {
    difficulty: "warmup",
    build: (a, level) => {
      if (a.majorHints.length === 0) return null;
      const m = a.majorHints[0];
      return level === "high"
        ? `${m} 분야에 관심을 가지게 된 계기가 무엇입니까?`
        : `본인이 지원한 ${m} 전공을 선택하게 된 직접적인 계기는 무엇입니까?`;
    },
  },
  {
    difficulty: "warmup",
    build: (_a, level) =>
      level === "high"
        ? "우리 학교를 지원하게 된 가장 큰 이유는 무엇입니까?"
        : "우리 학교·학과를 지원하게 된 가장 큰 이유는 무엇입니까?",
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      const actKw = a.keywords.find((k) => k.themes.includes("activity"));
      if (!actKw) return null;
      return `자기소개서에 적으신 "${actKw.word}" 관련 활동에서, 본인이 구체적으로 어떤 역할을 했는지 설명하십시오.`;
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("leadership")) return null;
      return "자소서에 리더로서 이끌었던 경험이 보입니다. 그 상황에서 가장 판단이 어려웠던 순간은 언제였으며, 어떻게 결정했습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("conflict")) return null;
      return "자기소개서에 언급된 갈등 상황에서, 상대방의 입장은 어떠했으며 본인은 그것을 어떻게 이해하려 노력했습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("value")) return null;
      return "자소서에 적으신 가치관이나 신념을, 실제 행동으로 옮긴 구체적 사례 하나를 말씀해 주십시오.";
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      if (!a.themes.includes("academic")) return null;
      return level === "high"
        ? "가장 몰입했던 학습 경험이 있다면, 그 과정에서 겪은 어려움과 극복 방법을 말하시오."
        : "고등학교 때 가장 몰입했던 학습 경험을 말하고, 그것이 본인 전공 적합성과 어떻게 연결되는지 설명하시오.";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("creativity")) return null;
      return "자소서의 창의적 활동 중, 기존 방식과 달리 시도했던 점이 있다면 그 아이디어가 어떻게 현실로 이어졌는지 설명하시오.";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("service")) return null;
      return "봉사·나눔 활동을 통해 본인이 변화한 점이 있다면, 그것이 일상에 어떻게 이어지고 있습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("failure")) return null;
      return "자소서에 적으신 실패나 좌절 경험에서, 본인이 스스로에게 던진 질문은 무엇이었습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      if (!a.themes.includes("career") && a.majorHints.length === 0)
        return null;
      return level === "high"
        ? "자소서에 적은 진로 희망과 관련해, 지금까지 본인이 직접 해 온 구체적 노력을 말하시오."
        : "자기소개서에 쓴 진로 계획이 있다면, 대학 입학 후 그것을 어떻게 실현할 것입니까?";
    },
  },
  {
    difficulty: "core",
    build: (_a, level) =>
      level === "high"
        ? "자기소개서에 쓴 활동 중, 본인에게 가장 큰 배움을 준 경험은 무엇이며 그 이유는?"
        : "자기소개서에 기재한 활동 중 본인의 전공 적합성을 가장 잘 보여주는 것을 고르고, 그 이유를 설명하시오.",
  },
  {
    difficulty: "pressure",
    build: (_a, _level) =>
      "지금까지 답변은 전부 준비한 것처럼 들렸습니다. 준비하지 않은 질문을 드리죠. 오늘 본인이 느낀 가장 강한 감정은 무엇이었으며, 왜 그랬습니까?",
  },
  {
    difficulty: "pressure",
    build: (_a, _level) =>
      "5초 안에 답하십시오. 본인의 가장 큰 단점 하나를 말하고, 그것이 학교생활(학업)에 어떤 영향을 줄 수 있는지 설명하시오.",
  },
  {
    difficulty: "pressure",
    build: (a, _level) => {
      if (a.sentences.length === 0) return null;
      const longest =
        a.sentences.slice().sort((x, y) => y.length - x.length)[0] ?? "";
      const snippet =
        longest.length > 40 ? longest.slice(0, 40) + "…" : longest;
      return `자소서에 "${snippet}"라고 적으셨는데, 만약 면접관이 그 문장에 사실이 아닌 부분이 있다고 의심한다면 본인은 어떻게 입증하겠습니까?`;
    },
  },
  {
    difficulty: "pressure",
    build: (_a, level) =>
      level === "high"
        ? "같은 반 친구가 본인의 자기소개서 내용과 정반대로 행동한다고 가정해 봅시다. 본인은 그 친구에게 어떻게 대하겠습니까?"
        : "동기가 본인보다 성적이 좋고 활동도 뛰어나다고 가정합시다. 본인은 그 동기와 어떻게 차별화되는 본인만의 강점이 있습니까?",
  },
  {
    difficulty: "pressure",
    build: (_a, _level) =>
      "오늘 면접에서 본인이 가장 답변하기 어려웠던 질문은 무엇이며, 왜 그렇습니까?",
  },
  {
    difficulty: "pressure",
    build: (_a, _level) =>
      "5초 안에 답하십시오. 본인을 한 단어로 표현하고, 그 이유를 설명하시오.",
  },
];

export function generateResumeQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
  excludeQuestions: string[] = [],
  interviewerId: InterviewerId = "warm_mentor",
  previousTurns: PreviousTurnContext[] = [],
  targetSchool?: string,
  schoolBriefing?: SchoolBriefing | null,
): InterviewQuestion[] {
  const analysis = analyzeText(resume);
  const out: InterviewQuestion[] = [];
  const seenText = new Set<string>(
    excludeQuestions.map((q) => q.trim().slice(0, 30)),
  );
  let id = Date.now();
  const cleanSchool = targetSchool?.trim() ?? "";

  // If student already answered previous questions, weave a direct answer-referenced question first
  if (previousTurns.length > 0) {
    const lastTurn = previousTurns[previousTurns.length - 1]!;
    const ansTokens = tokenize(lastTurn.answer);
    const focusWord =
      ansTokens.find((w) => w.length >= 2) ??
      analysis.keywords[0]?.word ??
      "경험";
    const answerQuestion =
      interviewerId === "warm_mentor"
        ? `아까 "${focusWord}"에 대해 말씀하신 부분이 인상 깊었습니다. 자기소개서 내용과 연결해 볼 때 가장 보람찼던 순간은 언제였나요?`
        : interviewerId === "strict_officer"
          ? `방금 "${focusWord}"라고 답하셨는데, 자기소개서에 적은 활동 기록과 비교했을 때 본인이 직접 증명할 수 있는 사실은 무엇입니까?`
          : `앞서 "${focusWord}"라고 하셨는데, 만약 그 전제가 틀렸다면 지금 내세운 결론은 어떻게 방어하시겠습니까?`;
    const key = answerQuestion.slice(0, 30);
    if (!seenText.has(key)) {
      seenText.add(key);
      out.push({
        id: `q-${id++}`,
        difficulty: interviewerId === "pressure_prof" ? "pressure" : "core",
        reason: "answer_link",
        text: answerQuestion,
      });
    }
  }

  // Dedicated target-school knowledge & motivation question when targetSchool is set
  if (cleanSchool) {
    const schoolQuestion =
      interviewerId === "warm_mentor"
        ? `${cleanSchool}에 지원하시면서 가장 매력을 느낀 교육 프로그램이나 학교의 특징은 무엇인지 편하게 말씀해 주세요.`
        : interviewerId === "strict_officer"
          ? `${cleanSchool}의 실제 교육과정이나 특징 중 본인이 지원한 이유와 직접 연결되는 구체적인 요소 한 가지를 정확히 짚어 보십시오.`
          : `다른 학교가 아니라 반드시 ${cleanSchool}여야만 하는 이유를, 본교의 실제 교육 특징과 연결해 반박 불가능하게 설명해 보십시오.`;
    const sKey = schoolQuestion.slice(0, 30);
    if (!seenText.has(sKey) && out.length < count) {
      seenText.add(sKey);
      out.push({
        id: `q-${id++}`,
        difficulty: interviewerId === "pressure_prof" ? "pressure" : "core",
        reason: "school_fit",
        text: schoolQuestion,
      });
    }
    if (schoolBriefing && count >= 5 && out.length < count) {
      const followSchoolQ = `${cleanSchool}에 진학한 뒤 가장 참여하고 싶은 활동이나 교육과정을 구체적으로 하나 꼽아 설명해 보세요.`;
      const fKey = followSchoolQ.slice(0, 30);
      if (!seenText.has(fKey)) {
        seenText.add(fKey);
        out.push({
          id: `q-${id++}`,
          difficulty: "core",
          reason: "school_fit",
          text: followSchoolQ,
        });
      }
    }
  }

  for (const tpl of TEMPLATES) {
    if (out.length >= count) break;
    if (interviewerId === "warm_mentor" && tpl.difficulty === "pressure") {
      continue;
    }
    const text = tpl.build(analysis, level);
    if (!text) continue;
    const key = text.slice(0, 30);
    if (seenText.has(key)) continue;
    seenText.add(key);
    out.push({ id: `q-${id++}`, difficulty: tpl.difficulty, text });
  }

  const pressureCount = out.filter((q) => q.difficulty === "pressure").length;
  if (pressureCount < 2 || out.length < count) {
    const keywordExtras: { difficulty: QuestionDifficulty; text: string }[] = [
      ...analysis.keywords.slice(0, 6).map((k) => ({
        difficulty: "core" as const,
        text: `자기소개서의 "${k.word}" 경험에서, 본인이 처음 세웠던 계획이 어긋났던 순간이 있다면 어떻게 수정했습니까?`,
      })),
      {
        difficulty: "pressure",
        text: "본인이 리더가 되어야 할 상황에서, 팀원 대부분이 본인의 의견에 반대한다면 어떻게 하겠습니까?",
      },
      {
        difficulty: "pressure",
        text: "면접관이 본인의 자소서 내용 중 한 문장을 의심하고 있다고 느낀다면, 본인은 어떻게 대처하겠습니까?",
      },
      {
        difficulty: "pressure",
        text: "본인이 대학(학교)에 입학하면 가장 먼저 하고 싶은 일은 무엇입니까? 단, 전공 수업은 제외합니다.",
      },
      {
        difficulty: "core",
        text: "지금까지 해온 활동 중 '이건 정말 실패했다'고 생각하는 일을 하나 꼽고, 왜 실패했는지 냉정하게 분석해 보세요.",
      },
      {
        difficulty: "pressure",
        text: "만약 오늘 면접에서 탈락한다면, 스스로 생각하는 가장 큰 원인은 무엇일 것 같습니까?",
      },
      {
        difficulty: "core",
        text: "최근 읽은 책이나 탐구 주제 중, 기존 통념과 반대되는 시각을 갖게 된 경험이 있다면 말해 보세요.",
      },
    ];
    for (const item of keywordExtras) {
      if (out.length >= count) break;
      const key = item.text.slice(0, 30);
      if (seenText.has(key)) continue;
      seenText.add(key);
      out.push({
        id: `q-${id++}`,
        difficulty: item.difficulty,
        text: item.text,
      });
    }
  }

  // Infinite / unlimited fallback: synthesize fresh angle if all templates exhausted
  let extraIdx = 1;
  while (out.length < count) {
    const kw =
      analysis.keywords[extraIdx % Math.max(1, analysis.keywords.length)]
        ?.word ?? "핵심 활동";
    const text = `(${extraIdx}차 심화) "${kw}"와 관련해, 당시 본인의 판단을 숫자나 객관적 결과로 증명한다면 무엇을 들겠습니까?`;
    out.push({ id: `q-${id++}`, difficulty: "core", text });
    extraIdx += 1;
  }

  return out.slice(0, count);
}

// ---------- Mid-answer interrupt heuristic (fallback) ----------

const ABSTRACT_CLICHES = [
  "열심히",
  "최선을",
  "노력했",
  "소통",
  "협동",
  "다양한",
  "성장했",
  "많이 배웠",
  "무조건",
  "항상",
  "완벽",
  "열정",
];

const CONCRETE_EVIDENCE = [
  "%",
  "명",
  "번",
  "시간",
  "주",
  "개월",
  "결과",
  "직접",
  "만들",
  "해결",
  "측정",
];

export function evaluateLocalInterrupt(args: {
  question: string;
  partialAnswer: string;
  difficulty: QuestionDifficulty;
  level: InterviewLevel;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
}): { shouldInterrupt: boolean; cutLine: string; followUpQuestion: string } {
  const clean = args.partialAnswer.replace(/\s+/g, " ").trim();
  const charCount = clean.replace(/\s/g, "").length;

  // Check school factual mistake even slightly earlier if clearly stated
  if (charCount >= 10 && args.targetSchool?.trim()) {
    const schoolIssue = detectLocalSchoolClaimIssue(
      clean,
      args.targetSchool,
      args.schoolBriefing,
    );
    if (schoolIssue) {
      return {
        shouldInterrupt: true,
        cutLine: schoolIssue.cutLine,
        followUpQuestion: schoolIssue.followUpQuestion,
      };
    }
  }

  // Prefer interrupting once enough was spoken/typed
  if (charCount < 24) {
    return { shouldInterrupt: false, cutLine: "", followUpQuestion: "" };
  }

  const hasCliche = ABSTRACT_CLICHES.some((w) => clean.includes(w));
  const hasConcrete = CONCRETE_EVIDENCE.some((w) => clean.includes(w));

  if (
    args.difficulty !== "followup" &&
    hasCliche &&
    !hasConcrete &&
    charCount >= 26
  ) {
    const matched = ABSTRACT_CLICHES.find((w) => clean.includes(w)) ?? "열심히";
    return {
      shouldInterrupt: true,
      cutLine: `잠깐만요. 방금 "${matched}"라고 하셨는데, 거기까지만 듣겠습니다.`,
      followUpQuestion: `추상적인 말 말고, 본인이 빠졌을 때 그 활동 결과가 어떻게 달라졌을지 수치나 구체적 행동 하나로만 말해보세요.`,
    };
  }

  if (charCount >= 60 && !hasConcrete && args.difficulty !== "followup") {
    return {
      shouldInterrupt: true,
      cutLine: "잠깐만요, 지금 내용에서 핵심만 먼저 확인하겠습니다.",
      followUpQuestion:
        "서론 빼고, 그래서 본인이 내린 결정과 그 결과의 한계점이 정확히 무엇이었습니까?",
    };
  }

  return { shouldInterrupt: false, cutLine: "", followUpQuestion: "" };
}

// ---------- Follow-up question generation (abstract / off-topic detection) ----------

export function generateFollowUp(args: {
  question: string;
  answer: string;
  resume: string;
  level: InterviewLevel;
  difficulty: QuestionDifficulty;
  turnIndex: number;
  interviewerId?: InterviewerId;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
}): InterviewQuestion | null {
  const {
    question,
    answer,
    resume,
    level,
    interviewerId = "warm_mentor",
    targetSchool,
    schoolBriefing,
  } = args;
  const clean = answer.replace(/\s+/g, " ").trim();
  const charCount = clean.replace(/\s/g, "").length;
  const analysis = analyzeText(resume);
  const score = scoreAnswer(answer, question, analysis);

  if (charCount < 10) return null;
  if (args.turnIndex >= 9) return null;

  // Priority 0: Verify factual accuracy of claims about the target school
  if (targetSchool?.trim()) {
    const schoolIssue = detectLocalSchoolClaimIssue(
      clean,
      targetSchool,
      schoolBriefing,
    );
    if (schoolIssue) {
      return {
        id: `fu-${Date.now()}`,
        difficulty: "followup",
        reason: "fact_check",
        text: schoolIssue.followUpQuestion,
      };
    }
  }

  const isPressure = args.difficulty === "pressure";
  const answerStems = new Set(tokenize(clean));
  const questionStems = new Set(tokenize(question));
  const pickedWord = tokenize(clean).find((w) => w.length >= 2) ?? "그 경험";

  // Detect off-topic (동문서답): question has stems, but almost none appear in answer
  let qOverlap = 0;
  questionStems.forEach((s) => {
    if (answerStems.has(s)) qOverlap += 1;
  });
  const isOffTopic =
    questionStems.size >= 3 && qOverlap === 0 && charCount >= 20;

  if (isOffTopic) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "off_topic",
      text:
        interviewerId === "warm_mentor"
          ? `방금 "${pickedWord}" 이야기도 좋았지만, 제가 여쭤본 질문의 핵심에 맞춰 한 번만 더 정리해 주실 수 있나요?`
          : `방금 "${pickedWord}" 말씀은 제 질문의 핵심과 어긋나 있습니다. 제가 물은 요지에 대해서만 딱 한 가지 근거로 다시 답해 보세요.`,
    };
  }

  // Detect overly abstract / cliché answer (추상적 답변)
  const clicheHits = ABSTRACT_CLICHES.filter((w) => clean.includes(w)).length;
  const hasConcrete = CONCRETE_EVIDENCE.some((w) => clean.includes(w));
  const specificsMarkers = [
    "예를",
    "예를들면",
    "예를 들면",
    "구체적",
    "사례",
    "그때",
    "당시",
    "상황",
  ];
  const hasSpecific = specificsMarkers.some((m) => clean.includes(m));

  if (
    (clicheHits >= 1 && !hasConcrete && !hasSpecific) ||
    (!hasSpecific && !hasConcrete && charCount >= 25 && !isPressure)
  ) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "abstract",
      text:
        interviewerId === "warm_mentor"
          ? `방금 "${pickedWord}" 말씀이 아주 좋았는데, 그때 본인이 직접 움직여서 바꾼 장면 하나만 편하게 들려주실래요?`
          : interviewerId === "strict_officer"
            ? `생기부 진위를 확인하겠습니다. 방금 말씀하신 "${pickedWord}"에서 본인이 빠졌어도 똑같은 결과가 나왔을까요?`
            : `누구나 할 수 있는 추상적인 말입니다. "${pickedWord}"를 주장하려면 반례부터 반박해 보십시오.`,
    };
  }

  // Always connect follow-up directly to a concrete token from student's own answer
  if (analysis.keywords.length > 0 && !isPressure) {
    const touched = analysis.keywords.find((k) => answerStems.has(k.word));
    if (touched) {
      return {
        id: `fu-${Date.now()}`,
        difficulty: "followup",
        reason: "deepen",
        text: `방금 답변에서 "${touched.word}" 이야기를 하셨는데, 당시 반대 입장이던 사람의 시선에서 본인을 평가한다면 어떤 비판을 받을까요?`,
      };
    }
  }

  if (score.total >= 70 && charCount > 80 && !isPressure) {
    if (interviewerId === "warm_mentor") return null;
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "deepen",
      text:
        level === "high"
          ? `방금 "${pickedWord}" 논리는 알겠습니다. 그런데 포기하고 싶었던 결정적 순간에는 왜 끝까지 다른 선택을 했는지 납득시켜 보세요.`
          : `정리는 잘하셨는데 한 가지만 짚죠. "${pickedWord}" 경험이 대학 전공 수업에서 마주칠 실패를 버티는 데 무슨 근거가 됩니까?`,
    };
  }

  if (score.total < 55 && charCount > 15) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "abstract",
      text: `지금 하신 "${pickedWord}" 이야기를 딱 한 문장 두괄식 결론과 근거 하나로만 압축해 보세요.`,
    };
  }

  return null;
}

// ---------- Smart feedback generation ----------

export function generateLocalFeedback(args: {
  level: InterviewLevel;
  resume: string;
  turns: {
    question: string;
    difficulty: string;
    answer: string;
    skipped: boolean;
  }[];
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
}): FeedbackSummary {
  const { level, resume, turns, targetSchool, schoolBriefing } = args;
  const analysis = analyzeText(resume);
  let schoolMistakeCount = 0;

  const items: FeedbackItem[] = turns.map((t) => {
    if (t.skipped || t.answer.replace(/\s/g, "").length < 5) {
      return {
        question: t.question,
        difficulty: t.difficulty as QuestionDifficulty,
        answer: t.answer,
        skipped: true,
        scores: { content: 10, clarity: 15, attitude: 20, total: 15 },
        praiseLine:
          "끝까지 포기하지 않고 다음 질문 흐름을 놓치지 않으려 한 점이 좋습니다.",
        urgentFixLine:
          "침묵으로 넘기면 평가 근거가 전혀 남지 않으므로 첫 문장부터 바로 꺼내야 합니다.",
        comment:
          "답변이 비어 있습니다. 실전 면접에서는 침묵보다 짧더라도 결론부터 말을 시작하는 것이 낫습니다.",
        exampleAnswer: buildExampleAnswer(
          t.question,
          t.answer,
          analysis,
          level,
          true,
          targetSchool,
        ),
        keywords: ["침묵", "두괄식 시작"],
      };
    }

    const score = scoreAnswer(t.answer, t.question, analysis);
    const schoolIssue = targetSchool
      ? detectLocalSchoolClaimIssue(t.answer, targetSchool, schoolBriefing)
      : null;
    const schoolAccurate =
      !schoolIssue &&
      targetSchool &&
      isAccurateSchoolExplanation(t.answer, targetSchool, schoolBriefing);

    let adjustedContent = score.content;
    if (schoolIssue) {
      schoolMistakeCount += 1;
      adjustedContent = Math.max(15, score.content - 22);
    } else if (schoolAccurate) {
      adjustedContent = Math.min(100, score.content + 10);
    }
    const adjustedTotal = Math.round(
      adjustedContent * 0.45 + score.clarity * 0.3 + score.attitude * 0.25,
    );
    const adjustedScore: AnswerScore = {
      ...score,
      content: adjustedContent,
      total: adjustedTotal,
      issues: schoolIssue
        ? [schoolIssue.correctionNote, ...score.issues]
        : score.issues,
    };

    const comment = buildItemComment(t, adjustedScore, level);
    const praiseLine = schoolAccurate
      ? `${targetSchool}의 실제 특징·위치를 정확히 이해하고 본인 경험과 연결한 점이 돋보입니다.`
      : adjustedScore.total >= 70
        ? "질문 핵심을 놓치지 않고 본인의 경험 맥락을 차분하게 풀어낸 점이 강점입니다."
        : "질문 의도를 피하지 않고 자신만의 생각을 끝까지 말로 이어낸 점이 좋습니다.";
    const urgentFixLine = schoolIssue
      ? `[학교 정보 오류] ${schoolIssue.correctionNote}`
      : (adjustedScore.issues[0] ??
        "첫 문장에 결론을 두괄식으로 먼저 제시하고 수치·행동 근거를 한 줄 덧붙이세요.");
    const keywords = dedupeKeywords([
      ...adjustedScore.keywords,
      ...(schoolIssue ? ["학교 정보 오류"] : []),
      ...(schoolAccurate ? ["학교 이해 우수"] : []),
      ...(adjustedScore.issues.length && !schoolIssue ? ["보완 필요"] : []),
    ]);
    return {
      question: t.question,
      difficulty: t.difficulty as QuestionDifficulty,
      answer: t.answer,
      skipped: false,
      scores: {
        content: adjustedScore.content,
        clarity: adjustedScore.clarity,
        attitude: adjustedScore.attitude,
        total: adjustedScore.total,
      },
      praiseLine,
      urgentFixLine,
      comment,
      exampleAnswer: buildExampleAnswer(
        t.question,
        t.answer,
        analysis,
        level,
        false,
        targetSchool,
        schoolBriefing,
      ),
      keywords,
    };
  });

  const answered = items.filter((i) => !i.skipped);
  const overall =
    items.length === 0
      ? 0
      : Math.round(
          items.reduce((s, i) => s + i.scores.total, 0) / items.length,
        );

  const strengths = aggregateStrengths(answered, analysis);
  const improvements = aggregateImprovements(answered, analysis);
  if (schoolMistakeCount > 0 && targetSchool?.trim()) {
    improvements.unshift(
      `${targetSchool.trim()} 관련 기초 정보(위치·유형·교훈·특색)에 사실 오류가 ${schoolMistakeCount}회 감지되었습니다. 지원 학교 공식 요강을 다시 숙지하세요.`,
    );
  }
  const advice = buildAdvice(
    overall,
    level,
    analysis,
    answered.length,
    turns.length,
    targetSchool,
    schoolMistakeCount,
  );
  const praiseLine =
    strengths[0] ??
    "면접 상황에서도 당황하지 않고 끝까지 답변을 완성하려는 태도가 돋보입니다.";
  const urgentFixLine =
    improvements[0] ??
    "두괄식 첫 문장 결론 제시와 구체적 수치 근거 보완이 가장 시급합니다.";

  return {
    overall,
    praiseLine,
    urgentFixLine,
    strengths,
    improvements: improvements.slice(0, 4),
    advice,
    items,
  };
}

function buildItemComment(
  t: { difficulty: string; answer: string },
  score: AnswerScore,
  level: InterviewLevel,
): string {
  const parts: string[] = [];
  if (score.total >= 80) {
    parts.push("질문의 의도를 잘 파악하고 구체적으로 답변했습니다.");
  } else if (score.total >= 65) {
    parts.push("전반적으로 무난한 답변이나, 한두 군데 보완하면 더 좋아집니다.");
  } else if (score.total >= 45) {
    parts.push("기본 방향은 있으나 설득력이 부족합니다.");
  } else {
    parts.push("답변이 짧거나 핵심이 흐립니다.");
  }
  const actionable = score.issues.slice(0, 2);
  for (const iss of actionable) parts.push(iss);
  if (level === "univ" && t.difficulty === "pressure") {
    parts.push("압박 질문에서도 차분한 어조를 유지하는 연습이 필요합니다.");
  }
  return parts.join(" ");
}

function buildExampleAnswer(
  question: string,
  answer: string,
  analysis: Analysis,
  level: InterviewLevel,
  skipped: boolean,
  targetSchool?: string,
  schoolBriefing?: SchoolBriefing | null,
): string {
  const kw =
    analysis.keywords[0]?.word ??
    (level === "high" ? "학교 활동" : "전공 탐구");
  const major =
    analysis.majorHints[0] ?? (level === "high" ? "목표 진로" : "지원 전공");
  const cleanSchool = targetSchool?.trim() ?? "";
  if (
    cleanSchool &&
    (question.includes(cleanSchool) || question.includes("학교"))
  ) {
    const fact = schoolBriefing?.keyFacts[0]
      ? schoolBriefing.keyFacts[0]
      : `${cleanSchool}의 핵심 교육과정과 탐구 환경`;
    return `결론부터 말씀드리면 제가 ${cleanSchool}에 지원한 이유는 '${fact}'이라는 학교의 특성이 제 '${kw}' 탐구 경험과 맞닿아 있기 때문입니다. 입학 후에도 이러한 교육 환경에서 ${major} 역량을 구체적으로 발전시키고 싶습니다.`;
  }
  if (skipped) {
    return `질문 핵심부터 말씀드리겠습니다. 제가 자소서에 적은 '${kw}' 활동을 할 때 처음에는 시행착오가 있었지만, 원인을 수치와 기록으로 정리해 방법을 바꾼 뒤 팀 과제를 마무리할 수 있었습니다. 이 경험을 통해 ${major}에서도 문제를 끝까지 검증하는 태도를 길렀습니다.`;
  }
  if (
    question.includes("단점") ||
    question.includes("실패") ||
    question.includes("한계")
  ) {
    return `제 가장 큰 약점은 완벽을 기하려다 초반 결정이 늦어지는 점이었습니다. 이를 보완하기 위해 '${kw}' 프로젝트부터는 마감 3일 전 중간 점검 기준을 정해 실행 속도를 높였고, 실제로 팀 제출 기한을 안정적으로 맞출 수 있었습니다.`;
  }
  const hasShort = answer.replace(/\s/g, "").length < 60;
  if (hasShort) {
    return `결론부터 말씀드리면 '${kw}' 과정에서 제가 직접 맡은 역할은 문제 원인을 쪼개 실험한 것이었습니다. 예를 들어 기존 방식의 오류율을 기록해 비교표를 만들었고, 팀원들과 2주간 수정안을 적용해 목표를 달성했습니다. 그 결과 ${major} 공부에 필요한 분석력을 확인했습니다.`;
  }
  return `방금 말씀드린 '${kw}' 사례를 조금 더 압축해 "결론(제가 한 핵심 역할) → 근거(구체적 수치·비교) → 배움(${major} 연결)" 순으로 3문장 안에 정리해 보세요. 예: "저는 당시 ~를 개선하기 위해 직접 ~를 측정해 ~% 향상시켰고, 이 경험이 ~의 기반이 되었습니다."`;
}

function aggregateStrengths(
  answered: FeedbackItem[],
  analysis: Analysis,
): string[] {
  const out: string[] = [];
  if (answered.length === 0) return out;
  const avg =
    answered.reduce((s, i) => s + i.scores.total, 0) / answered.length;
  if (avg >= 70) out.push("전반적으로 답변이 구체적이고 차분했습니다.");
  const highClarity = answered.filter((i) => i.scores.clarity >= 70);
  if (highClarity.length >= 2)
    out.push("답변 구성이 비교적 정돈되어 있었습니다.");
  const highAttitude = answered.filter((i) => i.scores.attitude >= 70);
  if (highAttitude.length >= 2)
    out.push("활동에서의 배움·느낌을 표현하는 태도가 좋았습니다.");
  if (
    analysis.themes.includes("leadership") ||
    analysis.themes.includes("activity")
  )
    out.push(
      "자소서의 활동·리더십 경험을 답변에 연결하려는 노력이 보였습니다.",
    );
  if (out.length === 0)
    out.push("면접 분위기를 피하지 않고 끝까지 답변을 시도했습니다.");
  return out.slice(0, 4);
}

function aggregateImprovements(
  answered: FeedbackItem[],
  analysis: Analysis,
): string[] {
  const out: string[] = [];
  if (answered.length === 0) {
    out.push(
      "다음 연습에서는 질문이 끝나자마자 먼저 한두 문장이라도 말을 시작해 보세요.",
    );
    return out;
  }
  const lowContent = answered.filter((i) => i.scores.content < 55);
  if (lowContent.length >= 2)
    out.push("질문의 핵심 단어를 답변 첫 문장에 담는 연습을 해 보세요.");
  const lowClarity = answered.filter((i) => i.scores.clarity < 55);
  if (lowClarity.length >= 2)
    out.push("답변을 먼저 핵심 → 예시 → 배움 구조로 나누어 말해 보세요.");
  const shortAnswers = answered.filter(
    (i) => i.answer.replace(/\s/g, "").length < 60,
  );
  if (shortAnswers.length >= 2)
    out.push("구체적 사례(상황·행동·결과)를 한 가지라도 더 덧붙여 보세요.");
  if (analysis.themes.length === 0)
    out.push(
      "자소서에 구체적 활동·경험 단어가 부족합니다. 생기부를 더 풍부히 적어두면 질문도 유리해집니다.",
    );
  if (out.length === 0)
    out.push(
      "압박 질문에서 잠깐 멈칫하는 경향이 있으니, 5초 침묵 후에도 말을 이어가는 연습이 필요합니다.",
    );
  return out.slice(0, 4);
}

function buildAdvice(
  overall: number,
  level: InterviewLevel,
  analysis: Analysis,
  answeredCount: number,
  totalCount: number,
  targetSchool?: string,
  schoolMistakeCount = 0,
): string {
  const lvl = level === "high" ? "고등학교" : "대학교";
  const schoolNote =
    schoolMistakeCount > 0 && targetSchool?.trim()
      ? `${targetSchool.trim()} 관련 사실 설명에 오류가 있었으니 학교 요강·위치·교육과정을 정확히 다시 점검하세요. `
      : targetSchool?.trim()
        ? `${targetSchool.trim()} 지원 동기를 학교 실제 특성과 더 촘촘히 연결하면 설득력이 높아집니다. `
        : "";
  const themeStr =
    analysis.themes.length > 0
      ? `자소서에서 ${analysis.themes
          .slice(0, 3)
          .map((t) => THEME_LABELS[t])
          .join("·")} 관련 내용이 두드러졌습니다. `
      : "";
  const answeredStr =
    answeredCount < totalCount
      ? `총 ${totalCount}문항 중 ${answeredCount}문항만 답변했으니, 다음엔 침묵을 두려워하지 말고 말을 시작하는 것이 가장 큰 과제입니다. `
      : "";
  const verdict =
    overall >= 80
      ? "실전에 가까운 답변력입니다. 시간 압박 상황에서도 이 흐름을 유지해 보세요."
      : overall >= 60
        ? `${lvl} 면접 기본은 갖췄습니다. 구체적 사례와 배움을 한 줄 더 덧붙이면 훨씬 설득력이 올라갑니다.`
        : overall >= 40
          ? `${lvl} 면접 대비 연습이 더 필요합니다. 질문별로 핵심→예시→배움 구조를 미리 정리해 두세요.`
          : `실전 대비가 시급합니다. ${lvl} 면접은 자소서 경험을 한두 줄이라도 말로 꺼내는 것이 핵심입니다.`;
  return `${schoolNote}${themeStr}${answeredStr}${verdict}`;
}

function dedupeKeywords(kws: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const k of kws) {
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out.slice(0, 6);
}

export { THEME_LABELS };
