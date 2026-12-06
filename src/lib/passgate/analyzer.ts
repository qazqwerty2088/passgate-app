/**
 * Korean text analyzer — pure browser-side, no API.
 * Extracts meaningful keywords from a 자기소개서, categorizes them into
 * activity / value / academic / conflict / leadership themes, and scores
 * answer quality by length, structure, and keyword coverage.
 */
import {
  analyzeTextQuality,
  isGibberishToken,
  type TextQualityReport,
} from "./textQuality.ts";

// ---------- Stopwords & filler ----------
const STOPWORDS = new Set([
  "저는",
  "저의",
  "저를",
  "저에게",
  "제가",
  "제",
  "나는",
  "내",
  "나를",
  "그리고",
  "그러나",
  "하지만",
  "그래서",
  "그래도",
  "그",
  "그런",
  "그렇게",
  "또한",
  "또",
  "및",
  "등",
  "등의",
  "이",
  "그",
  "저",
  "것",
  "수",
  "때",
  "때문",
  "때문에",
  "대해",
  "대한",
  "대한해",
  "위해",
  "위한",
  "위하여",
  "통해",
  "통하여",
  "통한",
  "대로",
  "처럼",
  "같이",
  "정도",
  "무렵",
  "즈음",
  "까지",
  "부터",
  "에서",
  "에게서",
  "한테",
  "한테서",
  "으로",
  "로",
  "로서",
  "로써",
  "에",
  "에게",
  "의",
  "를",
  "을",
  "가",
  "이",
  "은",
  "는",
  "도",
  "만",
  "까지",
  "마저",
  "조차",
  "야말로",
  "이야말로",
  "하며",
  "하면서",
  "하면서도",
  "하다",
  "한다",
  "했다",
  "하였다",
  "합니다",
  "했습니다",
  "하는",
  "하던",
  "하였던",
  "했던",
  "함",
  "함에",
  "일",
  "때",
  "때문에",
  "경우",
  "경우에",
  "경우에는",
  "경우도",
  "경우에는",
  "것을",
  "것이",
  "것은",
  "것도",
  "것 같",
  "것 같아",
  "것 같습니다",
  "것 같습니다만",
  "있다",
  "있었다",
  "있는",
  "있었던",
  "있으며",
  "있어",
  "있어서",
  "없다",
  "없었다",
  "없는",
  "없으며",
  "없어",
  "없어서",
  "되다",
  "되었다",
  "된",
  "되는",
  "되며",
  "되어",
  "되어서",
  "아니다",
  "아니라",
  "아닌",
  "아니며",
  "같다",
  "같은",
  "같았",
  "같으면",
  "보다",
  "보다도",
  "보다는",
  "같이",
  "이렇게",
  "저렇게",
  "그렇게",
  "어떻게",
  "어떤",
  "무엇",
  "무슨",
  "어느",
  "누구",
  "누가",
  "어디",
  "언제",
  "왜",
  "어떻",
  "이",
  "그",
  "저",
  "더",
  "덜",
  "매우",
  "정말",
  "진짜",
  "너무",
  "아주",
  "꽤",
  "좀",
  "조금",
  "많이",
  "많은",
  "많았",
  "적은",
  "적다",
  "적었",
  "한",
  "두",
  "세",
  "네",
  "이러한",
  "저러한",
  "그러한",
  "이런",
  "저런",
  "그런",
  "본인",
  "자신",
  "우리",
  "우리의",
  "저희",
  "저희의",
  "당시",
  "당시에",
  "그당시",
  "당시의",
  "이후",
  "이후에",
  "이후로",
  "이전",
  "이전에",
  "이전으로",
  "현재",
  "지금",
  "오늘",
  "내일",
  "어제",
  "그저께",
  "미래",
  "과거",
  "최근",
  "최근에",
  "항상",
  "자주",
  "가끔",
  "때때로",
  "종종",
  "매번",
  "이번",
  "다음",
  "이전",
]);

// ---------- Theme dictionaries ----------

// Each theme: keyword stems that, if found in the resume, signal that theme.
export type Theme =
  | "activity"
  | "leadership"
  | "conflict"
  | "value"
  | "academic"
  | "creativity"
  | "service"
  | "failure"
  | "career";

export const THEME_LABELS: Record<Theme, string> = {
  activity: "활동",
  leadership: "리더십",
  conflict: "갈등 해결",
  value: "가치관",
  academic: "학업",
  creativity: "창의성",
  service: "봉사",
  failure: "실패 극복",
  career: "진로",
};

