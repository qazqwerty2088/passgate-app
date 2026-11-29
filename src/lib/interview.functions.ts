import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { INTERVIEWER_PERSONA, askJson, synthesize } from "./interview.server";

const level = z.enum(["high", "univ"]);

export const aiQuestions = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ level, resume: z.string().min(1).max(8000), count: z.number().int().min(3).max(12) }).parse(d),
  )
  .handler(async ({ data }) => {
    const stage = data.level === "high" ? "고등학교 입학" : "대학교 입학";
    const prompt = `아래 자기소개서를 꼼꼼히 읽고 ${stage} 면접 질문 ${data.count}개를 만들어라.
- 순서: warmup 1~2개(가볍게 긴장 푸는 질문, 그래도 자소서 내용과 연결) → core 3~4개(자소서 속 특정 경험을 파고드는 질문: 왜 그렇게 했는지, 구체적으로 뭘 했는지, 결과가 어땠는지) → pressure 2개(자소서의 허점이나 모순, 과장된 부분을 정중하지만 날카롭게 짚는 질문).
- ${data.level === "high" ? "중학생 수준에 맞게 어려운 용어 없이, 학교생활·태도·생각을 묻는다." : "고3 수준에 맞게 전공 적합성, 탐구 과정의 깊이, 학업 계획을 묻는다."}
- 각 질문은 면접관이 소리 내어 말할 대사 그대로 써라.
형식: {"questions":[{"id":"q1","difficulty":"warmup|core|pressure","text":"..."}]}

자기소개서:
"""
${data.resume}
"""`;
    try {
      const r = (await askJson(INTERVIEWER_PERSONA, prompt)) as { questions?: unknown };
      const qs = Array.isArray(r.questions) ? r.questions : [];
      const clean = qs
        .filter((q): q is { id?: unknown; difficulty?: unknown; text: string } =>
          !!q && typeof (q as { text?: unknown }).text === "string")
        .slice(0, data.count)
        .map((q, i) => ({
          id: `q${i + 1}`,
          difficulty: (q.difficulty === "warmup" || q.difficulty === "pressure" ? q.difficulty : "core") as
            "warmup" | "core" | "pressure",
          text: q.text.slice(0, 300),
        }));
      return { questions: clean, error: null as string | null };
    } catch (e) {
      console.error("aiQuestions failed", e);
      return { questions: [], error: "unavailable" };
    }
  });

const turn = z.object({ question: z.string().max(400), difficulty: z.string().max(20), answer: z.string().max(4000), skipped: z.boolean() });

export const aiFeedback = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ level, turns: z.array(turn).max(20) }).parse(d))
  .handler(async ({ data }) => {
    const transcript = data.turns
      .map((t, i) => `Q${i + 1} [${t.difficulty}] ${t.question}\n답변: ${t.skipped ? "(답변하지 못함/넘어감)" : t.answer}`)
      .join("\n\n");
    const prompt = `아래는 ${data.level === "high" ? "고등학교" : "대학교"} 입시 면접 연습 기록이다. 각 답변을 내용(content)/구성(clarity)/태도(attitude) 0~100점으로 평가하고 total은 세 점수의 평균. 면접관이 학생에게 직접 말해주듯 솔직하고 구체적으로.
형식: {"feedback":{"overall":0,"strengths":["..."],"improvements":["..."],"advice":"...","items":[{"question":"","difficulty":"","answer":"","skipped":false,"scores":{"content":0,"clarity":0,"attitude":0,"total":0},"comment":"","keywords":[""]}]}}

${transcript}`;
    try {
      const r = (await askJson(INTERVIEWER_PERSONA, prompt)) as { feedback?: unknown };
      if (!r.feedback) throw new Error("bad shape");
      return { feedback: JSON.stringify(r.feedback), error: null as string | null };
    } catch (e) {
      console.error("aiFeedback failed", e);
      return { feedback: null as string | null, error: "unavailable" };
    }
  });

export const interviewerVoice = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().min(1).max(500) }).parse(d))
  .handler(async ({ data }) => {
    try {
      return { ...(await synthesize(data.text)), error: null as string | null };
    } catch (e) {
      console.error("voice failed", e);
      return { audio: "", mime: "", error: "unavailable" };
    }
  });

export const signInWithUsername = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ username: z.string().min(3).max(30), password: z.string().min(6).max(100) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createClient } = await import("@supabase/supabase-js");
    const fail = { ok: false as const, error: "아이디 또는 비밀번호가 올바르지 않습니다." };
    const { data: prof } = await supabaseAdmin
      .from("profiles").select("id").eq("username", data.username.trim().toLowerCase()).maybeSingle();
    if (!prof) return fail;
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(prof.id);
    const email = u.user?.email;
    if (!email) return fail;
    const anon = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: s, error } = await anon.auth.signInWithPassword({ email, password: data.password });
    if (error || !s.session) return fail;
    return { ok: true as const, access_token: s.session.access_token, refresh_token: s.session.refresh_token };
  });
