import "dotenv/config";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { WebSocket, WebSocketServer } from "ws";
import {
  GeminiRouteError,
  isGeminiConfigured,
  serverFeedback,
  serverFollowUp,
  serverGenerateQuestions,
  serverInterruptCheck,
  serverPrepareSchoolBriefing,
  serverSearchSchools,
  serverSynthesizeSpeech,
  serverVerifySchool,
} from "./server/gemini.ts";
import {
  addChatMessage,
  buildWeeklyLeague,
  buyShopItem,
  canAccessChannel,
  claimDailyQuest,
  deletePlayerInterviewHistory,
  getChannelMessages,
  getLeaderboard,
  getPlayerInterviewHistory,
  getSelfState,
  getShopRotationState,
  normalizeUsername,
  recordBattleResult,
  recordInterviewRun,
  recordMiniGameReward,
  removeFriend,
  respondFriendRequest,
  searchPlayers,
  sendFriendRequest,
  socialAuth,
  updateCosmetics,
  useBanana,
  verifySessionToken,
} from "./server/social.ts";
import type {
  AcademicGradeRow,
  AcademicRecords,
  InterviewLevel,
  InterviewTone,
  InterviewerId,
  PreviousTurnContext,
  SchoolBriefing,
} from "./src/lib/passgate/types.ts";
import { hasAcademicRecordsContent } from "./src/lib/passgate/academicRecords.ts";
import {
  PAYMENT_CONFIG,
  isAdminEmail,
  type PaymentPlanType,
} from "./src/config/paymentConfig.ts";
import {
  isFirebaseAuthConfigured,
  readUserFirestoreEntitlements,
  verifyFirebaseBearerToken,
  type VerifiedFirebaseUser,
} from "./server/firebaseAuth.ts";
import {
  applyAdminApprovalSync,
  checkHasCredits,
  consumeCreditForInterviewStart,
  ensureCreditAccount,
  getCreditSummary,
  isValidInterviewSession,
  markInterviewSessionCompleted,
} from "./server/credits.ts";

const PORT = Number(process.env["PORT"]) || 3000;
const isProd = process.env["NODE_ENV"] === "production";

function parseLevel(val: unknown): InterviewLevel | null {
  return val === "high" || val === "univ" ? val : null;
}

function parseInterviewerId(val: unknown): InterviewerId {
  if (val === "strict_officer" || val === "pressure_prof") return val;
  return "warm_mentor";
}

function parseInterviewTone(val: unknown): InterviewTone {
  return val === "conversational" ? "conversational" : "formal";
}

function parsePreviousTurns(val: unknown): PreviousTurnContext[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter(
      (x): x is { question?: unknown; answer?: unknown } =>
        Boolean(x) && typeof x === "object",
    )
    .slice(-8)
    .map((x) => ({
      question: typeof x.question === "string" ? x.question.slice(0, 300) : "",
      answer: typeof x.answer === "string" ? x.answer.slice(0, 600) : "",
    }))
    .filter((x) => x.question.length > 0 && x.answer.length > 0);
}

function parseSchoolBriefing(val: unknown): SchoolBriefing | null {
  if (!val || typeof val !== "object") return null;
  const obj = val as Record<string, unknown>;
  const schoolName =
    typeof obj["schoolName"] === "string"
      ? obj["schoolName"].trim().slice(0, 120)
      : "";
  if (!schoolName) return null;
  const cleanStrArr = (rawVal: unknown, max: number, limit = 240): string[] =>
    Array.isArray(rawVal)
      ? rawVal
          .filter(
            (x): x is string => typeof x === "string" && x.trim().length > 0,
          )
          .slice(0, max)
          .map((x) => x.trim().slice(0, limit))
      : [];

  const keyFacts = cleanStrArr(obj["keyFacts"], 6);
  const commonMisconceptions = cleanStrArr(obj["commonMisconceptions"], 5);
  const departments = cleanStrArr(obj["departments"], 8, 80);
  const signaturePrograms = cleanStrArr(obj["signaturePrograms"], 6, 120);
  const curriculumHighlights = cleanStrArr(obj["curriculumHighlights"], 4);
  const admissionFocus = cleanStrArr(obj["admissionFocus"], 4);
  const recentTrends = cleanStrArr(obj["recentTrends"], 3);
  const sampleSchoolQuestions = cleanStrArr(obj["sampleSchoolQuestions"], 3);
  const talentProfile =
    typeof obj["talentProfile"] === "string"
      ? obj["talentProfile"].trim().slice(0, 220)
      : "";
  const foundingPhilosophy =
    typeof obj["foundingPhilosophy"] === "string"
      ? obj["foundingPhilosophy"].trim().slice(0, 220)
      : "";
  return {
    schoolName,
    category:
      typeof obj["category"] === "string"
        ? obj["category"].slice(0, 80)
        : "학교",
    location:
      typeof obj["location"] === "string" ? obj["location"].slice(0, 100) : "",
    summary:
      typeof obj["summary"] === "string" ? obj["summary"].slice(0, 320) : "",
    ...(foundingPhilosophy ? { foundingPhilosophy } : {}),
    ...(talentProfile ? { talentProfile } : {}),
    ...(departments.length > 0 ? { departments } : {}),
    ...(signaturePrograms.length > 0 ? { signaturePrograms } : {}),
    ...(curriculumHighlights.length > 0 ? { curriculumHighlights } : {}),
    ...(admissionFocus.length > 0 ? { admissionFocus } : {}),
    ...(recentTrends.length > 0 ? { recentTrends } : {}),
    ...(sampleSchoolQuestions.length > 0 ? { sampleSchoolQuestions } : {}),
    keyFacts,
    commonMisconceptions,
    source: obj["source"] === "ai" ? "ai" : "local",
  };
}

