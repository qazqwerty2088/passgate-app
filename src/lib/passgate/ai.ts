import type {
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
  InterviewerId,
  PreviousTurnContext,
  SchoolBriefing,
} from "@/lib/passgate/types";
import {
  evaluateLocalInterrupt,
  generateFollowUp as localFollowUp,
  generateLocalFeedback,
  generateResumeQuestions,
} from "@/lib/passgate/localAi";
import { buildLocalSchoolBriefing } from "@/lib/passgate/schoolKnowledge";
import {
  ensureServerAiStatus,
  getAiRequestHeaders,
  hasUserApiKey,
  isServerAiConfigured,
} from "@/lib/passgate/apiKeyStore";

export type GenerateQuestionsResult = {
  questions: InterviewQuestion[];
  source: "ai" | "local";
};

async function postJson<T>(
  url: string,
  body: unknown,
  timeoutMs = 15000,
): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: getAiRequestHeaders(),
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    } & T;
    if (!res.ok) {
      throw new Error(
        data.error
          ? `${data.code || res.status}: ${data.error}`
          : `HTTP ${res.status}`,
      );
    }
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

async function canUseServerAi(): Promise<boolean> {
  if (hasUserApiKey()) return true;
  await ensureServerAiStatus();
  return isServerAiConfigured();
}

export async function prepareSchoolBriefing(
  schoolName: string,
  level: InterviewLevel,
): Promise<SchoolBriefing | null> {
  const cleanName = schoolName.trim();
  if (!cleanName) return null;

  const local = buildLocalSchoolBriefing(cleanName, level);
  if (await canUseServerAi()) {
    try {
      const data = await postJson<{ briefing?: SchoolBriefing }>(
        "/api/interview/school-briefing",
        { schoolName: cleanName, level },
        10000,
      );
      if (data.briefing && data.briefing.schoolName) {
        return data.briefing;
      }
    } catch (e) {
      console.warn(
        "Server school briefing failed, falling back to local knowledge:",
        e,
      );
    }
  }
  return local;
}

export async function generateQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
  excludeQuestions: string[] = [],
  interviewerId: InterviewerId = "warm_mentor",
  previousTurns: PreviousTurnContext[] = [],
  targetSchool = "",
  schoolBriefing: SchoolBriefing | null = null,
): Promise<GenerateQuestionsResult> {
  if (await canUseServerAi()) {
    try {
      const data = await postJson<{ questions?: InterviewQuestion[] }>(
        "/api/interview/questions",
        {
          level,
          resume,
          count,
          excludeQuestions,
          interviewerId,
          previousTurns,
          targetSchool,
          schoolBriefing,
        },
      );
      if (Array.isArray(data.questions) && data.questions.length > 0) {
        return { questions: data.questions, source: "ai" };
      }
    } catch (e) {
      console.warn(
        "Server question generation failed, falling back to local:",
        e,
      );
    }
  }
  return {
    questions: generateResumeQuestions(
      level,
      resume,
      count,
      excludeQuestions,
      interviewerId,
      previousTurns,
      targetSchool,
      schoolBriefing,
    ),
    source: "local",
  };
}

export type InterruptEvaluation = {
  shouldInterrupt: boolean;
  cutLine: string;
  followUpQuestion: string;
};

export async function evaluateMidAnswerInterrupt(args: {
  level: InterviewLevel;
  question: string;
  difficulty: InterviewQuestion["difficulty"];
  partialAnswer: string;
  resume: string;
  interviewerId?: InterviewerId;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
}): Promise<InterruptEvaluation> {
  if (await canUseServerAi()) {
    try {
      return await postJson<InterruptEvaluation>("/api/interview/interrupt", {
        level: args.level,
        question: args.question.slice(0, 400),
        difficulty: args.difficulty,
        partialAnswer: args.partialAnswer.slice(0, 2000),
        resume: args.resume.slice(0, 8000),
        interviewerId: args.interviewerId ?? "warm_mentor",
        targetSchool: args.targetSchool ?? "",
        schoolBriefing: args.schoolBriefing ?? null,
      });
    } catch (e) {
      console.warn("Server interrupt check failed, falling back to local:", e);
    }
  }
  return evaluateLocalInterrupt({
    question: args.question,
    partialAnswer: args.partialAnswer,
    difficulty: args.difficulty,
    level: args.level,
    ...(args.targetSchool ? { targetSchool: args.targetSchool } : {}),
    ...(args.schoolBriefing ? { schoolBriefing: args.schoolBriefing } : {}),
  });
}

export async function generateFollowUp(args: {
  question: string;
  answer: string;
  resume: string;
  level: InterviewLevel;
  difficulty: InterviewQuestion["difficulty"];
  turnIndex: number;
  interviewerId?: InterviewerId;
  previousTurns?: PreviousTurnContext[];
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
}): Promise<InterviewQuestion | null> {
  if (await canUseServerAi()) {
    try {
      const r = await postJson<{
        shouldFollowUp?: boolean;
        reason?: string;
        text?: string;
      }>("/api/interview/followup", {
        level: args.level,
        question: args.question.slice(0, 400),
        difficulty: args.difficulty,
        answer: args.answer.slice(0, 4000),
        resume: args.resume.slice(0, 8000),
        interviewerId: args.interviewerId ?? "warm_mentor",
        previousTurns: args.previousTurns ?? [],
        targetSchool: args.targetSchool ?? "",
        schoolBriefing: args.schoolBriefing ?? null,
      });
      if (!r.shouldFollowUp || !r.text) return null;
      return {
        id: `fu-${Date.now()}`,
        difficulty: "followup",
        reason: r.reason || "followup",
        text: r.text,
      };
    } catch (e) {
      console.warn("Server follow-up failed, falling back to local:", e);
    }
  }
  return localFollowUp(args);
}

export type FeedbackResult = {
  feedback: FeedbackSummary;
  source: "ai" | "local";
};

export async function generateFeedback(
  level: InterviewLevel,
  resume: string,
  turns: {
    question: string;
    difficulty: string;
    answer: string;
    skipped: boolean;
  }[],
  useAi = true,
  targetSchool = "",
  schoolBriefing: SchoolBriefing | null = null,
): Promise<FeedbackResult> {
  const local = generateLocalFeedback({
    level,
    resume,
    turns,
    targetSchool,
    schoolBriefing,
  });
  if (!useAi || !(await canUseServerAi())) {
    return { feedback: local, source: "local" };
  }
  try {
    const data = await postJson<{ feedback?: FeedbackSummary }>(
      "/api/interview/feedback",
      { level, turns, targetSchool, schoolBriefing },
      12000,
    );
    if (data.feedback) return { feedback: data.feedback, source: "ai" };
  } catch (e) {
    console.warn("Server feedback failed, falling back to local:", e);
  }
  return { feedback: local, source: "local" };
}
