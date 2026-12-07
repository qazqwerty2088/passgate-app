import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  PAYMENT_CONFIG,
  type PaymentPlanType,
} from "../src/config/paymentConfig.ts";
import type { FirestoreUserEntitlements } from "./firebaseAuth.ts";

export type CreditPackage = {
  id: PaymentPlanType;
  title: string;
  description: string;
  credits: number;
  days?: number;
  dailyLimit?: number;
  priceKrw: number;
};

export const CREDIT_PACKAGES: readonly CreditPackage[] = [
  {
    id: "credit_pack",
    title: `${PAYMENT_CONFIG.creditPack.credits}회 이용권`,
    description: `실전 고입·대입 AI 면접 및 심층 리포트 ${PAYMENT_CONFIG.creditPack.credits}회 충전`,
    credits: PAYMENT_CONFIG.creditPack.credits,
    priceKrw: PAYMENT_CONFIG.creditPack.price,
  },
  {
    id: "seven_day_pass",
    title: `${PAYMENT_CONFIG.sevenDayPass.days}일 사용권`,
    description: `${PAYMENT_CONFIG.sevenDayPass.days}일간 자유 연습 (하루 최대 ${PAYMENT_CONFIG.sevenDayPass.dailyLimit}회)`,
    credits: 0,
    days: PAYMENT_CONFIG.sevenDayPass.days,
    dailyLimit: PAYMENT_CONFIG.sevenDayPass.dailyLimit,
    priceKrw: PAYMENT_CONFIG.sevenDayPass.price,
  },
  {
    id: "premium",
    title: "프리미엄 기능 해금",
    description:
      "압박·입학사정관 면접관, AI 학교 재학습, 영역별 성장 분석, 재답변 즉시 진단 영구 해금",
    credits: 0,
    priceKrw: PAYMENT_CONFIG.premium.price,
  },
] as const;

export type CreditOrderRecord = {
  orderId: string;
  packageId: PaymentPlanType;
  amountKrw: number;
  creditsAdded: number;
  passExpiresAt?: number;
  paymentMethod: string;
  createdAt: string;
};

type InterviewSessionEntry = {
  sessionId: string;
  createdAt: number;
  expiresAt: number;
  completedFeedback: boolean;
};

type UserCreditRecord = {
  uid: string;
  credits: number;
  lastSyncedFsCredits: number;
  passExpiresAt: number;
  hasPremium: boolean;
  dailyPassCount: number;
  dailyPassDate: string;
  totalGranted: number;
  totalUsed: number;
  purchases: CreditOrderRecord[];
  activeSessions: Record<string, InterviewSessionEntry>;
  createdAt: string;
  updatedAt: string;
};

type CreditStoreFile = {
  version: number;
  users: Record<string, UserCreditRecord>;
};

const STORE_PATH = path.resolve(process.cwd(), "data/credits.json");
const SESSION_TTL_MS = 1000 * 60 * 60 * 3; // 3 hours per interview run

let cache: CreditStoreFile | null = null;

export function getKstDateString(now = Date.now()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(now));
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

function loadStore(): CreditStoreFile {
  if (cache) return cache;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(
        fs.readFileSync(STORE_PATH, "utf8"),
      ) as CreditStoreFile;
      if (parsed && typeof parsed.users === "object" && parsed.users) {
        cache = parsed;
        return cache;
      }
    }
  } catch {
    // start fresh if store missing/corrupt
  }
  cache = { version: 2, users: {} };
  return cache;
}

function saveStore(store: CreditStoreFile): void {
  cache = store;
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
    fs.renameSync(tmp, STORE_PATH);
  } catch (err) {
    console.warn("Failed to persist credits store:", err);
  }
}

function pruneExpiredSessions(
  record: UserCreditRecord,
  now = Date.now(),
): void {
  const entries = Object.entries(record.activeSessions);
  for (const [sid, session] of entries) {
    if (!session || session.expiresAt < now) {
      delete record.activeSessions[sid];
    }
  }
}

function normalizeRecordDefaults(rec: UserCreditRecord): void {
  if (typeof rec.lastSyncedFsCredits !== "number") {
    rec.lastSyncedFsCredits = Math.max(1, rec.totalGranted || rec.credits || 1);
  }
  if (typeof rec.passExpiresAt !== "number") rec.passExpiresAt = 0;
  if (typeof rec.hasPremium !== "boolean") rec.hasPremium = false;
  if (typeof rec.dailyPassCount !== "number") rec.dailyPassCount = 0;
  if (typeof rec.dailyPassDate !== "string") rec.dailyPassDate = "";
}

