import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  AVATAR_CATALOG,
  BACKGROUND_CATALOG,
  BADGE_CATALOG,
  EASTER_BANANA_ITEM,
  FX_CATALOG,
  PET_CATALOG,
  PROP_CATALOG,
  SHOP_CATALOG,
  SHOP_ROTATION_MS,
  SOUND_PACK_CATALOG,
  applyXpAndLevel,
  getAdmissionGrade,
  getUnlockedRewardsBetween,
} from "../src/lib/passgate/cosmetics.ts";
import { sanitizeHistoryEntry } from "../src/lib/passgate/historyStore.ts";
import type {
  ChatMessage,
  DailyQuestItem,
  InterviewHistoryEntry,
  LeaderboardData,
  PlayerPublicProfile,
  PlayerSelfState,
  ShopRotationSlot,
  ShopRotationState,
  WeeklyLeagueEntry,
  WeeklyLeagueInfo,
} from "../src/lib/passgate/types.ts";

type QuestProgressState = {
  progress: number;
  claimed: boolean;
};

type StoredPlayer = {
  username: string;
  passwordSalt: string;
  passwordHash: string;
  level: number;
  xp: number;
  coins: number;
  bananaCount: number;
  ownedItems: string[];
  equippedBadge: string;
  petId: string;
  propId: string;
  soundPackId: string;
  fxId: string;
  battleWins: number;
  battleStreak: number;
  achievements: string[];
  totalQuestions: number;
  bestFiveStarTimeSec: number | null;
  bestOverallScore: number;
  questionBestScores: Record<string, number>;
  interviewsCompleted: number;
  avatarId: string;
  bgId: string;
  bio: string;
  friends: string[];
  incomingRequests: string[];
  outgoingRequests: string[];
  dailyQuestDate: string;
  dailyQuests: Record<string, QuestProgressState>;
  weeklyXpByWeek: Record<string, number>;
  interviewHistory: InterviewHistoryEntry[];
  updatedAt: number;
};

type SocialDb = {
  players: Record<string, StoredPlayer>;
  messages: ChatMessage[];
};

const DATA_DIR = path.resolve("data");
const DB_FILE = path.join(DATA_DIR, "passgate-social.json");
const SECRET_FILE = path.join(DATA_DIR, ".session-secret");

const MAX_MESSAGES = 400;

const DAILY_QUEST_DEFS: Omit<DailyQuestItem, "progress" | "claimed">[] = [
  {
    id: "first_question",
    title: "첫 질문 완료하기",
    description: "면접에서 1문항 이상 성실히 답변하세요.",
    target: 1,
    rewardXp: 30,
    rewardCoins: 25,
  },
  {
    id: "complete_run",
    title: "실전 모의면접 완주",
    description: "면접 1세트를 끝까지 완료하고 리포트를 확인하세요.",
    target: 1,
    rewardXp: 50,
    rewardCoins: 40,
  },
  {
    id: "minigame_1",
    title: "두괄식 미니게임 훈련",
    description: "로비의 미니게임 트레이닝을 1회 이상 클리어하세요.",
    target: 1,
    rewardXp: 25,
    rewardCoins: 30,
  },
];

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getMondayWeekInfo(): { weekKey: string; weekLabel: string } {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 1=Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + diffToMonday,
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
  );
  const weekKey = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
  const weekLabel = `${monday.getMonth() + 1}/${monday.getDate()}(월) ~ ${sunday.getMonth() + 1}/${sunday.getDate()}(일)`;
  return { weekKey, weekLabel };
}

export const DEV_ADMIN_USERNAME = "qazqwerty2088";

const ALL_DEV_OWNED_IDS = Array.from(
  new Set([
    ...SHOP_CATALOG.map((item) => item.id),
    ...AVATAR_CATALOG.map((a) => `avatar:${a.id}`),
    ...BACKGROUND_CATALOG.map((b) => `bg:${b.id}`),
    ...BADGE_CATALOG.map((b) => `badge:${b.id}`),
    ...PET_CATALOG.map((p) => `pet:${p.id}`),
    ...PROP_CATALOG.map((p) => `prop:${p.id}`),
    ...SOUND_PACK_CATALOG.map((s) => `soundPack:${s.id}`),
    ...FX_CATALOG.map((f) => `fx:${f.id}`),
  ]),
);

function applyDevPrivileges(p: StoredPlayer): StoredPlayer {
  if (p.username !== DEV_ADMIN_USERNAME) return p;
  p.level = Math.max(50, p.level);
  p.coins = Math.max(99999, p.coins);
  p.bananaCount = Math.max(99, p.bananaCount);
  const ownedSet = new Set(p.ownedItems);
  for (const id of ALL_DEV_OWNED_IDS) {
    ownedSet.add(id);
  }
  p.ownedItems = Array.from(ownedSet);
  return p;
}

