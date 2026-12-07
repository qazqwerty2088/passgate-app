import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import type {
  AcademicRecords,
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
  InterviewTone,
  InterviewerId,
  PreselectedSchool,
  PreviousTurnContext,
  QuestionDifficulty,
  SchoolBriefing,
  VerifySchoolResult,
} from "../src/lib/passgate/types.ts";
import { formatAcademicRecordsForPrompt } from "../src/lib/passgate/academicRecords.ts";
import {
  buildLocalSchoolBriefing,
  deriveShortLocation,
  findKnownSchool,
  searchSchoolDirectory,
  type SchoolRegion,
} from "../src/lib/passgate/schoolKnowledge.ts";
import { analyzeTextQuality } from "../src/lib/passgate/textQuality.ts";
import { sanitizeTextForInterviewerRef } from "../src/lib/passgate/koreanSpell.ts";
import {
  searchNationwideSchools,
  verifyNationwideSchool,
} from "./schoolLookup.ts";

let cachedClient: GoogleGenAI | null = null;
let cachedKey = "";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env["GEMINI_API_KEY"]?.trim());
}

function getServerAI(): GoogleGenAI | null {
  const apiKey = process.env["GEMINI_API_KEY"]?.trim() ?? "";
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedClient;
}

export class GeminiRouteError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function mapGeminiError(err: unknown): GeminiRouteError {
  if (err instanceof GeminiRouteError) return err;
  const anyErr = err as { status?: number; message?: string; code?: string };
  const status = typeof anyErr?.status === "number" ? anyErr.status : 502;
  const rawMessage =
    typeof anyErr?.message === "string"
      ? anyErr.message
      : "Gemini API request failed.";

  if (status === 400 || rawMessage.includes("API_KEY_INVALID")) {
    return new GeminiRouteError(
      400,
      "API_KEY_INVALID",
      "Invalid Gemini API key or request payload.",
    );
  }
  if (status === 403 || rawMessage.includes("PERMISSION_DENIED")) {
    return new GeminiRouteError(
      403,
      "PERMISSION_DENIED",
      "Gemini API permission denied. Please verify GEMINI_API_KEY.",
    );
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return new GeminiRouteError(
      429,
      "RESOURCE_EXHAUSTED",
      "Gemini API rate limit or quota exceeded. Please try again shortly.",
    );
  }
  if (status === 404 || rawMessage.includes("NOT_FOUND")) {
    return new GeminiRouteError(
      404,
      "NOT_FOUND",
      "Requested Gemini model was not found.",
    );
  }
  return new GeminiRouteError(502, "UPSTREAM_ERROR", "Gemini service error.");
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const mapped = mapGeminiError(err);
      const retryable = mapped.status === 429 || mapped.status >= 500;
      if (!retryable || attempt === maxAttempts - 1) {
        throw mapped;
      }
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw mapGeminiError(lastErr);
}

export function buildInterviewerSystemInstruction(
  interviewerId: InterviewerId = "warm_mentor",
  interviewTone: InterviewTone = "formal",
): string {
  const toneGuide =
    interviewTone === "conversational"
      ? `면접 어조(Conversational · 대화형 어조):
- 실제 교수나 선배 멘토와 마주 앉아 대화하듯 부드럽고 자연스러운 해요체('~인가요?', '~했나요?', '~말씀해 주실래요?')를 사용한다.
- 딱딱한 심문식 종결어미('~습니까?', '~바랍니다')는 피하고, 지원자의 앞선 답변이나 맥락을 자연스럽게 받아 연결하며 편안한 호흡으로 핵심을 묻는다.`
      : `면접 어조(Formal · 격식 있는 공식 면접 어조):
- 공식 입학 면접 평가장에 걸맞은 정중하고 격식 있는 합쇼체('~습니까?', '~입니까?', '~말씀해 주십시오')를 일관되게 유지한다.
- 불필요한 사담이나 가벼운 추임새 없이 단정하고 구조화된 공적 질문 어조로 평가의 엄정함을 지킨다.`;

  const baseRules = `말투 및 질문 설계 핵심 원칙:
- 질문은 절대 길거나 설명적이지 않게 작성한다. 실제 면접관처럼 1~2문장(35~85자 내외)으로 군더더기 없이 핵심만 툭 던지듯 묻는다.
- 서론, 친절한 부연 설명, 자기소개서 문장 길게 따라 읽기, "느낀 점이 무엇인가요?" 같은 단편적 질문은 금지한다.
- 지원자가 뻔한 모범 답안을 말하거나 활동 내용만 나열하면, 즉시 허점을 파고드는 짧은 꼬리 질문을 던진다.
- 한국어 구어체로만 질문한다.
${toneGuide}`;

  if (interviewerId === "warm_mentor") {
    return `너는 학생의 사고 과정과 진정성을 확인하는 실제 입학 면접관이다.
- 차분하고 정중한 어조를 유지하되, 질문은 길게 풀지 않고 핵심만 짧게 짚는다.
- 단순 회상이 아니라 '왜 그 방법을 선택했는지', '실제로 본인이 무엇을 바꿨는지' 확인한다.
${baseRules}`;
  }

  if (interviewerId === "strict_officer") {
    return `너는 학생부·자소서의 진위 여부, 논리적 타당성, 실제 기여도를 확인하는 입학사정관이다.
- 추상적인 미사여구나 활동 나열을 보면 즉시 멈추고 검증 근거·판단 기준을 짧게 캐묻는다.
- 칭찬 없이 정중하지만 빈틈없는 어조로 1~2문장 핵심만 던진다.
${baseRules}`;
  }

  return `너는 답변의 논리적 비약, 모순, 대안 간 한계를 파고드는 압박 면접관이다.
- 감정 없이 차갑고 정확하게 반론이나 반례를 1~2문장으로 툭 던져 논증력을 시험한다.
- 전제 오류나 검증되지 않은 주장을 절대 놓치지 않는다.
${baseRules}`;
}

function requireAI(): GoogleGenAI {
  const ai = getServerAI();
  if (!ai) {
    throw new GeminiRouteError(
      503,
      "NO_API_KEY",
      "GEMINI_API_KEY is not configured on the server.",
    );
  }
  return ai;
}

