import { isGibberishToken } from "./textQuality.ts";

export type SpellFix = {
  from: string;
  to: string;
};

type SpellRule = {
  pattern: RegExp;
  replace: string;
  labelFrom: string;
  labelTo: string;
};

/**
 * Curated high-confidence Korean admissions-interview typo & spacing rules.
 * Designed never to corrupt legitimate words or break Hangul IME composition.
 */
const KOREAN_SPELL_RULES: SpellRule[] = [
  // 되 / 돼 confusion
  { pattern: /됬/g, replace: "됐", labelFrom: "됬", labelTo: "됐" },
  { pattern: /됄/g, replace: "될", labelFrom: "됄", labelTo: "될" },
  { pattern: /됀/g, replace: "된", labelFrom: "됀", labelTo: "된" },
  { pattern: /됍/g, replace: "됩", labelFrom: "됍", labelTo: "됩" },
  {
    pattern: /돼지(?=\s*(?:않|못))/g,
    replace: "되지",
    labelFrom: "돼지",
    labelTo: "되지",
  },
  {
    pattern: /되요(?=$|[\s.,!?])/g,
    replace: "돼요",
    labelFrom: "되요",
    labelTo: "돼요",
  },
  {
    pattern: /안되요/g,
    replace: "안 돼요",
    labelFrom: "안되요",
    labelTo: "안 돼요",
  },
  {
    pattern: /안되(?=$|[\s.,!?])/g,
    replace: "안 돼",
    labelFrom: "안되",
    labelTo: "안 돼",
  },
  {
    pattern: /안됀다/g,
    replace: "안 된다",
    labelFrom: "안됀다",
    labelTo: "안 된다",
  },
  {
    pattern: /안됍니다/g,
    replace: "안 됩니다",
    labelFrom: "안됍니다",
    labelTo: "안 됩니다",
  },
  { pattern: /안됨/g, replace: "안 됨", labelFrom: "안됨", labelTo: "안 됨" },
  {
    pattern: /할수있/g,
    replace: "할 수 있",
    labelFrom: "할수있",
    labelTo: "할 수 있",
  },
  {
    pattern: /할수없/g,
    replace: "할 수 없",
    labelFrom: "할수없",
    labelTo: "할 수 없",
  },
  { pattern: /할께/g, replace: "할게", labelFrom: "할께", labelTo: "할게" },
  { pattern: /할꺼/g, replace: "할 거", labelFrom: "할꺼", labelTo: "할 거" },
  { pattern: /갈께/g, replace: "갈게", labelFrom: "갈께", labelTo: "갈게" },
  { pattern: /볼께/g, replace: "볼게", labelFrom: "볼께", labelTo: "볼게" },

  // Common vocabulary typos in Korean essays & interviews
  { pattern: /역활/g, replace: "역할", labelFrom: "역활", labelTo: "역할" },
  {
    pattern: /어떻해/g,
    replace: "어떡해",
    labelFrom: "어떻해",
    labelTo: "어떡해",
  },
  { pattern: /몇일/g, replace: "며칠", labelFrom: "몇일", labelTo: "며칠" },
  { pattern: /갯수/g, replace: "개수", labelFrom: "갯수", labelTo: "개수" },
  { pattern: /금새/g, replace: "금세", labelFrom: "금새", labelTo: "금세" },
  {
    pattern: /오랫만/g,
    replace: "오랜만",
    labelFrom: "오랫만",
    labelTo: "오랜만",
  },
  { pattern: /설레임/g, replace: "설렘", labelFrom: "설레임", labelTo: "설렘" },
  { pattern: /설레였/g, replace: "설렜", labelFrom: "설레였", labelTo: "설렜" },
  { pattern: /희안/g, replace: "희한", labelFrom: "희안", labelTo: "희한" },
  {
    pattern: /문안하/g,
    replace: "무난하",
    labelFrom: "문안하",
    labelTo: "무난하",
  },
  {
    pattern: /어이없/g,
    replace: "어의없",
    labelFrom: "어이없",
    labelTo: "어의없",
  },
  {
    pattern: /어의없/g,
    replace: "어이없",
    labelFrom: "어의없",
    labelTo: "어이없",
  },
  {
    pattern: /예기(?=$|[\s을를이가도])/g,
    replace: "얘기",
    labelFrom: "예기",
    labelTo: "얘기",
  },
  {
    pattern: /일일히/g,
    replace: "일일이",
    labelFrom: "일일히",
    labelTo: "일일이",
  },
  {
    pattern: /곰곰히/g,
    replace: "곰곰이",
    labelFrom: "곰곰히",
    labelTo: "곰곰이",
  },
  {
    pattern: /깨끗히/g,
    replace: "깨끗이",
    labelFrom: "깨끗히",
    labelTo: "깨끗이",
  },
  {
    pattern: /솔직히 말해서/g,
    replace: "솔직히 말씀드리면",
    labelFrom: "말해서",
    labelTo: "말씀드리면",
  },
  { pattern: /바램/g, replace: "바람", labelFrom: "바램", labelTo: "바람" },
  {
    pattern: /바래요/g,
    replace: "바라요",
    labelFrom: "바래요",
    labelTo: "바라요",
  },
  {
    pattern: /낫다(?=\s*아기|\s*병)/g,
    replace: "낳다",
    labelFrom: "낫다",
    labelTo: "낳다",
  },
  { pattern: /병이 낳/g, replace: "병이 나", labelFrom: "낳", labelTo: "나" },
  {
    pattern: /더 낳은/g,
    replace: "더 나은",
    labelFrom: "낳은",
    labelTo: "나은",
  },
  {
    pattern: /낳은 방향/g,
    replace: "나은 방향",
    labelFrom: "낳은",
    labelTo: "나은",
  },
  {
    pattern: /틀린(?=\s*(?:그림|게|것|부분|단어))/g,
    replace: "틀린",
    labelFrom: "틀린",
    labelTo: "틀린",
  },
  {
    pattern: /결제(?=\s*서류|\s*라인)/g,
    replace: "결재",
    labelFrom: "결제",
    labelTo: "결재",
  },
  {
    pattern: /재작(?=\s*활동|\s*과정|\s*프로젝트)/g,
    replace: "제작",
    labelFrom: "재작",
    labelTo: "제작",
  },
  {
    pattern: /지향(?=\s*해야\s*할\s*점|할\s*부분)/g,
    replace: "지양",
    labelFrom: "지향",
    labelTo: "지양",
  },
  {
    pattern: /인제(?=\s*상)/g,
    replace: "인재",
    labelFrom: "인제",
    labelTo: "인재",
  },
  {
    pattern: /인제상/g,
    replace: "인재상",
    labelFrom: "인제상",
    labelTo: "인재상",
  },
  {
    pattern: /합리적(?=\s*이유)/g,
    replace: "합리적",
    labelFrom: "합리적",
    labelTo: "합리적",
  },
  {
    pattern: /생각됌/g,
    replace: "생각됨",
    labelFrom: "생각됌",
    labelTo: "생각됨",
  },
  {
    pattern: /생각해요(?=$|[\s.,!?])/g,
    replace: "생각합니다",
    labelFrom: "생각해요",
    labelTo: "생각합니다",
  },
  { pattern: /같애/g, replace: "같아", labelFrom: "같애", labelTo: "같아" },
  { pattern: /갖구/g, replace: "갖고", labelFrom: "갖구", labelTo: "갖고" },
  {
    pattern: /어짜피/g,
    replace: "어차피",
    labelFrom: "어짜피",
    labelTo: "어차피",
  },
  { pattern: /왠지/g, replace: "왠지", labelFrom: "왠지", labelTo: "왠지" },
  { pattern: /웬지/g, replace: "왠지", labelFrom: "웬지", labelTo: "왠지" },
  {
    pattern: /왠만하면/g,
    replace: "웬만하면",
    labelFrom: "왠만하면",
    labelTo: "웬만하면",
  },
  { pattern: /댓가/g, replace: "대가", labelFrom: "댓가", labelTo: "대가" },
  { pattern: /촛점/g, replace: "초점", labelFrom: "촛점", labelTo: "초점" },
  {
    pattern: /숫자(?=\s*가|\s*를)/g,
    replace: "숫자",
    labelFrom: "숫자",
    labelTo: "숫자",
  },
  {
    pattern: /건의사항/g,
    replace: "건의 사항",
    labelFrom: "건의사항",
    labelTo: "건의 사항",
  },
  {
    pattern: /참여해봤습니다/g,
    replace: "참여해 보았습니다",
    labelFrom: "해봤습니다",
    labelTo: "해 보았습니다",
  },
  {
    pattern: /해보았습니다/g,
    replace: "해 보았습니다",
    labelFrom: "해보았습니다",
    labelTo: "해 보았습니다",
  },
  {
    pattern: /알게됬/g,
    replace: "알게 됐",
    labelFrom: "알게됬",
    labelTo: "알게 됐",
  },
  {
    pattern: /배우게됬/g,
    replace: "배우게 됐",
    labelFrom: "배우게됬",
    labelTo: "배우게 됐",
  },
  {
    pattern: /지원하게됬/g,
    replace: "지원하게 됐",
    labelFrom: "지원하게됬",
    labelTo: "지원하게 됐",
  },
  {
    pattern: /느끼게됬/g,
    replace: "느끼게 됐",
    labelFrom: "느끼게됬",
    labelTo: "느끼게 됐",
  },
  { pattern: /성정/g, replace: "성정", labelFrom: "성정", labelTo: "성정" },
  {
    pattern: /컴퓨터공학관/g,
    replace: "컴퓨터공학과",
    labelFrom: "공학관",
    labelTo: "공학과",
  },
  {
    pattern: /면접관님께/g,
    replace: "면접관님께",
    labelFrom: "면접관님께",
    labelTo: "면접관님께",
  },
];

