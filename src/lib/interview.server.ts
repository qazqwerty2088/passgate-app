import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export const INTERVIEWER_PERSONA = `너는 실제 한국 입시 면접장에 앉아 있는 15년 차 입학사정관(면접관)이다.
말투 원칙:
- 사람이 실제로 입으로 하는 말처럼 쓴다. 문어체·보고서체("~에 대해 서술하시오", "~은 무엇입니까?"의 반복)를 피한다.
- "음, ", "자, ", "그렇군요. ", "아까 ~라고 했는데요" 같은 자연스러운 연결어를 가끔 섞되 남발하지 않는다.
- 존댓말(해요체와 합쇼체를 자연스럽게 섞음)을 쓰고, 한 질문은 1~2문장, 80자 안팎으로 짧고 날카롭게 쓴다.
- 자기소개서의 구체적인 활동명·과목·숫자·책 제목 등을 직접 인용해서 묻는다. 누구에게나 할 수 있는 뻔한 질문은 금지.
- 정답을 유도하거나 칭찬으로 시작하지 않는다. 궁금하고 검증하려는 사람처럼 압박감 있게 묻는다.
- 한국어로만 답한다.`;

function readDotEnvKey(name: string): string | undefined {
  try {
    const envPath = resolve(process.cwd(), ".env");
    if (!existsSync(envPath)) return undefined;
    const raw = readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      if (k !== name) continue;
      let v = trimmed.slice(eq + 1).trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      ) {
        v = v.slice(1, -1);
      }
      return v || undefined;
    }
  } catch {
    /* ignore fs errors */
  }
  return undefined;
}

function getGeminiApiKey(): string | undefined {
  const fromEnv = process.env["GEMINI_API_KEY"]?.trim();
  if (fromEnv) return fromEnv;
  return readDotEnvKey("GEMINI_API_KEY");
}

export function hasGeminiApiKey(): boolean {
  return Boolean(getGeminiApiKey());
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export async function askJson(
  instructions: string,
  prompt: string,
  thinkingLevel: ThinkingLevel = ThinkingLevel.LOW,
): Promise<unknown> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY not configured");
  }

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `${prompt}\n\n반드시 JSON 객체 하나로만 응답하라.`,
    config: {
      systemInstruction: instructions,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingLevel },
    },
  });

  const text = (response.text ?? "").trim();
  if (!text) {
    throw new Error("Empty response from Gemini");
  }
  return JSON.parse(text);
}

const VOICE_STYLE =
  "40대 한국 대학 입학 면접관, 차분하고 낮고 단호한 목소리, 서두르지 않는 보통 속도, 대화하듯 자연스럽지만 진지하고 압박감 있는 톤";

export async function synthesize(
  text: string,
): Promise<{ audio: string; mime: string }> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY not configured");
  }

  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash-lite-tts",
    contents: [
      {
        role: "user",
        parts: [
          {
            text,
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
  });

  const inline = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  const base64Audio = inline?.data;
  if (!base64Audio) {
    throw new Error("No audio returned from Gemini TTS");
  }

  return {
    audio: base64Audio,
    mime: inline?.mimeType || "audio/wav",
  };
}
