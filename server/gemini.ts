import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import type {
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
  InterviewerId,
  PreviousTurnContext,
  QuestionDifficulty,
  SchoolBriefing,
} from "../src/lib/passgate/types.ts";
import { buildLocalSchoolBriefing } from "../src/lib/passgate/schoolKnowledge.ts";

let cachedClient: GoogleGenAI | null = null;
let cachedKey = "";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env["GEMINI_API_KEY"]?.trim());
}

function getServerAI(customApiKey?: string): GoogleGenAI | null {
  const apiKey =
    (customApiKey?.trim() ?? "") ||
    (process.env["GEMINI_API_KEY"]?.trim() ?? "");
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

function buildInterviewerSystemInstruction(
  interviewerId: InterviewerId = "warm_mentor",
): string {
  const baseRules = `말투 공통 원칙:
- 실제 면접장에서 입으로 하는 자연스러운 한국어 구어체로 쓴다.
- 한 질문은 1~2문장, 85자 안팎으로 간결하게 쓴다.
- 자기소개서 속 구체적 활동명·과목·숫자·책 제목을 직접 인용하고, 학생의 이전 답변이 주어지면 그 답변 내용도 반드시 연결해 묻는다.
- 한국어로만 답한다.`;

  if (interviewerId === "warm_mentor") {
    return `너는 학생의 긴장을 풀어주며 잠재력을 끌어내는 따뜻한 멘토 면접관이다.
- 학생이 편하게 생각을 펼칠 수 있도록 부드럽고 격려하는 기본 질문 위주로 묻는다.
- 그래도 자소서 경험과 학생의 이전 답변 속 핵심 이유를 자연스럽게 확인한다.
${baseRules}`;
  }

  if (interviewerId === "strict_officer") {
    return `너는 학생부·자소서의 진위 여부와 실제 본인 기여도를 꼼꼼히 따져 묻는 깐깐한 입학사정관이다.
- 과장이나 겉핥기식 서술을 날카롭게 짚어내고, 실제 과정·역할·증빙을 집요하게 확인한다.
- 칭찬 없이 정중하지만 깐깐한 어조로 묻는다.
${baseRules}`;
  }

  return `너는 무표정으로 답변의 논리적 허점과 모순을 집요하게 파고드는 압박 교수 면접관이다.
- 감정 동요 없이 냉정하고 직설적인 반론·반례를 던진다.
- 학생이 방금 한 답변과 자기소개서 사이의 빈틈이나 추상적 표현을 절대 놓치지 않는다.
${baseRules}`;
}

function requireAI(customApiKey?: string): GoogleGenAI {
  const ai = getServerAI(customApiKey);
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
    .slice(0, 5)
    .map((f, i) => `  ${i + 1}) ${f}`)
    .join("\n");
  const pitfalls = schoolBriefing.commonMisconceptions
    .slice(0, 4)
    .map((m, i) => `  ${i + 1}) ${m}`)
    .join("\n");
  return `\n\n[지원 학교 사전 브리핑 — 면접관은 아래 기초 지식을 숙지한 상태다]
- 지원 학교명: ${schoolBriefing.schoolName}
- 학교 유형: ${schoolBriefing.category}
- 소재지: ${schoolBriefing.location}
- 개요: ${schoolBriefing.summary}
- 검증된 주요 특징:
${facts || "  (학교 공식 교육과정 및 지원 동기 점검)"}
- 자주 틀리는 오해/혼동 포인트:
${pitfalls || "  (타 학교 정보 혼동 여부 점검)"}`;
}

export async function serverPrepareSchoolBriefing(args: {
  schoolName: string;
  level: InterviewLevel;
  customApiKey?: string;
}): Promise<SchoolBriefing> {
  const cleanName = args.schoolName.trim().slice(0, 120);
  const localFallback = buildLocalSchoolBriefing(cleanName, args.level) ?? {
    schoolName: cleanName,
    category: args.level === "high" ? "고등학교" : "대학교",
    location: "대한민국",
    summary: `${cleanName}의 교육목표와 특성화 교육과정에 대한 기본 정보입니다.`,
    keyFacts: [`${cleanName} 지원 동기 및 교육과정 연계성을 검증합니다.`],
    commonMisconceptions: ["다른 학교와 교훈·위치·특색 제도를 혼동하는 오류"],
    source: "local" as const,
  };

  const ai = getServerAI(args.customApiKey);
  if (!ai) {
    return localFallback;
  }

  let searchContext = "";
  try {
    const searchResp = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `대한민국 "${cleanName}" (${args.level === "high" ? "고등학교" : "대학교"})의 정확한 소재지(시/구), 학교 유형(국립/사립/자사고/특목고 등), 건학이념/교훈, 대표적인 교육과정이나 학부·특색 프로그램, 지원자들이 자주 혼동하는 사실을 간결하게 정리해줘.`,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
    if (searchResp.text?.trim()) {
      searchContext = `\n[검색 참고 정보]:\n${searchResp.text.trim().slice(0, 2200)}`;
    }
  } catch {
    // Grounded search is optional; fall back to model knowledge cleanly
  }

  try {
    const prompt = `면접관이 "${cleanName}" (${args.level === "high" ? "고등학교 입학" : "대학교 입학"}) 면접 시작 전에 숙지해야 할 기초 학교 브리핑을 JSON으로 작성하라.
규칙:
- 확실히 검증된 사실(소재지, 학교 유형, 교훈/건학이념, 대표 교육과정/특색 제도, 자주 헷갈리는 오해)만 적는다.
- 모르는 세부 사항을 지어내지 말라.
${localFallback.source === "local" ? `[참고 기본 데이터]: 소재지=${localFallback.location}, 유형=${localFallback.category}, 개요=${localFallback.summary}` : ""}${searchContext}`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              location: { type: Type.STRING },
              summary: { type: Type.STRING },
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
    const keyFacts = Array.isArray(parsed.keyFacts)
      ? parsed.keyFacts
          .filter(
            (x): x is string => typeof x === "string" && x.trim().length > 0,
          )
          .slice(0, 5)
      : localFallback.keyFacts;
    const commonMisconceptions = Array.isArray(parsed.commonMisconceptions)
      ? parsed.commonMisconceptions
          .filter(
            (x): x is string => typeof x === "string" && x.trim().length > 0,
          )
          .slice(0, 4)
      : localFallback.commonMisconceptions;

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
          ? parsed.summary.trim().slice(0, 260)
          : localFallback.summary,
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
  customApiKey?: string,
  interviewerId: InterviewerId = "warm_mentor",
  previousTurns: PreviousTurnContext[] = [],
  targetSchool?: string,
  schoolBriefing?: SchoolBriefing | null,
): Promise<InterviewQuestion[]> {
  const ai = requireAI(customApiKey);
  const stage = level === "high" ? "고등학교 입학" : "대학교 입학";
  const excludeBlock =
    excludeQuestions.length > 0
      ? `\n- 아래 이미 출제된 질문들과 겹치지 않는 새로운 각도의 질문을 만들어라:\n${excludeQuestions
          .slice(-15)
          .map((q, i) => `  ${i + 1}) ${q}`)
          .join("\n")}`
      : "";
  const previousAnswersBlock =
    previousTurns.length > 0
      ? `\n\n[학생의 이전 질문·답변 기록 — 자소서뿐만 아니라 아래 학생 답변의 내용·주장·허점을 바탕으로 다음 질문을 연결해 생성하라]:\n${previousTurns
          .slice(-5)
          .map((t, i) => `  ${i + 1}) Q: ${t.question}\n     A: ${t.answer}`)
          .join("\n")}`
      : "";

  const personaGuide =
    interviewerId === "warm_mentor"
      ? "따뜻하고 격려하는 기본·탐색 질문 중심으로 구성하되 자소서 핵심 경험을 확인하라."
      : interviewerId === "strict_officer"
        ? "생기부·자소서 기재 내용의 진위, 본인 실제 역할, 수치·과정 근거를 따지는 깐깐한 질문 중심으로 구성하라."
        : "답변의 논리적 허점, 반례, 모순, 한계를 집요하게 파고드는 고난도 압박 질문 비중을 높여라.";

  const schoolBlock = formatSchoolBriefingBlock(targetSchool, schoolBriefing);
  const schoolPromptNote = targetSchool?.trim()
    ? `\n- 지원 학교("${targetSchool.trim()}")의 교육과정·인재상·특색에 대한 지원자의 실제 이해도와 지원 동기를 검증하는 질문 1~2개를 자연스럽게 포함하라.`
    : "";

  const prompt = `아래 자기소개서(및 이전 답변 기록)를 꼼꼼히 읽고 ${stage} 면접 질문 ${count}개를 만들어라.
- 면접관 성향: ${personaGuide}
- 순서: warmup(가벼운 시작) → core(자소서·답변 속 특정 경험을 파고드는 질문) → pressure(허점·모순·한계를 짚는 질문).
- ${level === "high" ? "중학생 수준에 맞게 어려운 용어 없이, 학교생활·태도·생각을 묻는다." : "고3 수준에 맞게 전공 적합성, 탐구 과정의 깊이, 학업 계획을 묻는다."}
- 각 질문은 면접관이 소리 내어 말할 대사 그대로 써라.${schoolPromptNote}${excludeBlock}${previousAnswersBlock}${schoolBlock}

자기소개서:
"""
${resume.slice(0, 8000)}
"""`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: buildInterviewerSystemInstruction(interviewerId),
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
      text: q.text.slice(0, 300),
    }));
}

