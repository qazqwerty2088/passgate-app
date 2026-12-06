import type { InterviewerId } from "./types.ts";

export type ShopRarity = "common" | "rare" | "epic" | "mystery";

export type RarityTheme = {
  rarity: ShopRarity;
  label: string;
  color: string;
  border: string;
  tintBg: string;
  glow: string;
};

export const RARITY_THEMES: Record<ShopRarity, RarityTheme> = {
  common: {
    rarity: "common",
    label: "일반",
    color: "#d1d5db",
    border: "#9ca3af",
    tintBg: "rgba(156, 163, 175, 0.12)",
    glow: "none",
  },
  rare: {
    rarity: "rare",
    label: "레어",
    color: "#38bdf8",
    border: "#38bdf8",
    tintBg: "rgba(56, 189, 248, 0.14)",
    glow: "0 0 12px rgba(56, 189, 248, 0.24)",
  },
  epic: {
    rarity: "epic",
    label: "에픽",
    color: "#c084fc",
    border: "#c084fc",
    tintBg: "rgba(192, 132, 252, 0.16)",
    glow: "0 0 14px rgba(192, 132, 252, 0.3)",
  },
  mystery: {
    rarity: "mystery",
    label: "미스터리",
    color: "#ffd700",
    border: "#ffd700",
    tintBg: "rgba(255, 215, 0, 0.18)",
    glow: "0 0 18px rgba(255, 215, 0, 0.34)",
  },
};

export function getRarityTheme(rarity: ShopRarity): RarityTheme {
  return RARITY_THEMES[rarity] ?? RARITY_THEMES.common;
}

export type AvatarItem = {
  id: string;
  name: string;
  minLevel: number;
  shopPrice?: number;
  rarity?: ShopRarity;
  badge: string;
  skillName: string;
  skillTag: string;
  interactiveSkill?: string;
  description: string;
};

export type RoomSceneVariant =
  | "mono_studio"
  | "carbon_grid"
  | "emerald_campus"
  | "crimson_arena"
  | "cyber_cyan"
  | "golden_palace"
  | "sunset_library"
  | "ash_rain";

export type BackgroundTheme = {
  id: string;
  name: string;
  minLevel: number;
  shopPrice?: number;
  rarity?: ShopRarity;
  roomVariant: RoomSceneVariant;
  roomBadge: string;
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
  rarity?: ShopRarity;
  label: string;
  color: string;
  interactiveSkill?: string;
  description: string;
};

export type PetItem = {
  id: string;
  name: string;
  minLevel: number;
  shopPrice?: number;
  rarity?: ShopRarity;
  badge: string;
  accentColor: string;
  battlePassive: string;
  interactiveSkill?: string;
  description: string;
};

export type DeskPropItem = {
  id: string;
  name: string;
  minLevel: number;
  shopPrice?: number;
  rarity?: ShopRarity;
  badge: string;
  humorLine: string;
  interactiveSkill?: string;
  description: string;
};

export type SoundPackItem = {
  id: string;
  name: string;
  minLevel: number;
  shopPrice?: number;
  rarity?: ShopRarity;
  badge: string;
  interactiveSkill?: string;
  description: string;
};

export type InterviewFxItem = {
  id: string;
  name: string;
  minLevel: number;
  shopPrice?: number;
  rarity?: ShopRarity;
  badge: string;
  color: string;
  interactiveSkill?: string;
  description: string;
};

export type ShopItemCategory =
  | "avatar"
  | "background"
  | "badge"
  | "pet"
  | "prop"
  | "soundPack"
  | "fx"
  | "consumable";

