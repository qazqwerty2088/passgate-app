import type { InterviewerId } from "@/lib/passgate/types";

export type AvatarItem = {
  id: string;
  name: string;
  minLevel: number;
  shopPrice?: number;
  badge: string;
  description: string;
};

export type BackgroundTheme = {
  id: string;
  name: string;
  minLevel: number;
  shopPrice?: number;
  cardBg: string;
  cardBgDeep: string;
  headerBg: string;
  cardAccentBg: string;
  btnBg: string;
  btnHoverBg: string;
  cardBorder: string;
  btnBorder: string;
  accentColor: string;
  primaryBg: string;
  primaryHoverBg: string;
  primaryBorder: string;
  primaryInset: string;
  primaryText: string;
  shadowColor: string;
  mutedText: string;
  subText: string;
  stageTopBg: string;
  stageMidBg: string;
  stageBotBg: string;
  pageBgCss: string;
  description: string;
};

export type DeskBadgeItem = {
  id: string;
  name: string;
  shopPrice: number;
  minLevel: number;
  label: string;
  color: string;
  description: string;
};

export type ShopItem = {
  id: string;
  category: "avatar" | "background" | "badge" | "consumable";
  refId: string;
  name: string;
  price: number;
  minLevel: number;
  description: string;
};

export type InterviewerPersonaMeta = {
  id: InterviewerId;
  name: string;
  roleTitle: string;
  minLevel: number;
  badge: string;
  description: string;
  styleTag: string;
  accentColor: string;
};

export const INTERVIEWER_CATALOG: InterviewerPersonaMeta[] = [
  {
    id: "warm_mentor",
    name: "격려 멘토 면접관",
    roleTitle: "따뜻한 격려 면접관",
    minLevel: 1,
    badge: "LV.1~2 기본",
    styleTag: "따뜻한 격려 · 기본 질문",
    accentColor: "#2ee59d",
    description:
      "긴장을 풀어주며 자소서와 답변 속 핵심 강점을 이끌어내는 온화한 면접관입니다.",
  },
  {
    id: "strict_officer",
    name: "깐깐한 입학사정관",
    roleTitle: "생기부 진위 입학사정관",
    minLevel: 3,
    badge: "LV.3 해금",
    styleTag: "생기부 진위 검증 · 날카로운 추궁",
    accentColor: "#4cc9f0",
    description:
      "생기부 활동의 진위 여부와 실제 본인 기여도를 꼼꼼히 따져 묻는 깐깐한 입학사정관입니다.",
  },
  {
    id: "pressure_prof",
    name: "무표정 압박 교수님",
    roleTitle: "무표정 압박 교수님",
    minLevel: 5,
    badge: "LV.5 해금",
    styleTag: "무표정 압박 · 허점 집요 추궁",
    accentColor: "#ff6b8b",
    description:
      "감정 동요 없이 답변의 논리적 허점과 모순을 집요하게 파고드는 최고 난이도 압박 면접관입니다.",
  },
];

export const AVATAR_CATALOG: AvatarItem[] = [
  {
    id: "student",
    name: "기본 수험생",
    minLevel: 1,
    badge: "LV.1",
    description: "교복과 넥타이를 맨 성실한 지원자",
  },
  {
    id: "scholar",
    name: "우등생 안경",
    minLevel: 5,
    badge: "LV.5",
    description: "5레벨 달성! 청록 자켓과 안경으로 무장한 분석가",
  },
  {
    id: "knight",
    name: "합격 기사",
    minLevel: 10,
    badge: "LV.10",
    description: "10레벨 달성! 압박 질문을 막아내는 은빛 갑옷 기사",
  },
  {
    id: "wizard",
    name: "면접 마법사",
    minLevel: 15,
    badge: "LV.15",
    description: "15레벨 달성! 별빛 모자를 쓴 논리의 대마법사",
  },
  {
    id: "crown",
    name: "전설의 수석",
    minLevel: 20,
    badge: "LV.20",
    description: "20레벨 달성! 황금 왕관과 오로라 망토를 두른 수석 합격자",
  },
  {
    id: "cyber_ace",
    name: "네온 챌린저",
    minLevel: 1,
    shopPrice: 120,
    badge: "SHOP",
    description: "상점 전용! 형광 고글을 쓴 스피드 논리 에이스",
  },
  {
    id: "golden_rector",
    name: "학사모 총장",
    minLevel: 1,
    shopPrice: 280,
    badge: "SHOP",
    description: "상점 전용! 황금 학사모와 졸업 가운을 두른 레전드",
  },
];

