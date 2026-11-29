/**
 * Local AI engine — 100% browser-side, no API key.
 * Generates resume-tailored interview questions, follow-up (꼬리질문)
 * probes, and feedback using Korean keyword/theme analysis.
 */

import type {
  Analysis,
  AnswerScore,
  Theme,
} from '@/lib/passgate/analyzer';
import {
  analyzeText,
  scoreAnswer,
  THEME_LABELS,
} from '@/lib/passgate/analyzer';
import type {
  FeedbackItem,
  FeedbackSummary,
  InterviewLevel,
  InterviewQuestion,
  QuestionDifficulty,
} from '@/lib/passgate/types';

// ---------- Resume-based question generation ----------

type QuestionTemplate = {
  difficulty: QuestionDifficulty;
  // returns the question text, or null if template doesn't apply
  build: (a: Analysis, level: InterviewLevel) => string | null;
};

const TEMPLATES: QuestionTemplate[] = [
  // warmup — intro
  {
    difficulty: 'warmup',
    build: (_a, level) =>
      level === 'high'
        ? '자기소개서에 쓴 내용으로 본인을 한 번 더 간략히 소개해 보세요.'
        : '자기소개서를 바탕으로, 본인을 1분 이내로 소개해 보십시오.',
  },
  // warmup — motive based on detected major
  {
    difficulty: 'warmup',
    build: (a, level) => {
      if (a.majorHints.length === 0) return null;
      const m = a.majorHints[0];
      return level === 'high'
        ? `${m} 분야에 관심을 가지게 된 계기가 무엇입니까?`
        : `본인이 지원한 ${m} 전공을 선택하게 된 직접적인 계기는 무엇입니까?`;
    },
  },
  // warmup — school motive (high school)
  {
    difficulty: 'warmup',
    build: (_a, level) =>
      level === 'high'
        ? '우리 학교를 지원하게 된 가장 큰 이유는 무엇입니까?'
        : '우리 학교·학과를 지원하게 된 가장 큰 이유는 무엇입니까?',
  },
  // core — activity themed
  {
    difficulty: 'core',
    build: (a, _level) => {
      const actKw = a.keywords.find((k) => k.themes.includes('activity'));
      if (!actKw) return null;
      return `자기소개서에 적으신 "${actKw.word}" 관련 활동에서, 본인이 구체적으로 어떤 역할을 했는지 설명하십시오.`;
    },
  },
  // core — leadership themed
  {
    difficulty: 'core',
    build: (a, _level) => {
      if (!a.themes.includes('leadership')) return null;
      return '자소서에 리더로서 이끌었던 경험이 보입니다. 그 상황에서 가장 판단이 어려웠던 순간은 언제였으며, 어떻게 결정했습니까?';
    },
  },
  // core — conflict themed
  {
    difficulty: 'core',
    build: (a, _level) => {
      if (!a.themes.includes('conflict')) return null;
      return '자기소개서에 언급된 갈등 상황에서, 상대방의 입장은 어떠했으며 본인은 그것을 어떻게 이해하려 노력했습니까?';
    },
  },
  // core — value themed
  {
    difficulty: 'core',
    build: (a, _level) => {
      if (!a.themes.includes('value')) return null;
      return '자소서에 적으신 가치관이나 신념을, 실제 행동으로 옮긴 구체적 사례 하나를 말씀해 주십시오.';
    },
  },
  // core — academic themed
  {
    difficulty: 'core',
    build: (a, level) => {
      if (!a.themes.includes('academic')) return null;
      return level === 'high'
        ? '가장 몰입했던 학습 경험이 있다면, 그 과정에서 겪은 어려움과 극복 방법을 말하시오.'
        : '고등학교 때 가장 몰입했던 학습 경험을 말하고, 그것이 본인 전공 적합성과 어떻게 연결되는지 설명하시오.';
    },
  },
  // core — creativity themed
  {
    difficulty: 'core',
    build: (a, _level) => {
      if (!a.themes.includes('creativity')) return null;
      return '자소서의 창의적 활동 중, 기존 방식과 달리 시도했던 점이 있다면 그 아이디어가 어떻게 현실로 이어졌는지 설명하시오.';
    },
  },
  // core — service themed
  {
    difficulty: 'core',
    build: (a, _level) => {
      if (!a.themes.includes('service')) return null;
      return '봉사·나눔 활동을 통해 본인이 변화한 점이 있다면, 그것이 일상에 어떻게 이어지고 있습니까?';
    },
  },
  // core — failure themed
  {
    difficulty: 'core',
    build: (a, _level) => {
      if (!a.themes.includes('failure')) return null;
      return '자소서에 적으신 실패나 좌절 경험에서, 본인이 스스로에게 던진 질문은 무엇이었습니까?';
    },
  },
  // core — career themed
  {
    difficulty: 'core',
    build: (a, level) => {
      if (!a.themes.includes('career') && a.majorHints.length === 0) return null;
      return level === 'high'
        ? '자소서에 적은 진로 희망과 관련해, 지금까지 본인이 직접 해 온 구체적 노력을 말하시오.'
        : '자기소개서에 쓴 진로 계획이 있다면, 대학 입학 후 그것을 어떻게 실현할 것입니까?';
    },
  },
  // core — generic strongest activity (fallback)
  {
    difficulty: 'core',
    build: (_a, level) =>
      level === 'high'
        ? '자기소개서에 쓴 활동 중, 본인에게 가장 큰 배움을 준 경험은 무엇이며 그 이유는?'
        : '자기소개서에 기재한 활동 중 본인의 전공 적합성을 가장 잘 보여주는 것을 고르고, 그 이유를 설명하시오.',
  },
  // pressure — challenge preparedness
  {
    difficulty: 'pressure',
    build: (_a, _level) =>
      '지금까지 답변은 전부 준비한 것처럼 들렸습니다. 준비하지 않은 질문을 드리죠. 오늘 본인이 느낀 가장 강한 감정은 무엇이었으며, 왜 그랬습니까?',
  },
  // pressure — weakness
  {
    difficulty: 'pressure',
    build: (_a, _level) =>
      '5초 안에 답하십시오. 본인의 가장 큰 단점 하나를 말하고, 그것이 학교생활(학업)에 어떤 영향을 줄 수 있는지 설명하시오.',
  },
  // pressure — challenge resume content
  {
    difficulty: 'pressure',
    build: (a, _level) => {
      if (a.sentences.length === 0) return null;
      // pick the longest sentence (most likely a claim)
      const longest = a.sentences.slice().sort((x, y) => y.length - x.length)[0] ?? '';
      const snippet = longest.length > 40 ? longest.slice(0, 40) + '…' : longest;
      return `자소서에 "${snippet}"라고 적으셨는데, 만약 면접관이 그 문장에 사실이 아닌 부분이 있다고 의심한다면 본인은 어떻게 입증하겠습니까?`;
    },
  },
  // pressure — distinguish from peers
  {
    difficulty: 'pressure',
    build: (_a, level) =>
      level === 'high'
        ? '같은 반 친구가 본인의 자기소개서 내용과 정반대로 행동한다고 가정해 봅시다. 본인은 그 친구에게 어떻게 대하겠습니까?'
        : '동기가 본인보다 성적이 좋고 활동도 뛰어나다고 가정합시다. 본인은 그 동기와 어떻게 차별화되는 본인만의 강점이 있습니까?',
  },
  // pressure — reflect on this interview
  {
    difficulty: 'pressure',
    build: (_a, _level) =>
      '오늘 면접에서 본인이 가장 답변하기 어려웠던 질문은 무엇이며, 왜 그렇습니까?',
  },
  // pressure — one word
  {
    difficulty: 'pressure',
    build: (_a, _level) =>
      '5초 안에 답하십시오. 본인을 한 단어로 표현하고, 그 이유를 설명하시오.',
  },
];

