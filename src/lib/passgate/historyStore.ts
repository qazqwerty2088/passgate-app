import type {
  FeedbackSummary,
  InterviewHistoryEntry,
  InterviewHistoryItemSummary,
  InterviewLevel,
  InterviewMode,
  InterviewRunStats,
  InterviewerId,
} from "./types.ts";

const HISTORY_KEY_PREFIX = "passgate_interview_history_v1:";
const MAX_HISTORY_ITEMS = 60;

function getStorageKey(username: string | null | undefined, isGuest: boolean) {
  const scope =
    !isGuest && username && username.trim()
      ? username.trim().toLowerCase()
      : "guest";
  return `${HISTORY_KEY_PREFIX}${scope}`;
}

function clampScore(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function formatModeLabel(mode: InterviewMode): string {
  if (mode.kind === "count") return `${mode.count}문항`;
  if (mode.kind === "timed") return `${mode.minutes}분 실전`;
  return "무제한 연습";
}

export function sanitizeHistoryEntry(
  raw: unknown,
): InterviewHistoryEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id =
    typeof obj["id"] === "string" && obj["id"].trim()
      ? obj["id"].trim().slice(0, 64)
      : "";
  const completedAt =
    typeof obj["completedAt"] === "number" &&
    Number.isFinite(obj["completedAt"])
      ? obj["completedAt"]
      : 0;
  if (!id || completedAt <= 0) return null;

  const level: InterviewLevel = obj["level"] === "high" ? "high" : "univ";
  const rawIv = obj["interviewerId"];
  const interviewerId: InterviewerId =
    rawIv === "strict_officer" || rawIv === "pressure_prof"
      ? rawIv
      : "warm_mentor";

  const rawItems = Array.isArray(obj["items"]) ? obj["items"] : [];
  const items: InterviewHistoryItemSummary[] = rawItems
    .slice(0, 30)
    .map((it): InterviewHistoryItemSummary | null => {
      if (!it || typeof it !== "object") return null;
      const item = it as Record<string, unknown>;
      const sc =
        item["scores"] && typeof item["scores"] === "object"
          ? (item["scores"] as Record<string, unknown>)
          : {};
      const diffRaw = item["difficulty"];
      const difficulty =
        diffRaw === "warmup" ||
        diffRaw === "core" ||
        diffRaw === "pressure" ||
        diffRaw === "followup"
          ? diffRaw
          : "core";
      const praiseLine =
        typeof item["praiseLine"] === "string"
          ? item["praiseLine"].slice(0, 400)
          : undefined;
      const urgentFixLine =
        typeof item["urgentFixLine"] === "string"
          ? item["urgentFixLine"].slice(0, 400)
          : undefined;
      const exampleAnswer =
        typeof item["exampleAnswer"] === "string"
          ? item["exampleAnswer"].slice(0, 800)
          : undefined;

      return {
        question:
          typeof item["question"] === "string"
            ? item["question"].slice(0, 400)
            : "",
        difficulty,
        answer:
          typeof item["answer"] === "string"
            ? item["answer"].slice(0, 1200)
            : "",
        skipped: Boolean(item["skipped"]),
        scores: {
          content: clampScore(Number(sc["content"] ?? 0)),
          clarity: clampScore(Number(sc["clarity"] ?? 0)),
          attitude: clampScore(Number(sc["attitude"] ?? 0)),
          total: clampScore(Number(sc["total"] ?? 0)),
        },
        ...(praiseLine ? { praiseLine } : {}),
        ...(urgentFixLine ? { urgentFixLine } : {}),
        comment:
          typeof item["comment"] === "string"
            ? item["comment"].slice(0, 800)
            : "",
        ...(exampleAnswer ? { exampleAnswer } : {}),
      };
    })
    .filter((x): x is InterviewHistoryItemSummary => x !== null);

  return {
    id,
    completedAt,
    targetSchool:
      typeof obj["targetSchool"] === "string"
        ? obj["targetSchool"].trim().slice(0, 80)
        : "",
    level,
    interviewerId,
    modeLabel:
      typeof obj["modeLabel"] === "string"
        ? obj["modeLabel"].trim().slice(0, 40)
        : "모의면접",
    durationSec:
      typeof obj["durationSec"] === "number" &&
      Number.isFinite(obj["durationSec"])
        ? Math.max(0, Math.round(obj["durationSec"]))
        : 0,
    overallScore: clampScore(Number(obj["overallScore"] ?? 0)),
    contentAvg: clampScore(Number(obj["contentAvg"] ?? 0)),
    clarityAvg: clampScore(Number(obj["clarityAvg"] ?? 0)),
    attitudeAvg: clampScore(Number(obj["attitudeAvg"] ?? 0)),
    answeredCount:
      typeof obj["answeredCount"] === "number" &&
      Number.isFinite(obj["answeredCount"])
        ? Math.max(0, Math.round(obj["answeredCount"]))
        : items.filter((i) => !i.skipped).length,
    totalCount:
      typeof obj["totalCount"] === "number" &&
      Number.isFinite(obj["totalCount"])
        ? Math.max(0, Math.round(obj["totalCount"]))
        : items.length,
    skippedCount:
      typeof obj["skippedCount"] === "number" &&
      Number.isFinite(obj["skippedCount"])
        ? Math.max(0, Math.round(obj["skippedCount"]))
        : items.filter((i) => i.skipped).length,
    source: obj["source"] === "ai" ? "ai" : "local",
    praiseLine:
      typeof obj["praiseLine"] === "string"
        ? obj["praiseLine"].slice(0, 400)
        : "",
    urgentFixLine:
      typeof obj["urgentFixLine"] === "string"
        ? obj["urgentFixLine"].slice(0, 400)
        : "",
    advice:
      typeof obj["advice"] === "string" ? obj["advice"].slice(0, 1000) : "",
    items,
  };
}

