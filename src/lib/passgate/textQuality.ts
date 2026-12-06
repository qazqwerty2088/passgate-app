export type TextQualityReport = {
  isGibberish: boolean;
  isLowEffort: boolean;
  penalty: number; // 0..100
  reason: string;
  cleanRatio: number; // 0..1
  meaninglessTokens: string[];
};

const MASH_SUBSTRINGS = [
  "ㅁㄴㅇㄹ",
  "ㄴㅇㄹㅎ",
  "ㅇㄹㅎ",
  "ㅂㅈㄷㄱ",
  "ㅈㄷㄱㅅ",
  "ㄷㄱㅅ",
  "ㅋㅌㅊㅍ",
  "ㅌㅊㅍ",
  "asdf",
  "sdfg",
  "dfgh",
  "fghj",
  "ghjk",
  "qwer",
  "wert",
  "erty",
  "rtyu",
  "zxcv",
  "xcvb",
  "cvbn",
  "qwerty",
  "uiop",
  "hjkl",
  "ㅏㅑㅓㅕ",
  "ㅗㅛㅜㅠ",
  "ㄱㄴㄷㄹ",
  "가나다라",
  "12345",
  "11111",
  "ㅋㅋㅋㅋ",
  "ㅎㅎㅎㅎ",
  "ㅠㅠㅠㅠ",
  "ㅜㅜㅜㅜ",
  "aaaa",
  "ssss",
  "dddd",
];

// Common legitimate short Korean/English abbreviations or tech tokens so we don't flag them
const KNOWN_VALID_LATIN = new Set([
  "ai",
  "it",
  "sw",
  "hw",
  "cs",
  "db",
  "ui",
  "ux",
  "vr",
  "ar",
  "iot",
  "api",
  "web",
  "app",
  "rc",
  "ap",
  "urp",
  "ugrp",
  "rt",
  "arc",
  "erica",
  "kaist",
  "postech",
  "snu",
  "ksa",
  "sshs",
  "kmla",
  "python",
  "java",
  "react",
  "html",
  "css",
  "sql",
  "stem",
  "star",
  "prep",
  "pbl",
  "icpbl",
  "dmun",
  "mun",
  "ted",
  "dna",
  "rna",
  "esg",
  "gpt",
  "llm",
  "ml",
  "dl",
  "cpu",
  "gpu",
  "ram",
  "os",
]);

function hasImpossibleHangulCluster(token: string): boolean {
  // Lone jamo sequences like ㅁㄴㅇㄹ or ㄱㄱㄱ or 혼합 자모
  if (/[ㄱ-ㅎㅏ-ㅣ]{2,}/.test(token)) return true;
  if (/^[ㄱ-ㅎㅏ-ㅣ]+$/.test(token)) return true;

  // Check for excessive rare/random Hangul syllable jumping with no common endings/particles
  // e.g., "뷁뚊쉙꿿" -> high rate of rare syllables (unicode tails / complex medials)
  const hangulChars = token.match(/[가-힣]/g) ?? [];
  if (hangulChars.length >= 6) {
    const uniqueRatio = new Set(hangulChars).size / hangulChars.length;
    if (uniqueRatio <= 0.28) return true;
  }
  return false;
}

function isWeirdLatinMash(token: string): boolean {
  const lower = token.toLowerCase().replace(/[^a-z]/g, "");
  if (lower.length < 4) return false;
  if (KNOWN_VALID_LATIN.has(lower)) return false;

  // Consonant clusters >= 5 or zero vowels in a long word
  const vowels = (lower.match(/[aeiouy]/g) ?? []).length;
  if (lower.length >= 5 && vowels === 0) return true;
  if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(lower)) return true;
  if (/(.)\1{3,}/.test(lower)) return true;

  for (const sub of MASH_SUBSTRINGS) {
    if (lower.includes(sub)) return true;
  }
  return false;
}

export function isGibberishToken(rawToken: string): boolean {
  const token = rawToken
    .trim()
    .replace(
      /^[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]+|[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]+$/g,
      "",
    );
  if (!token) return false;

  const lower = token.toLowerCase();
  if (KNOWN_VALID_LATIN.has(lower)) return false;

  // Repeated same char >= 3 times (e.g. 아아아아, ㅁㅁㅁ, 가가가가)
  if (/(.)\1{2,}/.test(token)) return true;

  // Repeated 2-char mash (e.g. 가나가나, 아자아자아자, qwqwg -> ababab)
  if (/(.{2})\1{2,}/.test(token)) return true;

  for (const mash of MASH_SUBSTRINGS) {
    if (lower.includes(mash)) return true;
  }

  if (hasImpossibleHangulCluster(token)) return true;
  if (isWeirdLatinMash(token)) return true;

  // Punctuation / symbol spam inside token
  const cleanCount = (token.match(/[가-힣a-zA-Z0-9]/g) ?? []).length;
  if (cleanCount === 0) return true;
  if (token.length >= 4 && cleanCount / token.length < 0.5) return true;

  // Extremely long uninterrupted unspaced Hangul spam (> 18 chars without any space/punct)
  if (/^[가-힣]{18,}$/.test(token)) return true;

  return false;
}