export function generateResumeQuestions(
  level: InterviewLevel,
  resume: string,
  count = 7,
): InterviewQuestion[] {
  const analysis = analyzeText(resume);
  const out: InterviewQuestion[] = [];
  const seenText = new Set<string>();
  let id = 0;

  // First, try themed templates (in order). Keep going until we have enough.
  for (const tpl of TEMPLATES) {
    if (out.length >= count) break;
    const text = tpl.build(analysis, level);
    if (!text) continue;
    const key = text.slice(0, 30);
    if (seenText.has(key)) continue;
    seenText.add(key);
    out.push({ id: `q-${id++}`, difficulty: tpl.difficulty, text });
  }

  // Ensure we have at least 2 pressure questions at the end.
  const pressureCount = out.filter((q) => q.difficulty === 'pressure').length;
  if (pressureCount < 2) {
    const pressureExtras: string[] = [
      '본인이 리더가 되어야 할 상황에서, 팀원 대부분이 본인의 의견에 반대한다면 어떻게 하겠습니까?',
      '면접관이 본인의 자소서 내용 중 한 문장을 의심하고 있다고 느낀다면, 본인은 어떻게 대처하겠습니까?',
      '본인이 대학(학교)에 입학하면 가장 먼저 하고 싶은 일은 무엇입니까? 단, 전공 수업은 제외합니다.',
    ];
    for (const t of pressureExtras) {
      if (out.length >= count) break;
      const key = t.slice(0, 30);
      if (seenText.has(key)) continue;
      seenText.add(key);
      out.push({ id: `q-${id++}`, difficulty: 'pressure', text: t });
    }
  }

  return out.slice(0, count);
}