function parseAcademicRecords(val: unknown): AcademicRecords | null {
  if (!val || typeof val !== "object") return null;
  const obj = val as Record<string, unknown>;
  const rawRows = Array.isArray(obj["gradeRows"]) ? obj["gradeRows"] : [];
  const gradeRows: AcademicGradeRow[] = rawRows
    .filter(
      (r): r is Record<string, unknown> => Boolean(r) && typeof r === "object",
    )
    .slice(0, 96)
    .map((r, idx) => ({
      id:
        typeof r["id"] === "string" && r["id"].trim()
          ? r["id"].trim().slice(0, 64)
          : `row-${idx}`,
      term: typeof r["term"] === "string" ? r["term"].trim().slice(0, 40) : "",
      subject:
        typeof r["subject"] === "string"
          ? r["subject"].trim().slice(0, 60)
          : "",
      grade:
        typeof r["grade"] === "string" ? r["grade"].trim().slice(0, 40) : "",
      note: typeof r["note"] === "string" ? r["note"].trim().slice(0, 200) : "",
      ...(r["excluded"] === true ? { excluded: true } : {}),
    }));

  const parsed: AcademicRecords = {
    gradeRows,
    subjectNotes:
      typeof obj["subjectNotes"] === "string"
        ? obj["subjectNotes"].trim().slice(0, 4000)
        : "",
    creativeActivities:
      typeof obj["creativeActivities"] === "string"
        ? obj["creativeActivities"].trim().slice(0, 4000)
        : "",
    behaviorReading:
      typeof obj["behaviorReading"] === "string"
        ? obj["behaviorReading"].trim().slice(0, 4000)
        : "",
  };

  return hasAcademicRecordsContent(parsed) ? parsed : null;
}

async function requireFirebaseUser(
  req: Request,
  res: Response,
): Promise<VerifiedFirebaseUser | null> {
  if (!isFirebaseAuthConfigured()) {
    res.status(503).json({
      error: "Firebase authentication is not configured on the server.",
      code: "FIREBASE_NOT_CONFIGURED",
    });
    return null;
  }
  const user = await verifyFirebaseBearerToken(req);
  if (!user) {
    res.status(401).json({
      error: "Google 로그인이 필요합니다. 로그인 후 다시 이용해 주세요.",
      code: "AUTH_REQUIRED",
    });
    return null;
  }
  return user;
}

async function requireAdminUser(
  req: Request,
  res: Response,
): Promise<VerifiedFirebaseUser | null> {
  const user = await requireFirebaseUser(req, res);
  if (!user) return null;
  if (!user.emailVerified || !isAdminEmail(user.email)) {
    res.status(403).json({
      error: "관리자 계정으로 인증된 경우에만 접근할 수 있습니다.",
      code: "ADMIN_REQUIRED",
    });
    return null;
  }
  return user;
}

function extractSocialUser(req: Request): string | null {
  const auth = req.header("authorization")?.trim();
  if (!auth?.startsWith("Bearer ")) return null;
  return verifySessionToken(auth.slice(7).trim());
}

