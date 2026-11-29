import type React from "react";
import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Gamepad2,
  Gift,
  HelpCircle,
  Home,
  Lock,
  LogOut,
  Mic,
  Play,
  RefreshCw,
  Shield,
  ShoppingBag,
  Sparkles,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import {
  AVATAR_CATALOG,
  BACKGROUND_CATALOG,
  BADGE_CATALOG,
  EASTER_BANANA_ITEM,
  INTERVIEWER_CATALOG,
  SHOP_CATALOG,
  getAdmissionGrade,
  getBackgroundMeta,
  getBadgeMeta,
  xpNeededForLevel,
} from "@/lib/passgate/cosmetics";
import {
  buyShopItemApi,
  claimDailyQuestApi,
  fetchSelfState,
  fetchWeeklyLeagueApi,
  getCachedSelfState,
  recordMiniGameApi,
  saveCosmeticsApi,
  subscribeSocialEvents,
} from "@/lib/passgate/socialClient";
import {
  playClearFanfare,
  playClick,
  playCoin,
  playConfirm,
  playCountdownBeep,
  playLevelUp,
  playStarDown,
  playStarUp,
} from "@/lib/passgate/sfx";
import type {
  InterviewerId,
  PlayerSelfState,
  WeeklyLeagueInfo,
} from "@/lib/passgate/types";
import {
  PixelAvatarById,
  PixelBanana,
  PixelCharacter,
  PixelDeskInterviewScene,
  PixelTrophy,
} from "@/components/passgate/PixelSprites";
import { ApiKeyHeaderButton } from "@/components/passgate/ApiKeySettingsModal";
import { SocialHubHeaderButton } from "@/components/passgate/SocialHubModal";
import {
  PixelBurstLayer,
  usePixelBurst,
} from "@/components/passgate/PixelParticles";

export type HubSection = "lobby" | "shop" | "minigame";

const TUTORIAL_STORAGE_KEY = "passgate_tutorial_v1";
const BANANA_SPAWN_CHANCE = 0.25;

type Props = {
  isGuest: boolean;
  username: string | null;
  selectedInterviewer: InterviewerId;
  onSelectInterviewer: (id: InterviewerId) => void;
  onGoSetup: () => void;
  onSignOut: () => void;
};

// ---------------- Mini-Game 1: 두괄식 어휘 클리닉 ----------------
type VocabQuestion = {
  weakPhrase: string;
  context: string;
  options: string[];
  answerIdx: number;
  tip: string;
};

const VOCAB_QUESTIONS: VocabQuestion[] = [
  {
    weakPhrase: "“그냥 열심히 노력해서 잘 해결했습니다.”",
    context: "동아리 프로젝트 기여도를 묻는 입학사정관 앞",
    options: [
      "“모두가 다 같이 힘내서 무사히 마쳤습니다.”",
      "“실험 오류율 18%를 원인별로 분류해 2주 만에 4%로 낮췄습니다.”",
      "“제가 정말 열정이 넘쳐서 밤늦게까지 남았습니다.”",
      "“어쨌든 결과가 좋아서 다행이라고 생각합니다.”",
    ],
    answerIdx: 1,
    tip: "‘열심히’ 대신 구체적 수치(18%→4%)와 기간(2주)으로 증명하세요!",
  },
  {
    weakPhrase: "“친구들이랑 소통을 많이 하면서 성장했어요.”",
    context: "팀 내 의견 충돌 해결 방식을 묻는 질문",
    options: [
      "“반대 측 근거 3가지를 표로 정리해 절충안을 먼저 제안했습니다.”",
      "“서로 양보하면서 좋은 게 좋은 거라고 넘어갔습니다.”",
      "“제가 리더니까 제 말대로 따라달라고 설득했습니다.”",
      "“대화를 오래 하다 보니 자연스럽게 친해졌습니다.”",
    ],
    answerIdx: 0,
    tip: "갈등 해결은 ‘근거 정리 → 절충안 제안’ 같은 구체적 행동으로 말해야 점수가 오릅니다.",
  },
  {
    weakPhrase: "“이 분야에 관심이 많아서 책을 여러 권 읽었습니다.”",
    context: "전공 적합성과 독서 탐구 깊이를 묻는 질문",
    options: [
      "“서점에 가서 베스트셀러를 위주로 찾아봤습니다.”",
      "“제목이 멋있어서 끝까지 완독하는 데 의의를 뒀습니다.”",
      "“『엔트로피』에서 접한 에너지 한계 개념을 교내 전력 절감 실험으로 직접 검증했습니다.”",
      "“책 내용이 어려웠지만 어쨌든 많은 도움이 되었습니다.”",
    ],
    answerIdx: 2,
    tip: "책 제목 + 핵심 개념 + 후속 탐구 활동까지 연결하는 두괄식 답변이 최고점입니다.",
  },
  {
    weakPhrase: "“제가 원래 꼼꼼한 편이라 실수를 잘 안 합니다.”",
    context: "자신의 강점을 어필해야 하는 핵심 질문",
    options: [
      "“항상 체크리스트를 3단계로 나누어 교차 검증하는 습관 덕분에 실험 재측정 0회를 기록했습니다.”",
      "“성격이 원래 신중해서 주변에서 칭찬을 많이 합니다.”",
      "“실수할까 봐 걱정이 많은 편이지만 잘 해냅니다.”",
      "“다른 친구들보다 집중력이 조금 더 좋은 편입니다.”",
    ],
    answerIdx: 0,
    tip: "성격 형용사만 말하지 말고 ‘검증 시스템 + 결과 지표’를 먼저 제시하세요.",
  },
  {
    weakPhrase: "“앞으로 대학에 가서도 최선을 다해 공부하겠습니다.”",
    context: "진학 후 학업 계획을 묻는 마무리 질문",
    options: [
      "“입학만 시켜주시면 무슨 일이든 열심히 하겠습니다.”",
      "“1학년 때 기초 통계·파이썬을 다진 뒤 2학년 데이터랩 학부연구생에 지원하겠습니다.”",
      "“선배들과 잘 어울리면서 즐거운 캠퍼스 생활을 하겠습니다.”",
      "“좋은 학점을 받아서 장학금을 타는 것이 목표입니다.”",
    ],
    answerIdx: 1,
    tip: "입학 후 로드맵을 학년·과목·연구 목표로 쪼개 말하면 진정성이 드러납니다.",
  },
];

