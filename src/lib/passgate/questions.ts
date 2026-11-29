import type {
  InterviewLevel,
  InterviewQuestion,
  QuestionDifficulty,
} from "@/lib/passgate/types";

/**
 * Built-in question bank. Used when the AI edge function is unavailable
 * (no API key configured) so the app still runs end-to-end. Questions are
 * broad enough to pair with any 자기소개서 and still feel relevant.
 */

type BankEntry = { difficulty: QuestionDifficulty; text: string };

const HIGH_BANK: BankEntry[] = [
  {
    difficulty: "warmup",
    text: "자기소개서에 쓴 내용으로 본인을 한 번 더 간략히 소개해 보세요.",
  },
  {
    difficulty: "warmup",
    text: "우리 학교를 지원하게 된 가장 큰 이유는 무엇입니까?",
  },
  {
    difficulty: "core",
    text: "자기소개서에 쓴 활동 중, 본인에게 가장 큰 배움을 준 경험은 무엇이며 그 이유는?",
  },
  {
    difficulty: "core",
    text: "최근 실패나 좌절을 겪은 적이 있다면, 그 상황에서 무엇을 느꼈고 어떻게 대처했습니까?",
  },
  {
    difficulty: "core",
    text: "학교 생활 중 의견 충돌이 있었던 경험을 말하고, 그것을 어떻게 해결했는지 설명해 보세요.",
  },
  {
    difficulty: "core",
    text: "자기소개서에 쓴 진로 희망과 관련해, 지금까지 어떤 노력을 해왔습니까?",
  },
  {
    difficulty: "core",
    text: "가장 존경하는 인물은 누구이며, 그 인물의 어떤 점을 본받고 싶습니까?",
  },
  {
    difficulty: "core",
    text: "최근 읽은 책이나 본 영상 중 인상 깊었던 것을 하나 고르고, 왜 그랬는지 설명해 보세요.",
  },
  {
    difficulty: "pressure",
    text: "지금까지 답변은 전부 준비한 것처럼 들렸습니다. 준비하지 않은 질문을 드리죠. 오늘 본인이 느낀 가장 강한 감정은 무엇이었으며, 왜 그랬습니까?",
  },
  {
    difficulty: "pressure",
    text: "같은 반 친구가 본인의 자기소개서 내용과 정반대로 행동한다고 가정해 봅시다. 본인은 그 친구에게 어떻게 대하겠습니까?",
  },
  {
    difficulty: "pressure",
    text: "5초 안에 답하십시오. 본인의 가장 큰 단점 하나를 말하고, 그것이 학교생활에 어떤 영향을 줄 수 있는지 설명하시오.",
  },
  {
    difficulty: "pressure",
    text: "본인이 리더가 되어야 할 상황에서, 팀원 대부분이 본인의 의견에 반대한다면 어떻게 하겠습니까?",
  },
  {
    difficulty: "pressure",
    text: "오늘 면접에서 본인이 가장 답변하기 어려웠던 질문은 무엇이며, 왜 그렇습니까?",
  },
];

const UNIV_BANK: BankEntry[] = [
  {
    difficulty: "warmup",
    text: "자기소개서를 바탕으로, 본인을 1분 이내로 소개해 보십시오.",
  },
  {
    difficulty: "warmup",
    text: "본인이 지원한 전공을 선택한 계기는 무엇입니까?",
  },
  {
    difficulty: "core",
    text: "자기소개서에 기재한 활동 중 본인의 전공 적합성을 가장 잘 보여주는 것을 고르고, 그 이유를 설명하시오.",
  },
  {
    difficulty: "core",
    text: "고등학교 때 가장 몰입했던 학습 경험을 말하고, 그것이 본인에게 어떤 의미인지 설명해 보세요.",
  },
  {
    difficulty: "core",
    text: "본인의 생기부나 자소서에 적힌 활동에서, 가장 큰 실패를 경험한 적이 있다면 그 과정과 배움을 말하시오.",
  },
  {
    difficulty: "core",
    text: "자기소개서에 쓴 진로 계획이 있다면, 대학 입학 후 그것을 어떻게 실현할 것입니까?",
  },
  {
    difficulty: "core",
    text: "최근 사회 이슈 중 본인 전공과 관련된 것을 하나 고르고, 본인의 생각을 말해 보세요.",
  },
  {
    difficulty: "core",
    text: "본인이 속한 집단에서 갈등을 해결했던 경험을 말하고, 그 과정에서 본인의 역할은 무엇이었습니까?",
  },
  {
    difficulty: "pressure",
    text: "지금 답변들은 너무 정돈되어 있습니다. 당황하실 수 있지만, 본인이 자기소개서에 쓰지 않은 약점 하나를 말씀해 주세요.",
  },
  {
    difficulty: "pressure",
    text: "5초 안에 답하십시오. 본인을 한 단어로 표현하고, 그 이유를 설명하시오.",
  },
  {
    difficulty: "pressure",
    text: "동기가 본인보다 성적이 좋고 활동도 뛰어나다고 가정합시다. 본인은 그 동기와 어떻게 차별화되는 본인만의 강점이 있습니까?",
  },
  {
    difficulty: "pressure",
    text: "면접관이 본인의 자소서 내용 중 한 문장을 의심하고 있다고 느낀다면, 본인은 어떻게 대처하겠습니까?",
  },
  {
    difficulty: "pressure",
    text: "본인이 대학에 입학하면 가장 먼저 하고 싶은 일은 무엇입니까? 단, 전공 수업은 제외합니다.",
  },
];

export function buildFallbackQuestions(
  level: InterviewLevel,
): InterviewQuestion[] {
  const bank = level === "high" ? HIGH_BANK : UNIV_BANK;
  return bank.map((q, i) => ({
    id: `fb-${i}`,
    difficulty: q.difficulty,
    text: q.text,
  }));
}