// Normalize accidental "어이없" vs "어의없" self-loop safely: keep only 어의없 -> 어이없
const SAFE_RULES = KOREAN_SPELL_RULES.filter(
  (r) =>
    !(r.labelFrom === "어이없" && r.labelTo === "어의없") &&
    r.labelFrom !== r.labelTo,
);

function applyRulesToSegment(segment: string): {
  text: string;
  fixes: SpellFix[];
} {
  let text = segment;
  const fixes: SpellFix[] = [];
  for (const rule of SAFE_RULES) {
    if (rule.pattern.test(text)) {
      const next = text.replace(rule.pattern, rule.replace);
      if (next !== text) {
        text = next;
        fixes.push({ from: rule.labelFrom, to: rule.labelTo });
      }
    }
    rule.pattern.lastIndex = 0;
  }
  return { text, fixes };
}

/**
 * Auto-corrects Korean typos safely.
 * When `includeTrailingWord` is false (during live typing), only completed words
 * before the last whitespace/punctuation boundary are rewritten so active Hangul
 * IME composition is never disrupted.
 */
export function autoCorrectKoreanInput(
  raw: string,
  includeTrailingWord = false,
): { corrected: string; fixes: SpellFix[] } {
  if (!raw) return { corrected: raw, fixes: [] };

  if (includeTrailingWord) {
    const { text, fixes } = applyRulesToSegment(raw);
    return { corrected: text, fixes };
  }

  const boundaryMatch = raw.match(/^([\s\S]*[\s.,!?;:\n])([^\s.,!?;:\n]*)$/);
  if (!boundaryMatch) {
    return { corrected: raw, fixes: [] };
  }

  const prefix = boundaryMatch[1] ?? "";
  const tail = boundaryMatch[2] ?? "";
  const { text: fixedPrefix, fixes } = applyRulesToSegment(prefix);
  return {
    corrected: fixedPrefix + tail,
    fixes,
  };
}