function reconcileFirestoreEntitlements(
  rec: UserCreditRecord,
  ent?: FirestoreUserEntitlements | number | null,
): boolean {
  if (ent === null || ent === undefined) return false;
  const fsCredits = typeof ent === "number" ? ent : ent.credits;
  const fsPassExpiresAt = typeof ent === "number" ? null : ent.passExpiresAt;
  const fsHasPremium = typeof ent === "number" ? null : ent.hasPremium;
  let changed = false;

  // Add positive admin-approved credit increments without resurrecting spent credits
  if (
    typeof fsCredits === "number" &&
    Number.isFinite(fsCredits) &&
    fsCredits > rec.lastSyncedFsCredits
  ) {
    const delta = Math.floor(fsCredits - rec.lastSyncedFsCredits);
    rec.credits += delta;
    rec.totalGranted += delta;
    rec.lastSyncedFsCredits = Math.floor(fsCredits);
    changed = true;
  }

  if (
    typeof fsPassExpiresAt === "number" &&
    Number.isFinite(fsPassExpiresAt) &&
    fsPassExpiresAt > rec.passExpiresAt
  ) {
    rec.passExpiresAt = Math.floor(fsPassExpiresAt);
    changed = true;
  }

  if (fsHasPremium === true && !rec.hasPremium) {
    rec.hasPremium = true;
    changed = true;
  }

  if (changed) {
    rec.updatedAt = new Date().toISOString();
  }
  return changed;
}

