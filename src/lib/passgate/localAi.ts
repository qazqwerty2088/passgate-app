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
  AcademicRecords,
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
  formatAcademicRecordsForPrompt,
  getFilledGradeRows,
} from "@/lib/passgate/academicRecords";
import {
  detectLocalSchoolClaimIssue,
  isAccurateSchoolExplanation,
} from "@/lib/passgate/schoolKnowledge";
import { analyzeTextQuality } from "@/lib/passgate/textQuality";
import { pickCleanReferenceKeyword } from "@/lib/passgate/koreanSpell";

// ---------- Resume-based question generation ----------

function cleanQuoteSentence(sentences: string[]): string | null {
  const candidate = sentences
    .slice()
    .sort((a, b) => Math.abs(a.length - 42) - Math.abs(b.length - 42))
    .find((s) => s.length >= 16 && !/^[ㄱ-ㅎㅏ-ㅣa-zA-Z0-9\s]+$/.test(s));
  if (!candidate) return null;
  return candidate.length > 48 ? `${candidate.slice(0, 48)}…` : candidate;
}

type QuestionTemplate = {
  difficulty: QuestionDifficulty;
  build: (a: Analysis, level: InterviewLevel) => string | null;
};

const TEMPLATES: QuestionTemplate[] = [
  {
    difficulty: "warmup",
    build: (a, level) => {
      const m = a.majorHints[0];
      if (m) {
        return level === "high"
          ? `${m} 분야를 스스로 파고든 첫 계기가 무엇이었습니까?`
          : `왜 다른 분야가 아니라 ${m} 전공을 선택했습니까?`;
      }
      const actKw = a.keywords.find((k) => k.themes.includes("activity"));
      if (actKw) {
        return level === "high"
          ? `"${actKw.word}" 활동을 스스로 시작하게 된 이유가 무엇입니까?`
          : `"${actKw.word}" 탐구에서 본인이 정의한 핵심 문제는 무엇이었습니까?`;
      }
      return level === "high"
        ? "중학교 시절 스스로 계획을 세워 끝까지 해낸 공부 한 가지를 말해 보십시오."
        : "지원 전공과 관련해 고교 시절 가장 깊이 파고든 탐구 주제는 무엇입니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      const actKw = a.keywords.find((k) => k.themes.includes("activity"));
      if (actKw) {
        return level === "high"
          ? `"${actKw.word}" 과정에서 가장 막혔던 부분과 본인이 바꾼 방법은 무엇입니까?`
          : `"${actKw.word}" 탐구에서 다른 대안 대신 그 방식을 택한 근거가 무엇입니까?`;
      }
      return null;
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      if (!a.themes.includes("academic")) return null;
      return level === "high"
        ? "공부하다 개념이 이해되지 않을 때, 남의 도움 없이 스스로 검증한 방법이 있습니까?"
        : "교과 지식만으로 풀리지 않는 문제를 만났을 때 어떤 가설과 자료로 검증했습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      if (!a.themes.includes("leadership") && !a.themes.includes("conflict"))
        return null;
      return level === "high"
        ? "친구와 의견이 달랐을 때, 본인이 먼저 양보하거나 기준을 맞춘 기준이 무엇입니까?"
        : "팀 활동에서 판단이 충돌했을 때 논리적으로 상대를 설득한 근거가 무엇입니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      if (!a.themes.includes("failure") && !a.themes.includes("creativity"))
        return null;
      return level === "high"
        ? "계획대로 되지 않아 실패했을 때, 본인 잘못으로 돌리고 고친 점은 무엇입니까?"
        : "실험이나 탐구 가설이 빗나갔을 때, 원인을 어떻게 좁혀 수정했습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      if (!a.themes.includes("service") && !a.themes.includes("value"))
        return null;
      return level === "high"
        ? "공동체를 위해 본인이 손해를 감수하면서까지 지킨 원칙이 있었습니까?"
        : "지원 분야의 효율성과 윤리성이 충돌할 때 무엇을 우선시하겠습니까?";
    },
  },
  {
    difficulty: "pressure",
    build: (a, level) => {
      const snippet = cleanQuoteSentence(a.sentences);
      if (snippet) {
        return `서류에 적힌 "${snippet}" 부분에서, 본인이 빠졌어도 결과는 같지 않았겠습니까?`;
      }
      return level === "high"
        ? "본인이 세운 기준 때문에 불이익이 생긴다면, 그때도 그 태도를 지키겠습니까?"
        : "본인 탐구 결론에 가장 치명적인 반례나 한계 한 가지를 직접 짚어 보십시오.";
    },
  },
  {
    difficulty: "pressure",
    build: (a, level) => {
      const m = a.majorHints[0];
      if (m) {
        return level === "high"
          ? `${m}에 관심 있다는 지원자는 많습니다. 본인의 진정성을 무엇으로 증명할 수 있습니까?`
          : `${m} 지원자 중 본인만의 탐구 논리가 한 단계 더 깊다고 볼 근거가 무엇입니까?`;
      }
      return level === "high"
        ? "지금까지 활동 중 솔직히 겉핥기에 그쳤다고 생각하는 부분은 무엇입니까?"
        : "서류에 적힌 성과 중 우연이 아니라 본인의 설계 덕분임을 수치로 증명해 보십시오.";
    },
  },
];