// ---------------- Mini-Game 2: 5초 압박 쉴드 방어 ----------------
type PressureRound = {
  attack: string;
  options: string[];
  bestIdx: number;
  reason: string;
};

const PRESSURE_ROUNDS: PressureRound[] = [
  {
    attack:
      "“이 활동은 친구들이 다 해준 거 아닌가요? 지원자 본인이 한 게 안 보이는데요.”",
    options: [
      "“아닙니다! 저도 정말 열심히 참여했고 회의도 매번 갔습니다.”",
      "“자료 수집과 발표를 맡긴 했지만 제 역할은 3번 파트 초안 작성이었습니다.”",
      "“제가 데이터 전처리 코드 240줄을 직접 구현해 팀 정확도를 15% 올린 것이 제 핵심 기여입니다.”",
    ],
    bestIdx: 2,
    reason:
      "감정적 반박 대신 ‘내가 만든 산출물 + 수치 결과’를 즉시 제시해야 압박을 방어합니다.",
  },
  {
    attack: "“그 주장은 한계점이 너무 명확한데, 실패 가능성은 생각해 봤나요?”",
    options: [
      "“실패할 리 없다고 생각해서 별도 대비는 안 했습니다.”",
      "“표본 편향 한계를 인지해 교차 검증 단계를 추가 설계했으며, 보완 데이터로 오차를 줄였습니다.”",
      "“교수님 말씀이 맞긴 한데 고등학교 수준에서는 어쩔 수 없었습니다.”",
    ],
    bestIdx: 1,
    reason: "한계를 인정한 뒤 곧바로 보완 대책을 제시하는 태도가 핵심입니다.",
  },
  {
    attack: "“우리 학과 말고 다른 과 지원해도 될 것 같은데 왜 굳이 여기죠?”",
    options: [
      "“여기가 취업률도 높고 유명해서 지원했습니다.”",
      "“적성이 여러 분야에 열려 있어서 다 잘할 수 있습니다.”",
      "“고교 2년간 수행한 AI·윤리 융합 탐구를 심화할 수 있는 커리큘럼이 이 학과에만 있기 때문입니다.”",
    ],
    bestIdx: 2,
    reason:
      "자신의 과거 탐구와 해당 학과만의 고유 커리큘럼을 1:1로 연결해야 합니다.",
  },
  {
    attack: "“그 성적으로 이 전공 수업을 따라갈 수 있다고 생각하나요?”",
    options: [
      "“2학년 2학기 이후 미적분·물리 성적을 2등급 끌어올린 자기주도 학습 루틴으로 충분히 극복 가능합니다.”",
      "“시험 당일 컨디션이 안 좋아서 실수한 것뿐입니다.”",
      "“수능 끝나고 겨울방학 때부터 열심히 예습하겠습니다.”",
    ],
    bestIdx: 0,
    reason: "변명 대신 ‘최근 성적 상승 추이와 구체적 학습 방법’으로 답하세요.",
  },
];

const TUTORIAL_STEPS = [
  {
    badge: "STEP 1 / 3 · 간편 메뉴",
    title: "상단 4개 버튼으로 바로 이동해요",
    body: "화면 위의 큰 메뉴 버튼 [로비 · 면접실 입장 · 상점 · 미니게임]을 누르면 원하는 곳으로 한 번에 이동할 수 있어요.",
    mood: "happy" as const,
  },
  {
    badge: "STEP 2 / 3 · 1:1 면접실",
    title: "면접관을 고르고 면접실로 들어가세요",
    body: "로비에서 내 레벨에 열린 면접관(격려 멘토 → 입학사정관 → 압박 교수님)을 고른 뒤 [면접실 입장]을 누르면 자소서 기반 1:1 실전 면접이 시작됩니다.",
    mood: "normal" as const,
  },
  {
    badge: "STEP 3 / 3 · 성장 & 이스터에그",
    title: "퀘스트 · 리그 · 상점을 즐겨보세요",
    body: "매일 퀘스트와 미니게임으로 경험치와 코인을 모아 상점에서 꾸미기 아이템을 살 수 있어요. 운이 좋으면 상점에 비밀 바나나가 뜰지도 몰라요!",
    mood: "happy" as const,
  },
];