function formatSchoolBriefingBlock(
  targetSchool?: string,
  schoolBriefing?: SchoolBriefing | null,
): string {
  const cleanName =
    targetSchool?.trim() || schoolBriefing?.schoolName?.trim() || "";
  if (!cleanName) return "";
  if (!schoolBriefing) {
    return `\n\n[지원 학교 정보]: 지원자는 "${cleanName}"에 지원했다. 면접 중 학생이 이 학교에 대해 말한 설명이 사실과 부합하는지 점검하라.`;
  }
  const facts = schoolBriefing.keyFacts
    .slice(0, 6)
    .map((f, i) => `  ${i + 1}) ${f}`)
    .join("\n");
  const pitfalls = schoolBriefing.commonMisconceptions
    .slice(0, 5)
    .map((m, i) => `  ${i + 1}) ${m}`)
    .join("\n");
  const depts = schoolBriefing.departments?.length
    ? `\n- 주요 학과/계열·트랙: ${schoolBriefing.departments.slice(0, 6).join(", ")}`
    : "";
  const progs = schoolBriefing.signaturePrograms?.length
    ? `\n- 대표 교육 프로그램/제도: ${schoolBriefing.signaturePrograms.slice(0, 5).join(", ")}`
    : "";
  const philosophy = schoolBriefing.foundingPhilosophy
    ? `\n- 건학이념·교훈: ${schoolBriefing.foundingPhilosophy}`
    : "";
  const talent = schoolBriefing.talentProfile
    ? `\n- 학교 인재상: ${schoolBriefing.talentProfile}`
    : "";
  const curriculum = schoolBriefing.curriculumHighlights?.length
    ? `\n- 핵심 교육과정·학사제도:\n${schoolBriefing.curriculumHighlights
        .slice(0, 4)
        .map((c, i) => `  ${i + 1}) ${c}`)
        .join("\n")}`
    : "";
  const admissionFocus = schoolBriefing.admissionFocus?.length
    ? `\n- 입학 전형 핵심 평가 기준:\n${schoolBriefing.admissionFocus
        .slice(0, 4)
        .map((a, i) => `  ${i + 1}) ${a}`)
        .join("\n")}`
    : "";
  const trends = schoolBriefing.recentTrends?.length
    ? `\n- 최근 학교 주요 동향:\n${schoolBriefing.recentTrends
        .slice(0, 3)
        .map((t, i) => `  ${i + 1}) ${t}`)
        .join("\n")}`
    : "";
  const sampleQs = schoolBriefing.sampleSchoolQuestions?.length
    ? `\n- 학교 맞춤 검증 질문 포인트:\n${schoolBriefing.sampleSchoolQuestions
        .slice(0, 3)
        .map((q, i) => `  ${i + 1}) ${q}`)
        .join("\n")}`
    : "";
  return `\n\n[지원 학교 심층 브리핑 — 면접관은 아래 지식을 사전에 철저히 숙지한 상태다]
- 지원 학교명: ${schoolBriefing.schoolName}
- 학교 유형: ${schoolBriefing.category}
- 소재지: ${schoolBriefing.location}
- 개요: ${schoolBriefing.summary}${philosophy}${talent}${depts}${progs}${curriculum}${admissionFocus}${trends}${sampleQs}
- 검증된 주요 특징:
${facts || "  (학교 공식 교육과정 및 지원 동기 점검)"}
- 자주 틀리는 오해/혼동 포인트:
${pitfalls || "  (타 학교 정보 혼동 여부 점검)"}`;
}

const FICTIONAL_SCHOOL_PATTERN =
  /호그와트|보바통|덤스트랭|유에이|아무학교|가짜|테스트|없는학교|존재하지|마법학교|임시학교|샘플|일버모니|네버모어/;

const schoolSearchCache = new Map<string, PreselectedSchool[]>();

export async function serverSearchSchools(args: {
  query: string;
  level?: InterviewLevel | "all";
  region?: SchoolRegion;
  page?: number;
}): Promise<PreselectedSchool[]> {
  const cleanQ = args.query.trim().slice(0, 80);
  const levelFilter = args.level ?? "all";
  const regionFilter = args.region ?? "all";
  const page = Math.max(1, args.page ?? 1);

  if (cleanQ) {
    const qCheck = analyzeTextQuality(cleanQ);
    if (qCheck.isGibberish || FICTIONAL_SCHOOL_PATTERN.test(cleanQ)) {
      return [];
    }
  }

  const localHits: PreselectedSchool[] =
    page === 1
      ? searchSchoolDirectory(cleanQ, levelFilter, regionFilter)
          .slice(0, 20)
          .map((s) => ({
            canonical: s.canonical,
            level: s.level,
            category: s.category,
            location: s.location,
            shortLocation: s.shortLocation,
            summary: s.summary,
            ...(s.talentProfile ? { talentProfile: s.talentProfile } : {}),
            ...(s.departments ? { departments: s.departments } : {}),
            ...(s.signaturePrograms
              ? { signaturePrograms: s.signaturePrograms }
              : {}),
            keyFacts: s.keyFacts,
          }))
      : [];

  const nationwideHits = await searchNationwideSchools({
    query: cleanQ,
    level: levelFilter,
    region: regionFilter,
    page,
  });

  const mergedBase = new Map<string, PreselectedSchool>();
  for (const s of localHits) mergedBase.set(s.canonical, s);
  for (const s of nationwideHits) {
    if (!mergedBase.has(s.canonical)) mergedBase.set(s.canonical, s);
  }
  const baseResults = Array.from(mergedBase.values()).slice(0, 60);

  if (cleanQ.length < 2) {
    return baseResults;
  }

  const cacheKey = `${levelFilter}:${regionFilter}:${cleanQ.toLowerCase().replace(/\s+/g, "")}`;
  const cached = schoolSearchCache.get(cacheKey);
  if (cached) {
    const merged = new Map<string, PreselectedSchool>();
    for (const s of baseResults) merged.set(s.canonical, s);
    for (const s of cached) {
      if (!merged.has(s.canonical)) merged.set(s.canonical, s);
    }
    return Array.from(merged.values()).slice(0, 60);
  }

  // If NEIS + Gazetteer + Wikipedia already returned good hits, return immediately unless AI enrichment is cheap/needed
  const ai = getServerAI();
  if (!ai || baseResults.length >= 6) {
    return baseResults;
  }

  let searchSummary = "";
  try {
    const levelLabel =
      levelFilter === "high"
        ? "고등학교"
        : levelFilter === "univ"
          ? "대학교"
          : "고등학교 및 대학교";
    const searchResp = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `대한민국 교육부 인가 실제 ${levelLabel} 중에서 검색어 "${cleanQ}"에 해당하는 실존 학교(정식 명칭, 학교급, 설립·학교유형, 시/군/구 소재지, 주요 교육 특징·대표 학과/프로그램)를 최대 10곳 찾아 요약해줘. 존재하지 않는 학교는 제외해.`,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    searchSummary = (searchResp.text ?? "").trim().slice(0, 3600);
  } catch {
    // Fallback cleanly to model directory knowledge
  }

  try {
    const levelRule =
      levelFilter === "high"
        ? "고등학교(일반고·자사고·특목고·영재고·특성화고·마이스터고)만 포함한다."
        : levelFilter === "univ"
          ? "대학교(4년제 일반대·과기원·교대·산업대·전문대)만 포함한다."
          : "실존하는 고등학교와 대학교를 모두 포함한다.";
    const prompt = `대한민국에 실제로 존재하는 교육부 인가 학교 목록 중 검색어 "${cleanQ}"와 일치하거나 관련된 학교들을 JSON으로 반환하라.
규칙:
- ${levelRule}
- 검색어가 약칭(예: "경기고", "수원여고", "단대", "충남대")이거나 지역명/학교 일부여도 실제로 존재하는 정식 학교명(예: "경기고등학교", "수원여자고등학교", "단국대학교", "충남대학교")을 찾아 넣는다.
- 가상의 학교, 폐교, 존재하지 않는 이름이면 절대 꾸며내지 말고 빈 배열을 반환한다.
- 최대 10개까지만 반환하며, 각 학교의 소재지(location), 유형(category), 특징 요약(summary), 인재상(talentProfile), 주요 학과/계열(departments), 대표 프로그램(signaturePrograms), 핵심 포인트(keyFacts)를 사실에 근거해 구체적으로 작성한다.
${searchSummary ? `\n[웹 검색 확인 결과]:\n${searchSummary}` : ""}`;

    const resp = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              schools: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    canonical: { type: Type.STRING },
                    level: { type: Type.STRING },
                    category: { type: Type.STRING },
                    location: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    talentProfile: { type: Type.STRING },
                    departments: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    signaturePrograms: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    keyFacts: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: [
                    "canonical",
                    "level",
                    "category",
                    "location",
                    "summary",
                  ],
                },
              },
            },
            required: ["schools"],
          },
        },
      }),
    );

    const parsed = JSON.parse((resp.text ?? "").trim()) as {
      schools?: Array<{
        canonical?: string;
        level?: string;
        category?: string;
        location?: string;
        summary?: string;
        talentProfile?: string;
        departments?: string[];
        signaturePrograms?: string[];
        keyFacts?: string[];
      }>;
    };

    const remoteList: PreselectedSchool[] = (parsed.schools ?? [])
      .filter(
        (s) =>
          typeof s.canonical === "string" &&
          s.canonical.trim().length >= 2 &&
          !FICTIONAL_SCHOOL_PATTERN.test(s.canonical),
      )
      .slice(0, 12)
      .map((s) => {
        const canon = s.canonical!.trim().slice(0, 80);
        const loc =
          typeof s.location === "string" &&
          s.location.trim() &&
          s.location.trim() !== "알 수 없음"
            ? s.location.trim().slice(0, 100)
            : "대한민국";
        const resolvedLevel: InterviewLevel =
          s.level === "high" ||
          /고$|고등학교|외고|과학고|영재고|자사고|마이스터고/.test(canon)
            ? "high"
            : "univ";
        return {
          canonical: canon,
          level: resolvedLevel,
          category:
            s.category?.trim().slice(0, 60) ||
            (resolvedLevel === "high" ? "고등학교" : "대학교"),
          location: loc,
          shortLocation: deriveShortLocation(loc),
          summary:
            s.summary?.trim().slice(0, 260) ||
            `${canon}(${deriveShortLocation(loc)})의 교육과정과 학교 특성을 확인합니다.`,
          ...(s.talentProfile?.trim()
            ? { talentProfile: s.talentProfile.trim().slice(0, 180) }
            : {}),
          ...(Array.isArray(s.departments) && s.departments.length > 0
            ? {
                departments: s.departments
                  .filter(
                    (d): d is string =>
                      typeof d === "string" && d.trim().length > 0,
                  )
                  .slice(0, 6),
              }
            : {}),
          ...(Array.isArray(s.signaturePrograms) &&
          s.signaturePrograms.length > 0
            ? {
                signaturePrograms: s.signaturePrograms
                  .filter(
                    (p): p is string =>
                      typeof p === "string" && p.trim().length > 0,
                  )
                  .slice(0, 5),
              }
            : {}),
          ...(Array.isArray(s.keyFacts) && s.keyFacts.length > 0
            ? {
                keyFacts: s.keyFacts
                  .filter(
                    (k): k is string =>
                      typeof k === "string" && k.trim().length > 0,
                  )
                  .slice(0, 4),
              }
            : {}),
        };
      });

    schoolSearchCache.set(cacheKey, remoteList);

    const merged = new Map<string, PreselectedSchool>();
    for (const s of baseResults) merged.set(s.canonical, s);
    for (const s of remoteList) {
      if (!merged.has(s.canonical)) merged.set(s.canonical, s);
    }
    return Array.from(merged.values()).slice(0, 60);
  } catch {
    return baseResults;
  }
}