function findUnexplainedStatementQuestion(
  sentences: string[],
  level: InterviewLevel,
): string | null {
  const candidate = sentences.find((s) => {
    const clean = s.trim();
    if (clean.length < 16 || clean.length > 90) return false;
    if (/^[ㄱ-ㅎㅏ-ㅣa-zA-Z0-9\s]+$/.test(clean)) return false;
    const hasAction =
      /(했습|했다|진행|참여|맡았|만들|해결|선택|시작|바꿨|구현)/.test(clean);
    const alreadyExplainsWhyOrHow =
      /(왜냐|때문|위해|원인|근거|기준으로|방식으로|어떻게)/.test(clean);
    return hasAction && !alreadyExplainsWhyOrHow;
  });
  if (!candidate) return null;
  const trimmed =
    candidate.length > 42 ? `${candidate.slice(0, 42).trim()}…` : candidate;
  return level === "high"
    ? `"${trimmed}"라고 적으셨는데, 왜 그 방식을 택했고 어떻게 해냈는지 설명해 보십시오.`
    : `"${trimmed}"라고 서술하셨는데, 왜 그 방법을 썼고 구체적으로 어떻게 검증했습니까?`;
}

function buildPersonalityScenarioQuestion(level: InterviewLevel): string {
  if (level === "high") {
    return "예를 들어 조별 발표 직전, 친한 친구가 맡은 자료 정리를 끝내 못 해와 팀 점수가 깎일 위기라면 본인이라면 어떻게 행동하겠습니까?";
  }
  return "예를 들어 실험 팀원이 데이터 오차를 숨기고 보고서에 유리한 값만 넣자고 제안한다면, 본인이라면 어떻게 대응하겠습니까?";
}

