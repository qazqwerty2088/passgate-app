import {
  a as TSS_SERVER_FUNCTION,
  l as createServerFn,
} from "./createServerFn-yTfeHp1H.mjs";
import {
  n as ThinkingLevel,
  t as GoogleGenAI,
} from "../_libs/@google/genai.mjs";
import {
  a as object,
  i as number,
  n as array,
  o as string,
  r as boolean,
  t as _enum,
} from "../_libs/zod.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/interview.functions-CyKakDEE.js
var createServerRpc = (serverFnMeta, splitImportFn) => {
  const url = "/_serverFn/" + serverFnMeta.id;
  return Object.assign(splitImportFn, {
    url,
    serverFnMeta,
    [TSS_SERVER_FUNCTION]: true,
  });
};
var INTERVIEWER_PERSONA = `너는 실제 한국 입시 면접장에 앉아 있는 15년 차 입학사정관(면접관)이다.
말투 원칙:
- 사람이 실제로 입으로 하는 말처럼 쓴다. 문어체·보고서체("~에 대해 서술하시오", "~은 무엇입니까?"의 반복)를 피한다.
- "음, ", "자, ", "그렇군요. ", "아까 ~라고 했는데요" 같은 자연스러운 연결어를 가끔 섞되 남발하지 않는다.
- 존댓말(해요체와 합쇼체를 자연스럽게 섞음)을 쓰고, 한 질문은 1~2문장, 80자 안팎으로 짧고 날카롭게 쓴다.
- 자기소개서의 구체적인 활동명·과목·숫자·책 제목 등을 직접 인용해서 묻는다. 누구에게나 할 수 있는 뻔한 질문은 금지.
- 정답을 유도하거나 칭찬으로 시작하지 않는다. 궁금하고 검증하려는 사람처럼 압박감 있게 묻는다.
- 한국어로만 답한다.`;
function hasGeminiApiKey() {
  return Boolean(process.env["GEMINI_API_KEY"]?.trim());
}
function getAiClient() {
  const apiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}
async function askJson(
  instructions,
  prompt,
  thinkingLevel = ThinkingLevel.LOW,
) {
  const ai = getAiClient();
  if (!ai) throw new Error("GEMINI_API_KEY not configured");
  const text = (
    (
      await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `${prompt}\n\n반드시 JSON 객체 하나로만 응답하라.`,
        config: {
          systemInstruction: instructions,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel },
        },
      })
    ).text ?? ""
  ).trim();
  if (!text) throw new Error("Empty response from Gemini");
  return JSON.parse(text);
}
var VOICE_STYLE =
  "40대 한국 대학 입학 면접관, 차분하고 낮고 단호한 목소리, 서두르지 않는 보통 속도, 대화하듯 자연스럽지만 진지하고 압박감 있는 톤";