// ---------- Follow-up question generation ----------

/**
 * Generate a follow-up (꼬리질문) based on the user's answer to the
 * previous question. Returns null if no follow-up is warranted.
 */
export function generateFollowUp(args: {
  question: string;
  answer: string;
  resume: string;
  level: InterviewLevel;
  difficulty: QuestionDifficulty;
  turnIndex: number;
}): InterviewQuestion | null {
  const { question, answer, resume, level } = args;
  const clean = answer.replace(/\s+/g, ' ').trim();
  const charCount = clean.replace(/\s/g, '').length;
  const analysis = analyzeText(resume);
  const score = scoreAnswer(answer, question, analysis);

  // No follow-up if the answer was empty/skipped
  if (charCount < 10) return null;

  // Don't pile on follow-ups in pressure phase (already intense)
  const isPressure = args.difficulty === 'pressure';
  // Limit total follow-ups so the interview doesn't sprawl
  if (args.turnIndex >= 8) return null;

  const answerStems = new Set(tokenizeAnswer(clean));

  // Strategy 1: ask for a specific example if answer is abstract
  const specificsMarkers = ['예를', '예를들면', '예를 들면', '구체적', '사례', '그때', '당시', '상황'];
  const hasSpecific = specificsMarkers.some((m) => clean.includes(m));
  if (!hasSpecific && charCount > 30 && !isPressure) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: 'followup',
      text: '조금 더 구체적으로 말씀해 주시겠습니까? 그때 상황을 예로 들어 설명해 보세요.',
    };
  }

  // Strategy 2: ask about "what you learned" if reflection missing
  const reflectionMarkers = ['배웠', '깨달', '느꼈', '배운점', '느낀점', '느낀 점', '배운 점'];
  const hasReflection = reflectionMarkers.some((m) => clean.includes(m));
  if (!hasReflection && charCount > 40 && !isPressure) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: 'followup',
      text: '그 경험을 통해 본인은 구체적으로 무엇을 배웠습니까?',
    };
  }

  // Strategy 3: probe a resume keyword that the answer touched
  if (analysis.keywords.length > 0) {
    const touched = analysis.keywords.find((k) => answerStems.has(k.word));
    if (touched && !isPressure) {
      return {
        id: `fu-${Date.now()}`,
        difficulty: 'followup',
        text: `방금 "${touched.word}"에 대해 말씀하셨는데, 그 과정에서 가장 어려웠던 점은 무엇이었습니까?`,
      };
    }
  }

  // Strategy 4: if answer was confident and rich, push with pressure follow-up
  if (score.total >= 70 && charCount > 80) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: 'followup',
      text:
        level === 'high'
          ? '잘 말씀하셨습니다. 그렇다면, 그 활동이 없었다면 본인은 지금과 어떻게 달랐을까요?'
          : '좋은 답변입니다. 거기서 보인 본인의 강점이, 대학 전공 학습에서는 어떻게 발휘될 수 있다고 생각하십니까?',
    };
  }

  // Strategy 5: if answer was vague/short, ask to pick one thing
  if (score.total < 55 && charCount > 15) {
    return {
      id: `fu-${Date.now()}`,
      difficulty: 'followup',
      text: '여러 가지를 말씀하셨는데, 그 중 가장 중요하다고 생각하는 것 하나만 짚어주시겠습니까?',
    };
  }

  return null;
}