/**
 * Cleans an answer string before an interviewer extracts phrases or keywords
 * for follow-up questions, stripping uncorrected/malformed tokens or typos.
 */
export function sanitizeTextForInterviewerRef(raw: string): string {
  const { corrected } = autoCorrectKoreanInput(raw, true);
  const tokens = corrected
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => {
      if (!t) return false;
      if (isGibberishToken(t)) return false;
      // Exclude tokens containing leftover lone Hangul jamo
      if (/[ㄱ-ㅎㅏ-ㅣ]/.test(t)) return false;
      return true;
    });
  return tokens.join(" ");
}

/**
 * Picks a guaranteed-clean keyword from candidate tokens for interviewer follow-up phrasing.
 * Returns null if every candidate looks misspelled, incomplete, or nonsensical.
 */
export function pickCleanReferenceKeyword(candidates: string[]): string | null {
  for (const raw of candidates) {
    const cleaned = autoCorrectKoreanInput(raw, true).corrected.trim();
    if (!cleaned || cleaned.length < 2) continue;
    if (isGibberishToken(cleaned)) continue;
    if (/[ㄱ-ㅎㅏ-ㅣ]/.test(cleaned)) continue;
    // Avoid broken partial suffixes or numbers-only tokens
    if (/^\d+$/.test(cleaned)) continue;
    return cleaned;
  }
  return null;
}
