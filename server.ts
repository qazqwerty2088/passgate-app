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
  serverSynthesizeSpeech,
} from "./server/gemini.ts";
import {
  addChatMessage,
  buildWeeklyLeague,
  buyShopItem,
  canAccessChannel,
  claimDailyQuest,
  getChannelMessages,
  getLeaderboard,
  getSelfState,
  normalizeUsername,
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
  InterviewLevel,
  InterviewerId,
  PreviousTurnContext,
  SchoolBriefing,
} from "./src/lib/passgate/types.ts";

const PORT = Number(process.env["PORT"]) || 3000;
const isProd = process.env["NODE_ENV"] === "production";

function parseLevel(val: unknown): InterviewLevel | null {
  return val === "high" || val === "univ" ? val : null;
}

function parseInterviewerId(val: unknown): InterviewerId {
  if (val === "strict_officer" || val === "pressure_prof") return val;
  return "warm_mentor";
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
  const keyFacts = Array.isArray(obj["keyFacts"])
    ? obj["keyFacts"]
        .filter((x): x is string => typeof x === "string")
        .slice(0, 6)
        .map((x) => x.slice(0, 240))
    : [];
  const commonMisconceptions = Array.isArray(obj["commonMisconceptions"])
    ? obj["commonMisconceptions"]
        .filter((x): x is string => typeof x === "string")
        .slice(0, 5)
        .map((x) => x.slice(0, 240))
    : [];
  return {
    schoolName,
    category:
      typeof obj["category"] === "string"
        ? obj["category"].slice(0, 80)
        : "학교",
    location:
      typeof obj["location"] === "string" ? obj["location"].slice(0, 100) : "",
    summary:
      typeof obj["summary"] === "string" ? obj["summary"].slice(0, 300) : "",
    keyFacts,
    commonMisconceptions,
    source: obj["source"] === "ai" ? "ai" : "local",
  };
}

function extractCustomKey(req: Request): string | undefined {
  const raw = req.header("x-gemini-key")?.trim();
  if (!raw || raw.length > 256 || /[\s\r\n]/.test(raw)) return undefined;
  return raw;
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

  // ---------- Gemini Interview Routes ----------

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

        if (!schoolName) {
          res.status(400).json({
            error: "schoolName is required.",
            code: "INVALID_INPUT",
          });
          return;
        }

        const customKey = extractCustomKey(req);
        const briefing = await serverPrepareSchoolBriefing({
          schoolName,
          level,
          ...(customKey ? { customApiKey: customKey } : {}),
        });
        res.json({ briefing });
      } catch (err) {
        handleRouteError(err, res);
      }
    },
  );

  app.post("/api/interview/questions", async (req: Request, res: Response) => {
    try {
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
      const previousTurns = parsePreviousTurns(body["previousTurns"]);
      const targetSchool =
        typeof body["targetSchool"] === "string"
          ? body["targetSchool"].trim().slice(0, 120)
          : "";
      const schoolBriefing = parseSchoolBriefing(body["schoolBriefing"]);

      if (!level || resume.length < 10) {
        res.status(400).json({
          error: "Valid level and resume (min 10 chars) are required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const questions = await serverGenerateQuestions(
        level,
        resume.slice(0, 12000),
        count,
        excludeQuestions,
        extractCustomKey(req),
        interviewerId,
        previousTurns,
        targetSchool,
        schoolBriefing,
      );
      res.json({ questions });
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/interview/interrupt", async (req: Request, res: Response) => {
    try {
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
      const targetSchool =
        typeof body["targetSchool"] === "string"
          ? body["targetSchool"].trim().slice(0, 120)
          : "";
      const schoolBriefing = parseSchoolBriefing(body["schoolBriefing"]);

      if (!level || !question || !partialAnswer) {
        res.status(400).json({
          error: "level, question, and partialAnswer are required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const customKey = extractCustomKey(req);
      const result = await serverInterruptCheck({
        level,
        question: question.slice(0, 400),
        difficulty: difficulty.slice(0, 32),
        partialAnswer: partialAnswer.slice(0, 2000),
        resume: resume.slice(0, 8000),
        interviewerId,
        targetSchool,
        schoolBriefing,
        ...(customKey ? { customApiKey: customKey } : {}),
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/interview/followup", async (req: Request, res: Response) => {
    try {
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
      const previousTurns = parsePreviousTurns(body["previousTurns"]);
      const targetSchool =
        typeof body["targetSchool"] === "string"
          ? body["targetSchool"].trim().slice(0, 120)
          : "";
      const schoolBriefing = parseSchoolBriefing(body["schoolBriefing"]);

      if (!level || !question || !answer) {
        res.status(400).json({
          error: "level, question, and answer are required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const customKey = extractCustomKey(req);
      const result = await serverFollowUp({
        level,
        question: question.slice(0, 400),
        difficulty: difficulty.slice(0, 32),
        answer: answer.slice(0, 4000),
        resume: resume.slice(0, 8000),
        interviewerId,
        previousTurns,
        targetSchool,
        schoolBriefing,
        ...(customKey ? { customApiKey: customKey } : {}),
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/interview/feedback", async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const level = parseLevel(body["level"]);
      const rawTurns = Array.isArray(body["turns"]) ? body["turns"] : null;
      const targetSchool =
        typeof body["targetSchool"] === "string"
          ? body["targetSchool"].trim().slice(0, 120)
          : "";
      const schoolBriefing = parseSchoolBriefing(body["schoolBriefing"]);

      if (!level || !rawTurns || rawTurns.length === 0) {
        res.status(400).json({
          error: "level and non-empty turns array are required.",
          code: "INVALID_INPUT",
        });
        return;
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

      const customKey = extractCustomKey(req);
      const feedback = await serverFeedback({
        level,
        turns,
        targetSchool,
        schoolBriefing,
        ...(customKey ? { customApiKey: customKey } : {}),
      });
      res.json({ feedback });
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post("/api/interview/tts", async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const text = typeof body["text"] === "string" ? body["text"].trim() : "";

      if (!text) {
        res.status(400).json({
          error: "text is required.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const result = await serverSynthesizeSpeech(
        text.slice(0, 500),
        extractCustomKey(req),
      );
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