export const BACKGROUND_CATALOG: BackgroundTheme[] = [
  {
    id: "arcade_indigo",
    name: "모노 스튜디오",
    minLevel: 1,
    cardBg: "#181a20",
    cardBgDeep: "#0f1116",
    headerBg: "#12141a",
    cardAccentBg: "#21252e",
    btnBg: "#252932",
    btnHoverBg: "#313643",
    cardBorder: "#464c5a",
    btnBorder: "#616878",
    accentColor: "#f3f4f6",
    primaryBg: "#f3f4f6",
    primaryHoverBg: "#ffffff",
    primaryBorder: "#ffffff",
    primaryInset: "#9ca3af",
    primaryText: "#0d0f13",
    shadowColor: "#060709",
    mutedText: "#d4d8e0",
    subText: "#9ca3af",
    stageTopBg: "#252933",
    stageMidBg: "#1a1d24",
    stageBotBg: "#111318",
    pageBgCss:
      "radial-gradient(rgba(255, 255, 255, 0.065) 1px, transparent 1px), radial-gradient(rgba(156, 163, 175, 0.05) 1px, transparent 1px), linear-gradient(180deg, #090a0d 0%, #12141a 55%, #0c0e12 100%)",
    description: "세련된 블랙 & 스틸 그레이 모노톤 기본 테마",
  },
  {
    id: "emerald_campus",
    name: "에메랄드 캠퍼스",
    minLevel: 5,
    cardBg: "#1f5953",
    cardBgDeep: "#143d39",
    headerBg: "#184742",
    cardAccentBg: "#266b63",
    btnBg: "#2a756c",
    btnHoverBg: "#348f84",
    cardBorder: "#34d399",
    btnBorder: "#6ee7b7",
    accentColor: "#6ee7b7",
    primaryBg: "#34d399",
    primaryHoverBg: "#6ee7b7",
    primaryBorder: "#d1fae5",
    primaryInset: "#059669",
    primaryText: "#0b2924",
    shadowColor: "#0b2623",
    mutedText: "#d1fae5",
    subText: "#a7f3d0",
    stageTopBg: "#2b7a71",
    stageMidBg: "#216159",
    stageBotBg: "#174742",
    pageBgCss:
      "radial-gradient(rgba(52, 211, 153, 0.16) 1px, transparent 1px), radial-gradient(rgba(255, 215, 0, 0.1) 1px, transparent 1px), linear-gradient(180deg, #1b4b47 0%, #24635d 55%, #1d5258 100%)",
    description: "5레벨 보상! 싱그러운 합격의 에메랄드 캠퍼스 테마",
  },
  {
    id: "crimson_arena",
    name: "압박 결투장",
    minLevel: 10,
    cardBg: "#5c2749",
    cardBgDeep: "#3d1830",
    headerBg: "#4a1f3b",
    cardAccentBg: "#70315a",
    btnBg: "#7a3662",
    btnHoverBg: "#914376",
    cardBorder: "#ff6b8b",
    btnBorder: "#ff9eb3",
    accentColor: "#ff9eb3",
    primaryBg: "#ff6b8b",
    primaryHoverBg: "#ff8fa8",
    primaryBorder: "#ffe4e8",
    primaryInset: "#be123c",
    primaryText: "#2b0917",
    shadowColor: "#260c1d",
    mutedText: "#ffe4e8",
    subText: "#fecdd3",
    stageTopBg: "#7d3462",
    stageMidBg: "#61274c",
    stageBotBg: "#421a34",
    pageBgCss:
      "radial-gradient(rgba(255, 107, 139, 0.16) 1px, transparent 1px), radial-gradient(rgba(255, 215, 0, 0.1) 1px, transparent 1px), linear-gradient(180deg, #471e3a 0%, #61294d 55%, #3c2254 100%)",
    description: "10레벨 보상! 긴장감 넘치는 로즈 아레나 테마",
  },
  {
    id: "cyber_cyan",
    name: "사이버 네온",
    minLevel: 15,
    cardBg: "#1e4d78",
    cardBgDeep: "#133454",
    headerBg: "#173f63",
    cardAccentBg: "#255d91",
    btnBg: "#29669e",
    btnHoverBg: "#337abd",
    cardBorder: "#56d7ff",
    btnBorder: "#7de2ff",
    accentColor: "#7de2ff",
    primaryBg: "#56d7ff",
    primaryHoverBg: "#80e3ff",
    primaryBorder: "#e0f7ff",
    primaryInset: "#0284c7",
    primaryText: "#0c243b",
    shadowColor: "#0a1d30",
    mutedText: "#e0f2fe",
    subText: "#bae6fd",
    stageTopBg: "#2a6da8",
    stageMidBg: "#1f5382",
    stageBotBg: "#153a5c",
    pageBgCss:
      "radial-gradient(rgba(86, 215, 255, 0.18) 1px, transparent 1px), radial-gradient(rgba(192, 132, 252, 0.12) 1px, transparent 1px), linear-gradient(180deg, #173c5e 0%, #225482 55%, #243b7a 100%)",
    description: "15레벨 보상! 시원한 네온 블루 픽셀 테마",
  },
  {
    id: "golden_palace",
    name: "황금 합격궁",
    minLevel: 25,
    cardBg: "#5e4a1f",
    cardBgDeep: "#403213",
    headerBg: "#4d3c18",
    cardAccentBg: "#735a26",
    btnBg: "#7d6229",
    btnHoverBg: "#967633",
    cardBorder: "#ffd700",
    btnBorder: "#ffe866",
    accentColor: "#ffe866",
    primaryBg: "#ffd700",
    primaryHoverBg: "#ffe866",
    primaryBorder: "#fff9c4",
    primaryInset: "#b45309",
    primaryText: "#261b07",
    shadowColor: "#241a08",
    mutedText: "#fef3c7",
    subText: "#fde68a",
    stageTopBg: "#7d6229",
    stageMidBg: "#614c1f",
    stageBotBg: "#453615",
    pageBgCss:
      "radial-gradient(rgba(255, 215, 0, 0.18) 1px, transparent 1px), radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px), linear-gradient(180deg, #473818 0%, #634e21 55%, #463a61 100%)",
    description: "25레벨 달성자만 해금하는 황금 합격 전당 테마",
  },
  {
    id: "sunset_library",
    name: "노을 도서관",
    minLevel: 1,
    shopPrice: 150,
    cardBg: "#59355c",
    cardBgDeep: "#3b223d",
    headerBg: "#472a4a",
    cardAccentBg: "#6b406e",
    btnBg: "#734678",
    btnHoverBg: "#8b5691",
    cardBorder: "#fbbf24",
    btnBorder: "#fde047",
    accentColor: "#fde047",
    primaryBg: "#fbbf24",
    primaryHoverBg: "#fde047",
    primaryBorder: "#fef3c7",
    primaryInset: "#b45309",
    primaryText: "#2a152e",
    shadowColor: "#241226",
    mutedText: "#fae8ff",
    subText: "#f5d0fe",
    stageTopBg: "#7a477d",
    stageMidBg: "#5e3661",
    stageBotBg: "#422545",
    pageBgCss:
      "radial-gradient(rgba(251, 191, 36, 0.15) 1px, transparent 1px), radial-gradient(rgba(244, 114, 182, 0.12) 1px, transparent 1px), linear-gradient(180deg, #452847 0%, #5c345e 55%, #37346e 100%)",
    description: "상점 전용! 시험 전날 노을빛이 비치는 도서관 테마",
  },
];

