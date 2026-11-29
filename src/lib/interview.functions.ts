import { createServerFn } from "@tanstack/react-start";
import { ThinkingLevel } from "@google/genai";
import { z } from "zod";
import {
  INTERVIEWER_PERSONA,
  askJson,
  hasGeminiApiKey,
  synthesize,
} from "./interview.server";

const level = z.enum(["high", "univ"]);

export const aiQuestions = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        level,
        resume: z.string().min(1).max(8000),
        count: z.number().int().min(3).max(12),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!hasGeminiApiKey()) {
      return { questions: [], error: "unavailable" };
    }
    const stage = data.level === "high" ? "고등학교 입학" : "대학교 입학";
    const prompt = `아래 자기소개서를 꼼꼼히 읽고 ${stage} 면접 질문 ${data.count}개를 만들어라.
- 순서: warmup 1~2개(가볍게 긴장 푸는 질문, 그래도 자소서 내용과 연결) → core 3~4개(자소서 속 특정 경험을 파고드는 질문: 왜 그렇게 했는지, 구체적으로 뭘 했는지, 결과가 어땠는지) → pressure 2개(자소서의 허점이나 모순, 과장된 부분을 정중하지만 날카롭게 짚는 압박 질문).
- ${data.level === "high" ? "중학생 수준에 맞게 어려운 용어 없이, 학교생활·태도·생각을 묻는다." : "고3 수준에 맞게 전공 적합성, 탐구 과정의 깊이, 학업 계획을 묻는다."}
- 각 질문은 면접관이 소리 내어 말할 대사 그대로 써라.
형식: {"questions":[{"id":"q1","difficulty":"warmup|core|pressure","text":"..."}]}

자기소개서:
"""
${data.resume}
"""`;
    try {
      const r = (await askJson(
        INTERVIEWER_PERSONA,
        prompt,
        ThinkingLevel.MEDIUM,
      )) as { questions?: unknown };
      const qs = Array.isArray(r.questions) ? r.questions : [];
      const clean = qs
        .filter(
          (q): q is { id?: unknown; difficulty?: unknown; text: string } =>
            !!q && typeof (q as { text?: unknown }).text === "string",
        )
        .slice(0, data.count)
        .map((q, i) => ({
          id: `q${i + 1}`,
          difficulty: (q.difficulty === "warmup" || q.difficulty === "pressure"
            ? q.difficulty
            : "core") as "warmup" | "core" | "pressure",
          text: q.text.slice(0, 300),
        }));
      return { questions: clean, error: null as string | null };
    } catch (e) {
      console.error("aiQuestions failed", e);
      return { questions: [], error: "unavailable" };
    }
  });

export const aiInterruptCheck = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        level,
        question: z.string().max(400),
        difficulty: z.string().max(20),
        partialAnswer: z.string().min(10).max(2000),
        resume: z.string().max(8000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!hasGeminiApiKey()) {
      return {
        shouldInterrupt: false,
        cutLine: "",
        followUpQuestion: "",
        error: "unavailable",
      };
    }
    const stage = data.level === "high" ? "고등학교 입학" : "대학교 입학";
    const prompt = `학생이 ${stage} 면접에서 질문에 실시간으로 답변하는 중이다(말하거나 타자 입력 중).
면접관으로서 **지금 당장 말을 끊고(인터럽트) 파고들어야 할 가장 결정적인 순간**인지 판단하라.

주의:
- 인터럽트는 면접 전체에서 가장 중요한 순간(0~2회)에만 쓰는 희소한 압박 장치다.
- 단순히 조금 짧거나 무난하게 답하는 중이면 반드시 shouldInterrupt: false로 답하라.
- 다음 중 하나가 분명히 보일 때만 shouldInterrupt: true를 반환하라:
  1) 자기소개서 내용과 어긋나거나 과장·모순이 포착될 때
  2) 근거 없이 "열심히 했다/최선을 다했다/많이 배웠다" 같은 추상적 미사여구만 길게 늘어놓을 때
  3) 질문의 핵심을 피하고 동문서답으로 빙빙 돌릴 때
- shouldInterrupt가 true이면:
  - cutLine: 말을 끊는 짧고 단호한 한 마디 (25자 이내, 예: "잠깐만요. 거기까지만 들을게요.")
  - followUpQuestion: 방금 한 말이나 자소서의 허점을 정확히 찌르는 대답하기 어려운 압박 꼬리질문 1문장 (80자 이내)

형식: {"shouldInterrupt":false,"cutLine":"","followUpQuestion":""}

[현재 질문 (${data.difficulty})]: ${data.question}
[학생의 현재까지 답변]: ${data.partialAnswer}
[자기소개서 발췌]: ${data.resume.slice(0, 2500)}`;

    try {
      const r = (await askJson(
        INTERVIEWER_PERSONA,
        prompt,
        ThinkingLevel.LOW,
      )) as {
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
        error: null as string | null,
      };
    } catch (e) {
      console.error("aiInterruptCheck failed", e);
      return {
        shouldInterrupt: false,
        cutLine: "",
        followUpQuestion: "",
        error: "unavailable",
      };
    }
  });