const THEME_KEYWORDS: Record<Theme, string[]> = {
  activity: [
    "동아리",
    "활동",
    "참여",
    "프로젝트",
    "발표",
    "공연",
    "전시",
    "대회",
    "행사",
    "모임",
    "소모임",
    "준비",
    "기획",
    "진행",
    "운영",
    "참가",
    "캠프",
    "탐방",
    "체험",
    "체험학습",
    "수학여행",
    "현장체험",
  ],
  leadership: [
    "회장",
    "부회장",
    "대표",
    "리더",
    "팀장",
    "반장",
    "임원",
    "위원장",
    "학급",
    "학생회",
    "간사",
    "총무",
    "기장",
    "모집",
    "이끌",
    "이끌며",
    "조율",
    "조율하",
    "이끌고",
    "이끌었",
    "조직",
    "조직하",
  ],
  conflict: [
    "갈등",
    "충돌",
    "싸움",
    "다툼",
    "오해",
    "다투",
    "대립",
    "의견 차이",
    "의견충돌",
    "불화",
    "마찰",
    "갈등을",
    "해결",
    "중재",
    "화해",
    "사과",
    "대화로",
    "대화를",
    "타협",
    "양보",
    "설득",
  ],
  value: [
    "가치",
    "가치관",
    "신념",
    "믿음",
    "철학",
    "원칙",
    "태도",
    "마음가짐",
    "인생관",
    "세상을",
    "세상에",
    "삶을",
    "삶에",
    "중요하다고",
    "중요하게",
    "생각하",
    "느끼",
    "깨달",
    "배움",
    "교훈",
    "교훈을",
    "깨달음",
  ],
  academic: [
    "공부",
    "학습",
    "과목",
    "수업",
    "성적",
    "점수",
    "시험",
    "중간고사",
    "기말고사",
    "모의고사",
    "탐구",
    "과제",
    "리포트",
    "발표",
    "독서",
    "독서를",
    "읽고",
    "읽은",
    "분석",
    "토론",
    "실험",
    "연구",
    "논문",
    "논리",
    "논리적",
    "비판",
    "비판적",
    "사고",
    "사고력",
  ],
  creativity: [
    "창의",
    "창의력",
    "창의적",
    "아이디어",
    "아이디어를",
    "새롭게",
    "새로운",
    "독창",
    "독창적",
    "기획",
    "기획하",
    "디자인",
    "만들",
    "만들었",
    "창작",
    "발명",
    "개발",
    "개발하",
    "구상",
    "구상하",
    "혁신",
  ],
  service: [
    "봉사",
    "봉사활동",
    "자원봉사",
    "기부",
    "헌혈",
    "도움",
    "도와",
    "도왔",
    "봉사를",
    "봉사하",
    "기부금",
    "모금",
    "캠페인",
    "연대",
    "나눔",
    "나누",
    "봉사단",
    "자원봉사자",
  ],
  failure: [
    "실패",
    "실패를",
    "실패하",
    "실패했",
    "좌절",
    "좌절을",
    "좌절하",
    "실수",
    "실수를",
    "실수하",
    "실수했",
    "포기",
    "포기하",
    "포기했",
    "어려움",
    "어려웠",
    "힘들",
    "힘들었",
    "극복",
    "극복하",
    "극복했",
    "다시",
    "다시 일어",
    "되짚",
    "반성",
    "반성하",
  ],
  career: [
    "진로",
    "진로를",
    "꿈",
    "꿈을",
    "장래",
    "희망",
    "목표",
    "목표를",
    "비전",
    "계획",
    "계획을",
    "전공",
    "전공을",
    "학과",
    "학과를",
    "직업",
    "되고",
    "되고싶",
    "되고 싶",
    "꿈꾸",
    "꿈꿨",
    "살고",
  ],
};

