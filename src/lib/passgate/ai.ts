import type {
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
} from "@/lib/passgate/types";
import {
  evaluateLocalInterrupt,
  generateFollowUp as localFollowUp,
  generateLocalFeedback,
  generateResumeQuestions,
} from "@/lib/passgate/localAi";

export type GenerateQuestionsResult = {
  questions: InterviewQuestion[];
  source: "ai" | "local";
};

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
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
}

export async function generateQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
  excludeQuestions: string[] = [],
): Promise<GenerateQuestionsResult> {
  try {
    const data = await postJson<{ questions?: InterviewQuestion[] }>(
      "/api/interview/questions",
      { level, resume, count, excludeQuestions },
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
  return {
    questions: generateResumeQuestions(level, resume, count, excludeQuestions),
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
}): Promise<InterruptEvaluation> {
  try {
    return await postJson<InterruptEvaluation>("/api/interview/interrupt", {
      level: args.level,
      question: args.question.slice(0, 400),
      difficulty: args.difficulty,
      partialAnswer: args.partialAnswer.slice(0, 2000),
      resume: args.resume.slice(0, 8000),
    });
  } catch (e) {
    console.warn("Server interrupt check failed, falling back to local:", e);
  }
  return evaluateLocalInterrupt({
    question: args.question,
    partialAnswer: args.partialAnswer,
    difficulty: args.difficulty,
    level: args.level,
  });
}

export async function generateFollowUp(args: {
  question: string;
  answer: string;
  resume: string;
  level: InterviewLevel;
  difficulty: InterviewQuestion["difficulty"];
  turnIndex: number;
}): Promise<InterviewQuestion | null> {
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
): Promise<FeedbackResult> {
  const local = generateLocalFeedback({ level, resume, turns });
  if (!useAi) return { feedback: local, source: "local" };
  try {
    const data = await postJson<{ feedback?: FeedbackSummary }>(
      "/api/interview/feedback",
      { level, turns },
    );
    if (data.feedback) return { feedback: data.feedback, source: "ai" };
  } catch (e) {
    console.warn("Server feedback failed, falling back to local:", e);
  }
  return { feedback: local, source: "local" };
}