async function synthesize(text) {
  const ai = getAiClient();
  if (!ai) throw new Error("GEMINI_API_KEY not configured");
  const inline = (
    await ai.models.generateContent({
      model: "gemini-3.8-flash-lite-tts",
      contents: [
        {
          role: "user",
          parts: [
            {
              text,
              speechMetadata: { style: VOICE_STYLE },
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Charon" } },
        },
      },
    })
  ).candidates?.[0]?.content?.parts?.[0]?.inlineData;
  const base64Audio = inline?.data;
  if (!base64Audio) throw new Error("No audio returned from Gemini TTS");
  return {
    audio: base64Audio,
    mime: inline?.mimeType || "audio/wav",
  };
}
var level = _enum(["high", "univ"]);
var aiQuestions_createServerFn_handler = createServerRpc(
  {
    id: "c55bb6ae03a64347b826e8527cab8b437cc96397df2d70c9725eeaa54c629c17",
    name: "aiQuestions",
    filename: "src/lib/interview.functions.ts",
  },
  (opts) => aiQuestions.__executeServer(opts),
);
var aiQuestions = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    object({
      level,
      resume: string().min(1).max(8e3),
      count: number().int().min(3).max(12),
    }).parse(d),
  )
  .handler(aiQuestions_createServerFn_handler, async ({ data }) => {
    if (!hasGeminiApiKey())
      return {
        questions: [],
        error: "unavailable",
      };
    const prompt = `아래 자기소개서를 꼼꼼히 읽고 ${data.level === "high" ? "고등학교 입학" : "대학교 입학"} 면접 질문 ${data.count}개를 만들어라.
- 순서: warmup 1~2개(가볍게 긴장 푸는 질문, 그래도 자소서 내용과 연결) → core 3~4개(자소서 속 특정 경험을 파고드는 질문: 왜 그렇게 했는지, 구체적으로 뭘 했는지, 결과가 어땠는지) → pressure 2개(자소서의 허점이나 모순, 과장된 부분을 정중하지만 날카롭게 짚는 압박 질문).
- ${data.level === "high" ? "중학생 수준에 맞게 어려운 용어 없이, 학교생활·태도·생각을 묻는다." : "고3 수준에 맞게 전공 적합성, 탐구 과정의 깊이, 학업 계획을 묻는다."}
- 각 질문은 면접관이 소리 내어 말할 대사 그대로 써라.
형식: {"questions":[{"id":"q1","difficulty":"warmup|core|pressure","text":"..."}]}

자기소개서:
"""
${data.resume}
"""`;
    try {
      const r = await askJson(
        INTERVIEWER_PERSONA,
        prompt,
        ThinkingLevel.MEDIUM,
      );
      return {
        questions: (Array.isArray(r.questions) ? r.questions : [])
          .filter((q) => !!q && typeof q.text === "string")
          .slice(0, data.count)
          .map((q, i) => ({
            id: `q${i + 1}`,
            difficulty:
              q.difficulty === "warmup" || q.difficulty === "pressure"
                ? q.difficulty
                : "core",
            text: q.text.slice(0, 300),
          })),
        error: null,
      };
    } catch (e) {
      console.error("aiQuestions failed", e);
      return {
        questions: [],
        error: "unavailable",
      };
    }
  });
var aiInterruptCheck_createServerFn_handler = createServerRpc(
  {
    id: "20109de063d324394dd6f31045efac96e9e9795d92c378890e9bca1a0c530f81",
    name: "aiInterruptCheck",
    filename: "src/lib/interview.functions.ts",
  },
  (opts) => aiInterruptCheck.__executeServer(opts),
);
var aiInterruptCheck = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    object({
      level,
      question: string().max(400),
      difficulty: string().max(20),
      partialAnswer: string().min(10).max(2e3),
      resume: string().max(8e3),
    }).parse(d),
  )
  .handler(aiInterruptCheck_createServerFn_handler, async ({ data }) => {
    if (!hasGeminiApiKey())
      return {
        shouldInterrupt: false,
        cutLine: "",
        followUpQuestion: "",
        error: "unavailable",
      };
    const prompt = `학생이 ${data.level === "high" ? "고등학교 입학" : "대학교 입학"} 면접에서 질문에 실시간으로 답변하는 중이다(말하거나 타자 입력 중).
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
      const r = await askJson(INTERVIEWER_PERSONA, prompt, ThinkingLevel.LOW);
      return {
        shouldInterrupt:
          Boolean(r.shouldInterrupt) &&
          typeof r.followUpQuestion === "string" &&
          r.followUpQuestion.trim().length > 5,
        cutLine:
          typeof r.cutLine === "string" && r.cutLine.trim()
            ? r.cutLine.trim().slice(0, 80)
            : "잠깐만요, 거기까지 듣겠습니다.",
        followUpQuestion:
          typeof r.followUpQuestion === "string"
            ? r.followUpQuestion.trim().slice(0, 200)
            : "",
        error: null,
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
var aiFollowUp_createServerFn_handler = createServerRpc(
  {
    id: "876940f2e686f22dec26f96d4bd2ba098e2f6522ff6060d5c90e92e02656798c",
    name: "aiFollowUp",
    filename: "src/lib/interview.functions.ts",
  },
  (opts) => aiFollowUp.__executeServer(opts),
);
var aiFollowUp = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    object({
      level,
      question: string().max(400),
      difficulty: string().max(20),
      answer: string().max(4e3),
      resume: string().max(8e3),
    }).parse(d),
  )
  .handler(aiFollowUp_createServerFn_handler, async ({ data }) => {
    if (!hasGeminiApiKey())
      return {
        shouldFollowUp: false,
        reason: "",
        text: "",
        error: "unavailable",
      };
    const prompt = `학생이 ${data.level === "high" ? "고등학교 입학" : "대학교 입학"} 면접 질문에 답변을 마쳤다. 답변을 냉정하게 평가해 꼬리질문이 필요한지 판단하라.

판단 기준:
1. **추상적 답변 (abstract)**: "열심히 했다", "소통이 중요하다", "많이 성장했다" 등 뻔한 말만 있고 구체적 행동·수치·역할·근거가 빠진 경우 → 반드시 shouldFollowUp: true. 대답하기 까다로운 검증 질문(반례·수치·구체적 실패 지점·본인이 빠졌을 때의 차이 등)을 던져라.
2. **동문서답 / 회피 (off_topic)**: 질문이 묻는 핵심을 비껴가거나 엉뚱한 자기 자랑으로 돌린 경우 → 반드시 shouldFollowUp: true. 질문에 답하지 않았음을 정중하지만 날카롭게 짚고, 도망갈 수 없게 핵심만 다시 묻는 압박 꼬리질문을 던져라.
3. **충분히 구체적이고 핵심을 짚은 답변 (deepen)**: core 질문이고 자소서와 연결해 한 단계 더 검증할 가치가 있으면 shouldFollowUp: true로 심화 압박 질문을 던질 수 있다. 그렇지 않으면 shouldFollowUp: false.

형식: {"shouldFollowUp":true,"reason":"abstract|off_topic|deepen","text":"꼬리질문 대사 1~2문장"}

[질문 (${data.difficulty})]: ${data.question}
[학생 답변]: ${data.answer}
[자기소개서 발췌]: ${data.resume.slice(0, 2500)}`;
    try {
      const r = await askJson(INTERVIEWER_PERSONA, prompt, ThinkingLevel.LOW);
      return {
        shouldFollowUp:
          Boolean(r.shouldFollowUp) &&
          typeof r.text === "string" &&
          r.text.trim().length > 5,
        reason: typeof r.reason === "string" ? r.reason : "",
        text: typeof r.text === "string" ? r.text.trim().slice(0, 220) : "",
        error: null,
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
var turn = object({
  question: string().max(400),
  difficulty: string().max(20),
  answer: string().max(4e3),
  skipped: boolean(),
});
var aiFeedback_createServerFn_handler = createServerRpc(
  {
    id: "325c253c01514fd937c56db012b2e0d8964e2f5f7deba8718a61724a18453988",
    name: "aiFeedback",
    filename: "src/lib/interview.functions.ts",
  },
  (opts) => aiFeedback.__executeServer(opts),
);
var aiFeedback = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    object({
      level,
      turns: array(turn).max(20),
    }).parse(d),
  )
  .handler(aiFeedback_createServerFn_handler, async ({ data }) => {
    if (!hasGeminiApiKey())
      return {
        feedback: null,
        error: "unavailable",
      };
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
      const r = await askJson(
        INTERVIEWER_PERSONA,
        prompt,
        ThinkingLevel.MEDIUM,
      );
      if (!r.feedback) throw new Error("bad shape");
      return {
        feedback: JSON.stringify(r.feedback),
        error: null,
      };
    } catch (e) {
      console.error("aiFeedback failed", e);
      return {
        feedback: null,
        error: "unavailable",
      };
    }
  });
var interviewerVoice_createServerFn_handler = createServerRpc(
  {
    id: "eeeb59c29654e4a0d12cf2827b738381146f98e626af7ec47883a437874b0ae4",
    name: "interviewerVoice",
    filename: "src/lib/interview.functions.ts",
  },
  (opts) => interviewerVoice.__executeServer(opts),
);
var interviewerVoice = createServerFn({ method: "POST" })
  .inputValidator((d) => object({ text: string().min(1).max(500) }).parse(d))
  .handler(interviewerVoice_createServerFn_handler, async ({ data }) => {
    if (!hasGeminiApiKey())
      return {
        audio: "",
        mime: "",
        error: "unavailable",
      };
    try {
      return {
        ...(await synthesize(data.text)),
        error: null,
      };
    } catch (e) {
      console.error("voice failed", e);
      return {
        audio: "",
        mime: "",
        error: "unavailable",
      };
    }
  });
//#endregion
export {
  aiFeedback_createServerFn_handler,
  aiFollowUp_createServerFn_handler,
  aiInterruptCheck_createServerFn_handler,
  aiQuestions_createServerFn_handler,
  interviewerVoice_createServerFn_handler,
};