export type ShopItem = {
  id: string;
  category: ShopItemCategory;
  refId: string;
  name: string;
  price: number;
  minLevel: number;
  rarity: ShopRarity;
  spawnChancePct: number;
  interactiveSkill?: string;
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

export const SHOP_ROTATION_MS = 12 * 60 * 60 * 1000; // 12 hours

export const INTERVIEWER_CATALOG: InterviewerPersonaMeta[] = [
  {
    id: "warm_mentor",
    name: "온화한 멘토 면접관",
    roleTitle: "온화한 멘토 면접관",
    minLevel: 1,
    badge: "기본",
    styleTag: "경험 맥락 · 진정성 확인",
    accentColor: "#059669",
    description:
      "차분한 호흡으로 자기소개서와 학생부 경험의 맥락을 짚어 묻습니다.",
  },
  {
    id: "strict_officer",
    name: "입학사정관 (진위 검증)",
    roleTitle: "입학사정관",
    minLevel: 1,
    badge: "검증",
    styleTag: "참여 비중 · 서류 사실 확인",
    accentColor: "#1d4ed8",
    description:
      "활동의 실제 참여 비중과 서류 기재 내용의 구체적 근거를 확인합니다.",
  },
  {
    id: "pressure_prof",
    name: "심층 압박 교수 면접관",
    roleTitle: "심층 압박 면접관",
    minLevel: 1,
    badge: "압박",
    styleTag: "논리 허점 · 꼬리질문",
    accentColor: "#be123c",
    description:
      "논리의 빈틈이나 뻔한 표현이 나오면 곧바로 짧은 꼬리질문으로 파고듭니다.",
  },
];

export const AVATAR_CATALOG: AvatarItem[] = [
  {
    id: "student",
    name: "기본 수험생",
    minLevel: 1,
    rarity: "common",
    badge: "LV.1",
    skillName: "정직한 3초 브리핑",
    skillTag: "면접 +3초 · 격투 2단 타격",
    interactiveSkill: "면접실: 답변 시간 +3초 확보 / 로비: 파이팅 인사",
    description: "교복과 넥타이를 맨 성실한 지원자",
  },
  {
    id: "scholar",
    name: "우등생 안경",
    minLevel: 5,
    rarity: "rare",
    badge: "LV.5",
    skillName: "안경 스캔 · 키워드 추출",
    skillTag: "면접 핵심 추출 · 격투 정밀 찌르기",
    interactiveSkill: "면접실: 질문 핵심 키워드 & STAR 힌트 추출",
    description: "5레벨 달성! 청록 자켓과 안경으로 무장한 분석가",
  },
  {
    id: "knight",
    name: "합격 기사",
    minLevel: 10,
    rarity: "rare",
    badge: "LV.10",
    skillName: "철벽 방패 패링",
    skillTag: "면접 긴장 완화 · 격투 카운터 배리어",
    interactiveSkill: "면접실: 압박 긴장 진정 & 격려 +0.15★ (세션 1회)",
    description: "10레벨 달성! 압박 질문을 막아내는 은빛 갑옷 기사",
  },
  {
    id: "wizard",
    name: "면접 마법사",
    minLevel: 15,
    rarity: "epic",
    badge: "LV.15",
    skillName: "크로노 스파크 주문",
    skillTag: "면접 +7초 연장 · 격투 아케인 빔",
    interactiveSkill: "면접실: 시간 마법 발동으로 답변 시간 +7초 연장",
    description: "15레벨 달성! 별빛 모자를 쓴 논리의 대마법사",
  },
  {
    id: "crown",
    name: "전설의 수석",
    minLevel: 20,
    rarity: "mystery",
    badge: "LV.20",
    skillName: "수석 오로라 선언",
    skillTag: "면접 +0.25★ & +5초 · 격투 초필살",
    interactiveSkill: "면접실: 별점 +0.25★ 상승 & 시간 +5초 (세션 1회)",
    description: "20레벨 달성! 황금 왕관과 오로라 망토를 두른 수석 합격자",
  },
  {
    id: "cyber_ace",
    name: "네온 챌린저",
    minLevel: 1,
    shopPrice: 120,
    rarity: "common",
    badge: "SHOP",
    skillName: "오버클럭 스캔",
    skillTag: "면접 답변 진단 · 격투 고속 러시",
    interactiveSkill: "면접실: 내 답변 분량·지원학교 키워드 실시간 진단",
    description: "상점 전용! 형광 고글을 쓴 스피드 논리 에이스",
  },
  {
    id: "golden_rector",
    name: "학사모 총장",
    minLevel: 1,
    shopPrice: 280,
    rarity: "epic",
    badge: "SHOP",
    skillName: "총장 특별 가산점",
    skillTag: "면접 +0.30★ & +8초 · 격투 그랜드 슬램",
    interactiveSkill: "면접실: 별점 +0.30★ & +8초 최상위 특권 (세션 1회)",
    description: "상점 전용! 황금 학사모와 졸업 가운을 두른 레전드",
  },
];

export const BACKGROUND_CATALOG: BackgroundTheme[] = [
  {
    id: "arcade_indigo",
    name: "모노 스튜디오",
    minLevel: 1,
    rarity: "common",
    roomVariant: "mono_studio",
    roomBadge: "스틸 스튜디오 면접실",
    cardBg: "#16181d",
    cardBgDeep: "#0c0d11",
    headerBg: "#101217",
    cardAccentBg: "#20232b",
    btnBg: "#232730",
    btnHoverBg: "#313643",
    cardBorder: "#444956",
    btnBorder: "#646b7a",
    accentColor: "#f3f4f6",
    primaryBg: "#f3f4f6",
    primaryHoverBg: "#ffffff",
    primaryBorder: "#ffffff",
    primaryInset: "#9ca3af",
    primaryText: "#0b0c10",
    shadowColor: "#040507",
    mutedText: "#e5e7eb",
    subText: "#9ca3af",
    stageTopBg: "#20232c",
    stageMidBg: "#161820",
    stageBotBg: "#0d0f14",
    pageBgCss:
      "radial-gradient(rgba(255, 255, 255, 0.055) 1px, transparent 1px), radial-gradient(rgba(156, 163, 175, 0.04) 1px, transparent 1px), linear-gradient(180deg, #07080a 0%, #101217 55%, #0a0b0e 100%)",
    description: "세련된 블랙 & 스틸 그레이 모노톤 기본 면접실 테마",
  },
  {
    id: "carbon_grid",
    name: "카본 아카이브",
    minLevel: 3,
    rarity: "common",
    roomVariant: "carbon_grid",
    roomBadge: "데이터 아카이브 면접실",
    cardBg: "#1c1f24",
    cardBgDeep: "#111317",
    headerBg: "#15171c",
    cardAccentBg: "#262a31",
    btnBg: "#2c313a",
    btnHoverBg: "#3a404c",
    cardBorder: "#717987",
    btnBorder: "#9aa2b1",
    accentColor: "#e2e8f0",
    primaryBg: "#d4d4d8",
    primaryHoverBg: "#f4f4f5",
    primaryBorder: "#ffffff",
    primaryInset: "#71717a",
    primaryText: "#09090b",
    shadowColor: "#050608",
    mutedText: "#e4e4e7",
    subText: "#a1a1aa",
    stageTopBg: "#272a30",
    stageMidBg: "#1a1d22",
    stageBotBg: "#101216",
    pageBgCss:
      "radial-gradient(rgba(228, 228, 231, 0.08) 1px, transparent 1px), linear-gradient(180deg, #0c0d10 0%, #17191f 55%, #0d0e12 100%)",
    description: "3레벨 보상! 정밀 모니터와 격자 벽면의 카본 면접실",
  },
  {
    id: "emerald_campus",
    name: "에메랄드 캠퍼스",
    minLevel: 5,
    rarity: "rare",
    roomVariant: "emerald_campus",
    roomBadge: "캠퍼스 글래스 면접실",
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
    description: "5레벨 보상! 캠퍼스 숲 창문이 보이는 에메랄드 면접실",
  },
  {
    id: "crimson_arena",
    name: "압박 결투장",
    minLevel: 10,
    rarity: "rare",
    roomVariant: "crimson_arena",
    roomBadge: "심층 압박 스포트라이트실",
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
    description: "10레벨 보상! 붉은 결투장 조명이 켜지는 긴장감 면접실",
  },
  {
    id: "cyber_cyan",
    name: "사이버 네온",
    minLevel: 15,
    rarity: "epic",
    roomVariant: "cyber_cyan",
    roomBadge: "네온 홀로그램 Lab실",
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
    description: "15레벨 보상! 홀로그램 네온 튜브가 빛나는 사이버 면접실",
  },
  {
    id: "golden_palace",
    name: "황금 합격궁",
    minLevel: 25,
    rarity: "mystery",
    roomVariant: "golden_palace",
    roomBadge: "대리석 황금 전당실",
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
    description: "25레벨 달성자만 입장하는 황금 기둥 대강당 면접실",
  },
  {
    id: "sunset_library",
    name: "노을 도서관",
    minLevel: 1,
    shopPrice: 150,
    rarity: "rare",
    roomVariant: "sunset_library",
    roomBadge: "노을 고서적 서재실",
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
    description: "상점 전용! 큰 아치 창문과 책장이 있는 노을 도서관 면접실",
  },
  {
    id: "ash_rain",
    name: "비 오는 흑백 서재",
    minLevel: 1,
    shopPrice: 190,
    rarity: "rare",
    roomVariant: "ash_rain",
    roomBadge: "빗소리 누아르 서재실",
    cardBg: "#1b1d22",
    cardBgDeep: "#0e1014",
    headerBg: "#14161b",
    cardAccentBg: "#252830",
    btnBg: "#2a2e38",
    btnHoverBg: "#373c48",
    cardBorder: "#94a3b8",
    btnBorder: "#cbd5e1",
    accentColor: "#f8fafc",
    primaryBg: "#e2e8f0",
    primaryHoverBg: "#ffffff",
    primaryBorder: "#ffffff",
    primaryInset: "#64748b",
    primaryText: "#0f172a",
    shadowColor: "#040507",
    mutedText: "#f1f5f9",
    subText: "#94a3b8",
    stageTopBg: "#262932",
    stageMidBg: "#1b1e25",
    stageBotBg: "#101217",
    pageBgCss:
      "radial-gradient(rgba(248, 250, 252, 0.08) 1px, transparent 1px), linear-gradient(180deg, #0a0b0e 0%, #16181f 60%, #0d0e13 100%)",
    description: "상점 전용! 빗방울이 흐르는 창가 누아르 서재 면접실",
  },
];

export const BADGE_CATALOG: DeskBadgeItem[] = [
  {
    id: "none",
    name: "기본 명찰",
    shopPrice: 0,
    minLevel: 1,
    rarity: "common",
    label: "도전자",
    color: "#9ca3af",
    interactiveSkill: "명찰 클릭 시 도전자 다짐 스탬프",
    description: "기본 지원자 명찰",
  },
  {
    id: "clover_charm",
    name: "네잎클로버 부적",
    shopPrice: 80,
    minLevel: 1,
    rarity: "common",
    label: "행운 합격",
    color: "#34d399",
    interactiveSkill: "면접 중 클릭 시 긴장 완화 +2초 & 행운 버프",
    description: "면접실 책상 위 행운의 픽셀 클로버 칭호 (클릭 상호작용 가능)",
  },
  {
    id: "steel_shield",
    name: "논리 방패 칭호",
    shopPrice: 140,
    minLevel: 1,
    rarity: "rare",
    label: "철벽 논리",
    color: "#38bdf8",
    interactiveSkill: "면접 중 클릭 시 압박 긴장 실드 & 평정심 회복",
    description: "압박 면접에서도 클릭으로 방패를 전개할 수 있는 칭호",
  },
  {
    id: "royal_seal",
    name: "수석 합격 인장",
    shopPrice: 260,
    minLevel: 1,
    rarity: "epic",
    label: "수석 후보",
    color: "#c084fc",
    interactiveSkill: "면접 중 클릭 시 황금 인장 직인 & +0.10 별 격려 (1회)",
    description: "에픽 수석 인장! 책상에서 클릭하면 웅장한 직인이 찍힙니다",
  },
];

export const PET_CATALOG: PetItem[] = [
  {
    id: "none",
    name: "펫 미장착",
    minLevel: 1,
    rarity: "common",
    badge: "기본",
    accentColor: "#9ca3af",
    battlePassive: "기본 집중력 유지",
    description: "면접실 책상 옆에 펫을 두지 않습니다.",
  },
  {
    id: "ink_cat",
    name: "먹물 냥이",
    minLevel: 2,
    rarity: "common",
    badge: "LV.2 보상",
    accentColor: "#e5e7eb",
    battlePassive: "클릭 시 애교 응원 & 긴장 완화",
    interactiveSkill: "책상 위 냥이 클릭 시 야옹 응원 + 스파크",
    description:
      "2레벨 달성 보상! 책상 구석에서 깜빡이며 응원하는 흑백 고양이.",
  },
  {
    id: "logic_owl",
    name: "논리 부엉이",
    minLevel: 4,
    rarity: "rare",
    badge: "LV.4 보상",
    accentColor: "#38bdf8",
    battlePassive: "클릭 시 두괄식 구조 실시간 진단",
    interactiveSkill: "클릭 시 현재 답변 구조(결론·근거) 즉석 조언",
    description:
      "4레벨 달성 보상! 날카로운 눈빛으로 핵심 요지를 지켜보는 부엉이.",
  },
  {
    id: "shiba_cheer",
    name: "응원 시바견",
    minLevel: 7,
    rarity: "rare",
    badge: "LV.7 보상",
    accentColor: "#fcd34d",
    battlePassive: "배틀 공격력 +5 & 클릭 시 +3초 응원",
    interactiveSkill: "면접 중 클릭 시 힘찬 짖음 + 답변 +3초 보너스",
    description:
      "7레벨 달성 보상! 꼬리를 흔들며 면접관 압박을 견제하는 시바견.",
  },
  {
    id: "pixel_bot",
    name: "8-bit 팩트봇",
    minLevel: 1,
    shopPrice: 160,
    rarity: "rare",
    badge: "SHOP",
    accentColor: "#38bdf8",
    battlePassive: "클릭 시 실시간 답변 팩트체크 & 키워드 스캔",
    interactiveSkill: "면접 중 클릭 시 답변 분량·학교 키워드 실시간 스캔!",
    description:
      "상점 전용! 면접실 책상에서 클릭하면 답변 상태를 즉시 분석해 줍니다.",
  },
  {
    id: "phoenix_pass",
    name: "합격 불사조",
    minLevel: 12,
    rarity: "epic",
    badge: "LV.12 보상",
    accentColor: "#c084fc",
    battlePassive: "클릭 시 불꽃 부활 & +4초 리셋 응원",
    interactiveSkill: "면접 중 클릭 시 불꽃 날개짓 + 긴장 초기화",
    description:
      "12레벨 달성 보상! 붉은 불꽃 깃털로 전세를 뒤집는 작은 불사조.",
  },
  {
    id: "silver_dragon",
    name: "백은 합격룡",
    minLevel: 20,
    rarity: "mystery",
    badge: "LV.20 보상",
    accentColor: "#ffd700",
    battlePassive: "수석 아우라 + 클릭 시 크리티컬 힌트",
    interactiveSkill: "면접 중 클릭 시 두괄식 핵심 공식 힌트 & 금빛 파동",
    description: "20레벨 전설 보상! 은빛 비늘을 두른 작은 수호 용.",
  },
];

export const PROP_CATALOG: DeskPropItem[] = [
  {
    id: "none",
    name: "기본 서류 세트",
    minLevel: 1,
    rarity: "common",
    badge: "기본",
    humorLine: "정갈하게 정리된 서류철입니다.",
    interactiveSkill: "클릭 시 서류철 넘기며 핵심 체크",
    description: "기본 펜과 서류 묶음만 책상에 배치합니다.",
  },
  {
    id: "lucky_clover_pot",
    name: "행운 화분",
    minLevel: 3,
    rarity: "common",
    badge: "LV.3 보상",
    humorLine: "잎이 하나 더 피어난 느낌? 오늘 왠지 풀릴 것 같습니다!",
    interactiveSkill: "클릭 시 잎사귀 흔들며 행운 스파크 +2초",
    description: "3레벨 보상! 면접실 책상 위에 놓이는 작은 픽셀 클로버 화분.",
  },
  {
    id: "stress_duck",
    name: "삑삑이 오리 인형",
    minLevel: 1,
    shopPrice: 95,
    rarity: "common",
    badge: "SHOP",
    humorLine:
      "삑-! 긴장될 때 몰래 누르면 면접관이 흠칫하며 시간을 벌어줍니다!",
    interactiveSkill: "면접 중 클릭 시 삑삑 소리 + 질문당 1회 +4초 연장!",
    description:
      "상점 전용 인터랙티브 소품! 책상에서 누르면 삑- 소리와 함께 여유 시간을 줍니다.",
  },
  {
    id: "logic_dice",
    name: "논리 전략 주사위",
    minLevel: 1,
    shopPrice: 130,
    rarity: "rare",
    badge: "SHOP",
    humorLine: "딸그락! 주사위가 오늘의 필승 답변 공식을 뽑아줍니다!",
    interactiveSkill: "클릭 시 주사위를 굴려 질문 맞춤 답변 전략 카드 표시!",
    description:
      "상점 전용 인터랙티브 소품! 로비·면접실에서 굴리면 즉시 답변 프레임워크 팁을 뽑아줍니다.",
  },
  {
    id: "mirror_calm",
    name: "마인드 손거울",
    minLevel: 6,
    rarity: "rare",
    badge: "LV.6 보상",
    humorLine: "입꼬리 확인 완료! 침착한 표정이 승부수입니다.",
    interactiveSkill: "클릭 시 표정 체크 & 압박 화면 효과 진정",
    description: "6레벨 보상! 표정과 시선 처리를 다잡는 미니 거울.",
  },
  {
    id: "gold_fountain",
    name: "황금 만년필 세트",
    minLevel: 9,
    rarity: "rare",
    badge: "LV.9 보상",
    humorLine: "합격 서명에 쓰일 고급 만년필이 번쩍입니다.",
    interactiveSkill: "클릭 시 핵심 키워드 메모 반짝임 발동",
    description:
      "9레벨 보상! 1인칭 책상 위 펜이 묵직한 황금 만년필로 바뀝니다.",
  },
  {
    id: "mini_arcade",
    name: "탁상 미니 오락기",
    minLevel: 1,
    shopPrice: 210,
    rarity: "epic",
    badge: "SHOP",
    humorLine:
      "삐빅! 몰래 한 판 켜면 뇌가 번쩍이며 질문 핵심 키워드를 스캔합니다!",
    interactiveSkill:
      "면접 중 클릭 시 질문·학교 맞춤 힌트 스캔! 로비에선 보너스 코인!",
    description:
      "상점 전용 에픽 인터랙티브 소품! 클릭 시 즉석 공략 힌트 & 로비 미니 보너스를 줍니다.",
  },
  {
    id: "sandglass_focus",
    name: "집중의 황금 모래시계",
    minLevel: 1,
    shopPrice: 230,
    rarity: "epic",
    badge: "SHOP",
    humorLine: "모래가 거꾸로 흐르며 면접실의 시간을 잠깐 되돌립니다!",
    interactiveSkill: "면접 중 클릭 시 질문당 1회 +6초 시간 연장 발동!",
    description:
      "상점 전용 에픽 인터랙티브 소품! 클릭해서 답변 제한 시간을 6초 되돌리세요.",
  },
  {
    id: "crown_mug",
    name: "수석 합격 머그컵",
    minLevel: 14,
    rarity: "epic",
    badge: "LV.14 보상",
    humorLine: "김이 모락모락 피어오르는 합격 기운의 에스프레소!",
    interactiveSkill: "클릭 시 각성 버프 & 스파크 폭주 연출",
    description: "14레벨 보상! 황금 왕관 문양이 새겨진 특별 머그컵.",
  },
];

export const SOUND_PACK_CATALOG: SoundPackItem[] = [
  {
    id: "arcade_8bit",
    name: "레트로 8-bit 기본음",
    minLevel: 1,
    rarity: "common",
    badge: "LV.1",
    interactiveSkill: "로비 사운드 데크 클릭 시 8비트 화음 연주",
    description: "깔끔하고 선명한 기본 오락실 사운드 팩",
  },
  {
    id: "mech_click",
    name: "청축 스튜디오 사운드",
    minLevel: 4,
    rarity: "rare",
    badge: "LV.4 보상",
    interactiveSkill: "사운드 데크 클릭 시 청축 타건 리듬 테스트",
    description: "4레벨 보상! 타건감 넘치는 경쾌한 기계식 스위치 효과음",
  },
  {
    id: "lofi_chime",
    name: "로파이 차임 사운드",
    minLevel: 9,
    rarity: "rare",
    badge: "LV.9 보상",
    interactiveSkill: "사운드 데크 클릭 시 차분한 로파이 화음 재생",
    description: "9레벨 보상! 부드럽고 차분한 앰비언트 차임벨 사운드",
  },
  {
    id: "synth_royal",
    name: "로얄 신스 오케스트라",
    minLevel: 1,
    shopPrice: 170,
    rarity: "epic",
    badge: "SHOP",
    interactiveSkill: "로비·면접실 데크 클릭 시 웅장한 신스 팡파레 연주!",
    description: "상점 전용! 웅장한 화음으로 울리는 프리미엄 신스 사운드 팩",
  },
];

export const FX_CATALOG: InterviewFxItem[] = [
  {
    id: "classic_spark",
    name: "클래식 화이트 스파크",
    minLevel: 1,
    rarity: "common",
    badge: "LV.1",
    color: "#d1d5db",
    interactiveSkill: "FX 모듈 클릭 시 화이트 스파크 발사",
    description: "기본 흰색/실버 픽셀 스파크 이펙트",
  },
  {
    id: "combo_bolt",
    name: "하이퍼 콤보 볼트",
    minLevel: 6,
    rarity: "rare",
    badge: "LV.6 보상",
    color: "#38bdf8",
    interactiveSkill: "FX 모듈 클릭 시 전격 스파크 서지 발동",
    description: "6레벨 보상! 연속 입력 시 전기 아크 스파크와 강한 타격감 연출",
  },
  {
    id: "mono_matrix",
    name: "모노 매트릭스 글리치",
    minLevel: 1,
    shopPrice: 185,
    rarity: "rare",
    badge: "SHOP",
    color: "#38bdf8",
    interactiveSkill: "클릭 시 면접실·로비 전체 매트릭스 글리치 파동 발사!",
    description: "상점 전용! 클릭하면 무대에 디지털 매트릭스 파동이 퍼집니다",
  },
  {
    id: "pet_aura",
    name: "골든 콤보 오라",
    minLevel: 11,
    rarity: "epic",
    badge: "LV.11 보상",
    color: "#c084fc",
    interactiveSkill: "FX 모듈 클릭 시 황금빛 오라 파동 전개",
    description: "11레벨 보상! 면접실 무대에 찬란한 오라 파동이 퍼집니다",
  },
  {
    id: "champion_halo",
    name: "수석 스포트라이트",
    minLevel: 16,
    rarity: "mystery",
    badge: "LV.16 보상",
    color: "#ffd700",
    interactiveSkill: "FX 모듈 클릭 시 수석 스포트라이트 점등",
    description:
      "16레벨 보상! 답변 시 무대 중앙에서 특별 스포트라이트가 점등됩니다",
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
    rarity: "common",
    spawnChancePct: 90,
    interactiveSkill: "클릭 시 긴장 완화 +2초 & 행운 버프",
    description: "프로필 칭호 + 면접 책상에서 눌러 행운 버프를 발동합니다.",
  },
  {
    id: "prop:stress_duck",
    category: "prop",
    refId: "stress_duck",
    name: "삑삑이 오리 인형 소품",
    price: 95,
    minLevel: 1,
    rarity: "common",
    spawnChancePct: 85,
    interactiveSkill: "클릭 시 삑삑 소리 + 면접 +4초 연장",
    description:
      "면접실 책상에서 누르면 삑- 소리와 함께 시간을 4초 벌어줍니다.",
  },
  {
    id: "avatar:cyber_ace",
    category: "avatar",
    refId: "cyber_ace",
    name: "네온 챌린저 캐릭터",
    price: 120,
    minLevel: 1,
    rarity: "common",
    spawnChancePct: 80,
    interactiveSkill: "로비 클릭 시 고글 스캔 모션",
    description: "형광 고글을 장착한 상점 한정 픽셀 캐릭터 (클릭 반응 지원)",
  },
  {
    id: "prop:logic_dice",
    category: "prop",
    refId: "logic_dice",
    name: "논리 전략 주사위 소품",
    price: 130,
    minLevel: 1,
    rarity: "rare",
    spawnChancePct: 68,
    interactiveSkill: "클릭 시 답변 프레임워크 전략 카드 추출",
    description:
      "면접·로비에서 굴리면 즉석 답변 공략 팁을 뽑아주는 레어 주사위!",
  },
  {
    id: "badge:steel_shield",
    category: "badge",
    refId: "steel_shield",
    name: "철벽 논리 방패 칭호",
    price: 140,
    minLevel: 1,
    rarity: "rare",
    spawnChancePct: 64,
    interactiveSkill: "클릭 시 압박 긴장 완화 방패 전개",
    description: "면접 중 압박 긴장을 막아주는 레어 방패 칭호입니다.",
  },
  {
    id: "bg:sunset_library",
    category: "background",
    refId: "sunset_library",
    name: "노을 도서관 배경",
    price: 150,
    minLevel: 1,
    rarity: "rare",
    spawnChancePct: 60,
    interactiveSkill: "전체 UI·배경 컬러 테마 실시간 전환",
    description: "따뜻한 노을빛 도서관 분위기의 레어 테마",
  },
  {
    id: "pet:pixel_bot",
    category: "pet",
    refId: "pixel_bot",
    name: "8-bit 팩트봇 펫",
    price: 160,
    minLevel: 1,
    rarity: "rare",
    spawnChancePct: 55,
    interactiveSkill: "클릭 시 실시간 답변 팩트체크 & 분량 스캔!",
    description:
      "면접 책상 위에서 클릭하면 내 답변 상태를 실시간 분석해 줍니다!",
  },
  {
    id: "soundPack:synth_royal",
    category: "soundPack",
    refId: "synth_royal",
    name: "로얄 신스 사운드 팩",
    price: 170,
    minLevel: 1,
    rarity: "epic",
    spawnChancePct: 40,
    interactiveSkill: "사운드 데크 클릭 시 웅장한 신스 팡파레 연주",
    description: "타건음·버튼음 교체 + 클릭 시 즉석 신스 화음을 연주합니다!",
  },
  {
    id: "fx:mono_matrix",
    category: "fx",
    refId: "mono_matrix",
    name: "모노 매트릭스 글리치 FX",
    price: 185,
    minLevel: 1,
    rarity: "rare",
    spawnChancePct: 48,
    interactiveSkill: "클릭 시 무대 전체 매트릭스 스캔라인 서지 발사",
    description: "클릭할 때마다 무대 전체에 디지털 매트릭스 파동을 쏩니다.",
  },
  {
    id: "bg:ash_rain",
    category: "background",
    refId: "ash_rain",
    name: "비 오는 흑백 서재 테마",
    price: 190,
    minLevel: 1,
    rarity: "rare",
    spawnChancePct: 45,
    interactiveSkill: "전체 UI·배경 하이콘트라스트 흑백 테마 전환",
    description: "차분하고 선명한 모노톤 하이콘트라스트 서재 테마",
  },
  {
    id: "prop:mini_arcade",
    category: "prop",
    refId: "mini_arcade",
    name: "탁상 미니 오락기 소품",
    price: 210,
    minLevel: 1,
    rarity: "epic",
    spawnChancePct: 35,
    interactiveSkill: "면접 힌트 스캔 · 로비 미니게임 보너스!",
    description:
      "면접실에선 질문 핵심 키워드 스캔, 로비에선 보너스 코인을 뽑아주는 에픽 오락기!",
  },
  {
    id: "prop:sandglass_focus",
    category: "prop",
    refId: "sandglass_focus",
    name: "집중의 황금 모래시계",
    price: 230,
    minLevel: 1,
    rarity: "epic",
    spawnChancePct: 30,
    interactiveSkill: "클릭 시 질문당 1회 답변 시간 +6초 되돌리기",
    description:
      "면접 중 시간이 부족할 때 누르면 모래가 거꾸로 흐르며 +6초를 벌어줍니다!",
  },
  {
    id: "badge:royal_seal",
    category: "badge",
    refId: "royal_seal",
    name: "수석 합격 인장 칭호",
    price: 260,
    minLevel: 1,
    rarity: "epic",
    spawnChancePct: 32,
    interactiveSkill: "클릭 시 황금 인장 직인 & +0.10 별 보너스(1회)",
    description: "면접 중 클릭 시 황금 직인 연출과 격려 별점을 주는 에픽 인장!",
  },
  {
    id: "avatar:golden_rector",
    category: "avatar",
    refId: "golden_rector",
    name: "학사모 총장 캐릭터",
    price: 280,
    minLevel: 1,
    rarity: "epic",
    spawnChancePct: 28,
    interactiveSkill: "로비 클릭 시 총장 축사 & 황금 파동 발동",
    description: "황금 학사모를 쓴 상점 최고급 에픽 캐릭터",
  },
];

export const EASTER_BANANA_ITEM: ShopItem = {
  id: "consumable:banana",
  category: "consumable",
  refId: "banana",
  name: "???",
  price: 3500,
  minLevel: 1,
  rarity: "mystery",
  spawnChancePct: 10,
  description:
    "12시간 로테이션 상점에 10% 극희귀 확률로 출몰하는 정체불명의 아이템! 면접 중 사용하면 예측 불가한 코믹 슬립·시간 정지·돌발 1:1 면접관 배틀이 발동합니다.",
};

export const MYSTERY_SHOP_ITEM = EASTER_BANANA_ITEM;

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
  pets: PetItem[];
  props: DeskPropItem[];
  soundPacks: SoundPackItem[];
  fx: InterviewFxItem[];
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
    pets: PET_CATALOG.filter(
      (p) => !p.shopPrice && p.minLevel > oldLevel && p.minLevel <= newLevel,
    ),
    props: PROP_CATALOG.filter(
      (p) => !p.shopPrice && p.minLevel > oldLevel && p.minLevel <= newLevel,
    ),
    soundPacks: SOUND_PACK_CATALOG.filter(
      (s) => !s.shopPrice && s.minLevel > oldLevel && s.minLevel <= newLevel,
    ),
    fx: FX_CATALOG.filter(
      (f) => !f.shopPrice && f.minLevel > oldLevel && f.minLevel <= newLevel,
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

export function getPetMeta(id: string): PetItem {
  return PET_CATALOG.find((p) => p.id === id) ?? PET_CATALOG[0]!;
}

export function getPropMeta(id: string): DeskPropItem {
  return PROP_CATALOG.find((p) => p.id === id) ?? PROP_CATALOG[0]!;
}

export function getSoundPackMeta(id: string): SoundPackItem {
  return SOUND_PACK_CATALOG.find((s) => s.id === id) ?? SOUND_PACK_CATALOG[0]!;
}

export function getFxMeta(id: string): InterviewFxItem {
  return FX_CATALOG.find((f) => f.id === id) ?? FX_CATALOG[0]!;
}

export function getInterviewerMeta(
  id: InterviewerId | string,
): InterviewerPersonaMeta {
  return (
    INTERVIEWER_CATALOG.find((i) => i.id === id) ?? INTERVIEWER_CATALOG[0]!
  );
}

export function getCatalogItemRarity(
  category: ShopItemCategory,
  refId: string,
): ShopRarity {
  if (category === "consumable") return "mystery";
  if (category === "avatar") return getAvatarMeta(refId).rarity ?? "common";
  if (category === "background")
    return getBackgroundMeta(refId).rarity ?? "common";
  if (category === "badge") return getBadgeMeta(refId).rarity ?? "common";
  if (category === "pet") return getPetMeta(refId).rarity ?? "common";
  if (category === "prop") return getPropMeta(refId).rarity ?? "common";
  if (category === "soundPack")
    return getSoundPackMeta(refId).rarity ?? "common";
  if (category === "fx") return getFxMeta(refId).rarity ?? "common";
  return "common";
}

export const DEV_ADMIN_USERNAME = "qazqwerty2088";

export function isDevAccount(username?: string | null): boolean {
  return (
    typeof username === "string" &&
    username.trim().toLowerCase() === DEV_ADMIN_USERNAME
  );
}