// Majors / fields often mentioned in 대학 자소서
const MAJOR_HINTS: { kw: string; label: string }[] = [
  { kw: "컴퓨터", label: "컴퓨터·IT" },
  { kw: "소프트웨어", label: "소프트웨어" },
  { kw: "코딩", label: "소프트웨어" },
  { kw: "프로그래밍", label: "소프트웨어" },
  { kw: "의학", label: "의학" },
  { kw: "의사", label: "의학" },
  { kw: "간호", label: "간호" },
  { kw: "약학", label: "약학" },
  { kw: "법", label: "법학" },
  { kw: "법학", label: "법학" },
  { kw: "경영", label: "경영" },
  { kw: "경제", label: "경제" },
  { kw: "무역", label: "무역" },
  { kw: "교육", label: "교육" },
  { kw: "교사", label: "교육" },
  { kw: "심리", label: "심리" },
  { kw: "사회", label: "사회과학" },
  { kw: "정치", label: "정치외교" },
  { kw: "언론", label: "언론정보" },
  { kw: "물리", label: "물리" },
  { kw: "화학", label: "화학" },
  { kw: "생물", label: "생명과학" },
  { kw: "수학", label: "수학" },
  { kw: "통계", label: "통계" },
  { kw: "건축", label: "건축" },
  { kw: "토목", label: "토목" },
  { kw: "기계", label: "기계공학" },
  { kw: "전자", label: "전자공학" },
  { kw: "전기", label: "전기공학" },
  { kw: "디자인", label: "디자인" },
  { kw: "미술", label: "미술" },
  { kw: "음악", label: "음악" },
  { kw: "체육", label: "체육" },
  { kw: "문학", label: "문학" },
  { kw: "문화", label: "문화콘텐츠" },
  { kw: "역사", label: "역사" },
  { kw: "철학", label: "철학" },
  { kw: "외교", label: "외교" },
  { kw: "국제", label: "국제학" },
  { kw: "환경", label: "환경" },
  { kw: "에너지", label: "에너지" },
  { kw: "바이오", label: "바이오" },
  { kw: "생명", label: "생명과학" },
];

// ---------- Tokenizer ----------

/**
 * Korean text needs morpheme-ish splitting. We don't have a morphological
 * analyzer, so we use a heuristic: split on whitespace and punctuation,
 * then strip common suffixes/particles from each token to get a stem.
 */
const SUFFIXES = [
  "에서는",
  "에서도",
  "에서의",
  "에서",
  "으로는",
  "으로도",
  "으로의",
  "으로",
  "에서부터",
  "로서는",
  "로서도",
  "로서의",
  "로서",
  "로써",
  "로는",
  "로도",
  "로의",
  "에서",
  "에게는",
  "에게도",
  "에게",
  "한테는",
  "한테도",
  "한테",
  "하고는",
  "하고도",
  "하고",
  "하며는",
  "하며도",
  "하며",
  "하면서도",
  "하면서",
  "하다가",
  "하다면",
  "하더라도",
  "한다면",
  "한다면",
  "합니다만",
  "합니다",
  "했습니다",
  "했다가",
  "했다면",
  "했더라도",
  "하였습니다",
  "하였다",
  "하였던",
  "하였음",
  "했음",
  "했었",
  "하겠",
  "하겠다",
  "하겠습니다",
  "할",
  "할수",
  "할 수",
  "하는",
  "하던",
  "했던",
  "하려",
  "하려고",
  "하려면",
  "하기에",
  "하기",
  "하러",
  "하러가",
  "하며서",
  "하며",
  "한다는",
  "했다는",
  "하였다는",
  "하다는",
  "들을",
  "들에",
  "들로",
  "들과",
  "들에게",
  "들",
  "에서",
  "에서의",
  "에서는",
  "에서도",
  "의",
  "에",
  "에게",
  "에서",
  "로",
  "으로",
  "와",
  "과",
  "를",
  "을",
  "가",
  "이",
  "은",
  "는",
  "도",
  "만",
  "까지",
  "부터",
  "마저",
  "조차",
  "처럼",
  "같이",
  "보다",
  "마다",
  "마저",
  "이나",
  "나",
  "이며",
  "며",
  "이고",
  "고",
  "이며",
  "며",
  "했",
  "하",
  "함",
  "함",
  "됨",
  "임",
];