function hydratePlayerDefaults(
  p: Partial<StoredPlayer> & { username: string },
) {
  const hydrated: StoredPlayer = {
    username: p.username,
    passwordSalt: p.passwordSalt ?? "",
    passwordHash: p.passwordHash ?? "",
    level: typeof p.level === "number" ? p.level : 1,
    xp: typeof p.xp === "number" ? p.xp : 0,
    coins: typeof p.coins === "number" ? p.coins : 50,
    bananaCount: typeof p.bananaCount === "number" ? p.bananaCount : 0,
    ownedItems: Array.isArray(p.ownedItems) ? p.ownedItems : [],
    equippedBadge:
      typeof p.equippedBadge === "string" ? p.equippedBadge : "none",
    petId: typeof p.petId === "string" ? p.petId : "none",
    propId: typeof p.propId === "string" ? p.propId : "none",
    soundPackId:
      typeof p.soundPackId === "string" ? p.soundPackId : "arcade_8bit",
    fxId: typeof p.fxId === "string" ? p.fxId : "classic_spark",
    battleWins: typeof p.battleWins === "number" ? p.battleWins : 0,
    battleStreak: typeof p.battleStreak === "number" ? p.battleStreak : 0,
    achievements: Array.isArray(p.achievements) ? p.achievements : [],
    totalQuestions: typeof p.totalQuestions === "number" ? p.totalQuestions : 0,
    bestFiveStarTimeSec:
      typeof p.bestFiveStarTimeSec === "number" ? p.bestFiveStarTimeSec : null,
    bestOverallScore:
      typeof p.bestOverallScore === "number" ? p.bestOverallScore : 0,
    questionBestScores:
      p.questionBestScores && typeof p.questionBestScores === "object"
        ? p.questionBestScores
        : {},
    interviewsCompleted:
      typeof p.interviewsCompleted === "number" ? p.interviewsCompleted : 0,
    avatarId: typeof p.avatarId === "string" ? p.avatarId : "student",
    bgId: typeof p.bgId === "string" ? p.bgId : "arcade_indigo",
    bio: typeof p.bio === "string" ? p.bio : "오늘도 합격 면접 연습 중!",
    friends: Array.isArray(p.friends) ? p.friends : [],
    incomingRequests: Array.isArray(p.incomingRequests)
      ? p.incomingRequests
      : [],
    outgoingRequests: Array.isArray(p.outgoingRequests)
      ? p.outgoingRequests
      : [],
    dailyQuestDate:
      typeof p.dailyQuestDate === "string" ? p.dailyQuestDate : "",
    dailyQuests:
      p.dailyQuests && typeof p.dailyQuests === "object" ? p.dailyQuests : {},
    weeklyXpByWeek:
      p.weeklyXpByWeek && typeof p.weeklyXpByWeek === "object"
        ? p.weeklyXpByWeek
        : {},
    interviewHistory: Array.isArray(p.interviewHistory)
      ? p.interviewHistory
          .map(sanitizeHistoryEntry)
          .filter((x): x is InterviewHistoryEntry => x !== null)
          .sort((a, b) => b.completedAt - a.completedAt)
          .slice(0, 60)
      : [],
    updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : Date.now(),
  };
  return applyDevPrivileges(hydrated);
}

function ensureDailyQuests(p: StoredPlayer) {
  const today = getTodayKey();
  if (p.dailyQuestDate !== today) {
    p.dailyQuestDate = today;
    p.dailyQuests = {};
    for (const q of DAILY_QUEST_DEFS) {
      p.dailyQuests[q.id] = { progress: 0, claimed: false };
    }
  } else {
    for (const q of DAILY_QUEST_DEFS) {
      if (!p.dailyQuests[q.id]) {
        p.dailyQuests[q.id] = { progress: 0, claimed: false };
      }
    }
  }
}

function buildDailyQuestItems(p: StoredPlayer): DailyQuestItem[] {
  ensureDailyQuests(p);
  return DAILY_QUEST_DEFS.map((def) => {
    const state = p.dailyQuests[def.id] ?? { progress: 0, claimed: false };
    return {
      ...def,
      progress: Math.min(def.target, state.progress),
      claimed: state.claimed,
    };
  });
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getSessionSecret(): string {
  const envSecret = process.env["SESSION_SECRET"]?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  ensureDataDir();
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, "utf8").trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(SECRET_FILE, generated, { encoding: "utf8", mode: 0o600 });
  return generated;
}

const SESSION_SECRET = getSessionSecret();

function loadDb(): SocialDb {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    return { players: {}, messages: [] };
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<SocialDb>;
    const rawPlayers =
      parsed.players && typeof parsed.players === "object"
        ? parsed.players
        : {};
    const players: Record<string, StoredPlayer> = {};
    for (const [k, val] of Object.entries(rawPlayers)) {
      if (val && typeof val === "object") {
        players[k] = hydratePlayerDefaults({
          ...(val as Partial<StoredPlayer>),
          username:
            typeof (val as Partial<StoredPlayer>).username === "string"
              ? (val as Partial<StoredPlayer>).username!
              : k,
        });
      }
    }
    return {
      players,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return { players: {}, messages: [] };
  }
}

const db: SocialDb = loadDb();

function saveDb() {
  ensureDataDir();
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, DB_FILE);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString("hex");
}

function verifyPassword(
  password: string,
  salt: string,
  expected: string,
): boolean {
  const actual = Buffer.from(hashPassword(password, salt), "hex");
  const target = Buffer.from(expected, "hex");
  if (actual.length !== target.length) return false;
  return crypto.timingSafeEqual(actual, target);
}

export function issueSessionToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ u: username, iat: Date.now() }),
    "utf8",
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { u?: unknown };
    if (typeof parsed.u !== "string" || !db.players[parsed.u]) return null;
    return parsed.u;
  } catch {
    return null;
  }
}

export function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const clean = raw.trim().toLowerCase();
  return /^[a-z0-9_]{3,20}$/.test(clean) ? clean : null;
}

function toPublicProfile(
  p: StoredPlayer,
  onlineSet?: Set<string>,
): PlayerPublicProfile {
  return {
    username: p.username,
    level: p.level,
    xp: p.xp,
    coins: p.coins,
    totalQuestions: p.totalQuestions,
    bestFiveStarTimeSec: p.bestFiveStarTimeSec,
    bestOverallScore: p.bestOverallScore,
    interviewsCompleted: p.interviewsCompleted,
    avatarId: p.avatarId,
    bgId: p.bgId,
    equippedBadge: p.equippedBadge,
    petId: p.petId,
    propId: p.propId,
    soundPackId: p.soundPackId,
    fxId: p.fxId,
    battleWins: p.battleWins,
    achievements: [...p.achievements],
    bio: p.bio,
    ...(onlineSet ? { online: onlineSet.has(p.username) } : {}),
    updatedAt: p.updatedAt,
  };
}