export async function serverVerifySchool(args: {
  schoolName: string;
  level?: InterviewLevel;
}): Promise<VerifySchoolResult> {
  const cleanName = args.schoolName.trim().slice(0, 80);
  if (cleanName.length < 2) {
    return {
      exists: false,
      canonical: "",
      level: args.level ?? "univ",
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
      reason: "공식 입시 학교 디렉토리에서 확인된 실존 학교입니다.",
    };
  }

  // Unique prefix/alias match in built-in catalog when unambiguous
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
      reason: "공식 입시 학교 디렉토리에서 확인된 실존 학교입니다.",
    };
  }

  const qCheck = analyzeTextQuality(cleanName);
  if (qCheck.isGibberish || FICTIONAL_SCHOOL_PATTERN.test(cleanName)) {
    return {
      exists: false,
      canonical: "",
      level: args.level ?? "univ",
      category: "",
      location: "",
      shortLocation: "",
      reason:
        "실제로 존재하는 대한민국 고등학교·대학교가 아닙니다. 공식 학교명을 검색해 주세요.",
    };
  }

  const nationwideVerified = await verifyNationwideSchool({
    schoolName: cleanName,
    ...(args.level ? { level: args.level } : {}),
  });
  if (nationwideVerified?.exists) {
    return nationwideVerified;
  }

  const ai = getServerAI();
  if (!ai) {
    return {
      exists: false,
      canonical: "",
      level: args.level ?? "univ",
      category: "",
      location: "",
      shortLocation: "",
      reason:
        "교육부 NEIS 및 전국 대학 DB에서 일치하는 실존 학교를 찾지 못했습니다. 정확한 교명(예: ○○고등학교, ○○대학교)을 입력해 주세요.",
    };
  }

  let searchSummary = "";
  try {
    const searchResp = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `대한민국 교육부 인가 실제 고등학교 및 대학교 중에 "${cleanName}"(줄임말 포함)이라는 실존 학교가 있는지 검색해줘. 존재한다면 정식 학교명, 고등학교/대학교 구분, 설립유형(공립/사립/국립/특목고/자사고 등), 소재지(시/도 시/군/구)를 확인해주고, 존재하지 않는 가상의 이름·오타·일반 단어라면 존재하지 않는다고 답해줘.`,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    searchSummary = (searchResp.text ?? "").trim().slice(0, 2600);
  } catch {
    // proceed to verification check
  }

  try {
    const hintText =
      args.level === "high"
        ? "참고: 검색창에서 고등학교를 우선 찾고 있으나 실제 학교급을 우선 판별하라."
        : args.level === "univ"
          ? "참고: 검색창에서 대학교를 우선 찾고 있으나 입력이 고등학교명일 경우에도 고등학교로 정확히 인정하라."
          : "고등학교와 대학교 구분 없이 실제 존재 여부를 판별하라.";

    const verifyPrompt = `아래 입력이 대한민국 교육부 인가 실제 고등학교 또는 대학교(줄임말·약칭 포함)인지 정확히 판별하라.
입력 학교명: "${cleanName}"
${hintText}
${searchSummary ? `\n[웹 검색 확인 결과]:\n${searchSummary}` : ""}

판별 규칙:
- 대한민국에 실제로 존재하는 고등학교(일반고·특목고·자사고·특성화고·영재학교·마이스터고) 또는 대학교(일반대·과기원·교대·전문대·특수목적대)라면 반드시 exists: true로 반환한다.
- 입력이 약칭이어도 실존 학교가 명확하면(예: "경기고"->"경기고등학교", "단대"->"단국대학교", "중대"->"중앙대학교", "수원여고"->"수원여자고등학교") officialName에 정식 학교명을 적고 exists: true로 반환한다.
- 동명의 고등학교/대학교가 있을 때만 학교명 끝말(고/대) 또는 참고 학교급을 우선 적용하라.
- 가상의 학교, 소설/웹툰/게임 속 학교, 장난성 이름, 일반 단어는 반드시 exists: false로 반환한다.
- exists가 true이면 officialName(정식 명칭), level("high" 또는 "univ"), category(예: "공립 일반고등학교", "사립 종합대학교"), location(시/도 시/군/구)을 채운다.`;

    const resp = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: verifyPrompt,
        config: {
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              exists: { type: Type.BOOLEAN },
              officialName: { type: Type.STRING },
              level: { type: Type.STRING },
              category: { type: Type.STRING },
              location: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: [
              "exists",
              "officialName",
              "level",
              "category",
              "location",
              "reason",
            ],
          },
        },
      }),
    );

    const parsed = JSON.parse((resp.text ?? "").trim()) as {
      exists?: boolean;
      officialName?: string;
      level?: string;
      category?: string;
      location?: string;
      reason?: string;
    };

    const official = (parsed.officialName ?? "").trim();
    const rawLoc = (parsed.location ?? "").trim();
    const loc =
      rawLoc && rawLoc !== "알 수 없음" && rawLoc !== "확인 불가"
        ? rawLoc
        : "대한민국 (교육부 인가 정규학교)";

    if (
      !parsed.exists ||
      !official ||
      FICTIONAL_SCHOOL_PATTERN.test(official)
    ) {
      return {
        exists: false,
        canonical: "",
        level: args.level ?? "univ",
        category: "",
        location: "",
        shortLocation: "",
        reason:
          parsed.reason?.trim() ||
          `"${cleanName}"은(는) 실제로 존재하는 정규 고등학교·대학교로 확인되지 않았습니다.`,
      };
    }

    const resolvedLevel: InterviewLevel =
      parsed.level === "high" ||
      /고$|고등학교|외고|과학고|영재고|자사고|마이스터고/.test(official)
        ? "high"
        : "univ";

    return {
      exists: true,
      canonical: official.slice(0, 80),
      level: resolvedLevel,
      category:
        parsed.category?.trim().slice(0, 60) ||
        (resolvedLevel === "high" ? "고등학교" : "대학교"),
      location: loc.slice(0, 100),
      shortLocation: deriveShortLocation(loc),
      reason:
        parsed.reason?.trim().slice(0, 160) ||
        "실제 존재하는 정규 학교로 확인되었습니다.",
    };
  } catch {
    return {
      exists: false,
      canonical: "",
      level: args.level ?? "univ",
      category: "",
      location: "",
      shortLocation: "",
      reason:
        "학교 실존 여부를 확인하지 못했습니다. 공식 학교 목록에서 선택하거나 잠시 후 다시 시도해 주세요.",
    };
  }
}