export const aiFollowUp = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        level,
        question: z.string().max(400),
        difficulty: z.string().max(20),
        answer: z.string().max(4000),
        resume: z.string().max(8000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!hasGeminiApiKey()) {
      return {
        shouldFollowUp: false,
        reason: "",
        text: "",
        error: "unavailable",
      };
    }
    const stage = data.level === "high" ? "고등학교 입학" : "대학교 입학";
    const prompt = `학생이 ${stage} 면접 질문에 답변을 마쳤다. 답변을 냉정하게 평가해 꼬리질문이 필요한지 판단하라.

판단 기준:
1. **추상적 답변 (abstract)**: "열심히 했다", "소통이 중요하다", "많이 성장했다" 등 뻔한 말만 있고 구체적 행동·수치·역할·근거가 빠진 경우 → 반드시 shouldFollowUp: true. 대답하기 까다로운 검증 질문(반례·수치·구체적 실패 지점·본인이 빠졌을 때의 차이 등)을 던져라.
2. **동문서답 / 회피 (off_topic)**: 질문이 묻는 핵심을 비껴가거나 엉뚱한 자기 자랑으로 돌린 경우 → 반드시 shouldFollowUp: true. 질문에 답하지 않았음을 정중하지만 날카롭게 짚고, 도망갈 수 없게 핵심만 다시 묻는 압박 꼬리질문을 던져라.
3. **충분히 구체적이고 핵심을 짚은 답변 (deepen)**: core 질문이고 자소서와 연결해 한 단계 더 검증할 가치가 있으면 shouldFollowUp: true로 심화 압박 질문을 던질 수 있다. 그렇지 않으면 shouldFollowUp: false.

형식: {"shouldFollowUp":true,"reason":"abstract|off_topic|deepen","text":"꼬리질문 대사 1~2문장"}

[질문 (${data.difficulty})]: ${data.question}
[학생 답변]: ${data.answer}
[자기소개서 발췌]: ${data.resume.slice(0, 2500)}`;

    try {
      const r = (await askJson(
        INTERVIEWER_PERSONA,
        prompt,
        ThinkingLevel.LOW,
      )) as {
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
        error: null as string | null,
      };
    } catch (e) {
      console.error("aiFollowUp failed", e);
      return {
        shouldFollowUp: false,
        reason: "",
        text: "",
        error: "unavailable",
      };
    }
  });

const turn = z.object({
  question: z.string().max(400),
  difficulty: z.string().max(20),
  answer: z.string().max(4000),
  skipped: z.boolean(),
});

export const aiFeedback = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ level, turns: z.array(turn).max(20) }).parse(d),
  )
  .handler(async ({ data }) => {
    if (!hasGeminiApiKey()) {
      return { feedback: null as string | null, error: "unavailable" };
    }
    const transcript = data.turns
      .map(
        (t, i) =>
          `Q${i + 1} [${t.difficulty}] ${t.question}\n답변: ${t.skipped ? "(답변하지 못함/넘어감)" : t.answer}`,
      )
      .join("\n\n");
    const prompt = `아래는 ${data.level === "high" ? "고등학교" : "대학교"} 입시 면접 연습 기록이다. 각 답변을 내용(content)/구성(clarity)/태도(attitude) 0~100점으로 평가하고 total은 세 점수의 평균. 면접관이 학생에게 직접 말해주듯 솔직하고 구체적으로 평가하라.
형식: {"feedback":{"overall":0,"strengths":["..."],"improvements":["..."],"advice":"...","items":[{"question":"","difficulty":"","answer":"","skipped":false,"scores":{"content":0,"clarity":0,"attitude":0,"total":0},"comment":"","keywords":[""]}]}}

${transcript}`;
    try {
      const r = (await askJson(
        INTERVIEWER_PERSONA,
        prompt,
        ThinkingLevel.MEDIUM,
      )) as { feedback?: unknown };
      if (!r.feedback) throw new Error("bad shape");
      return {
        feedback: JSON.stringify(r.feedback),
        error: null as string | null,
      };
    } catch (e) {
      console.error("aiFeedback failed", e);
      return { feedback: null as string | null, error: "unavailable" };
    }
  });

export const interviewerVoice = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ text: z.string().min(1).max(500) }).parse(d),
  )
  .handler(async ({ data }) => {
    if (!hasGeminiApiKey()) {
      return { audio: "", mime: "", error: "unavailable" };
    }
    try {
      return { ...(await synthesize(data.text)), error: null as string | null };
    } catch (e) {
      console.error("voice failed", e);
      return { audio: "", mime: "", error: "unavailable" };
    }
  });
