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
import {
  browserFeedback,
  browserFollowUp,
  browserGenerateQuestions,
  browserInterruptCheck,
  hasStoredApiKey,
} from "@/lib/passgate/geminiClient";

export type GenerateQuestionsResult = {
  questions: InterviewQuestion[];
  source: "ai" | "local";
};

export async function generateQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
): Promise<GenerateQuestionsResult> {
  if (hasStoredApiKey()) {
    try {
      const qs = await browserGenerateQuestions(level, resume, count);
      if (qs.length > 0) return { questions: qs, source: "ai" };
    } catch (e) {
      console.warn(
        "Gemini question generation failed, falling back to local:",
        e,
      );
    }
  }
  return {
    questions: generateResumeQuestions(level, resume, count),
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
  if (hasStoredApiKey()) {
    try {
      return await browserInterruptCheck({
        level: args.level,
        question: args.question.slice(0, 400),
        difficulty: args.difficulty,
        partialAnswer: args.partialAnswer.slice(0, 2000),
        resume: args.resume.slice(0, 8000),
      });
    } catch (e) {
      console.warn("Gemini interrupt check failed, falling back to local:", e);
    }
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
  if (hasStoredApiKey()) {
    try {
      const r = await browserFollowUp({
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
      console.warn("Gemini follow-up failed, falling back to local:", e);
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
): Promise<FeedbackResult> {
  const local = generateLocalFeedback({ level, resume, turns });
  if (!useAi || !hasStoredApiKey()) return { feedback: local, source: "local" };
  try {
    const fb = await browserFeedback({ level, turns });
    return { feedback: fb, source: "ai" };
  } catch (e) {
    console.warn("Gemini feedback failed, falling back to local:", e);
  }
  return { feedback: local, source: "local" };
}