function tokenizeAnswer(text: string): string[] {
  // reuse analyzer tokenizer
  return analyzeText(text).keywords.map((k) => k.word);
}

// ---------- Smart feedback generation ----------

export function generateLocalFeedback(args: {
  level: InterviewLevel;
  resume: string;
  turns: {
    question: string;
    difficulty: string;
    answer: string;
    skipped: boolean;
  }[];
}): FeedbackSummary {
  const { level, resume, turns } = args;
  const analysis = analyzeText(resume);

  const items: FeedbackItem[] = turns.map((t) => {
    if (t.skipped || t.answer.replace(/\s/g, '').length < 5) {
      return {
        question: t.question,
        difficulty: t.difficulty as QuestionDifficulty,
        answer: t.answer,
        skipped: true,
        scores: { content: 10, clarity: 15, attitude: 20, total: 15 },
        comment:
          '답변이 비어 있습니다. 실전 면접에서는 침묵보다 짧더라도 말을 시작하는 것이 낫습니다. "잘 모르겠지만 제 생각에는…"처럼 시작해 보세요.',
        keywords: ['침묵', '준비 부족'],
      };
    }

    const score = scoreAnswer(t.answer, t.question, analysis);
    const comment = buildItemComment(t, score, level);
    const keywords = dedupeKeywords([
      ...score.keywords,
      ...score.issues.length ? ['보완 필요'] : [],
    ]);
    return {
      question: t.question,
      difficulty: t.difficulty as QuestionDifficulty,
      answer: t.answer,
      skipped: false,
      scores: {
        content: score.content,
        clarity: score.clarity,
        attitude: score.attitude,
        total: score.total,
      },
      comment,
      keywords,
    };
  });

  // Aggregate summary
  const answered = items.filter((i) => !i.skipped);
  const overall =
    items.length === 0
      ? 0
      : Math.round(items.reduce((s, i) => s + i.scores.total, 0) / items.length);

  const strengths = aggregateStrengths(answered, analysis);
  const improvements = aggregateImprovements(answered, analysis);
  const advice = buildAdvice(overall, level, analysis, answered.length, turns.length);

  return {
    overall,
    strengths,
    improvements,
    advice,
    items,
  };
}

function buildItemComment(
  t: { difficulty: string; answer: string },
  score: AnswerScore,
  level: InterviewLevel,
): string {
  const parts: string[] = [];
  if (score.total >= 80) {
    parts.push('질문의 의도를 잘 파악하고 구체적으로 답변했습니다.');
  } else if (score.total >= 65) {
    parts.push('전반적으로 무난한 답변이나, 한두 군데 보완하면 더 좋아집니다.');
  } else if (score.total >= 45) {
    parts.push('기본 방향은 있으나 설득력이 부족합니다.');
  } else {
    parts.push('답변이 짧거나 핵심이 흐립니다.');
  }
  // add up to 2 most actionable issues
  const actionable = score.issues.slice(0, 2);
  for (const iss of actionable) parts.push(iss);
  if (level === 'univ' && t.difficulty === 'pressure') {
    parts.push('압박 질문에서도 차분한 어조를 유지하는 연습이 필요합니다.');
  }
  return parts.join(' ');
}

