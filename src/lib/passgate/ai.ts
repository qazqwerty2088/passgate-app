import type {
  AcademicRecords,
  FeedbackSummary,
  InterviewLevel,
  InterviewMode,
  InterviewQuestion,
  InterviewTone,
  InterviewerId,
  PreselectedSchool,
  PreviousTurnContext,
  SchoolBriefing,
  VerifySchoolResult,
} from "@/lib/passgate/types";
import {
  evaluateLocalInterrupt,
  generateFollowUp as localFollowUp,
  generateLocalFeedback,
  generateResumeQuestions,
} from "@/lib/passgate/localAi";
import {
  buildLocalSchoolBriefing,
  findKnownSchool,
  searchSchoolDirectory,
  upsertRuntimeSchools,
} from "@/lib/passgate/schoolKnowledge";
import {
  ensureServerAiStatus,
  getAuthJsonHeaders,
  isServerAiConfigured,
} from "@/lib/passgate/apiKeyStore";
import { getCurrentFirebaseIdToken } from "@/lib/passgate/firebase";

import type { PaymentPlanType } from "@/config/paymentConfig";

export type EntitlementSnapshot = {
  credits?: number;
  passExpiresAt?: number;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number;
  dailyPassLimit?: number;
  dailyPassRemaining?: number;
};

export class AiRequestError extends Error {
  status: number;
  code: string;
  credits?: number;
  passExpiresAt?: number;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number;
  dailyPassLimit?: number;
  dailyPassRemaining?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    credits?: number,
    entitlements?: EntitlementSnapshot,
  ) {
    super(message);
    this.name = "AiRequestError";
    this.status = status;
    this.code = code;
    if (typeof credits === "number") {
      this.credits = credits;
    }
    if (entitlements) {
      if (typeof entitlements.passExpiresAt === "number") {
        this.passExpiresAt = entitlements.passExpiresAt;
      }
      if (typeof entitlements.hasActivePass === "boolean") {
        this.hasActivePass = entitlements.hasActivePass;
      }
      if (typeof entitlements.hasPremium === "boolean") {
        this.hasPremium = entitlements.hasPremium;
      }
      if (typeof entitlements.dailyPassCount === "number") {
        this.dailyPassCount = entitlements.dailyPassCount;
      }
      if (typeof entitlements.dailyPassLimit === "number") {
        this.dailyPassLimit = entitlements.dailyPassLimit;
      }
      if (typeof entitlements.dailyPassRemaining === "number") {
        this.dailyPassRemaining = entitlements.dailyPassRemaining;
      }
    }
  }
}

export type CreditPackageInfo = {
  id: PaymentPlanType | string;
  title?: string;
  description?: string;
  credits: number;
  days?: number;
  dailyLimit?: number;
  priceKrw: number;
};

export type CreditsSummary = {
  uid?: string;
  credits: number;
  passExpiresAt: number;
  hasActivePass: boolean;
  hasPremium?: boolean;
  dailyPassCount: number;
  dailyPassLimit: number;
  dailyPassRemaining: number;
  dailyPassDate?: string;
  totalUsed: number;
  packages: CreditPackageInfo[];
};

export type GenerateQuestionsResult = {
  questions: InterviewQuestion[];
  source: "ai" | "local";
  interviewSessionId?: string | null;
  creditsRemaining?: number;
  passExpiresAt?: number;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number;
  dailyPassLimit?: number;
  dailyPassRemaining?: number;
};

async function postJson<T>(
  url: string,
  body: unknown,
  timeoutMs = 15000,
): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers = await getAuthJsonHeaders();
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
      credits?: number;
      passExpiresAt?: number;
      hasActivePass?: boolean;
      hasPremium?: boolean;
      dailyPassCount?: number;
      dailyPassLimit?: number;
      dailyPassRemaining?: number;
    } & T;
    if (!res.ok) {
      throw new AiRequestError(
        res.status,
        data.code || `HTTP_${res.status}`,
        data.error || `HTTP ${res.status}`,
        typeof data.credits === "number" ? data.credits : undefined,
        {
          ...(typeof data.passExpiresAt === "number"
            ? { passExpiresAt: data.passExpiresAt }
            : {}),
          ...(typeof data.hasActivePass === "boolean"
            ? { hasActivePass: data.hasActivePass }
            : {}),
          ...(typeof data.hasPremium === "boolean"
            ? { hasPremium: data.hasPremium }
            : {}),
          ...(typeof data.dailyPassCount === "number"
            ? { dailyPassCount: data.dailyPassCount }
            : {}),
          ...(typeof data.dailyPassLimit === "number"
            ? { dailyPassLimit: data.dailyPassLimit }
            : {}),
          ...(typeof data.dailyPassRemaining === "number"
            ? { dailyPassRemaining: data.dailyPassRemaining }
            : {}),
        },
      );
    }
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