export function generateResumeQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
  excludeQuestions: string[] = [],
  interviewerId: InterviewerId = "warm_mentor",
  previousTurns: PreviousTurnContext[] = [],
  targetSchool?: string,
  schoolBriefing?: SchoolBriefing | null,
  academicRecords?: AcademicRecords | null,
): InterviewQuestion[] {
  const recordsText = formatAcademicRecordsForPrompt(academicRecords);
  const combinedDoc = [recordsText, resume.trim()].filter(Boolean).join("\n\n");
  const analysis = analyzeText(combinedDoc || resume);
  const qualityInput = resume.trim().length >= 10 ? resume : combinedDoc;
  const resumeQuality = analyzeTextQuality(qualityInput);
  const out: InterviewQuestion[] = [];
  const seenText = new Set<string>(
    excludeQuestions.map((q) => q.trim().slice(0, 30)),
  );
  let id = Date.now();
  const cleanSchool = targetSchool?.trim() ?? "";

  if (resumeQuality.isGibberish) {
    const realityChecks: { difficulty: QuestionDifficulty; text: string }[] = [
      {
        difficulty: interviewerId === "warm_mentor" ? "core" : "pressure",
        text: "서류 문장이 깨져 있습니다. 본인이 직접 해낸 핵심 활동 하나만 말로 설명해 보십시오.",
      },
      {
        difficulty: "core",
        text: cleanSchool
          ? `${cleanSchool}에 지원한 진짜 이유가 무엇입니까?`
          : "서류 대신 본인의 대표 탐구 경험 하나를 근거 중심으로 말씀해 보십시오.",
      },
      {
        difficulty: "pressure",
        text: "왜 다른 지원자 대신 본인을 선발해야 합니까?",
      },
    ];
    for (const rc of realityChecks) {
      if (out.length >= count) break;
      const key = rc.text.slice(0, 30);
      if (!seenText.has(key)) {
        seenText.add(key);
        out.push({
          id: `q-${id++}`,
          difficulty: rc.difficulty,
          reason: "resume_quality",
          text: rc.text,
        });
      }
    }
  }

  if (previousTurns.length > 0) {
    const lastTurn = previousTurns[previousTurns.length - 1]!;
    const ansTokens = tokenize(lastTurn.answer);
    const cleanFocus = pickCleanReferenceKeyword([
      ...ansTokens,
      ...analysis.keywords.map((k) => k.word),
    ]);
    const answerQuestion = cleanFocus
      ? level === "high"
        ? `방금 "${cleanFocus}"라고 하셨는데, 그때 본인이 직접 부딪히며 배운 점 하나만 꼽아 보십시오.`
        : `방금 "${cleanFocus}"라고 답하셨는데, 만약 조건이 반대였다면 그 논리가 유지됩니까?`
      : "방금 답에서 본인이 직접 판단해 결과를 바꾼 지점만 짧게 짚어 보십시오.";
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

  if (cleanSchool) {
    const sigProg = schoolBriefing?.signaturePrograms?.[0];
    const schoolPrimary =
      schoolBriefing?.sampleSchoolQuestions?.[0] ||
      (level === "high"
        ? sigProg
          ? `${cleanSchool}의 '${sigProg}'이 왜 본인에게 꼭 필요합니까?`
          : `${cleanSchool}에 지원한 결정적 이유를 다른 학교와 비교해 말씀해 보십시오.`
        : sigProg
          ? `${cleanSchool}의 '${sigProg}'에서 본인의 탐구를 어떻게 확장하겠습니까?`
          : `다른 대학이 아니라 반드시 ${cleanSchool}이어야 하는 학업적 이유가 뭡니까?`);

    const sKey = schoolPrimary.slice(0, 30);
    if (!seenText.has(sKey) && out.length < count) {
      seenText.add(sKey);
      out.push({
        id: `q-${id++}`,
        difficulty: interviewerId === "pressure_prof" ? "pressure" : "core",
        reason: "school_fit",
        text: schoolPrimary,
      });
    }
  }

  const filledGrades = getFilledGradeRows(academicRecords);
  if (filledGrades.length > 0 && out.length < count) {
    const primary = filledGrades[0]!;
    const subjLabel = primary.subject.trim();
    const gradeBadge = primary.grade.trim() ? `(${primary.grade.trim()})` : "";
    const gradeQ =
      level === "high"
        ? `${subjLabel}${gradeBadge} 과목을 스스로 공부할 때 가장 효과적이었던 자기주도 방식은 무엇입니까?`
        : `성취도 표의 ${subjLabel}${gradeBadge} 학습이 지원 전공 탐구에 어떤 기반이 되었습니까?`;
    const gKey = gradeQ.slice(0, 30);
    if (!seenText.has(gKey)) {
      seenText.add(gKey);
      out.push({
        id: `q-${id++}`,
        difficulty: "core",
        reason: "academic_record",
        text: gradeQ,
      });
    }
  }

  const hasStudentRecordSection =
    Boolean(academicRecords?.subjectNotes.trim()) ||
    Boolean(academicRecords?.creativeActivities.trim()) ||
    Boolean(academicRecords?.behaviorReading.trim()) ||
    combinedDoc.includes("[학교생활기록부");

  if (hasStudentRecordSection && out.length < count) {
    const setukFocus = academicRecords?.subjectNotes.trim()
      ? pickCleanReferenceKeyword(tokenize(academicRecords.subjectNotes))
      : null;
    const actFocus = academicRecords?.creativeActivities.trim()
      ? pickCleanReferenceKeyword(tokenize(academicRecords.creativeActivities))
      : null;

    const recordQ = setukFocus
      ? level === "high"
        ? `세특에 적힌 "${setukFocus}" 탐구에서 선생님이 안 도와주셨다면 혼자 해결할 수 있었습니까?`
        : `교과 세특의 "${setukFocus}" 탐구에서 변수를 통제하고 검증한 근거는 무엇입니까?`
      : actFocus
        ? `창체 기록의 "${actFocus}" 활동에서 본인이 빠졌으면 결과는 달라졌습니까?`
        : level === "high"
          ? "생기부 활동 중 공동체 배려와 본인의 주도성이 가장 잘 드러난 장면 하나만 말해 보십시오."
          : "생기부 세특과 창체 활동이 지원 전공의 한 문제의식으로 어떻게 연결됩니까?";
    const rKey = recordQ.slice(0, 30);
    if (!seenText.has(rKey)) {
      seenText.add(rKey);
      out.push({
        id: `q-${id++}`,
        difficulty: interviewerId === "pressure_prof" ? "pressure" : "core",
        reason: "student_record",
        text: recordQ,
      });
    }
  }

  // Subtle why/how gap check on an unexplained personal-statement sentence (at most 1 per batch)
  if (!resumeQuality.isGibberish && count >= 3 && out.length < count) {
    const gapQ = findUnexplainedStatementQuestion(analysis.sentences, level);
    if (gapQ && !seenText.has(gapQ.slice(0, 30))) {
      seenText.add(gapQ.slice(0, 30));
      out.push({
        id: `q-${id++}`,
        difficulty: "core",
        reason: "why_how_gap",
        text: gapQ,
      });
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

  // Subtle personality dilemma scenario question (at most 1 when count >= 4, slight preference for high school admissions)
  const alreadyHasScenario = excludeQuestions.some(
    (q) =>
      q.includes("어떻게 행동하겠습니까") ||
      q.includes("어떻게 대응하겠습니까"),
  );
  if (
    count >= 4 &&
    !alreadyHasScenario &&
    out.length < count &&
    (level === "high" || count >= 5)
  ) {
    const scenarioQ = buildPersonalityScenarioQuestion(level);
    const sKey = scenarioQ.slice(0, 30);
    if (!seenText.has(sKey)) {
      seenText.add(sKey);
      out.push({
        id: `q-${id++}`,
        difficulty: "core",
        reason: "personality_case",
        text: scenarioQ,
      });
    }
  }

  let extraIdx = 1;
  while (out.length < count) {
    const kw =
      analysis.keywords[extraIdx % Math.max(1, analysis.keywords.length)]
        ?.word ?? "핵심 활동";
    const text =
      level === "high"
        ? `"${kw}" 경험을 통해 달라진 본인의 학습 태도 한 가지만 말해 보십시오.`
        : `"${kw}" 탐구에서 미처 통제하지 못한 한계나 오차 요인은 무엇이었습니까?`;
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
  "노력하",
  "소통",
  "협동",
  "협력",
  "배려",
  "다양한",
  "성장했",
  "많이 배웠",
  "뜻깊",
  "값진",
  "보람",
  "무조건",
  "항상",
  "완벽",
  "열정",
  "꾸준히",
];

const CONCRETE_EVIDENCE = [
  "%",
  "명",
  "번",
  "회",
  "주",
  "개월",
  "실험",
  "측정",
  "비교",
  "오차",
  "수정",
  "대신",
  "때문에",
  "원인",
  "가설",
  "검증",
];

function isActivityEnumeration(text: string): boolean {
  const listConnectors = (
    text.match(
      /(했고|하고|했으며|하며|참여했|참여해|활동도|동아리도|봉사도|대회도|또한|뿐만 아니라|그리고)/g,
    ) ?? []
  ).length;
  const hasReasoning =
    /(왜냐하면|때문|가설|원인|오차|검증|기준|수치|비교|포기|바꿔|고쳤)/.test(
      text,
    );
  return listConnectors >= 2 && !hasReasoning && text.length >= 24;
}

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
  const quality = analyzeTextQuality(clean);

  if (charCount >= 10 && quality.isGibberish) {
    return {
      shouldInterrupt: true,
      cutLine: "잠깐만요. 문장이 이해되지 않습니다.",
      followUpQuestion: "핵심만 또렷한 한국어 문장으로 다시 답해 보십시오.",
    };
  }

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

  if (charCount < 22) {
    return { shouldInterrupt: false, cutLine: "", followUpQuestion: "" };
  }

  const hasCliche = ABSTRACT_CLICHES.some((w) => clean.includes(w));
  const hasConcrete = CONCRETE_EVIDENCE.some((w) => clean.includes(w));

  if (args.difficulty !== "followup" && isActivityEnumeration(clean)) {
    return {
      shouldInterrupt: true,
      cutLine: "잠깐만요. 활동 나열은 여기까지 듣겠습니다.",
      followUpQuestion:
        "활동 여러 개 말고, 그중 딱 하나에서 본인이 직접 바꾼 점만 말해 보세요.",
    };
  }

  if (
    args.difficulty !== "followup" &&
    hasCliche &&
    !hasConcrete &&
    charCount >= 22
  ) {
    const matched = ABSTRACT_CLICHES.find((w) => clean.includes(w)) ?? "열심히";
    return {
      shouldInterrupt: true,
      cutLine: `잠깐만요. "${matched}" 같은 말 말고요.`,
      followUpQuestion:
        "본인이 빠졌으면 그 활동 결과가 어떻게 달라졌을지 한 가지 근거로만 대답해 보세요.",
    };
  }

  if (charCount >= 55 && !hasConcrete && args.difficulty !== "followup") {
    return {
      shouldInterrupt: true,
      cutLine: "잠깐만요, 핵심부터 짚죠.",
      followUpQuestion:
        "그래서 본인이 직접 확인한 실패 지점이나 한계가 정확히 뭐였습니까?",
    };
  }

  return { shouldInterrupt: false, cutLine: "", followUpQuestion: "" };
}

// ---------- Follow-up question generation (cliché / enumeration / off-topic probes) ----------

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
  academicRecords?: AcademicRecords | null | undefined;
}): InterviewQuestion | null {
  const {
    question,
    answer,
    resume,
    level,
    interviewerId = "warm_mentor",
    targetSchool,
    schoolBriefing,
    academicRecords,
  } = args;
  const clean = answer.replace(/\s+/g, " ").trim();
  const charCount = clean.replace(/\s/g, "").length;
  const answerQuality = analyzeTextQuality(clean);
  const combinedDoc = [formatAcademicRecordsForPrompt(academicRecords), resume]
    .filter(Boolean)
    .join("\n\n");
  const analysis = analyzeText(combinedDoc || resume);
  const score = scoreAnswer(answer, question, analysis);

  if (charCount < 6) return null;
  if (args.turnIndex >= 9) return null;

  if (answerQuality.isGibberish) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "gibberish",
      text: "답변이 제대로 전달되지 않았습니다. 핵심 결론만 한 문장으로 다시 말해 보십시오.",
    };
  }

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
  const answerTokens = tokenize(clean);
  const answerStems = new Set(answerTokens);
  const questionStems = new Set(tokenize(question));
  const pickedWord = pickCleanReferenceKeyword(answerTokens);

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
      text: pickedWord
        ? `질문 요지에서 벗어났습니다. "${pickedWord}" 말고 제가 물은 핵심에 바로 답해 보십시오.`
        : "질문과 빗나간 답변입니다. 물은 핵심에 맞춰 1~2문장으로 다시 답하십시오.",
    };
  }

  // Priority 1: Activity enumeration ("~도 하고 ~도 하고") without reasoning/depth -> probe immediately
  if (isActivityEnumeration(clean)) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "enumeration",
      text: pickedWord
        ? `활동만 여러 개 나열하셨는데, "${pickedWord}"에서 본인이 왜 그 방식을 택했는지 이유만 말해 보십시오.`
        : "활동 목록만 나열하고 계십니다. 그중 하나에서 본인이 부딪힌 한계와 해결 근거가 뭡니까?",
    };
  }

  // Priority 2: Cliché / textbook model answers -> always pierce the weak spot regardless of interviewer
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
    (clicheHits >= 1 && !hasConcrete) ||
    (!hasSpecific && !hasConcrete && charCount >= 20)
  ) {
    const matchedCliche = ABSTRACT_CLICHES.find((w) => clean.includes(w));
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "cliche",
      text: matchedCliche
        ? `"${matchedCliche}"라는 뻔한 말 말고요. 그 과정에서 실제로 실패하거나 틀렸던 지점 하나만 짚어 보세요.`
        : pickedWord
          ? `"${pickedWord}"라는 주장을 뒷받침할 본인만의 실제 행동이나 수치 근거가 있습니까?`
          : "모범 답안처럼 들립니다. 남이 대신할 수 없었던 본인만의 판단 기준이 뭡니까?",
    };
  }

  if (analysis.keywords.length > 0 && !isPressure) {
    const touched = analysis.keywords.find(
      (k) =>
        answerStems.has(k.word) && pickCleanReferenceKeyword([k.word]) !== null,
    );
    if (touched) {
      return {
        id: `fu-${Date.now()}`,
        difficulty: "followup",
        reason: "deepen",
        text:
          level === "high"
            ? `"${touched.word}" 과정에서 친구들과 부딪히지 않았습니까? 반대 의견을 어떻게 처리했습니까?`
            : `"${touched.word}" 결론을 뒤집는 반례가 나온다면 본인의 가설은 어떻게 수정하시겠습니까?`,
      };
    }
  }

  if (score.total >= 70 && charCount > 75 && !isPressure) {
    if (interviewerId === "warm_mentor") return null;
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "deepen",
      text:
        level === "high"
          ? "그 방식이 통하지 않았을 때 포기하지 않고 버틴 본인만의 기준이 뭡니까?"
          : "논리는 정리됐습니다. 다만 고교 수준을 넘어 전공 관점에서 본 한계는 무엇입니까?",
    };
  }

  if (score.total < 55 && charCount > 15) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "abstract",
      text: "핵심이 흐립니다. 결론 한 문장과 근거 한 가지만 딱 잘라 말해 보십시오.",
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
    const intent = inferQuestionIntent(t.question, t.difficulty, targetSchool);
    if (t.skipped || t.answer.replace(/\s/g, "").length < 5) {
      return {
        question: t.question,
        difficulty: t.difficulty as QuestionDifficulty,
        answer: t.answer,
        skipped: true,
        scores: { content: 10, clarity: 15, attitude: 20, total: 15 },
        intent,
        praiseLine:
          "끝까지 포기하지 않고 다음 질문 흐름을 놓치지 않으려 한 점이 좋습니다.",
        urgentFixLine:
          "침묵으로 넘기면 평가 근거가 전혀 남지 않으므로 첫 문장부터 바로 꺼내야 합니다.",
        actionTip:
          "모르겠는 질문도 '결론부터 말씀드리면~'으로 시작해 2문장만 말하고 근거 1개를 붙이세요.",
        comment:
          "답변이 비어 있습니다. 실전 면접에서는 침묵보다 짧더라도 결론부터 말을 시작하는 것이 낫습니다.",
        exampleAnswer: buildExampleAnswer(
          t.question,
          t.answer,
          analysis,
          level,
          true,
          targetSchool,
          schoolBriefing,
        ),
        keywords: ["침묵", "두괄식 시작"],
      };
    }

    const answerQuality = analyzeTextQuality(t.answer);
    const score = scoreAnswer(t.answer, t.question, analysis);
    const schoolIssue = targetSchool
      ? detectLocalSchoolClaimIssue(t.answer, targetSchool, schoolBriefing)
      : null;
    const schoolAccurate =
      !schoolIssue &&
      !answerQuality.isGibberish &&
      targetSchool &&
      isAccurateSchoolExplanation(t.answer, targetSchool, schoolBriefing);

    let adjustedContent = score.content;
    if (schoolIssue) {
      schoolMistakeCount += 1;
      adjustedContent = Math.max(15, score.content - 22);
    } else if (schoolAccurate) {
      adjustedContent = Math.min(100, score.content + 10);
    }
    const adjustedTotal = answerQuality.isGibberish
      ? 10
      : Math.round(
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

    const comment = answerQuality.isGibberish
      ? `입력하신 내용에서 정상적인 한국어 문장을 인식할 수 없습니다(${answerQuality.reason || "무의미한 문자열/연타"}). 실전 면접처럼 완성된 문장으로 질문 요지에 답해야 평가가 가능합니다.`
      : buildItemComment(t, adjustedScore, level);
    const praiseLine = answerQuality.isGibberish
      ? "최소한의 입력 시도는 남았으나, 실질적인 문장 구성이 필요합니다."
      : schoolAccurate
        ? `${targetSchool}의 실제 특징·위치를 정확히 이해하고 본인 경험과 연결한 점이 돋보입니다.`
        : adjustedScore.total >= 70
          ? "질문 핵심을 놓치지 않고 본인의 경험 맥락을 차분하게 풀어낸 점이 강점입니다."
          : "질문 의도를 피하지 않고 자신만의 생각을 끝까지 말로 이어낸 점이 좋습니다.";
    const urgentFixLine = answerQuality.isGibberish
      ? `[무의미 입력 감지] ${answerQuality.reason || "키보드 연타나 단편 자모를 멈추고 두괄식 문장 2줄 이상으로 답변하세요."}`
      : schoolIssue
        ? `[학교 정보 오류] ${schoolIssue.correctionNote}`
        : (adjustedScore.issues[0] ??
          "첫 문장에 결론을 두괄식으로 먼저 제시하고 수치·행동 근거를 한 줄 덧붙이세요.");
    const keywords = dedupeKeywords([
      ...adjustedScore.keywords,
      ...(answerQuality.isGibberish ? ["무의미 입력"] : []),
      ...(schoolIssue ? ["학교 정보 오류"] : []),
      ...(schoolAccurate ? ["학교 이해 우수"] : []),
      ...(adjustedScore.issues.length && !schoolIssue ? ["보완 필요"] : []),
    ]);
    const actionTip = answerQuality.isGibberish
      ? "자판 연타 없이 '핵심 결론 → 내가 직접 한 행동(수치/방법) → 배운 점' 3단계로 다시 답해 보세요."
      : schoolIssue
        ? `${targetSchool}의 실제 위치·특색(${schoolBriefing?.location || "공식 요강"})을 정확히 짚고 본인 활동과 1:1 연결하세요.`
        : adjustedScore.clarity < 60
          ? "답변 맨 첫 문장을 '결론부터 말씀드리면 ~입니다'로 바꾸고 사례는 한 가지만 깊이 말하세요."
          : adjustedScore.content < 65
            ? "'열심히' 대신 당시 본인이 직접 바꾼 방법·횟수·측정 수치를 1개 이상 포함하세요."
            : "답변 마지막에 지원 학교·전공에서 이 역량을 어떻게 확장할지 1문장만 추가하세요.";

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
      intent,
      praiseLine,
      urgentFixLine,
      actionTip,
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

  const gibberishAnswerCount = answered.filter(
    (i) => analyzeTextQuality(i.answer).isGibberish,
  ).length;
  const resumeQuality = analyzeTextQuality(resume);

  const strengths = aggregateStrengths(answered, analysis);
  const improvements = aggregateImprovements(answered, analysis);
  if (resumeQuality.isGibberish) {
    improvements.unshift(
      "자기소개서에 무의미한 문자열(키보드 연타 등)이 감지되었습니다. 실제 활동·역할·배움을 담은 완성된 문장으로 다시 작성하세요.",
    );
  }
  if (gibberishAnswerCount > 0) {
    improvements.unshift(
      `답변 중 ${gibberishAnswerCount}개 문항에서 의미 없는 연타/비정상 문자열이 감지되었습니다. 짧더라도 정확한 문장으로 대답해야 합니다.`,
    );
  }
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
    resumeQuality.isGibberish,
    gibberishAnswerCount,
  );
  const praiseLine =
    gibberishAnswerCount === answered.length && answered.length > 0
      ? "면접 화면에 끝까지 남아 다음 기회를 확인한 점이 유일한 출발점입니다."
      : (strengths[0] ??
        "면접 상황에서도 당황하지 않고 끝까지 답변을 완성하려는 태도가 돋보입니다.");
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

