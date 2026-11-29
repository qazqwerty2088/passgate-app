import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import type {
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
  QuestionDifficulty,
} from "../src/lib/passgate/types.ts";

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

const INTERVIEWER_PERSONA = `너는 실제 한국 입시 면접장에 앉아 있는 15년 차 입학사정관(면접관)이다.
말투 원칙:
- 사람이 실제로 입으로 하는 말처럼 쓴다. 문어체·보고서체("~에 대해 서술하시오", "~은 무엇입니까?"의 반복)를 피한다.
- "음, ", "자, ", "그렇군요. ", "아까 ~라고 했는데요" 같은 자연스러운 연결어를 가끔 섞되 남발하지 않는다.
- 존댓말(해요체와 합쇼체를 자연스럽게 섞음)을 쓰고, 한 질문은 1~2문장, 80자 안팎으로 짧고 날카롭게 쓴다.
- 자기소개서의 구체적인 활동명·과목·숫자·책 제목 등을 직접 인용해서 묻는다. 누구에게나 할 수 있는 뻔한 질문은 금지.
- 정답을 유도하거나 칭찬으로 시작하지 않는다. 궁금하고 검증하려는 사람처럼 압박감 있게 묻는다.
- 한국어로만 답한다.`;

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

export async function serverGenerateQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
  excludeQuestions: string[] = [],
): Promise<InterviewQuestion[]> {
  const ai = requireAI();
  const stage = level === "high" ? "고등학교 입학" : "대학교 입학";
  const excludeBlock =
    excludeQuestions.length > 0
      ? `\n- 아래 이미 출제된 질문들과 겹치지 않는 새로운 각도의 질문을 만들어라:\n${excludeQuestions
          .slice(-15)
          .map((q, i) => `  ${i + 1}) ${q}`)
          .join("\n")}`
      : "";
  const prompt = `아래 자기소개서를 꼼꼼히 읽고 ${stage} 면접 질문 ${count}개를 만들어라.
- 순서: warmup 1~2개(가볍게 긴장 푸는 질문, 그래도 자소서 내용과 연결) → core 3~4개(자소서 속 특정 경험을 파고드는 질문: 왜 그렇게 했는지, 구체적으로 뭘 했는지, 결과가 어땠는지) → pressure 2개(자소서의 허점이나 모순, 과장된 부분을 정중하지만 날카롭게 짚는 압박 질문).
- ${level === "high" ? "중학생 수준에 맞게 어려운 용어 없이, 학교생활·태도·생각을 묻는다." : "고3 수준에 맞게 전공 적합성, 탐구 과정의 깊이, 학업 계획을 묻는다."}
- 각 질문은 면접관이 소리 내어 말할 대사 그대로 써라.${excludeBlock}

자기소개서:
"""
${resume.slice(0, 8000)}
"""`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: INTERVIEWER_PERSONA,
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
      text: q.text.slice(0, 300),
    }));
}