export default function LobbyScreen({
  isGuest,
  username,
  selectedInterviewer,
  onSelectInterviewer,
  onGoSetup,
  onSignOut,
}: Props) {
  const [section, setSection] = useState<HubSection>("lobby");
  const [self, setSelf] = useState<PlayerSelfState | null>(() =>
    getCachedSelfState(),
  );
  const [league, setLeague] = useState<WeeklyLeagueInfo | null>(
    () => getCachedSelfState()?.weeklyLeague ?? null,
  );
  const [showFullLeague, setShowFullLeague] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { particles, spawnFromEvent } = usePixelBurst();

  // First-visit mini tutorial
  const [showTutorial, setShowTutorial] = useState(() => {
    try {
      return localStorage.getItem(TUTORIAL_STORAGE_KEY) !== "done";
    } catch {
      return false;
    }
  });
  const [tutorialStep, setTutorialStep] = useState(0);

  // Shop rare Easter egg banana roll
  const [bananaInShop, setBananaInShop] = useState(false);

  // Mini-game state
  const [activeGame, setActiveGame] = useState<null | "vocab" | "pressure">(
    null,
  );
  const [roundIdx, setRoundIdx] = useState(0);
  const [gameScore, setGameScore] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [gameDone, setGameDone] = useState<{
    score: number;
    maxScore: number;
    rewardXp: number;
    rewardCoins: number;
  } | null>(null);
  const [pressureTimer, setPressureTimer] = useState(5);

  const refreshHub = useCallback(async () => {
    const [me, lg] = await Promise.all([
      isGuest ? Promise.resolve(null) : fetchSelfState(),
      fetchWeeklyLeagueApi(),
    ]);
    if (me) {
      setSelf(me);
      setLeague(me.weeklyLeague);
    } else if (lg) {
      setLeague(lg);
    }
  }, [isGuest]);

  useEffect(() => {
    void refreshHub();
    return subscribeSocialEvents((ev) => {
      if (ev.type === "self:update") {
        setSelf(ev.state);
        if (ev.state) setLeague(ev.state.weeklyLeague);
      } else if (ev.type === "leaderboard:update") {
        void fetchWeeklyLeagueApi().then((lg) => {
          if (lg) setLeague(lg);
        });
      }
    });
  }, [refreshHub]);

  // 5-second fuse timer for Pressure Defense mini-game
  useEffect(() => {
    if (activeGame !== "pressure" || gameDone || selectedChoice !== null) {
      return;
    }
    setPressureTimer(5);
    const id = window.setInterval(() => {
      setPressureTimer((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          playStarDown();
          setSelectedChoice(-1);
          return 0;
        }
        playCountdownBeep(prev <= 2);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeGame, roundIdx, gameDone, selectedChoice]);

  const rollShopBanana = () => {
    const found = Math.random() < BANANA_SPAWN_CHANCE;
    setBananaInShop(found);
  };

  const openShopSection = () => {
    playClick();
    rollShopBanana();
    setSection("shop");
  };

  const closeTutorial = () => {
    playClick();
    setShowTutorial(false);
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, "done");
    } catch {
      /* ignore */
    }
  };

  const playerLevel = self?.profile.level ?? 1;
  const playerXp = self?.profile.xp ?? 0;
  const nextXp = xpNeededForLevel(playerLevel);
  const xpPct = Math.min(100, Math.round((playerXp / nextXp) * 100));
  const grade = getAdmissionGrade(playerLevel);
  const badgeMeta = getBadgeMeta(self?.equippedBadge ?? "none");
  const activeInterviewer =
    INTERVIEWER_CATALOG.find((iv) => iv.id === selectedInterviewer) ??
    INTERVIEWER_CATALOG[0]!;

  const handleClaimQuest = async (
    questId: string,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (isGuest) return;
    playConfirm();
    spawnFromEvent(e, 16);
    const res = await claimDailyQuestApi(questId);
    if (!res.ok) {
      setNotice(res.error);
      return;
    }
    playCoin();
    if (res.leveledUp) playLevelUp();
    setNotice(
      `일일 퀘스트 완료! +${res.rewardXp} EXP · +${res.rewardCoins} COIN 획득!`,
    );
  };

  const handleBuyItem = async (
    itemId: string,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (isGuest) {
      setNotice(
        "게스트 모드에서는 상점을 이용할 수 없습니다. 로그인해 주세요!",
      );
      return;
    }
    spawnFromEvent(e, 14);
    const res = await buyShopItemApi(itemId);
    if (!res.ok) {
      playStarDown();
      setNotice(res.error);
      return;
    }
    playCoin();
    setNotice(
      itemId === EASTER_BANANA_ITEM.id
        ? `🍌 [${res.itemName}] 획득! 이제 면접 중 언제든 던질 수 있습니다!`
        : `[${res.itemName}] 구매 및 자동 장착 완료!`,
    );
  };

  const handleEquipShopItem = async (
    category: "avatar" | "background" | "badge",
    refId: string,
  ) => {
    playClick();
    const res = await saveCosmeticsApi(
      category === "avatar"
        ? { avatarId: refId }
        : category === "background"
          ? { bgId: refId }
          : { badgeId: refId },
    );
    if (res.ok) {
      playConfirm();
      setNotice("장착이 완료되었습니다!");
    } else {
      setNotice(res.error);
    }
  };

  const startMiniGame = (type: "vocab" | "pressure") => {
    playConfirm();
    setActiveGame(type);
    setRoundIdx(0);
    setGameScore(0);
    setSelectedChoice(null);
    setGameDone(null);
  };

  const finishMiniGame = async (
    type: "vocab" | "pressure",
    finalScore: number,
  ) => {
    const maxScore =
      type === "vocab" ? VOCAB_QUESTIONS.length : PRESSURE_ROUNDS.length;
    playClearFanfare();
    let rewardXp = 10 + Math.round((finalScore / maxScore) * 25);
    let rewardCoins = 15 + Math.round((finalScore / maxScore) * 35);
    if (!isGuest) {
      const serverRes = await recordMiniGameApi({
        gameId: type,
        score: finalScore,
        maxScore,
      });
      if (serverRes) {
        rewardXp = serverRes.gainedXp;
        rewardCoins = serverRes.coinsEarned;
        if (serverRes.leveledUp) playLevelUp();
      }
    }
    setGameDone({ score: finalScore, maxScore, rewardXp, rewardCoins });
  };

  const submitVocabChoice = (
    idx: number,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (selectedChoice !== null) return;
    const q = VOCAB_QUESTIONS[roundIdx]!;
    const correct = idx === q.answerIdx;
    setSelectedChoice(idx);
    if (correct) {
      playStarUp();
      spawnFromEvent(e, 14);
      setGameScore((s) => s + 1);
    } else {
      playStarDown();
    }
  };

  const submitPressureChoice = (
    idx: number,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (selectedChoice !== null) return;
    const q = PRESSURE_ROUNDS[roundIdx]!;
    const correct = idx === q.bestIdx;
    setSelectedChoice(idx);
    if (correct) {
      playStarUp();
      spawnFromEvent(e, 14);
      setGameScore((s) => s + 1);
    } else {
      playStarDown();
    }
  };

  const advanceMiniGame = () => {
    playClick();
    if (!activeGame) return;
    const max =
      activeGame === "vocab" ? VOCAB_QUESTIONS.length : PRESSURE_ROUNDS.length;
    if (roundIdx + 1 >= max) {
      void finishMiniGame(activeGame, gameScore);
      return;
    }
    setRoundIdx((r) => r + 1);
    setSelectedChoice(null);
  };

  const handleInterviewerPick = (
    id: InterviewerId,
    minLevel: number,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (playerLevel < minLevel) {
      playStarDown();
      setNotice(`레벨 ${minLevel} 달성 시 해금되는 면접관입니다!`);
      return;
    }
    playConfirm();
    spawnFromEvent(e, 14);
    onSelectInterviewer(id);
  };

  const quests = self?.dailyQuests ?? [
    {
      id: "first_question",
      title: "첫 질문 완료하기",
      description: "면접에서 1문항 이상 답변하세요.",
      target: 1,
      progress: 0,
      rewardXp: 30,
      rewardCoins: 25,
      claimed: false,
    },
    {
      id: "complete_run",
      title: "실전 모의면접 완주",
      description: "면접 1세트를 완료하세요.",
      target: 1,
      progress: 0,
      rewardXp: 50,
      rewardCoins: 40,
      claimed: false,
    },
    {
      id: "minigame_1",
      title: "두괄식 미니게임 훈련",
      description: "미니게임을 1회 클리어하세요.",
      target: 1,
      progress: 0,
      rewardXp: 25,
      rewardCoins: 30,
      claimed: false,
    },
  ];

  const visibleLeagueEntries = showFullLeague
    ? (league?.entries ?? [])
    : (league?.entries ?? []).slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col">
      <PixelBurstLayer particles={particles} />

      {/* Clean Slim Header */}
      <header className="border-b-2 border-[#7d98e0] bg-[#293d78]/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 shrink-0">
            {isGuest ? (
              <PixelCharacter mood="normal" className="w-7 h-7" />
            ) : (
              <PixelAvatarById
                avatarId={self?.profile.avatarId ?? "student"}
                className="w-7 h-7"
              />
            )}
            <span className="font-pixel text-base text-[#ffd700] tracking-tight whitespace-nowrap">
              pass<span className="text-[#ffffff]">gate</span>
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                playClick();
                setTutorialStep(0);
                setShowTutorial(true);
              }}
              className="pixel-btn px-2.5 py-1.5 text-xs flex items-center gap-1"
              title="처음 오셨나요? 간단한 안내 보기"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#56d7ff]" />
              <span className="hidden sm:inline">튜토리얼</span>
            </button>
            <SocialHubHeaderButton isGuest={isGuest} compact />
            <ApiKeyHeaderButton compact />
            <span
              className={`pixel-tag ${
                isGuest
                  ? "border-[#b8ccff] text-[#dce7ff]"
                  : "border-[#ffd700] text-[#ffd700]"
              }`}
            >
              {isGuest ? "GUEST" : (username ?? "USER")}
            </span>
            <button
              type="button"
              onClick={() => {
                playClick();
                onSignOut();
              }}
              className="pixel-btn px-2.5 py-1.5 text-xs flex items-center gap-1"
              title="로그아웃"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 py-6 space-y-5">
        {/* HIGH-VISIBILITY 4-MODE COMMAND DOCK */}
        <nav
          aria-label="주요 메뉴 선택"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <button
            type="button"
            onClick={() => {
              playClick();
              setSection("lobby");
            }}
            className={`p-3.5 border-3 text-left transition-all flex items-center gap-3 shadow-[4px_4px_0px_#162047] ${
              section === "lobby"
                ? "border-[#ffd700] bg-[#4967b8]"
                : "border-[#7d98e0] bg-[#354e94] hover:border-[#ffd700]/80 hover:bg-[#3e5bad]"
            }`}
          >
            <div className="w-10 h-10 border-2 border-[#ffd700] bg-[#24366b] flex items-center justify-center shrink-0">
              <Home className="w-5 h-5 text-[#ffd700]" />
            </div>
            <div className="min-w-0">
              <p className="font-kr text-sm font-bold text-[#ffffff]">로비</p>
              <p className="font-kr text-[11px] text-[#cfe0ff] truncate">
                등급 · 퀘스트 · 리그
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={(e) => {
              playConfirm();
              spawnFromEvent(e, 16);
              onGoSetup();
            }}
            className="p-3.5 border-3 border-[#34d399] bg-[#1e6357] hover:bg-[#257869] text-left transition-all flex items-center gap-3 shadow-[4px_4px_0px_#162047]"
          >
            <div className="w-10 h-10 border-2 border-[#6ee7b7] bg-[#14453d] flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5 text-[#6ee7b7]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <p className="font-kr text-sm font-bold text-[#ffffff]">
                  면접실 입장
                </p>
                <span className="font-pixel text-[9px] text-[#6ee7b7]">▶</span>
              </div>
              <p className="font-kr text-[11px] text-[#c7f9e7] truncate">
                AI 1:1 실전 면접
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={openShopSection}
            className={`p-3.5 border-3 text-left transition-all flex items-center gap-3 shadow-[4px_4px_0px_#162047] ${
              section === "shop"
                ? "border-[#ffd700] bg-[#4967b8]"
                : "border-[#7d98e0] bg-[#354e94] hover:border-[#ffd700]/80 hover:bg-[#3e5bad]"
            }`}
          >
            <div className="w-10 h-10 border-2 border-[#fde047] bg-[#24366b] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-[#fde047]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="font-kr text-sm font-bold text-[#ffffff]">상점</p>
                {self && (
                  <span className="font-pixel text-[9px] text-[#ffd700]">
                    {self.coins}C
                  </span>
                )}
              </div>
              <p className="font-kr text-[11px] text-[#cfe0ff] truncate">
                캐릭터 · 배경 · 칭호
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              setSection("minigame");
            }}
            className={`p-3.5 border-3 text-left transition-all flex items-center gap-3 shadow-[4px_4px_0px_#162047] ${
              section === "minigame"
                ? "border-[#ffd700] bg-[#4967b8]"
                : "border-[#7d98e0] bg-[#354e94] hover:border-[#56d7ff]/80 hover:bg-[#3e5bad]"
            }`}
          >
            <div className="w-10 h-10 border-2 border-[#56d7ff] bg-[#24366b] flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5 text-[#56d7ff]" />
            </div>
            <div className="min-w-0">
              <p className="font-kr text-sm font-bold text-[#ffffff]">
                미니게임
              </p>
              <p className="font-kr text-[11px] text-[#cfe0ff] truncate">
                두괄식 · 압박 훈련
              </p>
            </div>
          </button>
        </nav>

        {notice && (
          <div className="border-2 border-[#ffd700] bg-[#4663b0] px-4 py-2.5 flex items-center justify-between gap-2 animate-fade-in-up shadow-[3px_3px_0px_#162047]">
            <span className="font-kr text-xs font-bold text-[#ffe866]">
              ★ {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="font-pixel text-[10px] text-[#dce7ff] hover:text-white"
            >
              OK
            </button>
          </div>
        )}

        {/* ==================== SECTION: SIMPLIFIED LOBBY HOME ==================== */}
        {section === "lobby" && (
          <div className="space-y-5">
            {/* 1. Slim Top Status Strip: Grade + EXP Bar + Coins + League Rank */}
            <section className="pixel-box-accent p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="border-2 border-[#ffd700] bg-[#24366b] p-1.5 shrink-0">
                  <PixelAvatarById
                    avatarId={self?.profile.avatarId ?? "student"}
                    className="w-11 h-11"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="font-kr text-base font-bold"
                      style={{ color: grade.color }}
                    >
                      {grade.title}
                    </span>
                    <span className="font-pixel text-[10px] text-[#ffd700]">
                      LV.{playerLevel}
                    </span>
                    {!isGuest && badgeMeta.id !== "none" && (
                      <span
                        className="pixel-tag text-[9px]"
                        style={{
                          borderColor: badgeMeta.color,
                          color: badgeMeta.color,
                        }}
                      >
                        [{badgeMeta.label}]
                      </span>
                    )}
                  </div>
                  <p className="font-kr text-xs text-[#dce7ff] mt-0.5 truncate">
                    {isGuest
                      ? "게스트 체험 모드"
                      : `${username} · 주간 리그 #${league?.myRank ?? 1} (${league?.myWeeklyXp ?? 0} EXP)`}
                  </p>
                </div>
              </div>

              <div className="flex-1 max-w-md space-y-1">
                <div className="flex items-center justify-between text-xs font-kr">
                  <span className="text-[#dce7ff]">다음 레벨 경험치</span>
                  <span className="font-pixel text-[10px] text-[#6ee7b7] tabular-nums">
                    {playerXp} / {nextXp} ({xpPct}%)
                  </span>
                </div>
                <div className="h-3 bg-[#24366b] border-2 border-[#7d98e0] overflow-hidden">
                  <div
                    className="h-full bg-[#34d399] transition-all duration-500"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="border-2 border-[#ffd700] bg-[#24366b] px-3 py-1.5 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-[#ffd700]" />
                  <span className="font-pixel text-xs text-[#ffd700]">
                    {self?.coins ?? 0}
                  </span>
                </div>
                {(self?.bananaCount ?? 0) > 0 && (
                  <div
                    className="border-2 border-[#fde047] bg-[#24366b] px-2.5 py-1.5 flex items-center gap-1"
                    title="면접에서 던질 수 있는 비밀 바나나"
                  >
                    <PixelBanana className="w-4 h-4" />
                    <span className="font-pixel text-[10px] text-[#fde047]">
                      x{self?.bananaCount}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* 2. Clean 1:1 Interviewer Selector + Single Desk Preview */}
            <section className="pixel-box p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-kr text-base font-bold text-[#ffffff]">
                  오늘의 1:1 면접관 고르기
                </h2>
                <span className="font-kr text-xs text-[#cfe0ff]">
                  레벨이 오르면 새 면접관이 해금돼요
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {INTERVIEWER_CATALOG.map((iv) => {
                  const unlocked = playerLevel >= iv.minLevel;
                  const active = selectedInterviewer === iv.id;
                  return (
                    <button
                      key={iv.id}
                      type="button"
                      onClick={(e) =>
                        handleInterviewerPick(iv.id, iv.minLevel, e)
                      }
                      className={`px-3.5 py-2.5 border-2 text-left transition-all flex items-center justify-between gap-2 ${
                        active
                          ? "border-[#ffd700] bg-[#4a69bd]"
                          : unlocked
                            ? "border-[#7d98e0] bg-[#2a3f7a] hover:border-[#ffd700]/70"
                            : "border-[#5d73b3] bg-[#25376b]/70 opacity-65"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-kr text-xs font-bold text-[#ffffff] truncate">
                          {iv.roleTitle}
                        </p>
                        <p
                          className="font-pixel text-[9px] mt-0.5"
                          style={{ color: iv.accentColor }}
                        >
                          {iv.badge}
                        </p>
                      </div>
                      {!unlocked ? (
                        <Lock className="w-4 h-4 text-[#ff9eb3] shrink-0" />
                      ) : active ? (
                        <Check className="w-4 h-4 text-[#ffd700] shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-8">
                  <PixelDeskInterviewScene
                    interviewerId={activeInterviewer.id}
                    interviewerName={activeInterviewer.roleTitle}
                    roleTitle={activeInterviewer.roleTitle}
                    expression={
                      activeInterviewer.id === "warm_mentor"
                        ? "warm"
                        : activeInterviewer.id === "strict_officer"
                          ? "skeptical"
                          : "strict"
                    }
                    speaking={false}
                    listening={false}
                    interrupted={false}
                  />
                </div>
                <div className="lg:col-span-4 space-y-3">
                  <p className="font-kr text-xs text-[#dce7ff] leading-relaxed">
                    {activeInterviewer.description}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      playConfirm();
                      spawnFromEvent(e, 16);
                      onGoSetup();
                    }}
                    className="pixel-btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    면접실 입장하기
                  </button>
                </div>
              </div>
            </section>

            {/* 3. Compact 2-Column Quests & Weekly League */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Compact 3 Daily Quests */}
              <div className="lg:col-span-6 pixel-box p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-kr text-sm font-bold text-[#ffd700] flex items-center gap-1.5">
                    <Gift className="w-4 h-4" />
                    오늘의 일일 퀘스트
                  </h3>
                  <span className="font-kr text-[11px] text-[#cfe0ff]">
                    매일 초기화
                  </span>
                </div>
                <div className="space-y-2">
                  {quests.map((q) => {
                    const done = q.progress >= q.target;
                    return (
                      <div
                        key={q.id}
                        className={`p-3 border-2 flex items-center justify-between gap-3 ${
                          q.claimed
                            ? "border-[#34d399]/60 bg-[#1e5953]/65"
                            : done
                              ? "border-[#ffd700] bg-[#4663b0]"
                              : "border-[#6b84c9] bg-[#2a3f7a]"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-kr text-xs font-bold text-[#ffffff] flex items-center gap-1.5 truncate">
                            {q.claimed || done ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#6ee7b7] shrink-0" />
                            ) : (
                              <span className="w-3.5 h-3.5 border-2 border-[#a9beeb] inline-block shrink-0" />
                            )}
                            {q.title}
                          </p>
                          <p className="font-pixel text-[9px] text-[#ffe866] mt-1">
                            +{q.rewardXp} EXP · +{q.rewardCoins} COIN
                          </p>
                        </div>
                        {q.claimed ? (
                          <span className="font-kr text-xs font-bold text-[#6ee7b7] shrink-0">
                            완료
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!done || isGuest}
                            onClick={(e) => void handleClaimQuest(q.id, e)}
                            className="pixel-btn-primary px-2.5 py-1 text-[11px] shrink-0 disabled:opacity-45"
                          >
                            {isGuest
                              ? "로그인"
                              : done
                                ? "받기"
                                : `${q.progress}/${q.target}`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Compact Weekly Admissions League */}
              <div className="lg:col-span-6 pixel-box p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <PixelTrophy className="w-5 h-5 shrink-0" />
                    <div className="min-w-0">
                      <h3 className="font-kr text-sm font-bold text-[#ffd700] truncate">
                        주간 입시 리그 ({league?.tierName ?? grade.title} 20인
                        조)
                      </h3>
                      <p className="font-kr text-[11px] text-[#cfe0ff]">
                        {league?.weekLabel ?? "매주 월요일 시작"}
                      </p>
                    </div>
                  </div>
                  {(league?.entries.length ?? 0) > 4 && (
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setShowFullLeague((v) => !v);
                      }}
                      className="pixel-btn px-2.5 py-1 text-[11px] flex items-center gap-1 shrink-0"
                    >
                      {showFullLeague ? (
                        <>
                          접기 <ChevronUp className="w-3 h-3" />
                        </>
                      ) : (
                        <>
                          전체 {league?.entries.length}명{" "}
                          <ChevronDown className="w-3 h-3" />
                        </>
                      )}
                    </button>
                  )}
                </div>

                {!league || league.entries.length === 0 ? (
                  <p className="font-kr text-xs text-[#dce7ff] py-6 text-center bg-[#2a3f7a] border-2 border-[#6b84c9]">
                    첫 면접을 완료하면 이번 주 월요일 리그에 등록됩니다!
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto scrollbar-thin pr-1">
                    {visibleLeagueEntries.map((entry) => {
                      const bg = getBackgroundMeta(entry.bgId);
                      return (
                        <div
                          key={entry.username}
                          className={`px-3 py-2 border-2 flex items-center justify-between gap-2 ${
                            entry.isMe ? "border-[#ffd700]" : "border-[#6b84c9]"
                          }`}
                          style={{ backgroundColor: bg.cardBg }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`font-pixel text-[10px] w-6 shrink-0 ${
                                entry.rank <= 3
                                  ? "text-[#ffd700]"
                                  : "text-[#dce7ff]"
                              }`}
                            >
                              #{entry.rank}
                            </span>
                            <PixelAvatarById
                              avatarId={entry.avatarId}
                              className="w-5 h-5 shrink-0"
                            />
                            <span className="font-kr text-xs font-bold text-[#ffffff] truncate">
                              {entry.username}
                              {entry.isMe && (
                                <span className="text-[#ffd700] ml-1">
                                  (나)
                                </span>
                              )}
                            </span>
                          </div>
                          <span className="font-pixel text-[10px] text-[#6ee7b7] tabular-nums shrink-0">
                            {entry.weeklyXp} EXP
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ==================== SECTION: SHOP ==================== */}
        {section === "shop" && (
          <div className="space-y-5">
            <div className="pixel-box-accent p-5 flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h2 className="font-kr text-xl font-bold text-[#ffd700] flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5" />
                  패스게이트 상점
                </h2>
                <p className="font-kr text-xs text-[#dce7ff] mt-1">
                  코인으로 캐릭터·배경·칭호를 구매해 보세요. 운이 좋으면 비밀
                  이스터에그 상품도 나타납니다!
                </p>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    rollShopBanana();
                  }}
                  className="pixel-btn px-3 py-2 text-xs flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  진열대 둘러보기
                </button>
                <div className="border-2 border-[#ffd700] bg-[#24366b] px-4 py-2 text-right">
                  <p className="font-pixel text-[9px] text-[#cfe0ff]">
                    MY COINS
                  </p>
                  <p className="font-pixel text-base text-[#ffd700] flex items-center gap-1.5 mt-0.5">
                    <Coins className="w-4 h-4" />
                    {self?.coins ?? 0}
                  </p>
                </div>
              </div>
            </div>

            {/* RARE EASTER EGG: LEGENDARY BANANA */}
            {bananaInShop && (
              <div className="border-3 border-[#fde047] bg-gradient-to-r from-[#614f18] via-[#4d5922] to-[#3f599e] p-5 shadow-[4px_4px_0px_#162047] flex flex-col md:flex-row items-center justify-between gap-4 animate-fade-in-up">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 border-2 border-[#fde047] bg-[#24366b] flex items-center justify-center shrink-0">
                    <PixelBanana className="w-12 h-12" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="pixel-tag border-[#fde047] bg-[#fde047] text-[#18234a] text-[9px]">
                        RARE EASTER EGG!
                      </span>
                      <span className="font-kr text-base font-bold text-[#fde047]">
                        {EASTER_BANANA_ITEM.name}
                      </span>
                      {(self?.bananaCount ?? 0) > 0 && (
                        <span className="font-pixel text-[10px] text-[#6ee7b7]">
                          (보유 {self?.bananaCount}개)
                        </span>
                      )}
                    </div>
                    <p className="font-kr text-xs text-[#fef9c3] mt-1">
                      {EASTER_BANANA_ITEM.description}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => void handleBuyItem(EASTER_BANANA_ITEM.id, e)}
                  className="pixel-btn-primary px-5 py-3 text-xs shrink-0 flex items-center gap-1.5"
                >
                  <Coins className="w-4 h-4" />
                  {EASTER_BANANA_ITEM.price.toLocaleString()} COIN 구매
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {SHOP_CATALOG.map((item) => {
                const owned = self?.ownedItems.includes(item.id) ?? false;
                const equipped =
                  (item.category === "avatar" &&
                    self?.profile.avatarId === item.refId) ||
                  (item.category === "background" &&
                    self?.profile.bgId === item.refId) ||
                  (item.category === "badge" &&
                    self?.equippedBadge === item.refId);
                const bgPreview =
                  item.category === "background"
                    ? BACKGROUND_CATALOG.find((b) => b.id === item.refId)
                    : null;
                const badgePreview =
                  item.category === "badge"
                    ? BADGE_CATALOG.find((b) => b.id === item.refId)
                    : null;

                return (
                  <div
                    key={item.id}
                    className={`pixel-box p-4 flex flex-col justify-between gap-4 ${
                      equipped ? "!border-[#ffd700]" : ""
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="pixel-tag border-[#56d7ff] text-[#7de2ff] text-[9px]">
                          {item.category === "avatar"
                            ? "캐릭터"
                            : item.category === "background"
                              ? "배경"
                              : "칭호"}
                        </span>
                        <span className="font-pixel text-xs text-[#ffd700] flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5" />
                          {item.price}
                        </span>
                      </div>

                      <div className="h-20 border-2 border-[#7d98e0] bg-[#24366b] flex items-center justify-center">
                        {item.category === "avatar" ? (
                          <PixelAvatarById
                            avatarId={item.refId}
                            className="w-14 h-14"
                          />
                        ) : bgPreview ? (
                          <div
                            className="w-full h-full flex items-center justify-center font-kr text-xs font-bold"
                            style={{
                              backgroundImage: bgPreview.pageBgCss,
                              color: bgPreview.accentColor,
                            }}
                          >
                            {bgPreview.name}
                          </div>
                        ) : badgePreview ? (
                          <span
                            className="pixel-tag text-xs"
                            style={{
                              borderColor: badgePreview.color,
                              color: badgePreview.color,
                            }}
                          >
                            <Crown className="w-3.5 h-3.5 mr-1" />
                            {badgePreview.label}
                          </span>
                        ) : null}
                      </div>

                      <div>
                        <p className="font-kr text-sm font-bold text-[#ffffff]">
                          {item.name}
                        </p>
                        <p className="font-kr text-xs text-[#dce7ff] mt-1">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {owned && item.category !== "consumable" ? (
                      <button
                        type="button"
                        disabled={equipped}
                        onClick={() => {
                          if (item.category !== "consumable") {
                            void handleEquipShopItem(item.category, item.refId);
                          }
                        }}
                        className="pixel-btn w-full py-2 text-xs"
                      >
                        {equipped ? "장착 중" : "장착하기"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => void handleBuyItem(item.id, e)}
                        className="pixel-btn-primary w-full py-2 text-xs"
                      >
                        {item.price} COIN 구매하기
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 5-level milestone rewards preview */}
            <div className="pixel-box p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#ffd700]" />
                <h3 className="font-kr text-sm font-bold text-[#ffffff]">
                  5레벨 마일스톤 무료 해금 캐릭터
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {AVATAR_CATALOG.filter(
                  (a) => !a.shopPrice && a.minLevel > 1,
                ).map((a) => {
                  const ok = playerLevel >= a.minLevel;
                  return (
                    <div
                      key={a.id}
                      className={`p-3 border-2 flex items-center gap-2.5 ${
                        ok
                          ? "border-[#34d399] bg-[#1e5953]"
                          : "border-[#7d98e0] bg-[#24366b] opacity-80"
                      }`}
                    >
                      <PixelAvatarById avatarId={a.id} className="w-8 h-8" />
                      <div>
                        <p className="font-kr text-xs font-bold text-[#ffffff]">
                          {a.name}
                        </p>
                        <p className="font-pixel text-[9px] text-[#ffd700]">
                          LV.{a.minLevel} {ok ? "해금" : "잠김"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== SECTION: MINI-GAMES ==================== */}
        {section === "minigame" && (
          <div className="space-y-5">
            {!activeGame ? (
              <>
                <div className="pixel-box-accent p-5">
                  <h2 className="font-kr text-xl font-bold text-[#ffd700] flex items-center gap-2">
                    <Gamepad2 className="w-5 h-5" />
                    면접 트레이닝 미니게임
                  </h2>
                  <p className="font-kr text-xs text-[#dce7ff] mt-1">
                    두괄식 어휘력과 5초 압박 순발력을 기르고 경험치와 코인을
                    얻으세요.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="pixel-box p-6 space-y-4 flex flex-col justify-between">
                    <div className="space-y-2">
                      <span className="pixel-tag border-[#34d399] text-[#6ee7b7] text-[9px]">
                        GAME 01 · VOCAB CLINIC
                      </span>
                      <h3 className="font-kr text-lg font-bold text-[#ffffff]">
                        두괄식 어휘 클리닉
                      </h3>
                      <p className="font-kr text-xs text-[#dce7ff] leading-relaxed">
                        감점당하는 추상적 말투를 보고 입학사정관이 선호하는
                        두괄식·수치 기반 표현을 골라내세요! (
                        {VOCAB_QUESTIONS.length}라운드)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startMiniGame("vocab")}
                      className="pixel-btn-primary w-full py-3 text-sm flex items-center justify-center gap-2"
                    >
                      <Zap className="w-4 h-4" />
                      어휘 클리닉 시작
                    </button>
                  </div>

                  <div className="pixel-box p-6 space-y-4 flex flex-col justify-between">
                    <div className="space-y-2">
                      <span className="pixel-tag border-[#ff6b8b] text-[#ff9eb3] text-[9px]">
                        GAME 02 · 5SEC SHIELD
                      </span>
                      <h3 className="font-kr text-lg font-bold text-[#ffffff]">
                        5초 압박 쉴드 방어
                      </h3>
                      <p className="font-kr text-xs text-[#dce7ff] leading-relaxed">
                        날카로운 압박 질문이 날아옵니다! 5초 안에 가장 논리적인
                        방어 카드를 선택하세요! ({PRESSURE_ROUNDS.length}라운드)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startMiniGame("pressure")}
                      className="pixel-btn-primary w-full py-3 text-sm flex items-center justify-center gap-2"
                    >
                      <Shield className="w-4 h-4" />
                      압박 방어 시작
                    </button>
                  </div>
                </div>
              </>
            ) : gameDone ? (
              <div className="pixel-box-accent p-8 text-center space-y-4 max-w-xl mx-auto">
                <Trophy className="w-12 h-12 text-[#ffd700] mx-auto" />
                <h3 className="font-pixel text-base text-[#ffd700]">
                  TRAINING COMPLETE!
                </h3>
                <p className="font-kr text-lg font-bold text-[#ffffff]">
                  점수: {gameDone.score} / {gameDone.maxScore} 정답
                </p>
                <p className="font-pixel text-xs text-[#6ee7b7]">
                  +{gameDone.rewardXp} EXP · +{gameDone.rewardCoins} COIN
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => startMiniGame(activeGame)}
                    className="pixel-btn-primary px-5 py-2.5 text-xs"
                  >
                    다시 하기
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setActiveGame(null);
                      setGameDone(null);
                    }}
                    className="pixel-btn px-5 py-2.5 text-xs"
                  >
                    목록으로
                  </button>
                </div>
              </div>
            ) : activeGame === "vocab" ? (
              (() => {
                const q = VOCAB_QUESTIONS[roundIdx]!;
                return (
                  <div className="pixel-box p-6 space-y-5 max-w-3xl mx-auto">
                    <div className="flex items-center justify-between">
                      <span className="font-pixel text-xs text-[#ffd700]">
                        ROUND {roundIdx + 1} / {VOCAB_QUESTIONS.length}
                      </span>
                      <span className="font-pixel text-xs text-[#6ee7b7]">
                        SCORE {gameScore}
                      </span>
                    </div>
                    <div className="border-2 border-[#7d98e0] bg-[#24366b] p-4 space-y-1.5">
                      <p className="font-kr text-xs text-[#cfe0ff]">
                        상황: {q.context}
                      </p>
                      <p className="font-kr text-base font-bold text-[#ff9eb3]">
                        교정할 답변: {q.weakPhrase}
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      {q.options.map((opt, idx) => {
                        const revealed = selectedChoice !== null;
                        const isAns = idx === q.answerIdx;
                        const isPicked = idx === selectedChoice;
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={revealed}
                            onClick={(e) => submitVocabChoice(idx, e)}
                            className={`w-full text-left p-3.5 border-2 font-kr text-sm transition-colors ${
                              revealed
                                ? isAns
                                  ? "border-[#34d399] bg-[#1e5953] text-[#6ee7b7]"
                                  : isPicked
                                    ? "border-[#ff6b8b] bg-[#5c2749] text-[#ff9eb3]"
                                    : "border-[#5d73b3] bg-[#24366b] opacity-60"
                                : "border-[#7d98e0] bg-[#24366b] hover:border-[#ffd700]"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {selectedChoice !== null && (
                      <div className="border-2 border-[#ffd700] bg-[#4663b0] p-4 flex items-center justify-between gap-3 flex-wrap">
                        <p className="font-kr text-xs text-[#ffffff]">
                          💡 {q.tip}
                        </p>
                        <button
                          type="button"
                          onClick={advanceMiniGame}
                          className="pixel-btn-primary px-4 py-2 text-xs shrink-0"
                        >
                          {roundIdx + 1 >= VOCAB_QUESTIONS.length
                            ? "결과 보기"
                            : "다음 문제 →"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              (() => {
                const r = PRESSURE_ROUNDS[roundIdx]!;
                return (
                  <div className="pixel-box p-6 space-y-5 max-w-3xl mx-auto">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-xs text-[#ffd700]">
                        SHIELD {roundIdx + 1} / {PRESSURE_ROUNDS.length}
                      </span>
                      <span
                        className={`font-pixel text-sm flex items-center gap-1 ${
                          pressureTimer <= 2
                            ? "text-[#ff9eb3] animate-pixel-blink"
                            : "text-[#7de2ff]"
                        }`}
                      >
                        <Timer className="w-4 h-4" />
                        {pressureTimer}s
                      </span>
                      <span className="font-pixel text-xs text-[#6ee7b7]">
                        SCORE {gameScore}
                      </span>
                    </div>
                    <div className="border-2 border-[#ff6b8b] bg-[#5c2749] p-4">
                      <p className="font-pixel text-[10px] text-[#ff9eb3] mb-1">
                        PRESSURE ATTACK!
                      </p>
                      <p className="font-kr text-base font-bold text-[#ffffff]">
                        {r.attack}
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      {r.options.map((opt, idx) => {
                        const revealed = selectedChoice !== null;
                        const isAns = idx === r.bestIdx;
                        const isPicked = idx === selectedChoice;
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={revealed}
                            onClick={(e) => submitPressureChoice(idx, e)}
                            className={`w-full text-left p-3.5 border-2 font-kr text-sm transition-colors ${
                              revealed
                                ? isAns
                                  ? "border-[#34d399] bg-[#1e5953] text-[#6ee7b7]"
                                  : isPicked
                                    ? "border-[#ff6b8b] bg-[#5c2749] text-[#ff9eb3]"
                                    : "border-[#5d73b3] bg-[#24366b] opacity-60"
                                : "border-[#7d98e0] bg-[#24366b] hover:border-[#ffd700]"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {selectedChoice !== null && (
                      <div className="border-2 border-[#ffd700] bg-[#4663b0] p-4 flex items-center justify-between gap-3 flex-wrap">
                        <p className="font-kr text-xs text-[#ffffff]">
                          🛡️ {r.reason}
                        </p>
                        <button
                          type="button"
                          onClick={advanceMiniGame}
                          className="pixel-btn-primary px-4 py-2 text-xs shrink-0"
                        >
                          {roundIdx + 1 >= PRESSURE_ROUNDS.length
                            ? "결과 보기"
                            : "다음 공격 →"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}
      </main>

      {/* FIRST-VISIT MINI TUTORIAL MODAL */}
      {showTutorial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#162047]/80 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-label="패스게이트 안내 튜토리얼"
        >
          <div className="pixel-box-accent w-full max-w-md p-6 space-y-5 animate-fade-in-up">
            <div className="flex items-center justify-between">
              <span className="pixel-tag border-[#56d7ff] text-[#7de2ff] text-[9px]">
                {TUTORIAL_STEPS[tutorialStep]!.badge}
              </span>
              <button
                type="button"
                onClick={closeTutorial}
                className="font-kr text-xs text-[#cfe0ff] hover:text-white"
              >
                건너뛰기 ✕
              </button>
            </div>

            <div className="flex items-start gap-4">
              <div className="border-2 border-[#ffd700] bg-[#24366b] p-2 shrink-0">
                <PixelCharacter
                  mood={TUTORIAL_STEPS[tutorialStep]!.mood}
                  className="w-12 h-12"
                />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-kr text-base font-bold text-[#ffd700]">
                  {TUTORIAL_STEPS[tutorialStep]!.title}
                </h3>
                <p className="font-kr text-xs text-[#f8fafc] leading-relaxed">
                  {TUTORIAL_STEPS[tutorialStep]!.body}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1.5">
                {TUTORIAL_STEPS.map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2.5 h-2.5 border border-[#162047] ${
                      idx === tutorialStep ? "bg-[#ffd700]" : "bg-[#24366b]"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                {tutorialStep > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setTutorialStep((s) => Math.max(0, s - 1));
                    }}
                    className="pixel-btn px-3 py-1.5 text-xs"
                  >
                    이전
                  </button>
                )}
                {tutorialStep + 1 < TUTORIAL_STEPS.length ? (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setTutorialStep((s) => s + 1);
                    }}
                    className="pixel-btn-primary px-4 py-1.5 text-xs"
                  >
                    다음 →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeTutorial}
                    className="pixel-btn-primary px-4 py-1.5 text-xs"
                  >
                    시작하기!
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