function inferQuestionIntent(
  question: string,
  difficulty: string,
  targetSchool?: string,
): string {
  const q = question;
  if (
    (targetSchool && q.includes(targetSchool)) ||
    /지원 동기|우리 학교|지원하신 이유|교육과정|인재상/.test(q)
  ) {
    return "학교 이해도·지원 동기 검증: 막연한 선망이 아니라 학교 교육과정과 본인 경험의 접점을 확인합니다.";
  }
  if (/갈등|반대|친구|팀원|소통/.test(q)) {
    return "공동체·협업 태도 검증: 의견 충돌 상황에서 상대를 존중하며 해결책을 조율하는 방식을 확인합니다.";
  }
  if (/실패|단점|한계|틀렸|의심|탈락/.test(q) || difficulty === "pressure") {
    return "압박 대응 및 자기 객관화 검증: 방어적 태도 대신 약점을 인정하고 대안을 제시하는 논리를 봅니다.";
  }
  if (/소개|1분/.test(q) || difficulty === "warmup") {
    return "자기소개·핵심 강점 확인: 지원자가 스스로를 대표하는 키워드와 전달력을 파악합니다.";
  }
  return "진위 여부·문제해결력 검증: 서류 속 활동에서 본인이 실제로 한 판단과 시행착오를 확인합니다.";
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
    const prog = schoolBriefing?.signaturePrograms?.[0];
    const loc =
      schoolBriefing?.location && !schoolBriefing.location.includes("지원자")
        ? `(${schoolBriefing.location.split("·")[0]?.trim() ?? ""})`
        : "";
    const fact = prog
      ? `${cleanSchool}${loc}의 '${prog}' 프로그램`
      : schoolBriefing?.keyFacts[0]
        ? schoolBriefing.keyFacts[0]
        : `${cleanSchool}의 핵심 교육과정과 탐구 환경`;
    return `결론부터 말씀드리면 제가 ${cleanSchool}에 지원한 이유는 ${fact}이(가) 제가 직접 수행한 '${kw}' 탐구 경험과 맞닿아 있기 때문입니다. 입학 후에도 이러한 교육 환경에서 ${major} 역량을 구체적으로 발전시키고 싶습니다.`;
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
  resumeGibberish = false,
  gibberishAnswerCount = 0,
): string {
  const lvl = level === "high" ? "고등학교" : "대학교";
  if (resumeGibberish || gibberishAnswerCount > 0) {
    const parts: string[] = [];
    if (resumeGibberish) {
      parts.push(
        "자기소개서에 의미 없는 문자열이 포함되어 있어 활동 근거를 평가하기 어려웠습니다. 실제 활동·역할·배움을 담은 완성된 문장으로 자소서를 먼저 다듬으세요.",
      );
    }
    if (gibberishAnswerCount > 0) {
      parts.push(
        `면접 답변 중 ${gibberishAnswerCount}개 문항이 정상 문장이 아니었습니다. '결론(주장) → 실제 사례(행동) → 배운 점' 3문장 공식으로 직접 말하거나 입력해 보세요.`,
      );
    }
    return parts.join(" ");
  }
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