function stemize(token: string): string {
  let t = token.trim();
  if (!t) return "";
  // strip trailing punctuation
  t = t.replace(/[.,!?;:·…""''「」『』()()[\]{}<>\-–—~*&^%$#@]+$/g, "");
  t = t.replace(/^[.,!?;:·…""''「」『』()()[\]{}<>\-–—~*&^%$#@]+/g, "");
  if (!t) return "";
  // try stripping longest suffixes first
  for (const s of SUFFIXES) {
    if (s.length >= 2 && t.length > s.length && t.endsWith(s)) {
      const stem = t.slice(0, t.length - s.length);
      if (stem.length >= 2) return stem;
    }
  }
  return t;
}

export function tokenize(text: string): string[] {
  const raw = text
    .replace(/\s+/g, " ")
    .split(/[\s,.•·…]+/)
    .map((w) => w.trim())
    .filter(Boolean);
  const stems: string[] = [];
  for (const w of raw) {
    if (isGibberishToken(w)) continue;
    const s = stemize(w);
    if (
      s.length >= 2 &&
      !STOPWORDS.has(s) &&
      !STOPWORDS.has(w) &&
      !isGibberishToken(s) &&
      !/[ㄱ-ㅎㅏ-ㅣ]/.test(s)
    ) {
      stems.push(s);
    }
  }
  return stems;
}

// ---------- Keyword extraction ----------

export type Keyword = {
  word: string;
  count: number;
  themes: Theme[];
};

export type Analysis = {
  keywords: Keyword[];
  themes: Theme[];
  majorHints: string[];
  sentences: string[];
  quality: TextQualityReport;
  stats: {
    charCount: number;
    sentenceCount: number;
    avgSentenceLen: number;
  };
};

export function analyzeText(text: string): Analysis {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentences = clean
    .split(/[.!?。！？\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  const stems = tokenize(clean);

  // count frequencies
  const freq = new Map<string, number>();
  for (const s of stems) {
    freq.set(s, (freq.get(s) ?? 0) + 1);
  }

  // map stems to themes
  const stemThemes = new Map<string, Theme[]>();
  for (const [theme, kws] of Object.entries(THEME_KEYWORDS) as [
    Theme,
    string[],
  ][]) {
    for (const kw of kws) {
      // a stem matches a theme keyword if either contains the other (Korean agglutination)
      for (const stem of freq.keys()) {
        if (stem.includes(kw) || kw.includes(stem)) {
          const arr = stemThemes.get(stem) ?? [];
          if (!arr.includes(theme)) arr.push(theme);
          stemThemes.set(stem, arr);
        }
      }
    }
  }

  const keywords: Keyword[] = Array.from(freq.entries())
    .map(([word, count]) => ({
      word,
      count,
      themes: stemThemes.get(word) ?? [],
    }))
    .filter((k) => k.count >= 1 && k.word.length >= 2)
    .sort((a, b) => b.count - a.count || b.word.length - a.word.length)
    .slice(0, 40);

  // aggregate themes by score (sum of keyword counts that map to theme)
  const themeScore = new Map<Theme, number>();
  for (const k of keywords) {
    for (const t of k.themes) {
      themeScore.set(t, (themeScore.get(t) ?? 0) + k.count);
    }
  }
  const themes = Array.from(themeScore.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([t]) => t);

  // major hints
  const majorHints: string[] = [];
  for (const m of MAJOR_HINTS) {
    if (clean.includes(m.kw) && !majorHints.includes(m.label)) {
      majorHints.push(m.label);
    }
  }

  const quality = analyzeTextQuality(clean);

  return {
    keywords,
    themes,
    majorHints,
    sentences,
    quality,
    stats: {
      charCount: clean.replace(/\s/g, "").length,
      sentenceCount: sentences.length,
      avgSentenceLen:
        sentences.length === 0
          ? 0
          : Math.round(
              sentences.reduce((s, x) => s + x.length, 0) / sentences.length,
            ),
    },
  };
}

// ---------- Answer quality scoring ----------

export type AnswerScore = {
  content: number; // relevant content / keyword coverage
  clarity: number; // length & structure
  attitude: number; // presence of reflection / specifics
  total: number;
  keywords: string[];
  issues: string[];
};

/**
 * Score a user answer against the question and (optionally) the resume.
 * Pure heuristic — no LLM. Designed to feel fair and give useful signal.
 */
export function scoreAnswer(
  answer: string,
  question: string,
  resumeAnalysis?: Analysis,
): AnswerScore {
  const issues: string[] = [];
  const clean = answer.replace(/\s+/g, " ").trim();
  const charCount = clean.replace(/\s/g, "").length;
  const quality = analyzeTextQuality(clean);
  if (quality.isGibberish) {
    return {
      content: 8,
      clarity: 10,
      attitude: 12,
      total: 10,
      keywords: ["무의미한 입력"],
      issues: [
        quality.reason ||
          "문장이 아닌 무의미한 문자열(키보드 연타 등)이 입력되었습니다.",
      ],
    };
  }
  const answerStems = new Set(tokenize(clean));
  const questionStems = new Set(tokenize(question));

  // --- content: keyword overlap with question + resume themes
  let content = 40;
  if (charCount === 0) content = 0;
  else {
    // overlap with question keywords
    let qOverlap = 0;
    questionStems.forEach((s) => {
      if (answerStems.has(s)) qOverlap += 1;
    });
    const qRatio = questionStems.size
      ? Math.min(1, qOverlap / Math.max(3, questionStems.size * 0.4))
      : 0.3;
    // resume theme coverage
    let themeHits = 0;
    if (resumeAnalysis) {
      for (const kw of resumeAnalysis.keywords.slice(0, 15)) {
        if (answerStems.has(kw.word)) themeHits += 1;
      }
    }
    const themeRatio = resumeAnalysis ? Math.min(1, themeHits / 5) : 0.3;
    content = Math.round(30 + qRatio * 35 + themeRatio * 35);
    if (qOverlap === 0)
      issues.push("질문의 핵심 단어가 답변에 거의 보이지 않습니다.");
    if (resumeAnalysis && themeHits === 0)
      issues.push("자기소개서의 경험이 답변에 연결되지 않았습니다.");
  }

  // --- clarity: length and sentence structure
  let clarity = 40;
  if (charCount === 0) clarity = 0;
  else {
    const sentences = clean
      .split(/[.!?。！？]+/)
      .filter((s) => s.trim().length >= 5);
    const lenScore =
      charCount < 20
        ? 15
        : charCount < 60
          ? 35
          : charCount < 150
            ? 60
            : charCount < 400
              ? 85
              : 75; // too long = rambling
    const structScore =
      sentences.length === 0
        ? 10
        : sentences.length === 1
          ? 45
          : Math.min(90, 45 + sentences.length * 12);
    clarity = Math.round(lenScore * 0.55 + structScore * 0.45);
    if (charCount < 30)
      issues.push("답변이 너무 짧습니다. 구체적 예시를 더해 보세요.");
    if (charCount > 500)
      issues.push("답변이 다소 깁니다. 핵심을 먼저 말하는 것이 좋습니다.");
    if (sentences.length <= 1 && charCount > 40)
      issues.push("문장이 한두 개로 끝났습니다. 구조를 나누어 말해 보세요.");
  }

  // --- attitude: reflection markers, specifics, confidence words
  let attitude = 40;
  if (charCount === 0) attitude = 0;
  else {
    const reflection = [
      "배웠",
      "깨달",
      "느꼈",
      "깨달았",
      "배운점",
      "배운 점",
      "느낀점",
      "느낀 점",
      "반성",
      "되짚",
      "생각하",
      "느끼",
      "깨닫",
    ];
    const specifics = [
      "예를",
      "예를들면",
      "예를 들면",
      "구체적",
      "구체적으로",
      "예컨대",
      "예시",
      "사례",
      "경우",
      "상황",
      "당시",
      "그때",
      "그당시",
      "예를",
    ];
    const confident = [
      "저는",
      "제가",
      "확신",
      "자신",
      "있다고",
      "말씀드",
      "생각합니다",
      "믿습니다",
      "확신합니다",
    ];
    const hedging = [
      "글쎄",
      "잘모르",
      "잘 모르",
      "그냥",
      "별로",
      "모르겠",
      "또래와비슷",
    ];
    let r = 0,
      sp = 0,
      c = 0,
      h = 0;
    for (const w of reflection) if (clean.includes(w)) r++;
    for (const w of specifics) if (clean.includes(w)) sp++;
    for (const w of confident) if (clean.includes(w)) c++;
    for (const w of hedging) if (clean.includes(w)) h++;
    attitude = Math.round(35 + r * 12 + sp * 10 + c * 6 - h * 12);
    attitude = Math.max(10, Math.min(95, attitude));
    if (r === 0) issues.push("활동에서 무엇을 배웠는지 정리해 보세요.");
    if (sp === 0 && charCount > 40)
      issues.push(
        "구체적 사례나 상황을 하나 이상 덧붙이면 설득력이 올라갑니다.",
      );
    if (h > 0)
      issues.push(
        '회피성 표현("글쎄", "잘 모르겠다" 등)이 보입니다. 단호하게 말해 보세요.',
      );
  }

  const total = Math.round(content * 0.4 + clarity * 0.3 + attitude * 0.3);

  // extract keywords from the answer
  const aStems = tokenize(clean);
  const aFreq = new Map<string, number>();
  for (const s of aStems) aFreq.set(s, (aFreq.get(s) ?? 0) + 1);
  const answerKeywords = Array.from(aFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w);

  return {
    content: Math.max(0, Math.min(100, content)),
    clarity: Math.max(0, Math.min(100, clarity)),
    attitude: Math.max(0, Math.min(100, attitude)),
    total: Math.max(0, Math.min(100, total)),
    keywords: answerKeywords,
    issues,
  };
}