/**
 * Computes the 20-player Weekly Admissions League bracket (starting every Monday).
 */
export function buildWeeklyLeague(
  username: string | null,
  onlineSet?: Set<string>,
): WeeklyLeagueInfo {
  const { weekKey, weekLabel } = getMondayWeekInfo();
  const me = username ? db.players[username] : undefined;
  const myTier = me ? getAdmissionGrade(me.level).tierIndex : 1;
  const tierName = me ? getAdmissionGrade(me.level).title : "서류 통과자";

  let pool = Object.values(db.players).filter(
    (p) => getAdmissionGrade(p.level).tierIndex === myTier,
  );
  if (pool.length === 0) {
    pool = Object.values(db.players);
  }
  const sortedBySkill = [...pool].sort(
    (a, b) => a.level - b.level || a.username.localeCompare(b.username),
  );
  const mySkillIdx = me
    ? Math.max(
        0,
        sortedBySkill.findIndex((p) => p.username === me.username),
      )
    : 0;
  const cohortIndex = Math.floor(mySkillIdx / 20);
  const cohortPlayers = sortedBySkill.slice(
    cohortIndex * 20,
    cohortIndex * 20 + 20,
  );

  const ranked = [...cohortPlayers].sort((a, b) => {
    const wa = a.weeklyXpByWeek[weekKey] ?? 0;
    const wb = b.weeklyXpByWeek[weekKey] ?? 0;
    return (
      wb - wa ||
      b.level - a.level ||
      b.bestOverallScore - a.bestOverallScore ||
      a.username.localeCompare(b.username)
    );
  });

  const entries: WeeklyLeagueEntry[] = ranked.map((p, idx) => ({
    rank: idx + 1,
    username: p.username,
    level: p.level,
    weeklyXp: p.weeklyXpByWeek[weekKey] ?? 0,
    avatarId: p.avatarId,
    bgId: p.bgId,
    equippedBadge: p.equippedBadge,
    petId: p.petId,
    ...(onlineSet ? { online: onlineSet.has(p.username) } : {}),
    ...(me && p.username === me.username ? { isMe: true } : {}),
  }));

  const myEntry = me
    ? entries.find((e) => e.username === me.username)
    : undefined;
  return {
    weekKey,
    weekLabel,
    tierName,
    cohortNumber: cohortIndex + 1,
    maxSlots: 20,
    myRank: myEntry?.rank ?? 1,
    myWeeklyXp: me ? (me.weeklyXpByWeek[weekKey] ?? 0) : 0,
    entries,
  };
}

function toSelfState(
  p: StoredPlayer,
  onlineSet?: Set<string>,
): PlayerSelfState {
  applyDevPrivileges(p);
  return {
    profile: toPublicProfile(p, onlineSet),
    coins: p.coins,
    bananaCount: p.bananaCount,
    ownedItems: [...p.ownedItems],
    equippedBadge: p.equippedBadge,
    petId: p.petId,
    propId: p.propId,
    soundPackId: p.soundPackId,
    fxId: p.fxId,
    battleWins: p.battleWins,
    battleStreak: p.battleStreak,
    achievements: [...p.achievements],
    bestOverallScore: p.bestOverallScore,
    friends: [...p.friends],
    incomingRequests: [...p.incomingRequests],
    outgoingRequests: [...p.outgoingRequests],
    dailyQuests: buildDailyQuestItems(p),
    weeklyLeague: buildWeeklyLeague(p.username, onlineSet),
  };
}

/**
 * Deterministic 12-hour shop rotation seeded by global 12h slot index.
 * Exposes exact spawnChancePct per item and 10% rare ??? mystery item window.
 */
export function getShopRotationState(nowMs = Date.now()): ShopRotationState {
  const slotIndex = Math.floor(nowMs / SHOP_ROTATION_MS);
  const startedAt = slotIndex * SHOP_ROTATION_MS;
  const nextRefreshAt = (slotIndex + 1) * SHOP_ROTATION_MS;

  const seededRand = (salt: number) => {
    const hash = crypto
      .createHash("sha256")
      .update(`passgate-shop-${slotIndex}-${salt}`)
      .digest();
    const num = hash.readUInt32BE(0);
    return (num % 10000) / 10000;
  };

  const rolled: { item: (typeof SHOP_CATALOG)[number]; score: number }[] = [];
  for (let i = 0; i < SHOP_CATALOG.length; i++) {
    const item = SHOP_CATALOG[i]!;
    const r = seededRand(i + 1) * 100;
    const hit = r < item.spawnChancePct;
    // Rank hits first, plus deterministic tiebreaker so stock always has 7 rich items
    const score = (hit ? 1000 : 0) + (item.spawnChancePct - r);
    rolled.push({ item, score });
  }
  rolled.sort((a, b) => b.score - a.score);
  const selected = rolled.slice(0, 8);

  const featuredItems: ShopRotationSlot[] = selected.map(({ item }, idx) => ({
    itemId: item.id,
    spawnChancePct: item.spawnChancePct,
    rarity: item.rarity,
    ...(idx === 0 ? { featuredDiscountPct: 15 } : {}),
  }));

  const mysteryRoll = seededRand(999) * 100;
  const mysteryAvailable = mysteryRoll < EASTER_BANANA_ITEM.spawnChancePct;

  return {
    slotIndex,
    rotationMs: SHOP_ROTATION_MS,
    startedAt,
    nextRefreshAt,
    featuredItems,
    mysteryAvailable,
    mysteryChancePct: EASTER_BANANA_ITEM.spawnChancePct,
  };
}

export function makeDmChannel(a: string, b: string): string {
  const pair = [a, b].sort();
  return `dm:${pair[0]}:${pair[1]}`;
}