export async function serverPrepareSchoolBriefing(args: {
  schoolName: string;
  level: InterviewLevel;
  location?: string;
}): Promise<SchoolBriefing> {
  const cleanName = args.schoolName.trim().slice(0, 120);
  const customLocation = args.location?.trim().slice(0, 120) || "";
  const localFallback = buildLocalSchoolBriefing(
    cleanName,
    args.level,
    customLocation || undefined,
  ) ?? {
    schoolName: cleanName,
    category: args.level === "high" ? "고등학교" : "대학교",
    location: customLocation || "대한민국",
    summary: `${cleanName}의 교육목표와 특성화 교육과정에 대한 기본 정보입니다.`,
    keyFacts: [`${cleanName} 지원 동기 및 교육과정 연계성을 검증합니다.`],
    commonMisconceptions: ["다른 학교와 교훈·위치·특색 제도를 혼동하는 오류"],
    source: "local" as const,
  };

  const ai = getServerAI();
  if (!ai) {
    return localFallback;
  }

  let searchContext = "";
  const locationHint = customLocation ? ` (소재지: ${customLocation})` : "";
  try {
    const searchResp = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `대한민국 "${cleanName}"${locationHint} (${args.level === "high" ? "고등학교" : "대학교"})의 입학 면접 준비를 위해 아래 6가지를 빠짐없이 심층 조사해 정리해줘:
1. 정확한 소재지(시/구), 설립·학교 유형(국립/사립/자사고/특목고/일반고 등)
2. 공식 교훈·건학이념과 학교 인재상
3. 실제 교육과정 특징, 특화 학사제도·대표 프로그램(예: R&E, RC, 무학과, 중점과정, 동아리, 고교학점제/다전공 등) 및 주요 학과·계열
4. 입학전형(학생부종합·면접·자기주도학습전형 등)에서 평가위원이 중점 확인하는 면접 평가 기준
5. 최근 학교 주요 변화·특성화 사업·신설 트랙 또는 진로/연구 동향
6. 지원자들이 실제 면접에서 자주 범하는 사실 오류·타 학교와의 혼동 포인트 및 자주 출제되는 학교 특화 질문 포인트`,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    if (searchResp.text?.trim()) {
      searchContext = `\n[검색 참고 정보]:\n${searchResp.text.trim().slice(0, 4200)}`;
    }
  } catch {
    // Grounded search is optional; fall back to model knowledge cleanly
  }

  try {
    const prompt = `면접관이 "${cleanName}"${locationHint} (${args.level === "high" ? "고등학교 입학" : "대학교 입학"}) 면접 시작 전에 철저히 숙지해야 할 심층 학교 브리핑을 JSON으로 작성하라.
규칙:
- 확실히 검증된 사실만 구체적이고 깊이 있게 적는다. 모르는 세부 사항은 지어내지 말라.
- foundingPhilosophy: 공식 건학이념·교훈 및 교육철학 요약 (1~2문장)
- talentProfile: 학교 인재상 및 추구 역량 (1~2문장)
- curriculumHighlights: 실제 교육과정·학사제도·탐구 트랙의 구체적 특징 3~4개
- admissionFocus: 입학 면접 평가위원이 실제로 검증하는 핵심 평가 기준 3~4개
- recentTrends: 최근 학교의 주요 학업·연구·진로·특성화 변화 동향 2~3개
- sampleSchoolQuestions: 이 학교 지원자에게 실제로 던질 만한 심층 학교 맞춤 면접 질문 2~3개
- keyFacts: 소재지, 교훈, 제도 등 검증된 핵심 팩트 3~5개
- commonMisconceptions: 타 학교와 자주 혼동하거나 지원자가 틀리기 쉬운 오해 2~4개
${localFallback.source === "local" ? `[참고 기본 데이터]: 소재지=${localFallback.location}, 유형=${localFallback.category}, 개요=${localFallback.summary}` : ""}${searchContext}`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              location: { type: Type.STRING },
              summary: { type: Type.STRING },
              foundingPhilosophy: { type: Type.STRING },
              talentProfile: { type: Type.STRING },
              departments: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              signaturePrograms: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              curriculumHighlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              admissionFocus: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recentTrends: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              sampleSchoolQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              keyFacts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              commonMisconceptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              "category",
              "location",
              "summary",
              "foundingPhilosophy",
              "talentProfile",
              "departments",
              "signaturePrograms",
              "curriculumHighlights",
              "admissionFocus",
              "recentTrends",
              "sampleSchoolQuestions",
              "keyFacts",
              "commonMisconceptions",
            ],
          },
        },
      }),
    );

    const raw = (response.text ?? "").trim();
    if (!raw) return localFallback;
    const parsed = JSON.parse(raw) as Partial<SchoolBriefing>;
    const cleanArr = (arr: unknown, max: number, limit = 240): string[] =>
      Array.isArray(arr)
        ? arr
            .filter(
              (x): x is string => typeof x === "string" && x.trim().length > 0,
            )
            .slice(0, max)
            .map((x) => x.trim().slice(0, limit))
        : [];

    const keyFacts = cleanArr(parsed.keyFacts, 6);
    const commonMisconceptions = cleanArr(parsed.commonMisconceptions, 5);
    const departments = cleanArr(parsed.departments, 6, 80);
    const signaturePrograms = cleanArr(parsed.signaturePrograms, 5, 120);
    const curriculumHighlights = cleanArr(parsed.curriculumHighlights, 4);
    const admissionFocus = cleanArr(parsed.admissionFocus, 4);
    const recentTrends = cleanArr(parsed.recentTrends, 3);
    const sampleSchoolQuestions = cleanArr(parsed.sampleSchoolQuestions, 3);

    const foundingPhilosophy =
      typeof parsed.foundingPhilosophy === "string" &&
      parsed.foundingPhilosophy.trim()
        ? parsed.foundingPhilosophy.trim().slice(0, 220)
        : localFallback.foundingPhilosophy;

    const talentProfile =
      typeof parsed.talentProfile === "string" && parsed.talentProfile.trim()
        ? parsed.talentProfile.trim().slice(0, 220)
        : localFallback.talentProfile;

    return {
      schoolName: cleanName,
      category:
        typeof parsed.category === "string" && parsed.category.trim()
          ? parsed.category.trim().slice(0, 80)
          : localFallback.category,
      location:
        typeof parsed.location === "string" && parsed.location.trim()
          ? parsed.location.trim().slice(0, 100)
          : localFallback.location,
      summary:
        typeof parsed.summary === "string" && parsed.summary.trim()
          ? parsed.summary.trim().slice(0, 320)
          : localFallback.summary,
      ...(foundingPhilosophy ? { foundingPhilosophy } : {}),
      ...(talentProfile ? { talentProfile } : {}),
      ...(departments.length > 0
        ? { departments }
        : localFallback.departments
          ? { departments: localFallback.departments }
          : {}),
      ...(signaturePrograms.length > 0
        ? { signaturePrograms }
        : localFallback.signaturePrograms
          ? { signaturePrograms: localFallback.signaturePrograms }
          : {}),
      ...(curriculumHighlights.length > 0
        ? { curriculumHighlights }
        : localFallback.curriculumHighlights
          ? { curriculumHighlights: localFallback.curriculumHighlights }
          : {}),
      ...(admissionFocus.length > 0
        ? { admissionFocus }
        : localFallback.admissionFocus
          ? { admissionFocus: localFallback.admissionFocus }
          : {}),
      ...(recentTrends.length > 0
        ? { recentTrends }
        : localFallback.recentTrends
          ? { recentTrends: localFallback.recentTrends }
          : {}),
      ...(sampleSchoolQuestions.length > 0
        ? { sampleSchoolQuestions }
        : localFallback.sampleSchoolQuestions
          ? { sampleSchoolQuestions: localFallback.sampleSchoolQuestions }
          : {}),
      keyFacts: keyFacts.length > 0 ? keyFacts : localFallback.keyFacts,
      commonMisconceptions:
        commonMisconceptions.length > 0
          ? commonMisconceptions
          : localFallback.commonMisconceptions,
      source: "ai",
    };
  } catch {
    return localFallback;
  }
}