async function canUseServerAiWithAuth(): Promise<boolean> {
  await ensureServerAiStatus();
  if (!isServerAiConfigured()) return false;
  const token = await getCurrentFirebaseIdToken();
  return Boolean(token);
}

export async function fetchCreditsMe(): Promise<CreditsSummary | null> {
  const token = await getCurrentFirebaseIdToken();
  if (!token) return null;
  try {
    const res = await fetch("/api/credits/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return (await res.json()) as CreditsSummary;
  } catch {
    return null;
  }
}

export async function checkoutCreditPackApi(
  paymentMethod = "계좌이체",
): Promise<{ ok: true; credits: number } | { ok: false; error: string }> {
  try {
    const data = await postJson<{ ok?: boolean; credits?: number }>(
      "/api/credits/checkout",
      { packageId: "credit_pack", paymentMethod },
      15000,
    );
    if (data.ok && typeof data.credits === "number") {
      return { ok: true, credits: data.credits };
    }
    return { ok: false, error: "결제 처리 결과를 확인하지 못했습니다." };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "결제 요청 중 오류가 발생했습니다.",
    };
  }
}

export async function syncAdminApprovalApi(args: {
  targetUid: string;
  planType: PaymentPlanType;
  creditsAfter?: number;
  passExpiresAt?: number;
  hasPremium?: boolean;
}): Promise<{
  ok: boolean;
  credits?: number;
  passExpiresAt?: number;
  hasPremium?: boolean;
}> {
  try {
    return await postJson<{
      ok: boolean;
      credits?: number;
      passExpiresAt?: number;
      hasPremium?: boolean;
    }>("/api/admin/sync-approval", args, 12000);
  } catch {
    return { ok: false };
  }
}

const clientSchoolSearchCache = new Map<string, PreselectedSchool[]>();

export async function searchSchoolsOnline(
  query: string,
  level: InterviewLevel | "all" = "all",
  region = "all",
  page = 1,
): Promise<PreselectedSchool[]> {
  const cleanQ = query.trim();
  if (cleanQ.length === 1) return [];

  const cacheKey = `${level}:${region}:${page}:${cleanQ.toLowerCase().replace(/\s+/g, "")}`;
  const cached = clientSchoolSearchCache.get(cacheKey);
  if (cached) return cached;

  try {
    const data = await postJson<{ schools?: PreselectedSchool[] }>(
      "/api/interview/search-schools",
      { query: cleanQ, level, region, page },
      14000,
    );
    const list = Array.isArray(data.schools) ? data.schools : [];
    if (list.length > 0) {
      upsertRuntimeSchools(list);
      clientSchoolSearchCache.set(cacheKey, list);
    }
    return list;
  } catch (e) {
    console.warn("Online school search failed:", e);
    return [];
  }
}

