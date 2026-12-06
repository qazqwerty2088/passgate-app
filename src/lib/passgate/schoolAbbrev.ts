export function normalizeSchoolText(text: string): string {
  return text.toLowerCase().replace(/[\s·\-()[\]'".,]/g, "");
}

// Well-known non-contiguous Korean school acronyms -> official stem(s)
export const SCHOOL_ACRONYM_MAP: Record<string, string[]> = {
  // High school irregular/famous acronyms
  민사고: ["민족사관고등학교"],
  외대부고: [
    "용인한국외국어대학교 부설고등학교",
    "용인한국외국어대학교부설고등학교",
  ],
  용인외고: [
    "용인한국외국어대학교 부설고등학교",
    "용인한국외국어대학교부설고등학교",
  ],
  한국외대부고: [
    "용인한국외국어대학교 부설고등학교",
    "용인한국외국어대학교부설고등학교",
  ],
  한과영: ["한국과학영재학교"],
  설과고: ["서울과학고등학교"],
  서과고: ["서울과학고등학교"],
  디미고: ["한국디지털미디어고등학교"],
  선린인고: ["선린인터넷고등학교"],
  포철고: ["포항제철고등학교"],
  광철고: ["광양제철고등학교"],
  청심고: ["청심국제고등학교"],
  하늘고: ["인천하늘고등학교"],
  미림고: ["미림마이스터고등학교", "미림여자정보과학고등학교"],
  미림여정보고: ["미림마이스터고등학교", "미림여자정보과학고등학교"],
  청운고: ["현대청운고등학교"],
  인하부고: ["인하대학교사범대학부속고등학교", "인하사대부고"],
  이대부고: [
    "이화여자대학교사범대학부속이화금란고등학교",
    "이화여자대학교사범대학부속",
  ],
  단대부고: [
    "단국대학교사범대학부속고등학교",
    "단국대학교부속소프트웨어고등학교",
  ],
  고대부고: ["고려대학교사범대학부속고등학교"],
  중대부고: ["중앙대학교사범대학부속고등학교"],
  홍대부고: ["홍익대학교사범대학부속고등학교"],
  동대부고: ["동국대학교사범대학부속고등학교"],
  건대부고: ["건국대학교사범대학부속고등학교"],
  한대부고: ["한양대학교사범대학부속고등학교"],
  서울사대부고: ["서울대학교사범대학부설고등학교"],
  설사대부고: ["서울대학교사범대학부설고등학교"],
  전남사대부고: ["전남대학교사범대학부설고등학교"],
  전대사대부고: ["전남대학교사범대학부설고등학교"],
  전북사대부고: ["전북대학교사범대학부설고등학교"],
  경북사대부고: ["경북대학교사범대학부설고등학교"],
  경대사대부고: ["경북대학교사범대학부설고등학교"],
  부산사대부고: ["부산대학교사범대학부설고등학교"],
  부대사대부고: ["부산대학교사범대학부설고등학교"],
  충북사대부고: ["충북대학교사범대학부설고등학교"],
  충대사대부고: ["충북대학교사범대학부설고등학교"],
  강원사대부고: ["강원대학교사범대학부설고등학교"],
  강대사대부고: ["강원대학교사범대학부설고등학교"],
  공주사대부고: ["공주대학교사범대학부설고등학교"],
  제주사대부고: ["제주대학교사범대학부설고등학교"],
  대덕소마고: ["대덕소프트웨어마이스터고등학교"],
  대구소마고: ["대구소프트웨어마이스터고등학교"],
  광주소마고: ["광주소프트웨어마이스터고등학교"],
  부산소마고: ["부산소프트웨어마이스터고등학교"],
  경북소마고: ["경북소프트웨어마이스터고등학교"],
  인천영재고: ["인천과학예술영재학교"],
  인천과영: ["인천과학예술영재학교"],
  세종영재고: ["세종과학예술영재학교"],
  세종과영: ["세종과학예술영재학교"],
  전남외고: ["전남외국어고등학교"],
  충남외고: ["충남외국어고등학교"],
  전북외고: ["전북외국어고등학교"],
  경남외고: ["경남외국어고등학교"],
  경북외고: ["경북외국어고등학교"],
  부일외고: ["부일외국어고등학교"],
  울산외고: ["울산외국어고등학교"],
  제주외고: ["제주외국어고등학교"],
  강원외고: ["강원외국어고등학교"],

  // University short nicknames -> canonical university
  설대: ["서울대학교"],
  서울대: ["서울대학교"],
  연대: ["연세대학교"],
  연세대: ["연세대학교"],
  고대: ["고려대학교"],
  고려대: ["고려대학교"],
  성대: ["성균관대학교"],
  성균관대: ["성균관대학교"],
  한대: ["한양대학교"],
  한양대: ["한양대학교"],
  서강: ["서강대학교"],
  서강대: ["서강대학교"],
  중대: ["중앙대학교"],
  중앙대: ["중앙대학교"],
  경희: ["경희대학교"],
  경희대: ["경희대학교"],
  외대: ["한국외국어대학교"],
  한국외대: ["한국외국어대학교"],
  이대: ["이화여자대학교"],
  이화여대: ["이화여자대학교"],
  시립대: ["서울시립대학교"],
  건대: ["건국대학교"],
  건국대: ["건국대학교"],
  동대: ["동국대학교"],
  동국대: ["동국대학교"],
  홍대: ["홍익대학교"],
  홍익대: ["홍익대학교"],
  숙대: ["숙명여자대학교"],
  숙명여대: ["숙명여자대학교"],
  국대: ["국민대학교"],
  국민대: ["국민대학교"],
  숭실: ["숭실대학교"],
  숭실대: ["숭실대학교"],
  단대: ["단국대학교"],
  단국대: ["단국대학교"],
  아대: ["아주대학교"],
  아주대: ["아주대학교"],
  인대: ["인하대학교"],
  인하대: ["인하대학교"],
  과기대: ["서울과학기술대학교"],
  서과기대: ["서울과학기술대학교"],
  서울과기대: ["서울과학기술대학교"],
  항공대: ["한국항공대학교"],
  한국항공대: ["한국항공대학교"],
  부대: ["부산대학교"],
  부산대: ["부산대학교"],
  경대: ["경북대학교"],
  경북대: ["경북대학교"],
  전대: ["전남대학교"],
  전남대: ["전남대학교"],
  전북대: ["전북대학교"],
  충대: ["충남대학교"],
  충남대: ["충남대학교"],
  충북대: ["충북대학교"],
  부경대: ["부경대학교"],
  해양대: ["국립한국해양대학교"],
  한국해양대: ["국립한국해양대학교"],
  교원대: ["한국교원대학교"],
  한국교원대: ["한국교원대학교"],
  한기대: ["한국기술교육대학교"],
  코리아텍: ["한국기술교육대학교"],
  한예종: ["한국예술종합학교"],
  한체대: ["한국체육대학교"],
  설교대: ["서울교육대학교"],
  서울교대: ["서울교육대학교"],
  방통대: ["한국방송통신대학교"],
  방송대: ["한국방송통신대학교"],
  카이스트: ["한국과학기술원", "KAIST"],
  포스텍: ["포항공과대학교", "POSTECH"],
  포항공대: ["포항공과대학교", "POSTECH"],
  지스트: ["광주과학기술원", "GIST"],
  디지스트: ["대구경북과학기술원", "DGIST"],
  유니스트: ["울산과학기술원", "UNIST"],
  켄텍: ["한국에너지공과대학교", "KENTECH"],
  한국에너지공대: ["한국에너지공과대학교", "KENTECH"],
  에너지공대: ["한국에너지공과대학교", "KENTECH"],
  육사: ["육군사관학교"],
  해사: ["해군사관학교"],
  공사: ["공군사관학교"],
  국간사: ["국군간호사관학교"],
  경찰대: ["경찰대학"],
};

const PATTERN_EXPANSIONS: Array<[RegExp, string[]]> = [
  [/소마고$/, ["소프트웨어마이스터고", "소프트웨어마이스터"]],
  [/마고$/, ["마이스터고", "마이스터"]],
  [
    /사대부고$/,
    ["사범대학부설고", "사범대학부속고", "사범대학부설", "사범대학부속"],
  ],
  [/부고$/, ["부속고", "부설고"]],
  [/외고$/, ["외국어고", "외국어"]],
  [/과고$/, ["과학고", "과학"]],
  [/과영$/, ["과학영재학교", "과학예술영재학교"]],
  [/영재고$/, ["과학영재학교", "과학예술영재학교", "영재학교"]],
  [/여상$/, ["여자상업고", "여자상업"]],
  [/여정$/, ["여자정보고", "여자정보"]],
  [/여공$/, ["여자공업고"]],
  [/여고$/, ["여자고", "여자"]],
  [/기공$/, ["기계공업고", "기계공고"]],
  [/공고$/, ["공업고", "공고"]],
  [/상고$/, ["상업고", "상업정보고"]],
  [/농고$/, ["농업고", "농업생명과학고", "생명과학고"]],
  [/인고$/, ["인터넷고", "인터넷"]],
  [/정산고$/, ["정보산업고"]],
  [/정보고$/, ["정보고", "정보산업고", "정보과학고"]],
  [/예고$/, ["예술고", "예술"]],
  [/체고$/, ["체육고", "체육"]],
  [/국제고$/, ["국제고"]],
  [/자고$/, ["자율고"]],
  [/여대$/, ["여자대학교", "여자대"]],
  [/과기대$/, ["과학기술대학교", "과학기술대"]],
  [/과기원$/, ["과학기술원"]],
  [/교대$/, ["교육대학교", "교육대"]],
  [/외대$/, ["외국어대학교", "외국어대"]],
  [/예대$/, ["예술대학교", "예술대"]],
  [/체대$/, ["체육대학교", "체육대"]],
  [/해대$/, ["해양대학교", "해양대"]],
  [/전문대$/, ["전문대학", "전문대학교"]],
  [/고교$/, ["고등학교", "고"]],
];

export function expandAbbreviationVariants(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const noSpace = trimmed.replace(/\s+/g, "");
  const out = new Set<string>([trimmed, noSpace]);

  const directAliases = SCHOOL_ACRONYM_MAP[noSpace];
  if (directAliases) {
    for (const alias of directAliases) {
      out.add(alias);
      out.add(alias.replace(/\s+/g, ""));
    }
  }

  for (const [re, replacements] of PATTERN_EXPANSIONS) {
    if (re.test(noSpace)) {
      for (const rep of replacements) {
        const replaced = noSpace.replace(re, rep);
        out.add(replaced);
        if (replaced.endsWith("고")) {
          out.add(`${replaced}등학교`);
        } else if (replaced.endsWith("대")) {
          out.add(`${replaced}학교`);
        }
      }
    }
  }

  if (noSpace.endsWith("고등학교")) {
    out.add(noSpace.replace(/등학교$/, "고"));
    out.add(noSpace.replace(/고등학교$/, ""));
  } else if (noSpace.endsWith("고") && noSpace.length >= 3) {
    out.add(`${noSpace}등학교`);
  }

  if (noSpace.endsWith("대학교")) {
    out.add(noSpace.replace(/대학교$/, "대"));
  } else if (noSpace.endsWith("대") && noSpace.length >= 2) {
    out.add(`${noSpace}학교`);
  }

  return Array.from(out).filter((v) => v.length >= 2);
}

/**
 * Checks whether all characters of `shortNorm` appear in `targetNorm` in order
 * and measures compactness (0 = no match, higher = tighter/better acronym match).
 */
function scoreOrderedSubsequence(
  shortNorm: string,
  targetNorm: string,
): number {
  if (shortNorm.length < 2 || targetNorm.length < shortNorm.length) return 0;
  // Require first character match so random inner fragments don't spuriously match
  if (shortNorm[0] !== targetNorm[0]) return 0;

  // Avoid false positives for 2-char queries unless target itself is concise or ends with school marker
  if (shortNorm.length === 2) {
    const endsSchool = /(대학교|고등학교|대학|학교)$/.test(targetNorm);
    if (!endsSchool || targetNorm.length > 7) return 0;
  }

  let qi = 0;
  let firstIdx = -1;
  let lastIdx = -1;
  let consecutiveMatches = 0;

  for (let ti = 0; ti < targetNorm.length && qi < shortNorm.length; ti++) {
    if (targetNorm[ti] === shortNorm[qi]) {
      if (firstIdx === -1) firstIdx = ti;
      if (lastIdx !== -1 && ti === lastIdx + 1) {
        consecutiveMatches++;
      }
      lastIdx = ti;
      qi++;
    }
  }

  if (qi < shortNorm.length) return 0;

  const span = lastIdx - firstIdx + 1;
  // Disallow wildly spread matches where characters are too far apart
  if (span > shortNorm.length * 4 + 3) return 0;

  const tightness = Math.round((shortNorm.length / span) * 30);
  return 68 + tightness + Math.min(18, consecutiveMatches * 6);
}

/**
 * Returns a match relevance score (>= 0) between a raw user search query and a school entry.
 * Handles spaces ("전남외국어 고등학교"), Korean abbreviations ("전남외고", "외대부고", "고대"),
 * and ordered acronym subsequences across any Korean high school or university name.
 */
export function scoreSchoolMatch(
  rawQuery: string,
  canonical: string,
  aliases: string[] = [],
): number {
  const cleanQ = rawQuery.trim();
  if (!cleanQ) return 0;

  const qNorm = normalizeSchoolText(cleanQ);
  const canonNorm = normalizeSchoolText(canonical);
  const baseCanon = normalizeSchoolText(canonical.split("(")[0] ?? canonical);
  const variants = expandAbbreviationVariants(cleanQ);
  const normVariants = Array.from(
    new Set([qNorm, ...variants.map(normalizeSchoolText)].filter(Boolean)),
  );
  const normAliases = aliases.map(normalizeSchoolText).filter(Boolean);

  let best = 0;

  for (const v of normVariants) {
    if (canonNorm === v || baseCanon === v) {
      best = Math.max(best, 150);
    } else if (canonNorm.startsWith(v) || baseCanon.startsWith(v)) {
      best = Math.max(best, 120);
    } else if (canonNorm.includes(v)) {
      best = Math.max(best, 92);
    }

    for (const al of normAliases) {
      if (al === v) best = Math.max(best, 140);
      else if (al.startsWith(v)) best = Math.max(best, 110);
      else if (al.includes(v)) best = Math.max(best, 80);
    }

    if (best < 115) {
      const subScore = scoreOrderedSubsequence(v, baseCanon);
      if (subScore > best) best = subScore;
      const fullSubScore = scoreOrderedSubsequence(v, canonNorm);
      if (fullSubScore > best) best = fullSubScore;
    }
  }

  return best;
}

const PREFIX_PROVINCE_MAP: Array<[string, string[]]> = [
  ["서울", ["서울특별시"]],
  ["설", ["서울특별시"]],
  ["부산", ["부산광역시"]],
  ["대구", ["대구광역시"]],
  ["인천", ["인천광역시"]],
  ["광주", ["광주광역시"]],
  ["대전", ["대전광역시"]],
  ["울산", ["울산광역시"]],
  ["세종", ["세종특별자치시"]],
  ["경기", ["경기도"]],
  ["강원", ["강원특별자치도", "강원도"]],
  ["충북", ["충청북도"]],
  ["충남", ["충청남도"]],
  ["전북", ["전북특별자치도", "전라북도"]],
  ["전남", ["전라남도"]],
  ["경북", ["경상북도"]],
  ["경남", ["경상남도"]],
  ["제주", ["제주특별자치도"]],
];

const SUFFIX_TO_NEIS_KIND_KEYWORD: Array<[RegExp, string]> = [
  [/외고$/, "외국어고"],
  [/과고$/, "과학고"],
  [/영재고$|과영$/, "영재"],
  [/국제고$/, "국제고"],
  [/소마고$/, "소프트웨어마이스터고"],
  [/마고$/, "마이스터고"],
  [/여상$/, "여자상업고"],
  [/여정$/, "여자정보"],
  [/여고$/, "여자고"],
  [/기공$/, "기계공업"],
  [/공고$/, "공업고"],
  [/상고$/, "상업고"],
  [/농고$/, "농업"],
  [/예고$/, "예술고"],
  [/체고$/, "체육고"],
  [/인고$/, "인터넷고"],
  [/사대부고$/, "사범대학"],
];

export type NeisQueryPlan = {
  directTerms: string[];
  broadStemTerms: string[];
  locationKeywordPair?: {
    locations: string[];
    schoolKeyword: string;
  };
};

/**
 * Generates optimal NEIS `SCHUL_NM` search candidates for any Korean high school query,
 * including abbreviations like "전남외고", "이대부고", "선린인고", "대덕소마고", and spaced names.
 */
export function buildNeisQueryPlan(rawQ: string): NeisQueryPlan {
  const noSpace = rawQ.trim().replace(/\s+/g, "");
  if (!noSpace) {
    return { directTerms: [""], broadStemTerms: [] };
  }

  const direct = new Set<string>();
  const broad = new Set<string>();

  // Direct space-stripped query and full expansion
  const acronymHits = SCHOOL_ACRONYM_MAP[noSpace];
  if (acronymHits) {
    for (const h of acronymHits) {
      direct.add(h);
      direct.add(h.replace(/\s+/g, ""));
      direct.add(h.replace(/고등학교$/, "고").replace(/\s+/g, ""));
    }
  }

  for (const [re, replacements] of PATTERN_EXPANSIONS) {
    if (re.test(noSpace)) {
      for (const rep of replacements) {
        const candidate = noSpace.replace(re, rep);
        direct.add(candidate);
        if (
          candidate.endsWith("고등학교") ||
          candidate.endsWith("과학영재학교")
        ) {
          broad.add(candidate.replace(/고등학교$/, ""));
        }
      }
    }
  }

  if (noSpace.endsWith("고등학교")) {
    direct.add(noSpace);
    direct.add(noSpace.replace(/등학교$/, "고"));
  } else {
    direct.add(noSpace);
  }

  // Extract leading stem (e.g. "전남" from "전남외고", "인천진산" from "인천진산과고")
  const stemMatch = noSpace.match(
    /^([가-힣]{2,}?)(외고|과고|여고|여상|여정|여공|공고|상고|기공|농고|예고|체고|인고|소마고|마고|과영|영재고|국제고|자고|사대부고|부고|정보고|정산고|고)$/,
  );
  if (stemMatch && stemMatch[1] && stemMatch[1].length >= 2) {
    broad.add(stemMatch[1]);
  }

  // Regional + school-type pair (e.g. "전남외고" -> LCTN_SC_NM="전라남도", SCHUL_NM="외국어고")
  let locationKeywordPair: NeisQueryPlan["locationKeywordPair"];
  for (const [prefix, locations] of PREFIX_PROVINCE_MAP) {
    if (noSpace.startsWith(prefix) && noSpace.length > prefix.length) {
      for (const [re, kw] of SUFFIX_TO_NEIS_KIND_KEYWORD) {
        if (re.test(noSpace)) {
          locationKeywordPair = { locations, schoolKeyword: kw };
          break;
        }
      }
      if (locationKeywordPair) break;
    }
  }

  return {
    directTerms: Array.from(direct).slice(0, 6),
    broadStemTerms: Array.from(broad).slice(0, 3),
    ...(locationKeywordPair ? { locationKeywordPair } : {}),
  };
}