export async function serverGenerateQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
  excludeQuestions: string[] = [],
  interviewerId: InterviewerId = "warm_mentor",
  previousTurns: PreviousTurnContext[] = [],
  targetSchool?: string,
  schoolBriefing?: SchoolBriefing | null,
  academicRecords?: AcademicRecords | null,
  interviewTone: InterviewTone = "formal",
): Promise<InterviewQuestion[]> {
  const ai = requireAI();
  const stage = level === "high" ? "고등학교 입학" : "대학교 입학";
  const recordsBlock = formatAcademicRecordsForPrompt(academicRecords);
  const combinedDocument = [
    recordsBlock,
    resume.trim() ? `[자기소개서 · 지원동기]\n${resume.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const excludeBlock =
    excludeQuestions.length > 0
      ? `\n- 아래 이미 출제된 질문들과 겹치지 않는 새로운 각도의 질문을 만들어라:\n${excludeQuestions
          .slice(-15)
          .map((q, i) => `  ${i + 1}) ${q}`)
          .join("\n")}`
      : "";
  const previousAnswersBlock =
    previousTurns.length > 0
      ? `\n\n[학생의 이전 질문·답변 기록 — 자소서·생기부뿐만 아니라 아래 학생 답변의 내용·주장·허점을 바탕으로 다음 질문을 연결해 생성하라]:\n${previousTurns
          .slice(-5)
          .map((t, i) => `  ${i + 1}) Q: ${t.question}\n     A: ${t.answer}`)
          .join("\n")}`
      : "";

  const personaGuide =
    interviewerId === "warm_mentor"
      ? "따뜻하고 격려하는 기본·탐색 질문 중심으로 구성하되 자소서·학생부 핵심 경험을 확인하라."
      : interviewerId === "strict_officer"
        ? "생기부·학업성취도·자소서 기재 내용의 진위, 본인 실제 역할, 수치·과정 근거를 따지는 깐깐한 질문 중심으로 구성하라."
        : "답변의 논리적 허점, 반례, 모순, 한계를 집요하게 파고드는 고난도 압박 질문 비중을 높여라.";

  const schoolBlock = formatSchoolBriefingBlock(targetSchool, schoolBriefing);
  const schoolPromptNote = targetSchool?.trim()
    ? `\n- 지원 학교("${targetSchool.trim()}")의 [지원 학교 심층 브리핑]에 담긴 건학이념·인재상·특색 교육과정·전형 평가 기준·최근 동향을 직접 인용하여, 단순 지원 동기가 아니라 "이 학교의 특정 프로그램/교육과정에서 본인의 탐구를 어떻게 발전시킬지"와 "타 학교와 구별되는 필연성"을 묻는 고밀도 학교 연계 질문 1~2개를 반드시 포함하라.`
    : "";

  const qualityInput = [resume.trim(), recordsBlock].filter(Boolean).join("\n");
  const resumeQuality =
    qualityInput.length >= 10
      ? analyzeTextQuality(qualityInput)
      : { isGibberish: false, reason: "" };
  const gibberishResumeWarning = resumeQuality.isGibberish
    ? `\n- [중요 경고]: 아래 제출된 지원 서류에 무의미한 글자 연타/비정상 문자가 포함되어 있다(${resumeQuality.reason}). 절대 그 의미 없는 단어나 자모를 그대로 인용하지 말고, "서류 문장이 깨져 있거나 비정상적으로 보인다"고 짚으면서 실제 학업·활동·지원 동기를 구두로 직접 증명하게 하는 날카로운 질문을 포함하라.`
    : "";

  const hasGrades = combinedDocument.includes("[지원자 학업 성취도]");
  const hasRecord = combinedDocument.includes("[학교생활기록부");
  const documentGuidance = [
    hasGrades
      ? "\n- 지원자가 자율 제출한 [지원자 학업 성취도] 표의 실제 과목명·학기·성적(등급/성취도)·특이사항 메모를 구체적으로 인용해, 진로 관심 분야와 교과 성취도 간의 연결성(또는 성적 추이·비고에 적힌 탐구 학습 방법)을 묻는 질문을 1개 이상 반드시 포함하라."
      : "",
    hasRecord
      ? "\n- 제출된 [학교생활기록부] 세부능력 및 특기사항(세특)·창의적 체험활동·독서/행특 내용 중 구체적 과목·활동명과 탐구 과정을 짚어 본인의 주도적 역할과 검증 근거를 교차 질문하라."
      : "",
  ].join("");

  const stageFocusGuide =
    level === "high"
      ? `[고등학교 입시 평가 초점 — 반드시 준수]:
- **자기주도학습 과정**: 스스로 계획을 세워 막힌 부분을 파고들고 보완한 실제 학습 과정
- **인성**: 공동체·협업·갈등 조정에서의 태도와 배려
- **지원 동기의 진정성**: ${targetSchool?.trim() ? `${targetSchool.trim()}에 지원한 진짜 이유와 교육과정 이해도` : "이 학교에 꼭 와야 하는 진짜 이유"}`
      : `[대학교 입시 평가 초점 — 반드시 준수]:
- **전공(진로) 적합성**: 지원 학과·계열에 대한 준비도와 관심의 일관성
- **학업 역량**: 제출된 교과 성취도와 세부능력 및 특기사항 속 지적 깊이
- **탐구 과정의 논리성과 깊이**: 왜 그 변수·방법을 택했고 결과를 어떻게 검증했는지 날카롭게 검증`;

  const toneNote =
    interviewTone === "conversational"
      ? "대화형(Conversational) — 부드럽고 자연스러운 해요체('~인가요?', '~했나요?')로 실제 대화를 이어가듯 질문하라."
      : "격식체(Formal) — 정중하고 엄격한 합쇼체('~습니까?', '~해 주십시오')로 공식 면접장 어조를 유지하라.";

  const prompt = `아래 지원 서류(학업성취도·학교생활기록부·자기소개서 및 이전 답변 기록)를 바탕으로 실제 ${stage} 면접 질문 ${count}개를 설계하라.

[면접관 성향]: ${personaGuide}
[면접 어조]: ${toneNote}

${stageFocusGuide}

[질문 길이 및 스타일 절대 규칙]:
1. **반드시 1~2문장(35~85자 내외)**으로 짧고 간결하게 작성하라. 길고 설명적인 문장이나 배경 낭독은 절대 금지한다.
2. 실제 면접관처럼 핵심만 툭 던지듯 질문하라. (${interviewTone === "conversational" ? '예: "물리 세특에서 그 실험 방식을 고른 이유가 뭐였나요?", "팀원과 의견이 부딪혔을 때 어떤 기준으로 조율하셨나요?"' : '예: "물리 세특에서 그 실험 방식을 택한 이유가 뭡니까?", "팀원과 의견이 부딪혔을 때 본인이 양보한 기준이 뭡니까?"'})
3. "간략히 자기소개 해보세요", "무슨 활동을 했나요?", "느낀 점이 무엇인가요?" 같은 뻔한 질문은 금지한다.
4. 순서: warmup(지원 동기·핵심 경험 확인) → core(학업·탐구·생기부/성취도·학교 연계 검증) → pressure(한계·반론 직면).
5. 오탈자/비정상 문자열을 그대로 인용하지 말고 올바른 한국어로만 작성하라.
6. **[선택 기법 — 과하지 않게 낮은 비중으로만 반영]**:
   - 서류나 답변에서 이유·방법이 생략된 문장("무언가를 했다"만 적혀 있고 배경이 빈 문장)이 보이면, **전체 문항 중 최대 1문항 정도만** 그 부분을 짚어 "왜 그렇게 했는지" 또는 "구체적으로 어떻게 처리했는지"를 짧게 묻는다.
   - 인성·공동체 태도를 확인할 때는 **전체 문항 중 최대 1문항 정도만** 짧은 상황 예시(예: "${interviewTone === "conversational" ? "조별 과제에서 팀원 한 명이 끝내 역할을 미룬다면, 어떻게 대처하실 건가요?" : "조별 과제에서 팀원 한 명이 끝내 역할을 미룬다면, 본인이라면 어떻게 행동하겠습니까?"}")를 던져 판단 기준을 본다. 너무 많은 문항이 이 두 패턴으로 채워지지 않게 조절하라.${documentGuidance}${schoolPromptNote}${gibberishResumeWarning}${excludeBlock}${previousAnswersBlock}${schoolBlock}

지원자 제출 서류:
"""
${combinedDocument.slice(0, 14000)}
"""`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: buildInterviewerSystemInstruction(
          interviewerId,
          interviewTone,
        ),
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  difficulty: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
                required: ["id", "difficulty", "text"],
              },
            },
          },
          required: ["questions"],
        },
      },
    }),
  );

  const raw = (response.text ?? "").trim();
  if (!raw) {
    throw new GeminiRouteError(
      502,
      "EMPTY_RESPONSE",
      "Empty response from Gemini.",
    );
  }
  const parsed = JSON.parse(raw) as { questions?: unknown };
  const qs = Array.isArray(parsed.questions) ? parsed.questions : [];
  return qs
    .filter(
      (q): q is { id?: unknown; difficulty?: unknown; text: string } =>
        !!q && typeof (q as { text?: unknown }).text === "string",
    )
    .slice(0, count)
    .map((q, i) => ({
      id: `q${i + 1}`,
      difficulty: (q.difficulty === "warmup" || q.difficulty === "pressure"
        ? q.difficulty
        : "core") as QuestionDifficulty,
      text: q.text.trim().slice(0, 220),
    }));
}

export async function serverInterruptCheck(args: {
  level: InterviewLevel;
  question: string;
  difficulty: string;
  partialAnswer: string;
  resume: string;
  interviewerId?: InterviewerId;
  interviewTone?: InterviewTone;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  academicRecords?: AcademicRecords | null;
}): Promise<{
  shouldInterrupt: boolean;
  cutLine: string;
  followUpQuestion: string;
}> {
  const interviewTone: InterviewTone = args.interviewTone ?? "formal";
  const partialQuality = analyzeTextQuality(args.partialAnswer);
  if (args.partialAnswer.trim().length >= 8 && partialQuality.isGibberish) {
    return {
      shouldInterrupt: true,
      cutLine:
        interviewTone === "conversational"
          ? "잠깐만요, 지금 말씀이 문장으로 잘 안 들려요."
          : "잠깐만요. 지금 말씀이 정상적인 문장으로 들리지 않습니다.",
      followUpQuestion:
        interviewTone === "conversational"
          ? "의미를 알기 어려운 표현이 섞였는데, 한국어 문장으로 핵심만 다시 말해 줄 수 있나요?"
          : "의미를 알 수 없는 글자나 발음이 섞였습니다. 정확한 한국어 문장으로 핵심만 다시 말씀해 주세요.",
    };
  }

  const ai = requireAI();
  const stage = args.level === "high" ? "고등학교 입학" : "대학교 입학";
  const interviewerId = args.interviewerId ?? "warm_mentor";
  const cleanPartial =
    sanitizeTextForInterviewerRef(args.partialAnswer) || args.partialAnswer;
  const recordsBlock = formatAcademicRecordsForPrompt(args.academicRecords);
  const schoolBlock = formatSchoolBriefingBlock(
    args.targetSchool,
    args.schoolBriefing,
  );
  const schoolInterruptRule = args.targetSchool?.trim()
    ? `\n  4) 지원 학교("${args.targetSchool.trim()}")의 위치, 학교 유형, 교훈, 대표 교육과정/학과, 특징에 대해 **명백히 틀린 설명**을 하거나 다른 학교와 혼동하는 팩트 오류를 말할 때 (단, 확실히 틀린 사실일 때만 끊고 애매하면 넘어간다)`
    : "";

  const stageFocus =
    args.level === "high"
      ? "고등학교 입시(자기주도학습 과정, 인성, 지원 동기의 진정성)"
      : "대학교 입시(전공 적합성, 학업 역량, 탐구 과정의 논리성과 깊이)";

  const prompt = `학생이 ${stage} 면접 질문에 실시간으로 답변하는 중이다.
평가 초점: ${stageFocus}.
면접 어조: ${interviewTone === "conversational" ? "대화형(부드러운 해요체)" : "격식체(정중한 합쇼체)"}.
면접관으로서 **지금 말을 끊고(인터럽트) 허점을 파고들어야 할 결정적 순간**인지 판단하라.

주의:
- 인터럽트는 면접 전체에서 가장 결정적인 순간(0~2회)에만 쓴다.
- 구체적 근거와 인과관계를 말하며 잘 답하는 중이면 shouldInterrupt: false.
- 오탈자·맞춤법 오류 단어를 그대로 따옴표로 인용하지 말라.
- 다음 중 하나가 분명히 드러나면 즉시 shouldInterrupt: true를 반환하라:
  1) 뻔한 모범 답안("열심히 하겠다", "소통이 중요하다", "많이 성장했다" 등 추상적 미사여구 나열)을 이어갈 때
  2) 활동 내용만 줄줄이 나열하고("A도 하고 B도 했고 C동아리도 했습니다") 정작 왜 했는지·무엇을 검증했는지가 빠졌을 때
  3) 서류와 모순되거나 동문서답할 때${schoolInterruptRule}
