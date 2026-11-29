import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import {
  GeminiRouteError,
  isGeminiConfigured,
  serverFeedback,
  serverFollowUp,
  serverGenerateQuestions,
  serverInterruptCheck,
  serverSynthesizeSpeech,
} from "./server/gemini.ts";
import type { InterviewLevel } from "./src/lib/passgate/types.ts";

const PORT = Number(process.env["PORT"]) || 3000;
const isProd = process.env["NODE_ENV"] === "production";

function parseLevel(val: unknown): InterviewLevel | null {
  return val === "high" || val === "univ" ? val : null;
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

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, aiConfigured: isGeminiConfigured() });
  });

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

      const feedback = await serverFeedback({ level, turns });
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`passgate server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