export async function serverInterruptCheck(args: {
  level: InterviewLevel;
  question: string;
  difficulty: string;
  partialAnswer: string;
  resume: string;
  interviewerId?: InterviewerId;
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  customApiKey?: string;
}): Promise<{
  shouldInterrupt: boolean;
  cutLine: string;
  followUpQuestion: string;
}> {
  const ai = requireAI(args.customApiKey);
  const stage = args.level === "high" ? "고등학교 입학" : "대학교 입학";
  const interviewerId = args.interviewerId ?? "warm_mentor";
  const schoolBlock = formatSchoolBriefingBlock(
    args.targetSchool,
    args.schoolBriefing,
  );
  const schoolInterruptRule = args.targetSchool?.trim()
    ? `\n  4) 지원 학교("${args.targetSchool.trim()}")의 위치, 학교 유형, 교훈, 대표 교육과정/학과, 특징에 대해 **명백히 틀린 설명**을 하거나 다른 학교와 혼동하는 팩트 오류를 말할 때 (단, 확실히 틀린 사실일 때만 끊고 애매하면 넘어간다)`
    : "";

  const prompt = `학생이 ${stage} 면접에서 질문에 실시간으로 답변하는 중이다(말하는 중이거나 키보드로 타자 입력 중인 글을 면접관이 바로 읽고 있다).
면접관으로서 **지금 당장 말을 끊고(인터럽트) 파고들어야 할 결정적인 순간**인지 판단하라.

주의:
- 인터럽트는 면접 전체에서 가장 중요한 순간(0~2회)에만 쓰는 희소한 압박 장치다.
- 단순히 문장이 진행 중이거나 무난하게 답하는 중이면 반드시 shouldInterrupt: false로 답하라.
- 다음 중 하나가 분명히 보일 때만 shouldInterrupt: true를 반환하라:
  1) 자기소개서 내용과 어긋나거나 과장·모순이 포착될 때
  2) 근거 없이 "열심히 했다/최선을 다했다/많이 배웠다" 같은 추상적 미사여구만 늘어놓을 때
  3) 질문의 핵심을 피하고 동문서답으로 빙빙 돌릴 때${schoolInterruptRule}
- shouldInterrupt가 true이면:
  - cutLine: 말을 끊는 짧고 단호한 한 마디 (25자 이내)
  - followUpQuestion: 방금 한 말/적은 글의 오류(학교 정보 오류 포함)나 자소서의 허점을 정확히 찌르는 대답하기 어려운 압박 꼬리질문 1문장 (85자 이내)

[현재 질문 (${args.difficulty})]: ${args.question}
[학생의 현재까지 답변]: ${args.partialAnswer}
[자기소개서 발췌]: ${args.resume.slice(0, 2500)}${schoolBlock}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: buildInterviewerSystemInstruction(interviewerId),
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
        ? r.followUpQuestion.trim().slice(0, 200)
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
  previousTurns?: PreviousTurnContext[];
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  customApiKey?: string;
}): Promise<{ shouldFollowUp: boolean; reason: string; text: string }> {
  const ai = requireAI(args.customApiKey);
  const stage = args.level === "high" ? "고등학교 입학" : "대학교 입학";
  const interviewerId = args.interviewerId ?? "warm_mentor";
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
    ? `\n0. **지원 학교 정보 사실 검증 (fact_check — 최우선 확인)**: 학생 답변에 지원 학교("${args.targetSchool.trim()}")의 위치, 유형, 교훈, 학과/교육과정, 대표 제도에 관한 설명이 포함되어 있다면 아래 [지원 학교 사전 브리핑] 및 실제 사실과 맞는지 대조하라. 만약 명백히 틀리거나 다른 학교와 혼동한 내용이 있으면 **반드시 shouldFollowUp: true, reason: "fact_check"**로 하여 무엇이 잘못되었는지 정확히 짚고 확인하는 꼬리질문을 던져라.`
    : "";

  const prompt = `학생이 ${stage} 면접 질문에 답변을 마쳤다. 자소서, 지원 학교 기초 정보, 학생의 실제 답변(및 이전 답변 흐름)을 대조해 꼬리질문이 필요한지 판단하라.

판단 기준:${schoolCheckRule}
1. **추상적 답변 (abstract)**: "열심히 했다", "소통이 중요하다", "많이 성장했다" 등 뻔한 말만 있고 구체적 행동·수치·역할·근거가 빠진 경우 → 반드시 shouldFollowUp: true. 대답하기 까다로운 검증 질문(반례·수치·구체적 실패 지점·본인이 빠졌을 때의 차이 등)을 던져라.
2. **동문서답 / 회피 (off_topic)**: 질문이 묻는 핵심을 비껴가거나 엉뚱한 자기 자랑으로 돌린 경우 → 반드시 shouldFollowUp: true. 질문에 답하지 않았음을 짚고 핵심만 다시 묻는 압박 꼬리질문을 던져라.
3. **답변 기반 심화 (deepen)**: 학생이 방금 말한 구체적 단어/주장이나 이전 답변과의 연결고리가 흥미롭거나 검증이 필요하면 shouldFollowUp: true로 학생 답변을 직접 인용한 꼬리질문을 던져라.
4. 단, warm_mentor 성향이면 무난한 답변에는 억지 압박을 자제하되(명백한 fact_check 오류는 부드럽게 정정 질문), strict_officer / pressure_prof는 적극적으로 진위·사실관계·허점을 추궁하라.

[질문 (${args.difficulty})]: ${args.question}
[학생 방금 답변]: ${args.answer}${prevHistory}
[자기소개서 발췌]: ${args.resume.slice(0, 2500)}${schoolBlock}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: buildInterviewerSystemInstruction(interviewerId),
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
    text: typeof r.text === "string" ? r.text.trim().slice(0, 220) : "",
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
  customApiKey?: string;
}): Promise<FeedbackSummary> {
  const ai = requireAI(args.customApiKey);
  const transcript = args.turns
    .map(
      (t, i) =>
        `Q${i + 1} [${t.difficulty}] ${t.question}\n답변: ${t.skipped ? "(답변하지 못함/넘어감)" : t.answer}`,
    )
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
1. 전체 평가에 학생의 자신감을 살려주는 구체적인 칭찬 한 줄(praiseLine)과 가장 시급한 감점 요인 한 줄(urgentFixLine)을 반드시 작성하라.
2. 각 문항별로 내용(content)/구성(clarity)/태도(attitude) 0~100점과 평균 total을 채점하라.
3. 각 문항의 praiseLine(구체적 칭찬 1줄), urgentFixLine(가장 시급한 감점 요인 1줄), comment(핵심 1~2문장)를 작성하라.
4. 각 문항의 exampleAnswer는 학생이 말한 원문의 맥락을 살리면서도, **입학사정관이 선호하는 세련된 두괄식 어휘**(결론 먼저 → 구체적 역할/수치/근거 → 전공·배움 연결)로 다듬은 2~3문장 모범 답안으로 작성하라.${schoolFeedbackRule}${schoolBlock}

${transcript}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: buildInterviewerSystemInstruction("strict_officer"),
        responseMimeType: "application/json",
        maxOutputTokens: 2048,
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
                      praiseLine: { type: Type.STRING },
                      urgentFixLine: { type: Type.STRING },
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
                      "praiseLine",
                      "urgentFixLine",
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
  customApiKey?: string,
): Promise<{ audio: string; mime: string }> {
  const ai = requireAI(customApiKey);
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