- shouldInterrupt가 true이면:
  - cutLine: 말을 끊는 짧고 단호한 한 마디 (20자 이내)
  - followUpQuestion: 허점을 정면으로 찌르는 짧은 꼬리 질문 1~2문장 (65자 이내, 설명 없이 핵심만 툭 던지듯)

[현재 질문 (${args.difficulty})]: ${args.question}
[학생의 현재까지 답변]: ${cleanPartial}
${recordsBlock ? `[학업 성취도 및 학교생활기록부]:\n${recordsBlock.slice(0, 3500)}\n` : ""}[자기소개서 발췌]: ${args.resume.slice(0, 2500)}${schoolBlock}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: buildInterviewerSystemInstruction(
          interviewerId,
          interviewTone,
        ),
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            shouldInterrupt: { type: Type.BOOLEAN },
            cutLine: { type: Type.STRING },
            followUpQuestion: { type: Type.STRING },
          },
          required: ["shouldInterrupt", "cutLine", "followUpQuestion"],
        },
      },
    }),
  );

  const raw = (response.text ?? "").trim();
  if (!raw) {
    throw new GeminiRouteError(
      502,
      "EMPTY_RESPONSE",
      "Empty response from Gemini.",
    );
  }
  const r = JSON.parse(raw) as {
    shouldInterrupt?: unknown;
    cutLine?: unknown;
    followUpQuestion?: unknown;
  };
  const should =
    Boolean(r.shouldInterrupt) &&
    typeof r.followUpQuestion === "string" &&
    r.followUpQuestion.trim().length > 5;
  return {
    shouldInterrupt: should,
    cutLine:
      typeof r.cutLine === "string" && r.cutLine.trim()
        ? r.cutLine.trim().slice(0, 80)
        : "잠깐만요, 거기까지 듣겠습니다.",
    followUpQuestion:
      typeof r.followUpQuestion === "string"
        ? r.followUpQuestion.trim().slice(0, 180)
        : "",
  };
}