export function ensureCreditAccount(
  uid: string,
  firestoreEntitlements?: FirestoreUserEntitlements | number | null,
): UserCreditRecord {
  const store = loadStore();
  const existing = store.users[uid];
  if (existing) {
    normalizeRecordDefaults(existing);
    pruneExpiredSessions(existing);
    if (reconcileFirestoreEntitlements(existing, firestoreEntitlements)) {
      saveStore(store);
    }
    return existing;
  }

  const fsCredits =
    typeof firestoreEntitlements === "number"
      ? firestoreEntitlements
      : firestoreEntitlements?.credits;
  const fsPassExpiresAt =
    typeof firestoreEntitlements === "number"
      ? 0
      : (firestoreEntitlements?.passExpiresAt ?? 0);
  const fsHasPremium =
    typeof firestoreEntitlements === "number"
      ? false
      : Boolean(firestoreEntitlements?.hasPremium);

  const initialCredits =
    typeof fsCredits === "number" &&
    Number.isFinite(fsCredits) &&
    fsCredits >= 0
      ? Math.floor(fsCredits)
      : 1;

  const nowIso = new Date().toISOString();
  const created: UserCreditRecord = {
    uid,
    credits: initialCredits,
    lastSyncedFsCredits: Math.max(1, initialCredits),
    passExpiresAt: Math.max(0, Math.floor(fsPassExpiresAt)),
    hasPremium: fsHasPremium,
    dailyPassCount: 0,
    dailyPassDate: "",
    totalGranted: initialCredits,
    totalUsed: 0,
    purchases: [],
    activeSessions: {},
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.users[uid] = created;
  saveStore(store);
  return created;
}

export type CreditSummaryPayload = {
  uid: string;
  credits: number;
  passExpiresAt: number;
  hasActivePass: boolean;
  hasPremium: boolean;
  dailyPassCount: number;
  dailyPassLimit: number;
  dailyPassRemaining: number;
  dailyPassDate: string;
  totalUsed: number;
  purchases: CreditOrderRecord[];
  packages: readonly CreditPackage[];
};

export function getCreditSummary(
  uid: string,
  firestoreEntitlements?: FirestoreUserEntitlements | number | null,
  now = Date.now(),
): CreditSummaryPayload {
  const rec = ensureCreditAccount(uid, firestoreEntitlements);
  const todayKst = getKstDateString(now);
  const dailyLimit = PAYMENT_CONFIG.sevenDayPass.dailyLimit;
  const effectiveDailyCount =
    rec.dailyPassDate === todayKst ? rec.dailyPassCount : 0;
  const hasActivePass = rec.passExpiresAt > now;

  return {
    uid: rec.uid,
    credits: rec.credits,
    passExpiresAt: rec.passExpiresAt,
    hasActivePass,
    hasPremium: Boolean(rec.hasPremium),
    dailyPassCount: effectiveDailyCount,
    dailyPassLimit: dailyLimit,
    dailyPassRemaining: Math.max(0, dailyLimit - effectiveDailyCount),
    dailyPassDate: todayKst,
    totalUsed: rec.totalUsed,
    purchases: rec.purchases.slice(-10).reverse(),
    packages: CREDIT_PACKAGES,
  };
}

export function checkHasCredits(
  uid: string,
  needed = 1,
  now = Date.now(),
): {
  ok: boolean;
  mode: "pass" | "credit";
  reason?: "INSUFFICIENT_CREDITS" | "DAILY_PASS_LIMIT_REACHED";
  credits: number;
  passExpiresAt: number;
  hasActivePass: boolean;
  hasPremium: boolean;
  dailyPassCount: number;
  dailyPassLimit: number;
  dailyPassRemaining: number;
} {
  const rec = ensureCreditAccount(uid);
  const todayKst = getKstDateString(now);
  const dailyLimit = PAYMENT_CONFIG.sevenDayPass.dailyLimit;
  const effectiveDailyCount =
    rec.dailyPassDate === todayKst ? rec.dailyPassCount : 0;
  const hasActivePass = rec.passExpiresAt > now;
  const hasPremium = Boolean(rec.hasPremium);

  if (hasActivePass) {
    if (effectiveDailyCount >= dailyLimit) {
      return {
        ok: false,
        mode: "pass",
        reason: "DAILY_PASS_LIMIT_REACHED",
        credits: rec.credits,
        passExpiresAt: rec.passExpiresAt,
        hasActivePass: true,
        hasPremium,
        dailyPassCount: effectiveDailyCount,
        dailyPassLimit: dailyLimit,
        dailyPassRemaining: 0,
      };
    }
    return {
      ok: true,
      mode: "pass",
      credits: rec.credits,
      passExpiresAt: rec.passExpiresAt,
      hasActivePass: true,
      hasPremium,
      dailyPassCount: effectiveDailyCount,
      dailyPassLimit: dailyLimit,
      dailyPassRemaining: Math.max(0, dailyLimit - effectiveDailyCount),
    };
  }

  if (rec.credits < needed) {
    return {
      ok: false,
      mode: "credit",
      reason: "INSUFFICIENT_CREDITS",
      credits: rec.credits,
      passExpiresAt: rec.passExpiresAt,
      hasActivePass: false,
      hasPremium,
      dailyPassCount: effectiveDailyCount,
      dailyPassLimit: dailyLimit,
      dailyPassRemaining: Math.max(0, dailyLimit - effectiveDailyCount),
    };
  }

  return {
    ok: true,
    mode: "credit",
    credits: rec.credits,
    passExpiresAt: rec.passExpiresAt,
    hasActivePass: false,
    hasPremium,
    dailyPassCount: effectiveDailyCount,
    dailyPassLimit: dailyLimit,
    dailyPassRemaining: Math.max(0, dailyLimit - effectiveDailyCount),
  };
}

export function isValidInterviewSession(
  uid: string,
  sessionId?: string | null,
): boolean {
  if (!sessionId || typeof sessionId !== "string") return false;
  const store = loadStore();
  const rec = store.users[uid];
  if (!rec) return false;
  pruneExpiredSessions(rec);
  const sess = rec.activeSessions[sessionId.trim()];
  return Boolean(sess && sess.expiresAt >= Date.now());
}

export function markInterviewSessionCompleted(
  uid: string,
  sessionId?: string | null,
): void {
  if (!sessionId) return;
  const store = loadStore();
  const rec = store.users[uid];
  if (!rec) return;
  const sess = rec.activeSessions[sessionId.trim()];
  if (sess) {
    sess.completedFeedback = true;
    rec.updatedAt = new Date().toISOString();
    saveStore(store);
  }
}

export function consumeCreditForInterviewStart(
  uid: string,
  issueSession = true,
  now = Date.now(),
): {
  ok: boolean;
  reason?: "INSUFFICIENT_CREDITS" | "DAILY_PASS_LIMIT_REACHED";
  usedPass: boolean;
  creditsRemaining: number;
  passExpiresAt: number;
  hasActivePass: boolean;
  hasPremium: boolean;
  dailyPassCount: number;
  dailyPassLimit: number;
  dailyPassRemaining: number;
  interviewSessionId: string | null;
} {
  const store = loadStore();
  const rec = ensureCreditAccount(uid);
  const todayKst = getKstDateString(now);
  const dailyLimit = PAYMENT_CONFIG.sevenDayPass.dailyLimit;
  const hasActivePass = rec.passExpiresAt > now;
  const hasPremium = Boolean(rec.hasPremium);

  if (hasActivePass) {
    const effectiveDailyCount =
      rec.dailyPassDate === todayKst ? rec.dailyPassCount : 0;
    if (effectiveDailyCount >= dailyLimit) {
      return {
        ok: false,
        reason: "DAILY_PASS_LIMIT_REACHED",
        usedPass: true,
        creditsRemaining: rec.credits,
        passExpiresAt: rec.passExpiresAt,
        hasActivePass: true,
        hasPremium,
        dailyPassCount: effectiveDailyCount,
        dailyPassLimit: dailyLimit,
        dailyPassRemaining: 0,
        interviewSessionId: null,
      };
    }

    rec.dailyPassDate = todayKst;
    rec.dailyPassCount = effectiveDailyCount + 1;
    rec.totalUsed += 1;
    rec.updatedAt = new Date().toISOString();

    let sessionId: string | null = null;
    if (issueSession) {
      pruneExpiredSessions(rec, now);
      sessionId = `pgs_${crypto.randomBytes(12).toString("hex")}`;
      rec.activeSessions[sessionId] = {
        sessionId,
        createdAt: now,
        expiresAt: now + SESSION_TTL_MS,
        completedFeedback: false,
      };
    }

    saveStore(store);
    return {
      ok: true,
      usedPass: true,
      creditsRemaining: rec.credits,
      passExpiresAt: rec.passExpiresAt,
      hasActivePass: true,
      hasPremium,
      dailyPassCount: rec.dailyPassCount,
      dailyPassLimit: dailyLimit,
      dailyPassRemaining: Math.max(0, dailyLimit - rec.dailyPassCount),
      interviewSessionId: sessionId,
    };
  }

  if (rec.credits < 1) {
    return {
      ok: false,
      reason: "INSUFFICIENT_CREDITS",
      usedPass: false,
      creditsRemaining: rec.credits,
      passExpiresAt: rec.passExpiresAt,
      hasActivePass: false,
      hasPremium,
      dailyPassCount: rec.dailyPassDate === todayKst ? rec.dailyPassCount : 0,
      dailyPassLimit: dailyLimit,
      dailyPassRemaining: Math.max(
        0,
        dailyLimit - (rec.dailyPassDate === todayKst ? rec.dailyPassCount : 0),
      ),
      interviewSessionId: null,
    };
  }

  rec.credits -= 1;
  rec.totalUsed += 1;
  rec.updatedAt = new Date().toISOString();

  let sessionId: string | null = null;
  if (issueSession) {
    pruneExpiredSessions(rec, now);
    sessionId = `pgs_${crypto.randomBytes(12).toString("hex")}`;
    rec.activeSessions[sessionId] = {
      sessionId,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
      completedFeedback: false,
    };
  }

  saveStore(store);
  const currentDaily = rec.dailyPassDate === todayKst ? rec.dailyPassCount : 0;
  return {
    ok: true,
    usedPass: false,
    creditsRemaining: rec.credits,
    passExpiresAt: rec.passExpiresAt,
    hasActivePass: false,
    hasPremium,
    dailyPassCount: currentDaily,
    dailyPassLimit: dailyLimit,
    dailyPassRemaining: Math.max(0, dailyLimit - currentDaily),
    interviewSessionId: sessionId,
  };
}

export function applyAdminApprovalSync(args: {
  targetUid: string;
  planType: PaymentPlanType;
  creditsAfter?: number;
  passExpiresAt?: number;
  hasPremium?: boolean;
  now?: number;
}): {
  ok: true;
  credits: number;
  passExpiresAt: number;
  hasPremium: boolean;
  order: CreditOrderRecord;
} {
  const now = args.now ?? Date.now();
  const store = loadStore();
  const rec = ensureCreditAccount(args.targetUid);

  if (args.planType === "seven_day_pass") {
    const durationMs = PAYMENT_CONFIG.sevenDayPass.days * 24 * 60 * 60 * 1000;
    const computedExpiry =
      typeof args.passExpiresAt === "number" && args.passExpiresAt > now
        ? Math.floor(args.passExpiresAt)
        : Math.max(rec.passExpiresAt, now) + durationMs;

    const order: CreditOrderRecord = {
      orderId: `adm_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
      packageId: "seven_day_pass",
      amountKrw: PAYMENT_CONFIG.sevenDayPass.price,
      creditsAdded: 0,
      passExpiresAt: computedExpiry,
      paymentMethod: "계좌이체(관리자승인)",
      createdAt: new Date().toISOString(),
    };

    rec.passExpiresAt = Math.max(rec.passExpiresAt, computedExpiry);
    rec.purchases.push(order);
    rec.updatedAt = new Date().toISOString();
    saveStore(store);
    return {
      ok: true,
      credits: rec.credits,
      passExpiresAt: rec.passExpiresAt,
      hasPremium: Boolean(rec.hasPremium),
      order,
    };
  }

  if (args.planType === "premium") {
    rec.hasPremium = true;
    const order: CreditOrderRecord = {
      orderId: `adm_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
      packageId: "premium",
      amountKrw: PAYMENT_CONFIG.premium.price,
      creditsAdded: 0,
      paymentMethod: "계좌이체(관리자승인)",
      createdAt: new Date().toISOString(),
    };
    rec.purchases.push(order);
    rec.updatedAt = new Date().toISOString();
    saveStore(store);
    return {
      ok: true,
      credits: rec.credits,
      passExpiresAt: rec.passExpiresAt,
      hasPremium: true,
      order,
    };
  }

  const added = PAYMENT_CONFIG.creditPack.credits;
  rec.credits += added;
  rec.totalGranted += added;
  if (
    typeof args.creditsAfter === "number" &&
    args.creditsAfter > rec.lastSyncedFsCredits
  ) {
    rec.lastSyncedFsCredits = Math.floor(args.creditsAfter);
  } else {
    rec.lastSyncedFsCredits += added;
  }

  const order: CreditOrderRecord = {
    orderId: `adm_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
    packageId: "credit_pack",
    amountKrw: PAYMENT_CONFIG.creditPack.price,
    creditsAdded: added,
    paymentMethod: "계좌이체(관리자승인)",
    createdAt: new Date().toISOString(),
  };
  rec.purchases.push(order);
  rec.updatedAt = new Date().toISOString();
  saveStore(store);
  return {
    ok: true,
    credits: rec.credits,
    passExpiresAt: rec.passExpiresAt,
    hasPremium: Boolean(rec.hasPremium),
    order,
  };
}

export function purchaseCreditPackage(args: {
  uid: string;
  packageId: string;
  paymentMethod?: string;
  now?: number;
}):
  | {
      ok: true;
      credits: number;
      passExpiresAt: number;
      hasPremium: boolean;
      order: CreditOrderRecord;
    }
  | { ok: false; error: string } {
  const pkg = CREDIT_PACKAGES.find((p) => p.id === args.packageId);
  if (!pkg) {
    return { ok: false, error: "존재하지 않는 이용권 상품입니다." };
  }

  const now = args.now ?? Date.now();
  const store = loadStore();
  const rec = ensureCreditAccount(args.uid);
  const cleanMethod =
    typeof args.paymentMethod === "string" && args.paymentMethod.trim()
      ? args.paymentMethod.trim().slice(0, 40)
      : "간편결제";

  if (pkg.id === "seven_day_pass") {
    const durationMs = PAYMENT_CONFIG.sevenDayPass.days * 24 * 60 * 60 * 1000;
    const nextExpiry = Math.max(rec.passExpiresAt, now) + durationMs;
    const order: CreditOrderRecord = {
      orderId: `ord_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
      packageId: pkg.id,
      amountKrw: pkg.priceKrw,
      creditsAdded: 0,
      passExpiresAt: nextExpiry,
      paymentMethod: cleanMethod,
      createdAt: new Date().toISOString(),
    };
    rec.passExpiresAt = nextExpiry;
    rec.purchases.push(order);
    rec.updatedAt = new Date().toISOString();
    saveStore(store);
    return {
      ok: true,
      credits: rec.credits,
      passExpiresAt: rec.passExpiresAt,
      hasPremium: Boolean(rec.hasPremium),
      order,
    };
  }

  if (pkg.id === "premium") {
    const order: CreditOrderRecord = {
      orderId: `ord_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
      packageId: pkg.id,
      amountKrw: pkg.priceKrw,
      creditsAdded: 0,
      paymentMethod: cleanMethod,
      createdAt: new Date().toISOString(),
    };
    rec.hasPremium = true;
    rec.purchases.push(order);
    rec.updatedAt = new Date().toISOString();
    saveStore(store);
    return {
      ok: true,
      credits: rec.credits,
      passExpiresAt: rec.passExpiresAt,
      hasPremium: true,
      order,
    };
  }

  const order: CreditOrderRecord = {
    orderId: `ord_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
    packageId: pkg.id,
    amountKrw: pkg.priceKrw,
    creditsAdded: pkg.credits,
    paymentMethod: cleanMethod,
    createdAt: new Date().toISOString(),
  };

  rec.credits += pkg.credits;
  rec.totalGranted += pkg.credits;
  rec.purchases.push(order);
  rec.updatedAt = new Date().toISOString();
  saveStore(store);

  return {
    ok: true,
    credits: rec.credits,
    passExpiresAt: rec.passExpiresAt,
    hasPremium: Boolean(rec.hasPremium),
    order,
  };
}
