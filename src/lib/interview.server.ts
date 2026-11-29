import { generateResponse, generateSpeech } from "@lovable.dev/ai-gateway";

export const INTERVIEWER_PERSONA = `너는 실제 한국 입시 면접장에 앉아 있는 15년 차 입학사정관(면접관)이다.
말투 원칙:
- 사람이 실제로 입으로 하는 말처럼 쓴다. 문어체·보고서체("~에 대해 서술하시오", "~은 무엇입니까?"의 반복)를 피한다.
- "음, ", "자, ", "그렇군요. ", "아까 ~라고 했는데요" 같은 자연스러운 연결어를 가끔 섞되 남발하지 않는다.
- 존댓말(해요체와 합쇼체를 자연스럽게 섞음)을 쓰고, 한 질문은 1~2문장, 70자 안팎으로 짧게.
- 자기소개서의 구체적인 활동명·과목·숫자·책 제목 등을 직접 인용해서 묻는다. 누구에게나 할 수 있는 뻔한 질문은 금지.
- 정답을 유도하거나 칭찬으로 시작하지 않는다. 궁금해서 묻는 사람처럼 묻는다.
- 한국어로만 답한다.`;

function outputText(r: unknown): string {
  const out = (r as { output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> }).output ?? [];
  return out
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text" && typeof c.text === "string")
    .map((c) => c.text ?? "")
    .join("");
}

export async function askJson(instructions: string, prompt: string): Promise<unknown> {
  const r = await generateResponse({
    model: "openai/gpt-6.1-sol",
    instructions,
    input: [{ role: "user", content: prompt + "\n\n반드시 JSON 객체 하나로만 응답하라." }],
    text: { format: { type: "json_object" } },
  });
  return JSON.parse(outputText(r));
}

const VOICE_STYLE = `다음 문장을 실제 한국 대학 입학 면접관이 말하듯 읽어줘.
40대 교수, 차분하고 낮은 목소리, 서두르지 않는 보통 속도.
문장 사이에 자연스럽게 숨을 쉬고, 질문 끝은 살짝 올려서 진짜 궁금한 듯이.
책 읽듯 또박또박 끊지 말고, 대화하듯 편안하지만 진지하게. 문장만 읽고 다른 말은 덧붙이지 마.
문장: `;

export async function synthesize(text: string): Promise<{ audio: string; mime: string }> {
  const bin = await generateSpeech({
    model: "google/gemini-2.5-flash-tts",
    contents: [{ role: "user", parts: [{ text: VOICE_STYLE + text }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Charon" } } },
    },
  });
  const buf = new Uint8Array(await bin.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { audio: btoa(s), mime: bin.contentType || "audio/wav" };
}