export async function serverFollowUp(args: {
  level: InterviewLevel;
  question: string;
  difficulty: string;
  answer: string;
  resume: string;
  interviewerId?: InterviewerId;
  interviewTone?: InterviewTone;
  previousTurns?: PreviousTurnContext[];
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  academicRecords?: AcademicRecords | null;
}): Promise<{ shouldFollowUp: boolean; reason: string; text: string }> {
  const interviewTone: InterviewTone = args.interviewTone ?? "formal";
  const answerQuality = analyzeTextQuality(args.answer);
  if (answerQuality.isGibberish) {
    return {
      shouldFollowUp: true,
      reason: "gibberish",
      text:
        interviewTone === "conversational"
          ? "지금 답변은 문장이 잘 안 잡히는데, 핵심 결론만 다시 말해 줄 수 있나요?"
          : "지금 답변은 문장이 성립하지 않습니다. 핵심 결론만 다시 말씀해 보시겠습니까?",
    };
  }

  const ai = requireAI();
  const stage = args.level === "high" ? "고등학교 입학" : "대학교 입학";
  const interviewerId = args.interviewerId ?? "warm_mentor";
  const cleanAnswer = sanitizeTextForInterviewerRef(args.answer) || args.answer;
  const recordsBlock = formatAcademicRecordsForPrompt(args.academicRecords);
  const prevHistory =
    args.previousTurns && args.previousTurns.length > 0
      ? `\n[이전 질문/답변 흐름]:\n${args.previousTurns
          .slice(-4)
          .map((t, i) => `  ${i + 1}) Q: ${t.question} / A: ${t.answer}`)
          .join("\n")}`
      : "";
  const schoolBlock = formatSchoolBriefingBlock(
    args.targetSchool,
    args.schoolBriefing,
  );
  const schoolCheckRule = args.targetSchool?.trim()
    ? `\n0. **지원 학교 정보 사실 검증 (fact_check)**: 학생 답변에 지원 학교("${args.targetSchool.trim()}")의 위치·유형·교훈·학과/교육과정에 관한 명백한 팩트 오류가 있으면 즉시 shouldFollowUp: true, reason: "fact_check"로 짧게 정정 질문하라.`
    : "";

  const stageFocus =
    args.level === "high"
      ? "고등학교 입시: 자기주도학습 과정, 인성, 지원 동기의 진정성"
      : "대학교 입시: 전공(진로) 적합성, 학업 역량, 탐구 과정의 논리성과 깊이";

  const prompt = `학생이 ${stage} 면접 질문에 답변을 마쳤다.
평가 초점: ${stageFocus}.
면접 어조: ${interviewTone === "conversational" ? "대화형(부드러운 해요체)" : "격식체(정중한 합쇼체)"}.

절대 규칙:
- 꼬리 질문은 **무조건 1~2문장(30~80자 내외)**으로 길지 않고 직설적이게, 실제 면접관이 허점을 콕 집어 툭 던지듯 작성하라.
- 맞춤법 오류 단어를 그대로 따옴표로 인용하지 말라.

판단 기준 (가장 중요):${schoolCheckRule}
1. **뻔한 모범 답안 / 추상적 미사여구 (cliche — 즉시 꼬리질문)**: "열심히 했다", "소통이 중요하다", "많은 걸 배웠다", "최선을 다하겠다" 등 누구나 할 수 있는 모범 답안을 말한 경우 → 면접관 성향과 무관하게 **반드시 shouldFollowUp: true**. 바로 반례·실패 지점·본인의 직접 행동 근거를 1문장으로 캐물어라.
2. **활동 단순 나열 (enumeration — 즉시 꼬리질문)**: "A도 하고 B도 참여했고 C동아리도 했습니다"처럼 활동 사실만 나열하고 본인만의 문제의식·선택 이유·탐구 논리가 빠진 경우 → **반드시 shouldFollowUp: true**. 나열한 활동 중 딱 하나를 집어 왜 그렇게 했는지·무슨 한계가 있었는지 짧게 추궁하라.
3. **동문서답 / 회피 (off_topic)**: 질문 핵심을 비껴간 경우 → **반드시 shouldFollowUp: true**. 요지를 빗나갔음을 짚고 핵심만 다시 묻는다.
4. **논리·깊이 검증 (deepen)**: 구체적 답이라도 논리의 빈틈, 예외 조건, ${args.level === "high" ? "자기주도성·진정성" : "전공 적합성·학술적 깊이"} 확인이 필요하면 짧게 추가 질문하라.

[질문 (${args.difficulty})]: ${args.question}
[학생 방금 답변]: ${cleanAnswer}${prevHistory}
${recordsBlock ? `[학업 성취도 및 학교생활기록부]:\n${recordsBlock.slice(0, 3500)}\n` : ""}[자기소개서 발췌]: ${args.resume.slice(0, 2500)}${schoolBlock}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: buildInterviewerSystemInstruction(
          interviewerId,
          interviewTone,
        ),
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            shouldFollowUp: { type: Type.BOOLEAN },
            reason: { type: Type.STRING },
            text: { type: Type.STRING },
          },
          required: ["shouldFollowUp", "reason", "text"],
        },
      },
    }),
  );

  const raw = (response.text ?? "").trim();
  if (!raw) {
    throw new GeminiRouteError(
      502,
      "EMPTY_RESPONSE",
      "Empty response from Gemini.",
    );
  }
  const r = JSON.parse(raw) as {
    shouldFollowUp?: unknown;
    reason?: unknown;
    text?: unknown;
  };
  const should =
    Boolean(r.shouldFollowUp) &&
    typeof r.text === "string" &&
    r.text.trim().length > 5;
  return {
    shouldFollowUp: should,
    reason: typeof r.reason === "string" ? r.reason : "",
    text: typeof r.text === "string" ? r.text.trim().slice(0, 180) : "",
  };
}

export async function serverFeedback(args: {
  level: InterviewLevel;
  turns: {
    question: string;
    difficulty: string;
    answer: string;
    skipped: boolean;
  }[];
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
}): Promise<FeedbackSummary> {
  const ai = requireAI();
  const transcript = args.turns
    .map((t, i) => {
      const qCheck = analyzeTextQuality(t.answer);
      const tag = qCheck.isGibberish
        ? ` [비정상/무의미 입력 감지: ${qCheck.reason}]`
        : "";
      return `Q${i + 1} [${t.difficulty}] ${t.question}\n답변${tag}: ${t.skipped ? "(답변하지 못함/넘어감)" : t.answer}`;
    })
    .join("\n\n");
  const schoolBlock = formatSchoolBriefingBlock(
    args.targetSchool,
    args.schoolBriefing,
  );
  const schoolFeedbackRule = args.targetSchool?.trim()
    ? `\n5. 학생이 지원 학교("${args.targetSchool.trim()}")에 대해 말한 설명이 사실과 맞는지 틀린지 반드시 검증하라. 정확한 학교 이해도를 보여줬다면 칭찬/content 가점을 주고, 학교 위치·유형·교훈·프로그램에 관한 틀린 설명이 있었다면 감점 요인(urgentFixLine)과 comment에 사실 오류를 짚어 교정하며, exampleAnswer에는 정확한 학교 사실로 고쳐 작성하라.`
    : "";

  const prompt = `아래는 ${args.level === "high" ? "고등학교" : "대학교"} 입시 면접 연습 기록이다.
