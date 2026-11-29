import type { FeedbackSummary, InterviewLevel, InterviewQuestion } from '@/lib/passgate/types';
import {
  generateFollowUp as localFollowUp,
  generateLocalFeedback,
  generateResumeQuestions,
} from '@/lib/passgate/localAi';
import { aiFeedback, aiQuestions } from '@/lib/interview.functions';

export type GenerateQuestionsResult = { questions: InterviewQuestion[]; source: 'ai' | 'local' };

export async function generateQuestions(level: InterviewLevel, resume: string, count = 7): Promise<GenerateQuestionsResult> {
  try {
    const r = await aiQuestions({ data: { level, resume: resume.slice(0, 8000), count } });
    if (r.questions.length > 0) return { questions: r.questions, source: 'ai' };
  } catch {
    /* fall back */
  }
  return { questions: generateResumeQuestions(level, resume, count), source: 'local' };
}

export type FeedbackResult = { feedback: FeedbackSummary; source: 'ai' | 'local' };

export async function generateFeedback(
  level: InterviewLevel,
  resume: string,
  turns: { question: string; difficulty: string; answer: string; skipped: boolean }[],
  useAi = true,
): Promise<FeedbackResult> {
  const local = generateLocalFeedback({ level, resume, turns });
  if (!useAi) return { feedback: local, source: 'local' };
  try {
    const r = await aiFeedback({ data: { level, turns } });
    if (r.feedback) return { feedback: JSON.parse(r.feedback) as FeedbackSummary, source: 'ai' };
  } catch {
    /* fall back */
  }
  return { feedback: local, source: 'local' };
}

export function generateFollowUp(args: {
  question: string;
  answer: string;
  resume: string;
  level: InterviewLevel;
  difficulty: InterviewQuestion['difficulty'];
  turnIndex: number;
}): InterviewQuestion | null {
  return localFollowUp(args);
}