function aggregateStrengths(
  answered: FeedbackItem[],
  analysis: Analysis,
): string[] {
  const out: string[] = [];
  if (answered.length === 0) return out;
  const avg = answered.reduce((s, i) => s + i.scores.total, 0) / answered.length;
  if (avg >= 70) out.push('전반적으로 답변이 구체적이고 차분했습니다.');
  const highClarity = answered.filter((i) => i.scores.clarity >= 70);
  if (highClarity.length >= 2) out.push('답변 구성이 비교적 정돈되어 있었습니다.');
  const highAttitude = answered.filter((i) => i.scores.attitude >= 70);
  if (highAttitude.length >= 2) out.push('활동에서의 배움·느낌을 표현하는 태도가 좋았습니다.');
  if (analysis.themes.includes('leadership') || analysis.themes.includes('activity'))
    out.push('자소서의 활동·리더십 경험을 답변에 연결하려는 노력이 보였습니다.');
  if (out.length === 0)
    out.push('면접 분위기를 피하지 않고 끝까지 답변을 시도했습니다.');
  return out.slice(0, 4);
}

function aggregateImprovements(
  answered: FeedbackItem[],
  analysis: Analysis,
): string[] {
  const out: string[] = [];
  if (answered.length === 0) {
    out.push('다음 연습에서는 질문이 끝나자마자 먼저 한두 문장이라도 말을 시작해 보세요.');
    return out;
  }
  const lowContent = answered.filter((i) => i.scores.content < 55);
  if (lowContent.length >= 2)
    out.push('질문의 핵심 단어를 답변 첫 문장에 담는 연습을 해 보세요.');
  const lowClarity = answered.filter((i) => i.scores.clarity < 55);
  if (lowClarity.length >= 2)
    out.push('답변을 먼저 핵심 → 예시 → 배움 구조로 나누어 말해 보세요.');
  const shortAnswers = answered.filter(
    (i) => i.answer.replace(/\s/g, '').length < 60,
  );
  if (shortAnswers.length >= 2)
    out.push('구체적 사례(상황·행동·결과)를 한 가지라도 더 덧붙여 보세요.');
  if (analysis.themes.length === 0)
    out.push('자소서에 구체적 활동·경험 단어가 부족합니다. 생기부를 더 풍부히 적어두면 질문도 유리해집니다.');
  if (out.length === 0)
    out.push('압박 질문에서 잠깐 멈칫하는 경향이 있으니, 5초 침묵 후에도 말을 이어가는 연습이 필요합니다.');
  return out.slice(0, 4);
}

function buildAdvice(
  overall: number,
  level: InterviewLevel,
  analysis: Analysis,
  answeredCount: number,
  totalCount: number,
): string {
  const lvl = level === 'high' ? '고등학교' : '대학교';
  const themeStr =
    analysis.themes.length > 0
      ? `자소서에서 ${analysis.themes.slice(0, 3).map((t) => THEME_LABELS[t]).join('·')} 관련 내용이 두드러졌습니다. `
      : '';
  const answeredStr =
    answeredCount < totalCount
      ? `총 ${totalCount}문항 중 ${answeredCount}문항만 답변했으니, 다음엔 침묵을 두려워하지 말고 말을 시작하는 것이 가장 큰 과제입니다. `
      : '';
  const verdict =
    overall >= 80
      ? '실전에 가까운 답변력입니다. 시간 압박 상황에서도 이 흐름을 유지해 보세요.'
      : overall >= 60
        ? `${lvl} 면접 기본은 갖췄습니다. 구체적 사례와 배움을 한 줄 더 덧붙이면 훨씬 설득력이 올라갑니다.`
        : overall >= 40
          ? `${lvl} 면접 대비 연습이 더 필요합니다. 질문별로 핵심→예시→배움 구조를 미리 정리해 두세요.`
          : `실전 대비가 시급합니다. ${lvl} 면접은 자소서 경험을 한두 줄이라도 말로 꺼내는 것이 핵심입니다.`;
  return `${themeStr}${answeredStr}${verdict}`;
}

function dedupeKeywords(kws: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const k of kws) {
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out.slice(0, 6);
}

// ---------- Theme label export for UI ----------
export { THEME_LABELS };