export async function verifyRealSchool(
  schoolName: string,
  level?: InterviewLevel,
): Promise<VerifySchoolResult> {
  const cleanName = schoolName.trim();
  if (cleanName.length < 2) {
    return {
      exists: false,
      canonical: "",
      level: level ?? "univ",
      category: "",
      location: "",
      shortLocation: "",
      reason: "학교 이름을 2자 이상 입력해 주세요.",
    };
  }

  const known = findKnownSchool(cleanName);
  if (known) {
    return {
      exists: true,
      canonical: known.canonical,
      level: known.level,
      category: known.category,
      location: known.location,
      shortLocation: known.shortLocation,
      reason: "공식 입시 학교 목록에서 확인된 실존 학교입니다.",
    };
  }

  const dirMatches = searchSchoolDirectory(cleanName, "all");
  if (dirMatches.length === 1) {
    const only = dirMatches[0]!;
    return {
      exists: true,
      canonical: only.canonical,
      level: only.level,
      category: only.category,
      location: only.location,
      shortLocation: only.shortLocation,
      reason: "공식 입시 학교 목록에서 확인된 실존 학교입니다.",
    };
  }

  try {
    const verified = await postJson<VerifySchoolResult>(
      "/api/interview/verify-school",
      {
        schoolName: cleanName,
        ...(level ? { level } : {}),
      },
      15000,
    );
    if (verified.exists && verified.canonical) {
      upsertRuntimeSchools([
        {
          canonical: verified.canonical,
          level: verified.level,
          category: verified.category,
          location: verified.location,
          shortLocation: verified.shortLocation,
        },
      ]);
    }
    return verified;
  } catch (e) {
    console.warn("Server school verification failed:", e);
  }

  return {
    exists: false,
    canonical: "",
    level: level ?? "univ",
    category: "",
    location: "",
    shortLocation: "",
    reason:
      "실존하는 정규 고등학교 또는 대학교로 확인되지 않았습니다. 정식 교명을 입력해 주세요.",
  };
}