요구사항:
1. 전체 평가에 학생의 다음 연습에 실질적으로 도움이 되는 구체적인 칭찬 한 줄(praiseLine)과 가장 시급한 개선·감점 요인 한 줄(urgentFixLine)을 작성하라.
2. 각 문항별로 내용(content)/구성(clarity)/태도(attitude) 0~100점과 평균 total을 채점하라.
   - **[무의미/연타 입력 엄격 채점]**: 만약 학생 답변에 키보드 연타, 자모 나열, 무의미한 문자열이 들어있다면 절대로 좋은 점수를 주거나 억지로 칭찬하지 말고 content/clarity/attitude 모두 15점 이하로 채점하며, 왜 감점됐는지와 어떻게 완성된 문장으로 답해야 하는지 현실적이고 명확한 조언(advice/urgentFixLine/comment)을 제공하라.
3. 각 문항마다 intent(이 질문으로 면접관이 검증하려던 핵심 출제 의도 1줄), praiseLine(구체적 칭찬 1줄), urgentFixLine(가장 시급한 감점 요인 1줄), actionTip(다음 실전 답변에서 바로 고쳐 쓸 행동 팁 1줄), comment(핵심 1~2문장)를 작성하라.
4. 각 문항의 exampleAnswer는 질문 의도에 맞는 **입학사정관이 선호하는 세련된 두괄식 어휘**(결론 먼저 → 구체적 역할/수치/근거 → 전공·학교 특성 연결)로 다듬은 2~3문장 모범 답안으로 작성하라.${schoolFeedbackRule}${schoolBlock}

${transcript}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: buildInterviewerSystemInstruction("strict_officer"),
        responseMimeType: "application/json",
        maxOutputTokens: 2800,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            feedback: {
              type: Type.OBJECT,
              properties: {
                overall: { type: Type.NUMBER },
                praiseLine: { type: Type.STRING },
                urgentFixLine: { type: Type.STRING },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                improvements: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                advice: { type: Type.STRING },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      question: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      skipped: { type: Type.BOOLEAN },
                      scores: {
                        type: Type.OBJECT,
                        properties: {
                          content: { type: Type.NUMBER },
                          clarity: { type: Type.NUMBER },
                          attitude: { type: Type.NUMBER },
                          total: { type: Type.NUMBER },
                        },
                        required: ["content", "clarity", "attitude", "total"],
                      },
                      intent: { type: Type.STRING },
                      praiseLine: { type: Type.STRING },
                      urgentFixLine: { type: Type.STRING },
                      actionTip: { type: Type.STRING },
                      comment: { type: Type.STRING },
                      exampleAnswer: { type: Type.STRING },
                      keywords: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: [
                      "question",
                      "difficulty",
                      "answer",
                      "skipped",
                      "scores",
                      "intent",
                      "praiseLine",
                      "urgentFixLine",
                      "actionTip",
                      "comment",
                      "exampleAnswer",
                      "keywords",
                    ],
                  },
                },
              },
              required: [
                "overall",
                "praiseLine",
                "urgentFixLine",
                "strengths",
                "improvements",
                "advice",
                "items",
              ],
            },
          },
          required: ["feedback"],
        },
      },
    }),
  );

  const raw = (response.text ?? "").trim();
  if (!raw) {
    throw new GeminiRouteError(
      502,
      "EMPTY_RESPONSE",
      "Empty response from Gemini.",
    );
  }
  const r = JSON.parse(raw) as { feedback?: FeedbackSummary };
  if (!r.feedback) {
    throw new GeminiRouteError(
      502,
      "BAD_RESPONSE_SHAPE",
      "Unexpected feedback format from Gemini.",
    );
  }
  return r.feedback;
}

const VOICE_STYLE =
  "40대 한국 대학 입학 면접관, 차분하고 낮고 단호한 목소리, 서두르지 않는 보통 속도, 대화하듯 자연스럽지만 진지하고 압박감 있는 톤";

export async function serverSynthesizeSpeech(
  text: string,
): Promise<{ audio: string; mime: string }> {
  const ai = requireAI();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-3.8-flash-lite-tts",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: text.slice(0, 500),
              speechMetadata: {
                style: VOICE_STYLE,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Charon" },
          },
        },
      },
    }),
  );

  const inline = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  const base64Audio = inline?.data;
  if (!base64Audio) {
    throw new GeminiRouteError(
      502,
      "EMPTY_AUDIO",
      "Gemini TTS returned empty audio.",
    );
  }
  return {
    audio: base64Audio,
    mime: inline?.mimeType || "audio/wav",
  };
}