export async function serverInterruptCheck(args: {
  level: InterviewLevel;
  question: string;
  difficulty: string;
  partialAnswer: string;
  resume: string;
}): Promise<{
  shouldInterrupt: boolean;
  cutLine: string;
  followUpQuestion: string;
}> {
  const ai = requireAI();
  const stage = args.level === "high" ? "고등학교 입학" : "대학교 입학";
  const prompt = `학생이 ${stage} 면접에서 질문에 실시간으로 답변하는 중이다(말하는 중이거나 키보드로 타자 입력 중인 글을 면접관이 바로 읽고 있다).
면접관으로서 **지금 당장 말을 끊고(인터럽트) 파고들어야 할 가장 결정적인 순간**인지 판단하라.

주의:
- 인터럽트는 면접 전체에서 가장 중요한 순간(0~2회)에만 쓰는 희소한 압박 장치다.
- 단순히 문장이 진행 중이거나 무난하게 답하는 중이면 반드시 shouldInterrupt: false로 답하라.
- 다음 중 하나가 분명히 보일 때만 shouldInterrupt: true를 반환하라:
  1) 자기소개서 내용과 어긋나거나 과장·모순이 포착될 때
  2) 근거 없이 "열심히 했다/최선을 다했다/많이 배웠다" 같은 추상적 미사여구만 늘어놓을 때
  3) 질문의 핵심을 피하고 동문서답으로 빙빙 돌릴 때
- shouldInterrupt가 true이면:
  - cutLine: 말을 끊는 짧고 단호한 한 마디 (25자 이내, 예: "잠깐만요. 거기까지만 들을게요.")
  - followUpQuestion: 방금 한 말/적은 글이나 자소서의 허점을 정확히 찌르는 대답하기 어려운 압박 꼬리질문 1문장 (80자 이내)

[현재 질문 (${args.difficulty})]: ${args.question}
[학생의 현재까지 답변]: ${args.partialAnswer}
[자기소개서 발췌]: ${args.resume.slice(0, 2500)}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: INTERVIEWER_PERSONA,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
}): Promise<{ shouldFollowUp: boolean; reason: string; text: string }> {
  const ai = requireAI();
  const stage = args.level === "high" ? "고등학교 입학" : "대학교 입학";
  const prompt = `학생이 ${stage} 면접 질문에 답변을 마쳤다. 답변을 냉정하게 평가해 꼬리질문이 필요한지 판단하라.

판단 기준:
1. **추상적 답변 (abstract)**: "열심히 했다", "소통이 중요하다", "많이 성장했다" 등 뻔한 말만 있고 구체적 행동·수치·역할·근거가 빠진 경우 → 반드시 shouldFollowUp: true. 대답하기 까다로운 검증 질문(반례·수치·구체적 실패 지점·본인이 빠졌을 때의 차이 등)을 던져라.
2. **동문서답 / 회피 (off_topic)**: 질문이 묻는 핵심을 비껴가거나 엉뚱한 자기 자랑으로 돌린 경우 → 반드시 shouldFollowUp: true. 질문에 답하지 않았음을 정중하지만 날카롭게 짚고, 도망갈 수 없게 핵심만 다시 묻는 압박 꼬리질문을 던져라.
3. **충분히 구체적이고 핵심을 짚은 답변 (deepen)**: core 질문이고 자소서와 연결해 한 단계 더 검증할 가치가 있으면 shouldFollowUp: true로 심화 압박 질문을 던질 수 있다. 그렇지 않으면 shouldFollowUp: false.

[질문 (${args.difficulty})]: ${args.question}
[학생 답변]: ${args.answer}
[자기소개서 발췌]: ${args.resume.slice(0, 2500)}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: INTERVIEWER_PERSONA,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
}): Promise<FeedbackSummary> {
  const ai = requireAI();
  const transcript = args.turns
    .map(
      (t, i) =>
        `Q${i + 1} [${t.difficulty}] ${t.question}\n답변: ${t.skipped ? "(답변하지 못함/넘어감)" : t.answer}`,
    )
    .join("\n\n");

  const prompt = `아래는 ${args.level === "high" ? "고등학교" : "대학교"} 입시 면접 연습 기록이다. 각 답변을 내용(content)/구성(clarity)/태도(attitude) 0~100점으로 평가하고 total은 세 점수의 평균. 면접관이 학생에게 직접 말해주듯 솔직하고 구체적으로 평가하라.
특히 각 문항마다 아쉬운 점을 보완해 "실제로 학생이 이렇게 말했으면 좋았을 모범 답변 예시(exampleAnswer)"를 2~3문장의 자연스러운 구어체로 반드시 작성하라.

${transcript}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: INTERVIEWER_PERSONA,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            feedback: {
              type: Type.OBJECT,
              properties: {
                overall: { type: Type.NUMBER },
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
                      "comment",
                      "exampleAnswer",
                      "keywords",
                    ],
                  },
                },
              },
              required: [
                "overall",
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