export function canAccessChannel(
  username: string | null,
  channel: string,
): boolean {
  if (channel === "global") return true;
  if (!username) return false;
  if (!channel.startsWith("dm:")) return false;
  const parts = channel.split(":");
  if (parts.length !== 3) return false;
  return parts[1] === username || parts[2] === username;
}

export function socialAuth(args: {
  username: unknown;
  password: unknown;
  mode: "signup" | "signin" | "sync";
  onlineSet?: Set<string>;
}):
  | { ok: true; token: string; state: PlayerSelfState }
  | { ok: false; status: number; error: string } {
  const clean = normalizeUsername(args.username);
  if (!clean) {
    return {
      ok: false,
      status: 400,
      error: "아이디는 영문 소문자·숫자·밑줄 3~20자여야 합니다.",
    };
  }

  const password = typeof args.password === "string" ? args.password : "";
  const existing = db.players[clean];

  if (args.mode === "signup") {
    if (existing) {
      return { ok: false, status: 409, error: "이미 사용 중인 아이디예요." };
    }
    if (password.length < 6) {
      return {
        ok: false,
        status: 400,
        error: "비밀번호는 6자 이상이어야 합니다.",
      };
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const created = hydratePlayerDefaults({
      username: clean,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
    });
    ensureDailyQuests(created);
    db.players[clean] = created;
    saveDb();
    return {
      ok: true,
      token: issueSessionToken(clean),
      state: toSelfState(created, args.onlineSet),
    };
  }

  if (args.mode === "signin") {
    if (!existing) {
      return {
        ok: false,
        status: 401,
        error: "아이디 또는 비밀번호가 올바르지 않습니다.",
      };
    }
    if (
      !verifyPassword(password, existing.passwordSalt, existing.passwordHash)
    ) {
      return {
        ok: false,
        status: 401,
        error: "아이디 또는 비밀번호가 올바르지 않습니다.",
      };
    }
    ensureDailyQuests(existing);
    saveDb();
    return {
      ok: true,
      token: issueSessionToken(clean),
      state: toSelfState(existing, args.onlineSet),
    };
  }

  if (existing) {
    ensureDailyQuests(existing);
    return {
      ok: true,
      token: issueSessionToken(clean),
      state: toSelfState(existing, args.onlineSet),
    };
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const fallbackPass = crypto.randomBytes(16).toString("hex");
  const created = hydratePlayerDefaults({
    username: clean,
    passwordSalt: salt,
    passwordHash: hashPassword(fallbackPass, salt),
  });
  ensureDailyQuests(created);
  db.players[clean] = created;
  saveDb();
  return {
    ok: true,
    token: issueSessionToken(clean),
    state: toSelfState(created, args.onlineSet),
  };
}

export function getSelfState(
  username: string,
  onlineSet?: Set<string>,
): PlayerSelfState | null {
  const p = db.players[username];
  if (!p) return null;
  ensureDailyQuests(p);
  return toSelfState(p, onlineSet);
}

export function getLeaderboard(onlineSet?: Set<string>): LeaderboardData {
  const all = Object.values(db.players).map((p) =>
    toPublicProfile(p, onlineSet),
  );
  const mostQuestions = [...all]
    .sort((a, b) => b.totalQuestions - a.totalQuestions || b.level - a.level)
    .slice(0, 20);
  const fastestFiveStars = [...all]
    .filter((p) => p.bestFiveStarTimeSec !== null)
    .sort(
      (a, b) =>
        (a.bestFiveStarTimeSec ?? Infinity) -
          (b.bestFiveStarTimeSec ?? Infinity) || b.level - a.level,
    )
    .slice(0, 20);
  const highestLevel = [...all]
    .sort(
      (a, b) =>
        b.level - a.level || b.xp - a.xp || b.totalQuestions - a.totalQuestions,
    )
    .slice(0, 20);
  return { mostQuestions, fastestFiveStars, highestLevel };
}

export function searchPlayers(
  query: string,
  onlineSet?: Set<string>,
): PlayerPublicProfile[] {
  const q = query.trim().toLowerCase();
  const all = Object.values(db.players);
  const filtered = q ? all.filter((p) => p.username.includes(q)) : all;
  return filtered
    .sort((a, b) => b.level - a.level || b.updatedAt - a.updatedAt)
    .slice(0, 30)
    .map((p) => toPublicProfile(p, onlineSet));
}

function addPlayerXpAndLeague(
  p: StoredPlayer,
  xpToAdd: number,
  coinsToAdd: number,
) {
  const oldLevel = p.level;
  const { weekKey } = getMondayWeekInfo();
  const applied = applyXpAndLevel(p.level, p.xp, xpToAdd);
  p.level = applied.level;
  p.xp = applied.xp;
  p.coins = Math.max(0, p.coins + Math.max(0, Math.round(coinsToAdd)));
  p.weeklyXpByWeek[weekKey] =
    (p.weeklyXpByWeek[weekKey] ?? 0) + Math.max(0, Math.round(xpToAdd));
  const unlocked = getUnlockedRewardsBetween(oldLevel, applied.level);
  return {
    oldLevel,
    newLevel: applied.level,
    leveledUp: applied.leveledUp,
    unlocked,
  };
}

export function recordInterviewRun(args: {
  username: string;
  answeredCount: number;
  overall: number;
  finalStars: number;
  timeToFiveStarsSec: number | null;
  questionScores?: { question: string; score: number }[];
  historyEntry?: unknown;
  onlineSet?: Set<string>;
}) {
  const p = db.players[args.username];
  if (!p) return null;

  ensureDailyQuests(p);
  const prevLeagueRank = buildWeeklyLeague(p.username, args.onlineSet).myRank;

  const answered = Math.max(0, Math.min(50, Math.round(args.answeredCount)));
  const overall = Math.max(0, Math.min(100, Math.round(args.overall)));

  // Base XP = AI overall score directly (0~100)
  const baseXp = overall;

  // Re-challenge bonus: beating previous best on repeated questions or previous overall best -> +2x improvement!
  let repeatImprovementSum = 0;
  if (Array.isArray(args.questionScores)) {
    for (const qs of args.questionScores) {
      if (!qs || typeof qs.question !== "string") continue;
      const qKey = qs.question.trim().toLowerCase().slice(0, 80);
      const cleanScore = Math.max(0, Math.min(100, Math.round(qs.score)));
      if (!qKey) continue;
      const prevQBest = p.questionBestScores[qKey];
      if (typeof prevQBest === "number" && cleanScore > prevQBest) {
        repeatImprovementSum += cleanScore - prevQBest;
      }
      if (typeof prevQBest !== "number" || cleanScore > prevQBest) {
        p.questionBestScores[qKey] = cleanScore;
      }
    }
  }

  let overallImprovement = 0;
  if (p.interviewsCompleted > 0 && overall > p.bestOverallScore) {
    overallImprovement = overall - p.bestOverallScore;
  }
  if (overall > p.bestOverallScore) {
    p.bestOverallScore = overall;
  }

  const effectiveImprovement = Math.max(
    overallImprovement,
    Math.min(100, repeatImprovementSum),
  );
  const bonusXp = effectiveImprovement * 2;
  const gainedXp = baseXp + bonusXp;
  const coinsEarned =
    15 +
    Math.round(overall * 0.35) +
    Math.round(Math.max(0, args.finalStars) * 6);

  const xpResult = addPlayerXpAndLeague(p, gainedXp, coinsEarned);

  p.totalQuestions += answered;
  p.interviewsCompleted += 1;

  if (
    typeof args.timeToFiveStarsSec === "number" &&
    args.timeToFiveStarsSec > 0 &&
    Number.isFinite(args.timeToFiveStarsSec)
  ) {
    const cleanTime = Math.round(args.timeToFiveStarsSec * 10) / 10;
    if (p.bestFiveStarTimeSec === null || cleanTime < p.bestFiveStarTimeSec) {
      p.bestFiveStarTimeSec = cleanTime;
    }
  }

  // Update daily quests progress
  if (answered >= 1 && p.dailyQuests["first_question"]) {
    p.dailyQuests["first_question"].progress = Math.max(
      1,
      p.dailyQuests["first_question"].progress,
    );
  }
  if (p.dailyQuests["complete_run"]) {
    p.dailyQuests["complete_run"].progress = Math.max(
      1,
      p.dailyQuests["complete_run"].progress,
    );
  }

  const cleanHistory = sanitizeHistoryEntry(args.historyEntry);
  if (cleanHistory) {
    p.interviewHistory = [
      cleanHistory,
      ...p.interviewHistory.filter((item) => item.id !== cleanHistory.id),
    ]
      .sort((a, b) => b.completedAt - a.completedAt)
      .slice(0, 60);
  }

  p.updatedAt = Date.now();
  saveDb();

  const nextState = toSelfState(p, args.onlineSet);

  return {
    state: nextState,
    gainedXp,
    baseXp,
    bonusXp,
    improvementPoints: effectiveImprovement,
    coinsEarned,
    prevLeagueRank,
    newLeagueRank: nextState.weeklyLeague.myRank,
    oldLevel: xpResult.oldLevel,
    newLevel: xpResult.newLevel,
    leveledUp: xpResult.leveledUp,
    unlockedAvatars: xpResult.unlocked.avatars,
    unlockedBackgrounds: xpResult.unlocked.backgrounds,
    unlockedInterviewers: xpResult.unlocked.interviewers,
    unlockedPets: xpResult.unlocked.pets,
    unlockedProps: xpResult.unlocked.props,
    unlockedSoundPacks: xpResult.unlocked.soundPacks,
    unlockedFx: xpResult.unlocked.fx,
  };
}

export function getPlayerInterviewHistory(
  username: string,
): InterviewHistoryEntry[] {
  const p = db.players[username];
  if (!p) return [];
  return [...p.interviewHistory].sort((a, b) => b.completedAt - a.completedAt);
}

export function deletePlayerInterviewHistory(
  username: string,
  entryId: string,
): InterviewHistoryEntry[] | null {
  const p = db.players[username];
  if (!p) return null;
  p.interviewHistory = p.interviewHistory.filter((item) => item.id !== entryId);
  p.updatedAt = Date.now();
  saveDb();
  return [...p.interviewHistory].sort((a, b) => b.completedAt - a.completedAt);
}

export function claimDailyQuest(args: {
  username: string;
  questId: string;
  onlineSet?: Set<string>;
}):
  | {
      ok: true;
      state: PlayerSelfState;
      rewardXp: number;
      rewardCoins: number;
      leveledUp: boolean;
      oldLevel: number;
      newLevel: number;
    }
  | { ok: false; status: number; error: string } {
  const p = db.players[args.username];
  if (!p) {
    return { ok: false, status: 404, error: "플레이어를 찾을 수 없습니다." };
  }
  ensureDailyQuests(p);
  const def = DAILY_QUEST_DEFS.find((d) => d.id === args.questId);
  const st = p.dailyQuests[args.questId];
  if (!def || !st) {
    return { ok: false, status: 400, error: "존재하지 않는 퀘스트입니다." };
  }
  if (st.claimed) {
    return { ok: false, status: 409, error: "이미 보상을 수령했습니다." };
  }
  if (st.progress < def.target) {
    return {
      ok: false,
      status: 400,
      error: "퀘스트 완료 조건을 아직 달성하지 못했습니다.",
    };
  }
  st.claimed = true;
  const xpResult = addPlayerXpAndLeague(p, def.rewardXp, def.rewardCoins);
  p.updatedAt = Date.now();
  saveDb();

  return {
    ok: true,
    state: toSelfState(p, args.onlineSet),
    rewardXp: def.rewardXp,
    rewardCoins: def.rewardCoins,
    leveledUp: xpResult.leveledUp,
    oldLevel: xpResult.oldLevel,
    newLevel: xpResult.newLevel,
  };
}

export function buyShopItem(args: {
  username: string;
  itemId: string;
  onlineSet?: Set<string>;
}):
  | { ok: true; state: PlayerSelfState; itemName: string }
  | { ok: false; status: number; error: string } {
  const p = db.players[args.username];
  if (!p) {
    return { ok: false, status: 404, error: "플레이어를 찾을 수 없습니다." };
  }
  const isDev = p.username === DEV_ADMIN_USERNAME;
  const rotation = getShopRotationState();
  const isMystery = args.itemId === EASTER_BANANA_ITEM.id;
  const item = isMystery
    ? EASTER_BANANA_ITEM
    : SHOP_CATALOG.find((s) => s.id === args.itemId);
  if (!item) {
    return { ok: false, status: 404, error: "존재하지 않는 상점 상품입니다." };
  }
  const featuredSlot = rotation.featuredItems.find((f) => f.itemId === item.id);
  const isConsumable = item.category === "consumable";
  if (!isDev && !isConsumable && !featuredSlot) {
    return {
      ok: false,
      status: 403,
      error:
        "현재 12시간 상점 진열 목록에 없는 상품입니다. 다음 로테이션을 기다려 주세요.",
    };
  }
  if (!isDev && isMystery && !rotation.mysteryAvailable) {
    return {
      ok: false,
      status: 403,
      error: "이번 12시간 상점에는 ??? 상품이 출현하지 않았습니다.",
    };
  }
  if (!isDev && !isConsumable && p.ownedItems.includes(item.id)) {
    return { ok: false, status: 409, error: "이미 보유 중인 상품입니다." };
  }
  if (!isDev && p.level < item.minLevel) {
    return {
      ok: false,
      status: 403,
      error: `레벨 ${item.minLevel}부터 구매할 수 있습니다.`,
    };
  }
  const discountPct = featuredSlot?.featuredDiscountPct ?? 0;
  const finalPrice = isDev
    ? 0
    : discountPct > 0
      ? Math.max(1, Math.round(item.price * (1 - discountPct / 100)))
      : item.price;

  if (!isDev && p.coins < finalPrice) {
    return {
      ok: false,
      status: 400,
      error: `코인이 부족합니다. (${finalPrice} COIN 필요)`,
    };
  }
  p.coins = Math.max(0, p.coins - finalPrice);
  if (isConsumable) {
    p.bananaCount += 1;
  } else {
    if (!p.ownedItems.includes(item.id)) {
      p.ownedItems.push(item.id);
    }
    if (item.category === "avatar") p.avatarId = item.refId;
    else if (item.category === "background") p.bgId = item.refId;
    else if (item.category === "badge") p.equippedBadge = item.refId;
    else if (item.category === "pet") p.petId = item.refId;
    else if (item.category === "prop") p.propId = item.refId;
    else if (item.category === "soundPack") p.soundPackId = item.refId;
    else if (item.category === "fx") p.fxId = item.refId;
  }
  p.updatedAt = Date.now();
  saveDb();
  return {
    ok: true,
    state: toSelfState(p, args.onlineSet),
    itemName: item.name,
  };
}

export function useBanana(args: {
  username: string;
  onlineSet?: Set<string>;
}):
  | { ok: true; state: PlayerSelfState }
  | { ok: false; status: number; error: string } {
  const p = db.players[args.username];
  if (!p) {
    return { ok: false, status: 404, error: "플레이어를 찾을 수 없습니다." };
  }
  if (p.bananaCount <= 0) {
    return { ok: false, status: 400, error: "보유한 ??? 아이템이 없습니다." };
  }
  p.bananaCount -= 1;
  p.updatedAt = Date.now();
  saveDb();
  return {
    ok: true,
    state: toSelfState(p, args.onlineSet),
  };
}

export function recordMiniGameReward(args: {
  username: string;
  gameId: string;
  score: number;
  maxScore: number;
  onlineSet?: Set<string>;
}) {
  const p = db.players[args.username];
  if (!p) return null;
  ensureDailyQuests(p);
  const safeMax = Math.max(1, Math.min(200, Math.round(args.maxScore)));
  const safeScore = Math.max(0, Math.min(safeMax, Math.round(args.score)));
  const ratio = safeScore / safeMax;
  const gainedXp = 14 + Math.round(ratio * 24);
  const coinsEarned = 15 + Math.round(ratio * 25);

  const xpResult = addPlayerXpAndLeague(p, gainedXp, coinsEarned);
  if (p.dailyQuests["minigame_1"]) {
    p.dailyQuests["minigame_1"].progress = Math.max(
      1,
      p.dailyQuests["minigame_1"].progress,
    );
  }
  p.updatedAt = Date.now();
  saveDb();

  return {
    state: toSelfState(p, args.onlineSet),
    gainedXp,
    coinsEarned,
    leveledUp: xpResult.leveledUp,
    oldLevel: xpResult.oldLevel,
    newLevel: xpResult.newLevel,
  };
}

export function recordBattleResult(args: {
  username: string;
  interviewerId: string;
  won: boolean;
  damageDealt: number;
  onlineSet?: Set<string>;
}) {
  const p = db.players[args.username];
  if (!p) return null;
  ensureDailyQuests(p);

  const difficultyBonus =
    args.interviewerId === "pressure_prof"
      ? 16
      : args.interviewerId === "strict_officer"
        ? 10
        : 5;

  if (args.won) {
    p.battleWins += 1;
    p.battleStreak += 1;
    if (!p.achievements.includes("battle_first")) {
      p.achievements.push("battle_first");
    }
    if (p.battleStreak >= 3 && !p.achievements.includes("battle_streak_3")) {
      p.achievements.push("battle_streak_3");
    }
    if (
      args.interviewerId === "pressure_prof" &&
      !p.achievements.includes("battle_prof_slayer")
    ) {
      p.achievements.push("battle_prof_slayer");
    }
  } else {
    p.battleStreak = 0;
  }

  const gainedXp = args.won
    ? 24 + difficultyBonus + Math.min(16, Math.round(args.damageDealt / 15))
    : 8;
  const coinsEarned = args.won ? 24 + difficultyBonus : 8;
  const xpResult = addPlayerXpAndLeague(p, gainedXp, coinsEarned);

  if (p.dailyQuests["minigame_1"]) {
    p.dailyQuests["minigame_1"].progress = Math.max(
      1,
      p.dailyQuests["minigame_1"].progress,
    );
  }

  p.updatedAt = Date.now();
  saveDb();

  return {
    state: toSelfState(p, args.onlineSet),
    gainedXp,
    coinsEarned,
    leveledUp: xpResult.leveledUp,
    oldLevel: xpResult.oldLevel,
    newLevel: xpResult.newLevel,
    unlocked: xpResult.unlocked,
  };
}

export function updateCosmetics(args: {
  username: string;
  avatarId?: unknown;
  bgId?: unknown;
  badgeId?: unknown;
  petId?: unknown;
  propId?: unknown;
  soundPackId?: unknown;
  fxId?: unknown;
  bio?: unknown;
  onlineSet?: Set<string>;
}):
  | { ok: true; state: PlayerSelfState }
  | { ok: false; status: number; error: string } {
  const p = db.players[args.username];
  if (!p) {
    return { ok: false, status: 404, error: "플레이어를 찾을 수 없습니다." };
  }

  const isDev = p.username === DEV_ADMIN_USERNAME;

  if (typeof args.avatarId === "string") {
    const found = AVATAR_CATALOG.find((a) => a.id === args.avatarId);
    if (!found) {
      return { ok: false, status: 400, error: "존재하지 않는 아바타입니다." };
    }
    const shopOwned = isDev || p.ownedItems.includes(`avatar:${found.id}`);
    if (!isDev && found.shopPrice && !shopOwned) {
      return {
        ok: false,
        status: 403,
        error: "상점에서 먼저 구매해야 장착할 수 있습니다.",
      };
    }
    if (!isDev && !found.shopPrice && p.level < found.minLevel) {
      return {
        ok: false,
        status: 403,
        error: `레벨 ${found.minLevel} 달성 후 해금됩니다.`,
      };
    }
    p.avatarId = found.id;
  }

  if (typeof args.bgId === "string") {
    const found = BACKGROUND_CATALOG.find((b) => b.id === args.bgId);
    if (!found) {
      return { ok: false, status: 400, error: "존재하지 않는 배경입니다." };
    }
    const shopOwned = isDev || p.ownedItems.includes(`bg:${found.id}`);
    if (!isDev && found.shopPrice && !shopOwned) {
      return {
        ok: false,
        status: 403,
        error: "상점에서 먼저 구매해야 장착할 수 있습니다.",
      };
    }
    if (!isDev && !found.shopPrice && p.level < found.minLevel) {
      return {
        ok: false,
        status: 403,
        error: `레벨 ${found.minLevel} 달성 후 해금됩니다.`,
      };
    }
    p.bgId = found.id;
  }

  if (typeof args.badgeId === "string") {
    const found = BADGE_CATALOG.find((b) => b.id === args.badgeId);
    if (!found) {
      return { ok: false, status: 400, error: "존재하지 않는 칭호입니다." };
    }
    const shopOwned =
      isDev ||
      found.shopPrice === 0 ||
      p.ownedItems.includes(`badge:${found.id}`);
    if (!shopOwned) {
      return {
        ok: false,
        status: 403,
        error: "상점에서 먼저 구매해야 장착할 수 있습니다.",
      };
    }
    p.equippedBadge = found.id;
  }

  if (typeof args.petId === "string") {
    const found = PET_CATALOG.find((pet) => pet.id === args.petId);
    if (!found) {
      return { ok: false, status: 400, error: "존재하지 않는 펫입니다." };
    }
    const shopOwned = isDev || p.ownedItems.includes(`pet:${found.id}`);
    if (!isDev && found.shopPrice && !shopOwned) {
      return {
        ok: false,
        status: 403,
        error: "상점에서 먼저 구매해야 합니다.",
      };
    }
    if (!isDev && !found.shopPrice && p.level < found.minLevel) {
      return {
        ok: false,
        status: 403,
        error: `레벨 ${found.minLevel} 달성 후 해금됩니다.`,
      };
    }
    p.petId = found.id;
  }

  if (typeof args.propId === "string") {
    const found = PROP_CATALOG.find((prop) => prop.id === args.propId);
    if (!found) {
      return {
        ok: false,
        status: 400,
        error: "존재하지 않는 책상 소품입니다.",
      };
    }
    const shopOwned = isDev || p.ownedItems.includes(`prop:${found.id}`);
    if (!isDev && found.shopPrice && !shopOwned) {
      return {
        ok: false,
        status: 403,
        error: "상점에서 먼저 구매해야 합니다.",
      };
    }
    if (!isDev && !found.shopPrice && p.level < found.minLevel) {
      return {
        ok: false,
        status: 403,
        error: `레벨 ${found.minLevel} 달성 후 해금됩니다.`,
      };
    }
    p.propId = found.id;
  }

  if (typeof args.soundPackId === "string") {
    const found = SOUND_PACK_CATALOG.find((sp) => sp.id === args.soundPackId);
    if (!found) {
      return {
        ok: false,
        status: 400,
        error: "존재하지 않는 사운드 팩입니다.",
      };
    }
    const shopOwned = isDev || p.ownedItems.includes(`soundPack:${found.id}`);
    if (!isDev && found.shopPrice && !shopOwned) {
      return {
        ok: false,
        status: 403,
        error: "상점에서 먼저 구매해야 합니다.",
      };
    }
    if (!isDev && !found.shopPrice && p.level < found.minLevel) {
      return {
        ok: false,
        status: 403,
        error: `레벨 ${found.minLevel} 달성 후 해금됩니다.`,
      };
    }
    p.soundPackId = found.id;
  }

  if (typeof args.fxId === "string") {
    const found = FX_CATALOG.find((fx) => fx.id === args.fxId);
    if (!found) {
      return { ok: false, status: 400, error: "존재하지 않는 이펙트입니다." };
    }
    const shopOwned = isDev || p.ownedItems.includes(`fx:${found.id}`);
    if (!isDev && found.shopPrice && !shopOwned) {
      return {
        ok: false,
        status: 403,
        error: "상점에서 먼저 구매해야 합니다.",
      };
    }
    if (!isDev && !found.shopPrice && p.level < found.minLevel) {
      return {
        ok: false,
        status: 403,
        error: `레벨 ${found.minLevel} 달성 후 해금됩니다.`,
      };
    }
    p.fxId = found.id;
  }

  if (typeof args.bio === "string") {
    p.bio = args.bio.trim().slice(0, 60);
  }

  p.updatedAt = Date.now();
  saveDb();
  return { ok: true, state: toSelfState(p, args.onlineSet) };
}

export function sendFriendRequest(args: {
  from: string;
  target: string;
  onlineSet?: Set<string>;
}):
  | { ok: true; self: PlayerSelfState; targetUser: string; accepted: boolean }
  | { ok: false; status: number; error: string } {
  const me = db.players[args.from];
  const other = db.players[args.target];
  if (!me || !other) {
    return {
      ok: false,
      status: 404,
      error: "해당 아이디의 플레이어를 찾을 수 없습니다.",
    };
  }
  if (me.username === other.username) {
    return { ok: false, status: 400, error: "자기 자신은 추가할 수 없습니다." };
  }
  if (me.friends.includes(other.username)) {
    return {
      ok: true,
      self: toSelfState(me, args.onlineSet),
      targetUser: other.username,
      accepted: true,
    };
  }

  if (me.incomingRequests.includes(other.username)) {
    me.incomingRequests = me.incomingRequests.filter(
      (u) => u !== other.username,
    );
    other.outgoingRequests = other.outgoingRequests.filter(
      (u) => u !== me.username,
    );
    if (!me.friends.includes(other.username)) me.friends.push(other.username);
    if (!other.friends.includes(me.username)) other.friends.push(me.username);
    me.updatedAt = Date.now();
    other.updatedAt = Date.now();
    saveDb();
    return {
      ok: true,
      self: toSelfState(me, args.onlineSet),
      targetUser: other.username,
      accepted: true,
    };
  }

  if (!me.outgoingRequests.includes(other.username)) {
    me.outgoingRequests.push(other.username);
  }
  if (!other.incomingRequests.includes(me.username)) {
    other.incomingRequests.push(me.username);
  }
  me.updatedAt = Date.now();
  other.updatedAt = Date.now();
  saveDb();

  return {
    ok: true,
    self: toSelfState(me, args.onlineSet),
    targetUser: other.username,
    accepted: false,
  };
}

export function respondFriendRequest(args: {
  username: string;
  requester: string;
  accept: boolean;
  onlineSet?: Set<string>;
}):
  | { ok: true; self: PlayerSelfState; requester: string }
  | { ok: false; status: number; error: string } {
  const me = db.players[args.username];
  const other = db.players[args.requester];
  if (!me || !other) {
    return { ok: false, status: 404, error: "플레이어를 찾을 수 없습니다." };
  }

  me.incomingRequests = me.incomingRequests.filter((u) => u !== other.username);
  other.outgoingRequests = other.outgoingRequests.filter(
    (u) => u !== me.username,
  );

  if (args.accept) {
    if (!me.friends.includes(other.username)) me.friends.push(other.username);
    if (!other.friends.includes(me.username)) other.friends.push(me.username);
  }
  me.updatedAt = Date.now();
  other.updatedAt = Date.now();
  saveDb();
  return {
    ok: true,
    self: toSelfState(me, args.onlineSet),
    requester: other.username,
  };
}

export function removeFriend(args: {
  username: string;
  target: string;
  onlineSet?: Set<string>;
}): PlayerSelfState | null {
  const me = db.players[args.username];
  const other = db.players[args.target];
  if (!me) return null;
  me.friends = me.friends.filter((u) => u !== args.target);
  if (other) {
    other.friends = other.friends.filter((u) => u !== args.username);
    other.updatedAt = Date.now();
  }
  me.updatedAt = Date.now();
  saveDb();
  return toSelfState(me, args.onlineSet);
}

export function getChannelMessages(channel: string): ChatMessage[] {
  return db.messages
    .filter((m) => m.channel === channel)
    .slice(-80)
    .map((m) => {
      const sender = db.players[m.from];
      if (!sender) return m;
      return {
        ...m,
        fromAvatarId: sender.avatarId,
        fromBgId: sender.bgId,
        fromLevel: sender.level,
      };
    });
}

export function addChatMessage(args: {
  from: string;
  channel: string;
  text: string;
}): ChatMessage | null {
  const sender = db.players[args.from];
  if (!sender) return null;
  const cleanText = args.text.trim().slice(0, 300);
  if (!cleanText) return null;

  const msg: ChatMessage = {
    id: `msg_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
    channel: args.channel,
    from: sender.username,
    fromAvatarId: sender.avatarId,
    fromBgId: sender.bgId,
    fromLevel: sender.level,
    text: cleanText,
    createdAt: Date.now(),
  };

  db.messages.push(msg);
  if (db.messages.length > MAX_MESSAGES) {
    db.messages = db.messages.slice(-MAX_MESSAGES);
  }
  saveDb();
  return msg;
}