function handleRouteError(err: unknown, res: Response) {
  if (err instanceof GeminiRouteError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  console.error("Unexpected API error:", err);
  res
    .status(500)
    .json({ error: "Internal server error.", code: "INTERNAL_ERROR" });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  const wsByUser = new Map<string, Set<WebSocket>>();
  const socketToUser = new Map<WebSocket, string>();

  function getOnlineSet(): Set<string> {
    return new Set(wsByUser.keys());
  }

  function sendJson(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastAll(payload: unknown) {
    const serialized = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }

  function sendToUsers(usernames: string[], payload: unknown) {
    const serialized = JSON.stringify(payload);
    for (const u of usernames) {
      const set = wsByUser.get(u);
      if (!set) continue;
      for (const client of set) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(serialized);
        }
      }
    }
  }

  function broadcastPresence() {
    broadcastAll({
      type: "presence:update",
      online: Array.from(wsByUser.keys()),
    });
  }

  wss.on("connection", (ws) => {
    sendJson(ws, {
      type: "presence:update",
      online: Array.from(wsByUser.keys()),
    });

    ws.on("message", (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString("utf8")) as {
          type?: string;
          token?: string;
          channel?: string;
          text?: string;
        };
        if (msg.type === "auth") {
          const username = verifySessionToken(msg.token);
          if (!username) {
            sendJson(ws, { type: "auth:error", error: "Invalid token" });
            return;
          }
          const prev = socketToUser.get(ws);
          if (prev && prev !== username) {
            const prevSet = wsByUser.get(prev);
            prevSet?.delete(ws);
            if (prevSet && prevSet.size === 0) wsByUser.delete(prev);
          }
          socketToUser.set(ws, username);
          let set = wsByUser.get(username);
          if (!set) {
            set = new Set();
            wsByUser.set(username, set);
          }
          set.add(ws);
          sendJson(ws, { type: "auth:ok", username });
          broadcastPresence();
          return;
        }

        if (msg.type === "chat:send") {
          const username = socketToUser.get(ws);
          if (!username) {
            sendJson(ws, {
              type: "chat:error",
              error: "로그인 후 채팅할 수 있습니다.",
            });
            return;
          }
          const channel =
            typeof msg.channel === "string" && msg.channel.trim()
              ? msg.channel.trim().slice(0, 64)
              : "global";
          if (!canAccessChannel(username, channel)) {
            sendJson(ws, {
              type: "chat:error",
              error: "해당 대화방에 접근 권한이 없습니다.",
            });
            return;
          }
          const saved = addChatMessage({
            from: username,
            channel,
            text: typeof msg.text === "string" ? msg.text : "",
          });
          if (!saved) return;
          if (channel === "global") {
            broadcastAll({ type: "chat:message", message: saved });
          } else {
            const parts = channel.split(":");
            const targets = parts.slice(1, 3);
            sendToUsers(targets, { type: "chat:message", message: saved });
          }
        }
      } catch {
        /* ignore malformed ws frame */
      }
    });

    ws.on("close", () => {
      const u = socketToUser.get(ws);
      socketToUser.delete(ws);
      if (u) {
        const set = wsByUser.get(u);
        set?.delete(ws);
        if (set && set.size === 0) {
          wsByUser.delete(u);
          broadcastPresence();
        }
      }
    });
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, aiConfigured: isGeminiConfigured() });
  });

  // ---------- Social / Leaderboard / Friends / Chat REST API ----------

  app.post("/api/social/auth", (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const mode =
      body["mode"] === "signup" || body["mode"] === "signin"
        ? body["mode"]
        : "sync";
    const result = socialAuth({
      username: body["username"],
      password: body["password"],
      mode,
      onlineSet: getOnlineSet(),
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastAll({
      type: "leaderboard:update",
      leaderboard: getLeaderboard(getOnlineSet()),
    });
    res.json({ token: result.token, state: result.state });
  });

  app.get("/api/social/me", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const state = getSelfState(username, getOnlineSet());
    if (!state) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    res.json({ state });
  });

  app.get("/api/social/leaderboard", (_req: Request, res: Response) => {
    res.json({ leaderboard: getLeaderboard(getOnlineSet()) });
  });

  app.get("/api/social/players", (req: Request, res: Response) => {
    const q = typeof req.query["q"] === "string" ? req.query["q"] : "";
    res.json({ players: searchPlayers(q, getOnlineSet()) });
  });

  app.get("/api/social/league", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    res.json({ league: buildWeeklyLeague(username, getOnlineSet()) });
  });

  app.post("/api/social/record-run", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const answeredCount =
      typeof body["answeredCount"] === "number" ? body["answeredCount"] : 0;
    const overall = typeof body["overall"] === "number" ? body["overall"] : 0;
    const finalStars =
      typeof body["finalStars"] === "number" ? body["finalStars"] : 0;
    const timeToFiveStarsSec =
      typeof body["timeToFiveStarsSec"] === "number"
        ? body["timeToFiveStarsSec"]
        : null;
    const questionScores = Array.isArray(body["questionScores"])
      ? body["questionScores"]
          .filter(
            (q): q is { question?: unknown; score?: unknown } =>
              Boolean(q) && typeof q === "object",
          )
          .slice(0, 30)
          .map((q) => ({
            question: typeof q.question === "string" ? q.question : "",
            score: typeof q.score === "number" ? q.score : 0,
          }))
      : [];

    const result = recordInterviewRun({
      username,
      answeredCount,
      overall,
      finalStars,
      timeToFiveStarsSec,
      questionScores,
      historyEntry: body["historyEntry"],
      onlineSet: getOnlineSet(),
    });
    if (!result) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    broadcastAll({
      type: "leaderboard:update",
      leaderboard: getLeaderboard(getOnlineSet()),
    });
    res.json(result);
  });

  app.get("/api/social/history", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    res.json({ history: getPlayerInterviewHistory(username) });
  });

  app.delete("/api/social/history/:id", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const rawId = req.params["id"];
    const entryId = typeof rawId === "string" ? rawId.trim() : "";
    if (!entryId) {
      res.status(400).json({ error: "Invalid history id" });
      return;
    }
    const next = deletePlayerInterviewHistory(username, entryId);
    if (!next) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    res.json({ history: next });
  });

  app.post("/api/social/quest/claim", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const questId = typeof body["questId"] === "string" ? body["questId"] : "";
    const result = claimDailyQuest({
      username,
      questId,
      onlineSet: getOnlineSet(),
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastAll({
      type: "leaderboard:update",
      leaderboard: getLeaderboard(getOnlineSet()),
    });
    res.json(result);
  });

  app.get("/api/social/shop/state", (_req: Request, res: Response) => {
    res.json({ rotation: getShopRotationState() });
  });

  app.post("/api/social/shop/buy", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const itemId = typeof body["itemId"] === "string" ? body["itemId"] : "";
    const result = buyShopItem({
      username,
      itemId,
      onlineSet: getOnlineSet(),
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastAll({
      type: "leaderboard:update",
      leaderboard: getLeaderboard(getOnlineSet()),
    });
    res.json(result);
  });

  app.post("/api/social/banana/use", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const result = useBanana({ username, onlineSet: getOnlineSet() });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post("/api/social/minigame/reward", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const gameId = typeof body["gameId"] === "string" ? body["gameId"] : "quiz";
    const score = typeof body["score"] === "number" ? body["score"] : 0;
    const maxScore =
      typeof body["maxScore"] === "number" ? body["maxScore"] : 8;
    const result = recordMiniGameReward({
      username,
      gameId,
      score,
      maxScore,
      onlineSet: getOnlineSet(),
    });
    if (!result) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    broadcastAll({
      type: "leaderboard:update",
      leaderboard: getLeaderboard(getOnlineSet()),
    });
    res.json(result);
  });

  app.post("/api/social/battle/record", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const interviewerId = parseInterviewerId(body["interviewerId"]);
    const won = Boolean(body["won"]);
    const damageDealt =
      typeof body["damageDealt"] === "number" ? body["damageDealt"] : 0;
    const result = recordBattleResult({
      username,
      interviewerId,
      won,
      damageDealt,
      onlineSet: getOnlineSet(),
    });
    if (!result) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    broadcastAll({
      type: "leaderboard:update",
      leaderboard: getLeaderboard(getOnlineSet()),
    });
    res.json(result);
  });

  app.post("/api/social/cosmetics", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const result = updateCosmetics({
      username,
      avatarId: body["avatarId"],
      bgId: body["bgId"],
      badgeId: body["badgeId"],
      petId: body["petId"],
      propId: body["propId"],
      soundPackId: body["soundPackId"],
      fxId: body["fxId"],
      bio: body["bio"],
      onlineSet: getOnlineSet(),
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastAll({
      type: "leaderboard:update",
      leaderboard: getLeaderboard(getOnlineSet()),
    });
    res.json({ state: result.state });
  });

  app.post("/api/social/friends/request", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const target = normalizeUsername(body["target"]);
    if (!target) {
      res.status(400).json({ error: "올바른 상대 아이디를 입력하세요." });
      return;
    }
    const result = sendFriendRequest({
      from: username,
      target,
      onlineSet: getOnlineSet(),
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    sendToUsers([username, target], { type: "friend:update" });
    res.json({ state: result.self, accepted: result.accepted });
  });

  app.post("/api/social/friends/respond", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const requester = normalizeUsername(body["requester"]);
    if (!requester) {
      res.status(400).json({ error: "Invalid requester" });
      return;
    }
    const accept = Boolean(body["accept"]);
    const result = respondFriendRequest({
      username,
      requester,
      accept,
      onlineSet: getOnlineSet(),
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    sendToUsers([username, requester], { type: "friend:update" });
    res.json({ state: result.self });
  });

  app.post("/api/social/friends/remove", (req: Request, res: Response) => {
    const username = extractSocialUser(req);
    if (!username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const target = normalizeUsername(body["target"]);
    if (!target) {
      res.status(400).json({ error: "Invalid target" });
      return;
    }
    const self = removeFriend({
      username,
      target,
      onlineSet: getOnlineSet(),
    });
    if (!self) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    sendToUsers([username, target], { type: "friend:update" });
    res.json({ state: self });
  });

  app.get("/api/social/messages", (req: Request, res: Response) => {
    const channel =
      typeof req.query["channel"] === "string" && req.query["channel"].trim()
        ? req.query["channel"].trim().slice(0, 64)
        : "global";
    const username = extractSocialUser(req);
    if (!canAccessChannel(username, channel)) {
      res.status(403).json({ error: "Forbidden channel" });
      return;
    }
    res.json({ messages: getChannelMessages(channel) });
  });

  // ---------- Mobile-Ready Credits & Payment Routes ----------

  app.get("/api/credits/me", async (req: Request, res: Response) => {
    try {
      const fbUser = await requireFirebaseUser(req, res);
      if (!fbUser) return;
      const fsEnt = await readUserFirestoreEntitlements(
        fbUser.idToken,
        fbUser.uid,
      );
      const summary = getCreditSummary(fbUser.uid, fsEnt);
      res.json(summary);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/credits/checkout", async (req: Request, res: Response) => {
    try {
      const fbUser = await requireFirebaseUser(req, res);
      if (!fbUser) return;
      if (!PAYMENT_CONFIG.isPaymentReady) {
        res.status(403).json({
          error:
            "결제 계좌 설정 전입니다. 설정 완료 후 이용권 충전이 가능합니다.",
          code: "PAYMENT_NOT_READY",
        });
        return;
      }
      res.status(400).json({
        error:
          "결제 안내 모달에서 입금 완료 신청을 접수하면 관리자 승인 후 이용권이 충전됩니다.",
        code: "USE_DEPOSIT_REQUEST",
      });
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/admin/sync-approval", async (req: Request, res: Response) => {
    try {
      const adminUser = await requireAdminUser(req, res);
      if (!adminUser) return;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const targetUid =
        typeof body["targetUid"] === "string" ? body["targetUid"].trim() : "";
      const rawPlanType = body["planType"];
      const planType: PaymentPlanType | null =
        rawPlanType === "credit_pack" ||
        rawPlanType === "seven_day_pass" ||
        rawPlanType === "premium"
          ? rawPlanType
          : null;
      if (
        !targetUid ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid) ||
        !planType
      ) {
        res.status(400).json({
          error: "유효한 targetUid와 planType이 필요합니다.",
          code: "INVALID_INPUT",
        });
        return;
      }
      const creditsAfter =
        typeof body["creditsAfter"] === "number" &&
        Number.isFinite(body["creditsAfter"])
          ? Math.max(0, Math.floor(body["creditsAfter"]))
          : undefined;
      const passExpiresAt =
        typeof body["passExpiresAt"] === "number" &&
        Number.isFinite(body["passExpiresAt"])
          ? Math.max(0, Math.floor(body["passExpiresAt"]))
          : undefined;
      const hasPremium =
        typeof body["hasPremium"] === "boolean"
          ? body["hasPremium"]
          : undefined;
      const synced = applyAdminApprovalSync({
        targetUid,
        planType,
        ...(creditsAfter !== undefined ? { creditsAfter } : {}),
        ...(passExpiresAt !== undefined ? { passExpiresAt } : {}),
        ...(hasPremium !== undefined ? { hasPremium } : {}),
      });
      res.json(synced);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  // ---------- Gemini Interview Routes ----------

  app.post(
    "/api/interview/search-schools",
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const rawLevel = body["level"];
        const level: InterviewLevel | "all" =
          rawLevel === "high" || rawLevel === "univ" ? rawLevel : "all";
        const query =
          typeof body["query"] === "string"
            ? body["query"].trim().slice(0, 80)
            : "";
        const rawRegion =
          typeof body["region"] === "string" ? body["region"].trim() : "all";
        const validRegions = new Set([
          "all",
          "서울",
          "경기·인천",
          "충청·대전·세종",
          "영남",
          "호남",
          "강원·제주",
        ]);
        const region = (
          validRegions.has(rawRegion) ? rawRegion : "all"
        ) as NonNullable<Parameters<typeof serverSearchSchools>[0]["region"]>;
        const page =
          typeof body["page"] === "number" && Number.isFinite(body["page"])
            ? Math.max(1, Math.min(50, Math.round(body["page"])))
            : 1;

        const schools = await serverSearchSchools({
          query,
          level,
          region,
          page,
        });
        res.json({ schools });
      } catch (err) {
        handleRouteError(err, res);
      }
    },
  );

  app.post(
    "/api/interview/verify-school",
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const level = parseLevel(body["level"]) ?? undefined;
        const schoolName =
          typeof body["schoolName"] === "string"
            ? body["schoolName"].trim().slice(0, 80)
            : "";

        if (!schoolName || schoolName.length < 2) {
          res.status(400).json({
            error: "schoolName (min 2 chars) is required.",
            code: "INVALID_INPUT",
          });
          return;
        }

        const result = await serverVerifySchool({
          schoolName,
          ...(level ? { level } : {}),
        });
        res.json(result);
      } catch (err) {
        handleRouteError(err, res);
      }
    },
  );

  app.post(
    "/api/interview/school-briefing",
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const level = parseLevel(body["level"]) ?? "univ";
        const schoolName =
          typeof body["schoolName"] === "string"
            ? body["schoolName"].trim().slice(0, 120)
            : "";
        const location =
          typeof body["location"] === "string"
            ? body["location"].trim().slice(0, 120)
            : "";

        if (!schoolName) {
          res.status(400).json({
            error: "schoolName is required.",
            code: "INVALID_INPUT",
          });
          return;
        }

        const briefing = await serverPrepareSchoolBriefing({
          schoolName,
          level,
          ...(location ? { location } : {}),
        });
        res.json({ briefing });
      } catch (err) {
        handleRouteError(err, res);
      }
    },
  );

  app.post("/api/interview/questions", async (req: Request, res: Response) => {
    try {
      const fbUser = await requireFirebaseUser(req, res);
      if (!fbUser) return;

      const body = (req.body ?? {}) as Record<string, unknown>;
      const level = parseLevel(body["level"]);
      const resume =
        typeof body["resume"] === "string" ? body["resume"].trim() : "";
      const rawCount =
        typeof body["count"] === "number" ? Math.round(body["count"]) : 7;
      const count = Math.min(12, Math.max(1, rawCount));
      const excludeQuestions = Array.isArray(body["excludeQuestions"])
        ? body["excludeQuestions"]
            .filter((q): q is string => typeof q === "string")
            .slice(0, 30)
            .map((q) => q.slice(0, 300))
        : [];
      const interviewerId = parseInterviewerId(body["interviewerId"]);
      const interviewTone = parseInterviewTone(body["interviewTone"]);
      const previousTurns = parsePreviousTurns(body["previousTurns"]);
      const targetSchool =
        typeof body["targetSchool"] === "string"
          ? body["targetSchool"].trim().slice(0, 120)
          : "";
      const schoolBriefing = parseSchoolBriefing(body["schoolBriefing"]);
      const academicRecords = parseAcademicRecords(body["academicRecords"]);
      const existingSessionId =
        typeof body["interviewSessionId"] === "string"
          ? body["interviewSessionId"].trim()
          : "";
      const modeKind =
        body["modeKind"] === "unlimited"
          ? "unlimited"
          : body["modeKind"] === "timed" || body["modeKind"] === "time"
            ? "timed"
            : "count";
      const rawDurationMinutes =
        typeof body["durationMinutes"] === "number" &&
        Number.isFinite(body["durationMinutes"])
          ? Math.max(1, Math.min(60, Math.round(body["durationMinutes"])))
          : undefined;

      if (
        !level ||
        (resume.length < 10 && !hasAcademicRecordsContent(academicRecords))
      ) {
        res.status(400).json({
          error:
            "Valid level and resume or academic records (min 10 chars) are required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const fsEnt = await readUserFirestoreEntitlements(
        fbUser.idToken,
        fbUser.uid,
      );
      ensureCreditAccount(fbUser.uid, fsEnt);
      const currentSummary = getCreditSummary(fbUser.uid);

      if (modeKind === "unlimited" && !currentSummary.hasActivePass) {
        res.status(403).json({
          error:
            "자유 심층(무제한) 모드는 7일 사용권 이용 중에만 사용할 수 있습니다.",
          code: "PASS_REQUIRED_FOR_UNLIMITED",
          credits: currentSummary.credits,
          passExpiresAt: currentSummary.passExpiresAt,
          hasActivePass: currentSummary.hasActivePass,
          hasPremium: currentSummary.hasPremium,
          dailyPassCount: currentSummary.dailyPassCount,
          dailyPassLimit: currentSummary.dailyPassLimit,
          dailyPassRemaining: currentSummary.dailyPassRemaining,
        });
        return;
      }

      if (
        modeKind === "timed" &&
        !currentSummary.hasPremium &&
        rawDurationMinutes !== undefined &&
        rawDurationMinutes > 5
      ) {
        res.status(403).json({
          error:
            "시간 제한 면접에서 시간 선택 및 5분 초과는 프리미엄(200원) 기능입니다. 미가입 시 최대 5분까지 이용할 수 있습니다.",
          code: "PREMIUM_REQUIRED_FOR_TIMED_CUSTOM",
          credits: currentSummary.credits,
          passExpiresAt: currentSummary.passExpiresAt,
          hasActivePass: currentSummary.hasActivePass,
          hasPremium: currentSummary.hasPremium,
          dailyPassCount: currentSummary.dailyPassCount,
          dailyPassLimit: currentSummary.dailyPassLimit,
          dailyPassRemaining: currentSummary.dailyPassRemaining,
        });
        return;
      }

      const hasActivePaidSession = isValidInterviewSession(
        fbUser.uid,
        existingSessionId,
      );
      if (!hasActivePaidSession) {
        const creditStatus = checkHasCredits(fbUser.uid, 1);
        if (!creditStatus.ok) {
          if (creditStatus.reason === "DAILY_PASS_LIMIT_REACHED") {
            res.status(429).json({
              error: `오늘 7일 사용권 일일 최대 이용 횟수(${creditStatus.dailyPassLimit}회)를 모두 사용했습니다. 내일 다시 이용해 주세요.`,
              code: "DAILY_PASS_LIMIT_REACHED",
              credits: creditStatus.credits,
              passExpiresAt: creditStatus.passExpiresAt,
              hasActivePass: creditStatus.hasActivePass,
              hasPremium: creditStatus.hasPremium,
              dailyPassCount: creditStatus.dailyPassCount,
              dailyPassLimit: creditStatus.dailyPassLimit,
              dailyPassRemaining: creditStatus.dailyPassRemaining,
            });
            return;
          }
          res.status(402).json({
            error:
              "잔여 이용권과 유효한 7일 사용권이 없습니다. 이용권을 선택해 충전해 주세요.",
            code: "INSUFFICIENT_CREDITS",
            credits: creditStatus.credits,
            passExpiresAt: creditStatus.passExpiresAt,
            hasActivePass: creditStatus.hasActivePass,
            hasPremium: creditStatus.hasPremium,
            dailyPassCount: creditStatus.dailyPassCount,
            dailyPassLimit: creditStatus.dailyPassLimit,
            dailyPassRemaining: creditStatus.dailyPassRemaining,
          });
          return;
        }
      }

      const effectiveInterviewerId: InterviewerId =
        (interviewerId === "strict_officer" ||
          interviewerId === "pressure_prof") &&
        !currentSummary.hasPremium
          ? "warm_mentor"
          : interviewerId;

      const questions = await serverGenerateQuestions(
        level,
        resume.slice(0, 12000),
        count,
        excludeQuestions,
        effectiveInterviewerId,
        previousTurns,
        targetSchool,
        schoolBriefing,
        academicRecords,
        interviewTone,
      );

      let interviewSessionId = hasActivePaidSession ? existingSessionId : null;
      const summaryBeforeConsume = getCreditSummary(fbUser.uid);
      let creditsRemaining = summaryBeforeConsume.credits;
      let passExpiresAt = summaryBeforeConsume.passExpiresAt;
      let hasActivePass = summaryBeforeConsume.hasActivePass;
      let hasPremium = summaryBeforeConsume.hasPremium;
      let dailyPassCount = summaryBeforeConsume.dailyPassCount;
      let dailyPassLimit = summaryBeforeConsume.dailyPassLimit;
      let dailyPassRemaining = summaryBeforeConsume.dailyPassRemaining;

      if (!hasActivePaidSession && questions.length > 0) {
        const consumed = consumeCreditForInterviewStart(fbUser.uid, true);
        if (!consumed.ok) {
          if (consumed.reason === "DAILY_PASS_LIMIT_REACHED") {
            res.status(429).json({
              error: `오늘 7일 사용권 일일 최대 이용 횟수(${consumed.dailyPassLimit}회)를 모두 사용했습니다. 내일 다시 이용해 주세요.`,
              code: "DAILY_PASS_LIMIT_REACHED",
              credits: consumed.creditsRemaining,
              passExpiresAt: consumed.passExpiresAt,
              hasActivePass: consumed.hasActivePass,
              hasPremium: consumed.hasPremium,
              dailyPassCount: consumed.dailyPassCount,
              dailyPassLimit: consumed.dailyPassLimit,
              dailyPassRemaining: consumed.dailyPassRemaining,
            });
            return;
          }
          res.status(402).json({
            error:
              "잔여 이용권과 유효한 7일 사용권이 없습니다. 이용권을 선택해 충전해 주세요.",
            code: "INSUFFICIENT_CREDITS",
            credits: consumed.creditsRemaining,
            passExpiresAt: consumed.passExpiresAt,
            hasActivePass: consumed.hasActivePass,
            hasPremium: consumed.hasPremium,
            dailyPassCount: consumed.dailyPassCount,
            dailyPassLimit: consumed.dailyPassLimit,
            dailyPassRemaining: consumed.dailyPassRemaining,
          });
          return;
        }
        creditsRemaining = consumed.creditsRemaining;
        passExpiresAt = consumed.passExpiresAt;
        hasActivePass = consumed.hasActivePass;
        hasPremium = consumed.hasPremium;
        dailyPassCount = consumed.dailyPassCount;
        dailyPassLimit = consumed.dailyPassLimit;
        dailyPassRemaining = consumed.dailyPassRemaining;
        interviewSessionId = consumed.interviewSessionId;
      }

      res.json({
        questions,
        interviewSessionId,
        creditsRemaining,
        passExpiresAt,
        hasActivePass,
        hasPremium,
        dailyPassCount,
        dailyPassLimit,
        dailyPassRemaining,
      });
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/interview/interrupt", async (req: Request, res: Response) => {
    try {
      const fbUser = await requireFirebaseUser(req, res);
      if (!fbUser) return;

      const body = (req.body ?? {}) as Record<string, unknown>;
      const level = parseLevel(body["level"]);
      const question =
        typeof body["question"] === "string" ? body["question"].trim() : "";
      const difficulty =
        typeof body["difficulty"] === "string"
          ? body["difficulty"].trim()
          : "core";
      const partialAnswer =
        typeof body["partialAnswer"] === "string"
          ? body["partialAnswer"].trim()
          : "";
      const resume =
        typeof body["resume"] === "string" ? body["resume"].trim() : "";
      const interviewerId = parseInterviewerId(body["interviewerId"]);
      const interviewTone = parseInterviewTone(body["interviewTone"]);
      const targetSchool =
        typeof body["targetSchool"] === "string"
          ? body["targetSchool"].trim().slice(0, 120)
          : "";
      const schoolBriefing = parseSchoolBriefing(body["schoolBriefing"]);
      const academicRecords = parseAcademicRecords(body["academicRecords"]);

      if (!level || !question || !partialAnswer) {
        res.status(400).json({
          error: "level, question, and partialAnswer are required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const result = await serverInterruptCheck({
        level,
        question: question.slice(0, 400),
        difficulty: difficulty.slice(0, 32),
        partialAnswer: partialAnswer.slice(0, 2000),
        resume: resume.slice(0, 8000),
        interviewerId,
        interviewTone,
        targetSchool,
        schoolBriefing,
        academicRecords,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/interview/followup", async (req: Request, res: Response) => {
    try {
      const fbUser = await requireFirebaseUser(req, res);
      if (!fbUser) return;

      const body = (req.body ?? {}) as Record<string, unknown>;
      const level = parseLevel(body["level"]);
      const question =
        typeof body["question"] === "string" ? body["question"].trim() : "";
      const difficulty =
        typeof body["difficulty"] === "string"
          ? body["difficulty"].trim()
          : "core";
      const answer =
        typeof body["answer"] === "string" ? body["answer"].trim() : "";
      const resume =
        typeof body["resume"] === "string" ? body["resume"].trim() : "";
      const interviewerId = parseInterviewerId(body["interviewerId"]);
      const interviewTone = parseInterviewTone(body["interviewTone"]);
      const previousTurns = parsePreviousTurns(body["previousTurns"]);
      const targetSchool =
        typeof body["targetSchool"] === "string"
          ? body["targetSchool"].trim().slice(0, 120)
          : "";
      const schoolBriefing = parseSchoolBriefing(body["schoolBriefing"]);
      const academicRecords = parseAcademicRecords(body["academicRecords"]);

      if (!level || !question || !answer) {
        res.status(400).json({
          error: "level, question, and answer are required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const result = await serverFollowUp({
        level,
        question: question.slice(0, 400),
        difficulty: difficulty.slice(0, 32),
        answer: answer.slice(0, 4000),
        resume: resume.slice(0, 8000),
        interviewerId,
        interviewTone,
        previousTurns,
        targetSchool,
        schoolBriefing,
        academicRecords,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/interview/feedback", async (req: Request, res: Response) => {
    try {
      const fbUser = await requireFirebaseUser(req, res);
      if (!fbUser) return;

      const body = (req.body ?? {}) as Record<string, unknown>;
      const level = parseLevel(body["level"]);
      const rawTurns = Array.isArray(body["turns"]) ? body["turns"] : null;
      const targetSchool =
        typeof body["targetSchool"] === "string"
          ? body["targetSchool"].trim().slice(0, 120)
          : "";
      const schoolBriefing = parseSchoolBriefing(body["schoolBriefing"]);
      const existingSessionId =
        typeof body["interviewSessionId"] === "string"
          ? body["interviewSessionId"].trim()
          : "";

      if (!level || !rawTurns || rawTurns.length === 0) {
        res.status(400).json({
          error: "level and non-empty turns array are required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const fsEnt = await readUserFirestoreEntitlements(
        fbUser.idToken,
        fbUser.uid,
      );
      ensureCreditAccount(fbUser.uid, fsEnt);
      const hasActivePaidSession = isValidInterviewSession(
        fbUser.uid,
        existingSessionId,
      );
      if (!hasActivePaidSession) {
        const creditStatus = checkHasCredits(fbUser.uid, 1);
        if (!creditStatus.ok) {
          if (creditStatus.reason === "DAILY_PASS_LIMIT_REACHED") {
            res.status(429).json({
              error: `오늘 7일 사용권 일일 최대 이용 횟수(${creditStatus.dailyPassLimit}회)를 모두 사용했습니다. 내일 다시 이용해 주세요.`,
              code: "DAILY_PASS_LIMIT_REACHED",
              credits: creditStatus.credits,
              passExpiresAt: creditStatus.passExpiresAt,
              hasActivePass: creditStatus.hasActivePass,
              dailyPassCount: creditStatus.dailyPassCount,
              dailyPassLimit: creditStatus.dailyPassLimit,
              dailyPassRemaining: creditStatus.dailyPassRemaining,
            });
            return;
          }
          res.status(402).json({
            error:
              "잔여 이용권과 유효한 7일 사용권이 없습니다. 이용권을 선택해 충전해 주세요.",
            code: "INSUFFICIENT_CREDITS",
            credits: creditStatus.credits,
            passExpiresAt: creditStatus.passExpiresAt,
            hasActivePass: creditStatus.hasActivePass,
            dailyPassCount: creditStatus.dailyPassCount,
            dailyPassLimit: creditStatus.dailyPassLimit,
            dailyPassRemaining: creditStatus.dailyPassRemaining,
          });
          return;
        }
      }

      const turns = rawTurns.slice(0, 20).map((item) => {
        const t = (item ?? {}) as Record<string, unknown>;
        return {
          question:
            typeof t["question"] === "string"
              ? t["question"].slice(0, 400)
              : "",
          difficulty:
            typeof t["difficulty"] === "string"
              ? t["difficulty"].slice(0, 32)
              : "core",
          answer:
            typeof t["answer"] === "string" ? t["answer"].slice(0, 4000) : "",
          skipped: Boolean(t["skipped"]),
        };
      });

      const feedback = await serverFeedback({
        level,
        turns,
        targetSchool,
        schoolBriefing,
      });

      const summary = getCreditSummary(fbUser.uid);
      let creditsRemaining = summary.credits;
      let passExpiresAt = summary.passExpiresAt;
      let hasActivePass = summary.hasActivePass;
      let hasPremium = summary.hasPremium;
      let dailyPassCount = summary.dailyPassCount;
      let dailyPassLimit = summary.dailyPassLimit;
      let dailyPassRemaining = summary.dailyPassRemaining;

      if (hasActivePaidSession) {
        markInterviewSessionCompleted(fbUser.uid, existingSessionId);
      } else {
        const consumed = consumeCreditForInterviewStart(fbUser.uid, false);
        creditsRemaining = consumed.creditsRemaining;
        passExpiresAt = consumed.passExpiresAt;
        hasActivePass = consumed.hasActivePass;
        hasPremium = consumed.hasPremium;
        dailyPassCount = consumed.dailyPassCount;
        dailyPassLimit = consumed.dailyPassLimit;
        dailyPassRemaining = consumed.dailyPassRemaining;
      }

      res.json({
        feedback,
        creditsRemaining,
        passExpiresAt,
        hasActivePass,
        hasPremium,
        dailyPassCount,
        dailyPassLimit,
        dailyPassRemaining,
      });
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/interview/tts", async (req: Request, res: Response) => {
    try {
      const fbUser = await requireFirebaseUser(req, res);
      if (!fbUser) return;

      const body = (req.body ?? {}) as Record<string, unknown>;
      const text = typeof body["text"] === "string" ? body["text"].trim() : "";

      if (!text) {
        res.status(400).json({
          error: "text is required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const result = await serverSynthesizeSpeech(text.slice(0, 500));
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found.", code: "NOT_FOUND" });
  });

  if (!isProd) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve("dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req: Request, res: Response, next: NextFunction) => {
        if (req.method !== "GET" || req.path.startsWith("/api/")) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`passgate server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