export function analyzeTextQuality(rawText: string): TextQualityReport {
  const text = rawText.trim();
  if (!text) {
    return {
      isGibberish: false,
      isLowEffort: true,
      penalty: 60,
      reason: "입력 내용이 비어 있습니다.",
      cleanRatio: 0,
      meaninglessTokens: [],
    };
  }

  const normalized = text.replace(/\s+/g, " ");
  const tokens = normalized.split(" ").filter(Boolean);
  const meaninglessTokens: string[] = [];

  for (const tok of tokens) {
    if (isGibberishToken(tok)) {
      meaninglessTokens.push(tok);
    }
  }

  const loneJamoMatches = normalized.match(/[ㄱ-ㅎㅏ-ㅣ]/g) ?? [];
  const completeHangulMatches = normalized.match(/[가-힣]/g) ?? [];
  const alphaNumMatches = normalized.match(/[가-힣a-zA-Z0-9]/g) ?? [];
  const totalNonSpace = normalized.replace(/\s/g, "").length;

  const jamoRatio =
    totalNonSpace > 0 ? loneJamoMatches.length / totalNonSpace : 0;
  const gibberishTokenRatio =
    tokens.length > 0 ? meaninglessTokens.length / tokens.length : 0;
  const charDiversity =
    alphaNumMatches.length >= 12
      ? new Set(alphaNumMatches).size / alphaNumMatches.length
      : 1;

  let reason = "";
  let penalty = 0;

  if (jamoRatio > 0.18 || loneJamoMatches.length >= 6) {
    reason =
      "완성된 단어가 아닌 자음·모음 연타(예: ㅁㄴㅇㄹ)가 포함되어 있습니다.";
    penalty = Math.max(penalty, 85);
  }

  if (meaninglessTokens.length > 0 && gibberishTokenRatio >= 0.35) {
    reason =
      reason ||
      "의미 없는 문자열이나 키보드 연타 패턴이 다수 포함되어 있습니다.";
    penalty = Math.max(penalty, 82);
  }

  if (totalNonSpace >= 16 && /(.)\1{4,}/.test(normalized.replace(/\s+/g, ""))) {
    reason = reason || "같은 글자가 비정상적으로 반복되었습니다.";
    penalty = Math.max(penalty, 80);
  }

  if (alphaNumMatches.length >= 20 && charDiversity < 0.2) {
    reason = reason || "동일 문자의 반복으로 실질적인 내용이 부족합니다.";
    penalty = Math.max(penalty, 78);
  }

  // Random disconnected short Korean syllables that form no real phrases (e.g. "가나 다라 마바 사아 자차")
  if (
    completeHangulMatches.length >= 10 &&
    tokens.length >= 4 &&
    tokens.every((t) => t.length <= 2) &&
    !/[은는이가을를에서로와과도만]/.test(normalized)
  ) {
    reason =
      reason || "문맥이나 문장 성분이 연결되지 않은 의미 없는 나열입니다.";
    penalty = Math.max(penalty, 75);
  }

  // Long pure unspaced mash
  if (tokens.some((t) => t.length >= 22 && /[가-힣]/.test(t))) {
    const longTok =
      tokens.find((t) => t.length >= 22 && /[가-힣]/.test(t)) ?? "";
    if (!/[은는이가을를에서로와과]/.test(longTok)) {
      reason = reason || "띄어쓰기와 문장 구조가 없는 문자열입니다.";
      penalty = Math.max(penalty, 75);
    }
  }

  const isGibberish = penalty >= 70;
  const cleanRatio =
    tokens.length > 0
      ? Math.max(0, 1 - meaninglessTokens.length / tokens.length - jamoRatio)
      : 0;
  const isLowEffort =
    isGibberish ||
    totalNonSpace < 10 ||
    (tokens.length <= 2 && totalNonSpace < 14);

  return {
    isGibberish,
    isLowEffort,
    penalty: Math.min(100, penalty),
    reason,
    cleanRatio: Number(cleanRatio.toFixed(2)),
    meaninglessTokens: meaninglessTokens.slice(0, 6),
  };
}