export const BADGE_CATALOG: DeskBadgeItem[] = [
  {
    id: "none",
    name: "기본 명찰",
    shopPrice: 0,
    minLevel: 1,
    label: "도전자",
    color: "#9b94c7",
    description: "기본 지원자 명찰",
  },
  {
    id: "clover_charm",
    name: "네잎클로버 부적",
    shopPrice: 80,
    minLevel: 1,
    label: "행운 합격",
    color: "#2ee59d",
    description: "면접실 책상 위 행운의 픽셀 클로버 칭호",
  },
  {
    id: "steel_shield",
    name: "논리 방패 칭호",
    shopPrice: 140,
    minLevel: 1,
    label: "철벽 논리",
    color: "#4cc9f0",
    description: "압박 면접에서도 흔들리지 않는 방어 칭호",
  },
  {
    id: "royal_seal",
    name: "수석 합격 인장",
    shopPrice: 260,
    minLevel: 1,
    label: "수석 후보",
    color: "#ffd700",
    description: "황금빛 수석 합격 인장 칭호",
  },
];

export const SHOP_CATALOG: ShopItem[] = [
  {
    id: "badge:clover_charm",
    category: "badge",
    refId: "clover_charm",
    name: "네잎클로버 부적 칭호",
    price: 80,
    minLevel: 1,
    description: "프로필과 랭킹에 [행운 합격] 칭호를 표시합니다.",
  },
  {
    id: "avatar:cyber_ace",
    category: "avatar",
    refId: "cyber_ace",
    name: "네온 챌린저 캐릭터",
    price: 120,
    minLevel: 1,
    description: "형광 고글을 장착한 상점 한정 픽셀 캐릭터",
  },
  {
    id: "badge:steel_shield",
    category: "badge",
    refId: "steel_shield",
    name: "철벽 논리 방패 칭호",
    price: 140,
    minLevel: 1,
    description: "프로필과 랭킹에 [철벽 논리] 칭호를 표시합니다.",
  },
  {
    id: "bg:sunset_library",
    category: "background",
    refId: "sunset_library",
    name: "노을 도서관 배경",
    price: 150,
    minLevel: 1,
    description: "따뜻한 노을빛 도서관 분위기의 상점 전용 배경",
  },
  {
    id: "badge:royal_seal",
    category: "badge",
    refId: "royal_seal",
    name: "수석 합격 인장 칭호",
    price: 260,
    minLevel: 1,
    description: "황금빛 [수석 후보] 칭호를 획득합니다.",
  },
  {
    id: "avatar:golden_rector",
    category: "avatar",
    refId: "golden_rector",
    name: "학사모 총장 캐릭터",
    price: 280,
    minLevel: 1,
    description: "황금 학사모를 쓴 상점 최고급 픽셀 캐릭터",
  },
];