export function buildHistoryEntry(args: {
  feedback: FeedbackSummary;
  source: "ai" | "local";
  runStats: InterviewRunStats;
  level: InterviewLevel;
  targetSchool: string;
  mode: InterviewMode;
}): InterviewHistoryEntry {
  const { feedback, source, runStats, level, targetSchool, mode } = args;
  const answeredItems = feedback.items.filter((i) => !i.skipped);
  const basis = answeredItems.length > 0 ? answeredItems : feedback.items;
  const denom = Math.max(1, basis.length);

  const contentAvg = clampScore(
    basis.reduce((sum, it) => sum + it.scores.content, 0) / denom,
  );
  const clarityAvg = clampScore(
    basis.reduce((sum, it) => sum + it.scores.clarity, 0) / denom,
  );
  const attitudeAvg = clampScore(
    basis.reduce((sum, it) => sum + it.scores.attitude, 0) / denom,
  );

  const items: InterviewHistoryItemSummary[] = feedback.items
    .slice(0, 30)
    .map((it) => ({
      question: it.question,
      difficulty: it.difficulty,
      answer: it.answer,
      skipped: it.skipped,
      scores: {
        content: clampScore(it.scores.content),
        clarity: clampScore(it.scores.clarity),
        attitude: clampScore(it.scores.attitude),
        total: clampScore(it.scores.total),
      },
      ...(it.praiseLine ? { praiseLine: it.praiseLine } : {}),
      ...(it.urgentFixLine ? { urgentFixLine: it.urgentFixLine } : {}),
      comment: it.comment,
      ...(it.exampleAnswer ? { exampleAnswer: it.exampleAnswer } : {}),
    }));

  const answeredCount = feedback.items.filter((i) => !i.skipped).length;
  const totalCount = feedback.items.length;

  return {
    id: `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    completedAt: Date.now(),
    targetSchool: targetSchool.trim(),
    level,
    interviewerId: runStats.interviewerId,
    modeLabel: formatModeLabel(mode),
    durationSec: Math.max(0, Math.round(runStats.elapsedSec)),
    overallScore: clampScore(feedback.overall),
    contentAvg,
    clarityAvg,
    attitudeAvg,
    answeredCount,
    totalCount,
    skippedCount: Math.max(0, totalCount - answeredCount),
    source,
    praiseLine:
      feedback.praiseLine ||
      feedback.strengths[0] ||
      "질문의 의도를 파악하고 끝까지 답변을 완성했습니다.",
    urgentFixLine:
      feedback.urgentFixLine ||
      feedback.improvements[0] ||
      "첫 문장에 결론을 먼저 두고 구체적 근거를 덧붙여 보세요.",
    advice: feedback.advice,
    items,
  };
}

export function loadLocalHistory(
  username: string | null | undefined,
  isGuest: boolean,
): InterviewHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getStorageKey(username, isGuest));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeHistoryEntry)
      .filter((x): x is InterviewHistoryEntry => x !== null)
      .sort((a, b) => b.completedAt - a.completedAt)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function writeLocalHistory(
  username: string | null | undefined,
  isGuest: boolean,
  entries: InterviewHistoryEntry[],
): InterviewHistoryEntry[] {
  const sorted = [...entries]
    .sort((a, b) => b.completedAt - a.completedAt)
    .slice(0, MAX_HISTORY_ITEMS);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(
        getStorageKey(username, isGuest),
        JSON.stringify(sorted),
      );
    } catch {
      /* ignore quota */
    }
  }
  return sorted;
}

export function saveLocalHistoryEntry(
  username: string | null | undefined,
  isGuest: boolean,
  entry: InterviewHistoryEntry,
): InterviewHistoryEntry[] {
  const current = loadLocalHistory(username, isGuest);
  const filtered = current.filter((item) => item.id !== entry.id);
  return writeLocalHistory(username, isGuest, [entry, ...filtered]);
}

export function deleteLocalHistoryEntry(
  username: string | null | undefined,
  isGuest: boolean,
  entryId: string,
): InterviewHistoryEntry[] {
  const current = loadLocalHistory(username, isGuest);
  return writeLocalHistory(
    username,
    isGuest,
    current.filter((item) => item.id !== entryId),
  );
}

export function mergeHistoryLists(
  primary: InterviewHistoryEntry[],
  secondary: InterviewHistoryEntry[],
): InterviewHistoryEntry[] {
  const byId = new Map<string, InterviewHistoryEntry>();
  for (const item of [...primary, ...secondary]) {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.completedAt - a.completedAt)
    .slice(0, MAX_HISTORY_ITEMS);
}

export type GrowthPoint = {
  id: string;
  runNumber: number;
  runLabel: string;
  shortDate: string;
  fullDate: string;
  school: string;
  levelLabel: string;
  overall: number;
  content: number;
  clarity: number;
  attitude: number;
  answeredCount: number;
  totalCount: number;
};

export type GrowthAnalytics = {
  totalRuns: number;
  latestScore: number | null;
  firstScore: number | null;
  scoreDelta: number | null;
  avgScore: number | null;
  bestScore: number | null;
  recent3Avg: number | null;
  bestDomainLabel: string | null;
  bestDomainDelta: number | null;
  points: GrowthPoint[];
};

export function computeGrowthAnalytics(
  entries: InterviewHistoryEntry[],
): GrowthAnalytics {
  const chronological = [...entries].sort(
    (a, b) => a.completedAt - b.completedAt,
  );
  if (chronological.length === 0) {
    return {
      totalRuns: 0,
      latestScore: null,
      firstScore: null,
      scoreDelta: null,
      avgScore: null,
      bestScore: null,
      recent3Avg: null,
      bestDomainLabel: null,
      bestDomainDelta: null,
      points: [],
    };
  }

  const points: GrowthPoint[] = chronological.map((entry, idx) => {
    const d = new Date(entry.completedAt);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return {
      id: entry.id,
      runNumber: idx + 1,
      runLabel: `${idx + 1}회차`,
      shortDate: `${mm}.${dd}`,
      fullDate: `${d.getFullYear()}.${mm}.${dd} ${hh}:${min}`,
      school: entry.targetSchool || "자유 면접",
      levelLabel: entry.level === "high" ? "고입" : "대입",
      overall: entry.overallScore,
      content: entry.contentAvg,
      clarity: entry.clarityAvg,
      attitude: entry.attitudeAvg,
      answeredCount: entry.answeredCount,
      totalCount: entry.totalCount,
    };
  });

  const first = chronological[0]!;
  const latest = chronological[chronological.length - 1]!;
  const totalSum = chronological.reduce((acc, e) => acc + e.overallScore, 0);
  const bestScore = chronological.reduce(
    (mx, e) => Math.max(mx, e.overallScore),
    0,
  );
  const recent3 = chronological.slice(-3);
  const recent3Avg = Math.round(
    recent3.reduce((acc, e) => acc + e.overallScore, 0) / recent3.length,
  );

  let bestDomainLabel: string | null = null;
  let bestDomainDelta: number | null = null;
  if (chronological.length >= 2) {
    const candidates = [
      {
        label: "내용 충실도",
        delta: latest.contentAvg - first.contentAvg,
      },
      {
        label: "논리 · 구성력",
        delta: latest.clarityAvg - first.clarityAvg,
      },
      {
        label: "표현 · 태도",
        delta: latest.attitudeAvg - first.attitudeAvg,
      },
    ].sort((a, b) => b.delta - a.delta);
    bestDomainLabel = candidates[0]!.label;
    bestDomainDelta = candidates[0]!.delta;
  }

  return {
    totalRuns: chronological.length,
    latestScore: latest.overallScore,
    firstScore: first.overallScore,
    scoreDelta:
      chronological.length >= 2
        ? latest.overallScore - first.overallScore
        : null,
    avgScore: Math.round(totalSum / chronological.length),
    bestScore,
    recent3Avg,
    bestDomainLabel,
    bestDomainDelta,
    points,
  };
}
