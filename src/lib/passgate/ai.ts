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
  aiFeedback,
  aiFollowUp,
  aiInterruptCheck,
  aiQuestions,
} from "@/lib/interview.functions";

export type GenerateQuestionsResult = {
  questions: InterviewQuestion[];
  source: "ai" | "local";
};

export async function generateQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
): Promise<GenerateQuestionsResult> {
  try {
    const r = await aiQuestions({
      data: { level, resume: resume.slice(0, 8000), count },
    });
    if (r.questions.length > 0) return { questions: r.questions, source: "ai" };
  } catch {
    /* fall back */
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
  try {
    const r = await aiInterruptCheck({
      data: {
        level: args.level,
        question: args.question.slice(0, 400),
        difficulty: args.difficulty,
        partialAnswer: args.partialAnswer.slice(0, 2000),
        resume: args.resume.slice(0, 8000),
      },
    });
    if (r.error !== "unavailable") {
      return {
        shouldInterrupt: r.shouldInterrupt,
        cutLine: r.cutLine,
        followUpQuestion: r.followUpQuestion,
      };
    }
  } catch {
    /* fall back */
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
    const r = await aiFollowUp({
      data: {
        level: args.level,
        question: args.question.slice(0, 400),
        difficulty: args.difficulty,
        answer: args.answer.slice(0, 4000),
        resume: args.resume.slice(0, 8000),
      },
    });
    if (r.error !== "unavailable") {
      if (!r.shouldFollowUp || !r.text) return null;
      return {
        id: `fu-${Date.now()}`,
        difficulty: "followup",
        reason: r.reason || "followup",
        text: r.text,
      };
    }
  } catch {
    /* fall back */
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
    const r = await aiFeedback({ data: { level, turns } });
    if (r.feedback)
      return {
        feedback: JSON.parse(r.feedback) as FeedbackSummary,
        source: "ai",
      };
  } catch {
    /* fall back */
  }
  return { feedback: local, source: "local" };
}