export async function prepareSchoolBriefing(
  schoolName: string,
  level: InterviewLevel,
  customLocation?: string,
  seedDetails?: Partial<PreselectedSchool> | null,
): Promise<SchoolBriefing | null> {
  const cleanName = schoolName.trim();
  if (!cleanName) return null;

  const cleanLocation = customLocation?.trim() || "";
  const local = buildLocalSchoolBriefing(
    cleanName,
    level,
    cleanLocation,
    seedDetails,
  );
  await ensureServerAiStatus();
  if (isServerAiConfigured()) {
    try {
      const data = await postJson<{ briefing?: SchoolBriefing }>(
        "/api/interview/school-briefing",
        {
          schoolName: cleanName,
          level,
          ...(cleanLocation ? { location: cleanLocation } : {}),
        },
        18000,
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
  academicRecords: AcademicRecords | null = null,
  interviewSessionId?: string | null,
  modeKind?: InterviewMode["kind"],
  durationMinutes?: number,
  interviewTone: InterviewTone = "formal",
): Promise<GenerateQuestionsResult> {
  if (await canUseServerAiWithAuth()) {
    try {
      const data = await postJson<{
        questions?: InterviewQuestion[];
        interviewSessionId?: string | null;
        creditsRemaining?: number;
        passExpiresAt?: number;
        hasActivePass?: boolean;
        hasPremium?: boolean;
        dailyPassCount?: number;
        dailyPassLimit?: number;
        dailyPassRemaining?: number;
      }>("/api/interview/questions", {
        level,
        resume,
        count,
        excludeQuestions,
        interviewerId,
        interviewTone,
        previousTurns,
        targetSchool,
        schoolBriefing,
        academicRecords,
        ...(interviewSessionId ? { interviewSessionId } : {}),
        ...(modeKind ? { modeKind } : {}),
        ...(typeof durationMinutes === "number" ? { durationMinutes } : {}),
      });
      if (Array.isArray(data.questions) && data.questions.length > 0) {
        return {
          questions: data.questions,
          source: "ai",
          ...(data.interviewSessionId !== undefined
            ? { interviewSessionId: data.interviewSessionId }
            : {}),
          ...(typeof data.creditsRemaining === "number"
            ? { creditsRemaining: data.creditsRemaining }
            : {}),
          ...(typeof data.passExpiresAt === "number"
            ? { passExpiresAt: data.passExpiresAt }
            : {}),
          ...(typeof data.hasActivePass === "boolean"
            ? { hasActivePass: data.hasActivePass }
            : {}),
          ...(typeof data.hasPremium === "boolean"
            ? { hasPremium: data.hasPremium }
            : {}),
          ...(typeof data.dailyPassCount === "number"
            ? { dailyPassCount: data.dailyPassCount }
            : {}),
          ...(typeof data.dailyPassLimit === "number"
            ? { dailyPassLimit: data.dailyPassLimit }
            : {}),
          ...(typeof data.dailyPassRemaining === "number"
            ? { dailyPassRemaining: data.dailyPassRemaining }
            : {}),
        };
      }
    } catch (e) {
      if (
        e instanceof AiRequestError &&
        (e.status === 402 ||
          e.status === 403 ||
          e.status === 429 ||
          e.code === "INSUFFICIENT_CREDITS" ||
          e.code === "DAILY_PASS_LIMIT_REACHED" ||
          e.code === "PASS_REQUIRED_FOR_UNLIMITED" ||
          e.code === "PREMIUM_REQUIRED_FOR_TIMED_CUSTOM" ||
          e.status === 401)
      ) {
        throw e;
      }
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
      academicRecords,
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
  interviewTone?: InterviewTone;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  academicRecords?: AcademicRecords | null;
}): Promise<InterruptEvaluation> {
  if (await canUseServerAiWithAuth()) {
    try {
      return await postJson<InterruptEvaluation>("/api/interview/interrupt", {
        level: args.level,
        question: args.question.slice(0, 400),
        difficulty: args.difficulty,
        partialAnswer: args.partialAnswer.slice(0, 2000),
        resume: args.resume.slice(0, 8000),
        interviewerId: args.interviewerId ?? "warm_mentor",
        interviewTone: args.interviewTone ?? "formal",
        targetSchool: args.targetSchool ?? "",
        schoolBriefing: args.schoolBriefing ?? null,
        academicRecords: args.academicRecords ?? null,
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
  interviewTone?: InterviewTone;
  previousTurns?: PreviousTurnContext[];
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  academicRecords?: AcademicRecords | null;
}): Promise<InterviewQuestion | null> {
  if (await canUseServerAiWithAuth()) {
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
        interviewTone: args.interviewTone ?? "formal",
        previousTurns: args.previousTurns ?? [],
        targetSchool: args.targetSchool ?? "",
        schoolBriefing: args.schoolBriefing ?? null,
        academicRecords: args.academicRecords ?? null,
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
  creditsRemaining?: number;
  passExpiresAt?: number;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number;
  dailyPassLimit?: number;
  dailyPassRemaining?: number;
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
  interviewSessionId?: string | null,
): Promise<FeedbackResult> {
  const local = generateLocalFeedback({
    level,
    resume,
    turns,
    targetSchool,
    schoolBriefing,
  });
  if (!useAi || !(await canUseServerAiWithAuth())) {
    return { feedback: local, source: "local" };
  }
  try {
    const data = await postJson<{
      feedback?: FeedbackSummary;
      creditsRemaining?: number;
      passExpiresAt?: number;
      hasActivePass?: boolean;
      hasPremium?: boolean;
      dailyPassCount?: number;
      dailyPassLimit?: number;
      dailyPassRemaining?: number;
    }>(
      "/api/interview/feedback",
      {
        level,
        turns,
        targetSchool,
        schoolBriefing,
        ...(interviewSessionId ? { interviewSessionId } : {}),
      },
      12000,
    );
    if (data.feedback) {
      return {
        feedback: data.feedback,
        source: "ai",
        ...(typeof data.creditsRemaining === "number"
          ? { creditsRemaining: data.creditsRemaining }
          : {}),
        ...(typeof data.passExpiresAt === "number"
          ? { passExpiresAt: data.passExpiresAt }
          : {}),
        ...(typeof data.hasActivePass === "boolean"
          ? { hasActivePass: data.hasActivePass }
          : {}),
        ...(typeof data.hasPremium === "boolean"
          ? { hasPremium: data.hasPremium }
          : {}),
        ...(typeof data.dailyPassCount === "number"
          ? { dailyPassCount: data.dailyPassCount }
          : {}),
        ...(typeof data.dailyPassLimit === "number"
          ? { dailyPassLimit: data.dailyPassLimit }
          : {}),
        ...(typeof data.dailyPassRemaining === "number"
          ? { dailyPassRemaining: data.dailyPassRemaining }
          : {}),
      };
    }
  } catch (e) {
    if (
      e instanceof AiRequestError &&
      (e.status === 402 ||
        e.status === 429 ||
        e.code === "INSUFFICIENT_CREDITS" ||
        e.code === "DAILY_PASS_LIMIT_REACHED")
    ) {
      throw e;
    }
    console.warn("Server feedback failed, falling back to local:", e);
  }
  return { feedback: local, source: "local" };
}