export const EASTER_BANANA_ITEM: ShopItem = {
  id: "consumable:banana",
  category: "consumable",
  refId: "banana",
  name: "전설의 미끄럼 바나나",
  price: 9999,
  minLevel: 1,
  description:
    "상점에 희귀 확률로 출현하는 비밀 이스터에그! 면접 중 던지면 면접관이 미끄러지며 질문을 1회 즉시 넘기고 +0.50★를 얻습니다.",
};

export type AdmissionGrade = {
  title: string;
  tierIndex: number;
  color: string;
  nextTitle: string | null;
  nextGradeLevel: number | null;
};

export function getAdmissionGrade(level: number): AdmissionGrade {
  if (level >= 20) {
    return {
      title: "최종 합격권",
      tierIndex: 4,
      color: "#ffd700",
      nextTitle: null,
      nextGradeLevel: null,
    };
  }
  if (level >= 10) {
    return {
      title: "압박 면접 방어자",
      tierIndex: 3,
      color: "#ff758f",
      nextTitle: "최종 합격권",
      nextGradeLevel: 20,
    };
  }
  if (level >= 5) {
    return {
      title: "모의 면접 우수자",
      tierIndex: 2,
      color: "#4cc9f0",
      nextTitle: "압박 면접 방어자",
      nextGradeLevel: 10,
    };
  }
  return {
    title: "서류 통과자",
    tierIndex: 1,
    color: "#2ee59d",
    nextTitle: "모의 면접 우수자",
    nextGradeLevel: 5,
  };
}

/**
 * Steeper XP curve (max level 50) so leveling up takes consistent practice.
 * Lv.1->2: 180 XP, Lv.2->3: 320 XP, Lv.3->4: 480 XP, Lv.5->6: 840 XP ...
 */
export function xpNeededForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.round(180 + (lv - 1) * 140 + Math.pow(lv - 1, 1.45) * 45);
}

export function applyXpAndLevel(
  currentLevel: number,
  currentXp: number,
  gainedXp: number,
): { level: number; xp: number; leveledUp: boolean } {
  let level = Math.max(1, currentLevel);
  let xp = Math.max(0, currentXp) + Math.max(0, Math.round(gainedXp));
  let leveledUp = false;
  while (xp >= xpNeededForLevel(level) && level < 50) {
    xp -= xpNeededForLevel(level);
    level += 1;
    leveledUp = true;
  }
  return { level, xp, leveledUp };
}

export function getUnlockedRewardsBetween(
  oldLevel: number,
  newLevel: number,
): {
  avatars: AvatarItem[];
  backgrounds: BackgroundTheme[];
  interviewers: InterviewerPersonaMeta[];
} {
  return {
    avatars: AVATAR_CATALOG.filter(
      (a) => !a.shopPrice && a.minLevel > oldLevel && a.minLevel <= newLevel,
    ),
    backgrounds: BACKGROUND_CATALOG.filter(
      (b) => !b.shopPrice && b.minLevel > oldLevel && b.minLevel <= newLevel,
    ),
    interviewers: INTERVIEWER_CATALOG.filter(
      (iv) => iv.minLevel > oldLevel && iv.minLevel <= newLevel,
    ),
  };
}

export function getAvatarMeta(id: string): AvatarItem {
  return AVATAR_CATALOG.find((a) => a.id === id) ?? AVATAR_CATALOG[0]!;
}

export function getBackgroundMeta(id: string): BackgroundTheme {
  return BACKGROUND_CATALOG.find((b) => b.id === id) ?? BACKGROUND_CATALOG[0]!;
}

export function getBadgeMeta(id: string): DeskBadgeItem {
  return BADGE_CATALOG.find((b) => b.id === id) ?? BADGE_CATALOG[0]!;
}

export function getInterviewerMeta(
  id: InterviewerId | string,
): InterviewerPersonaMeta {
  return (
    INTERVIEWER_CATALOG.find((i) => i.id === id) ?? INTERVIEWER_CATALOG[0]!
  );
}
