import type React from "react";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  RotateCcw,
  Home,
  Sparkles,
  Volume2,
  VolumeX,
  CheckCircle2,
  TrendingUp,
} from "lucide-react";
import type {
  FeedbackSummary,
  FeedbackItem,
  InterviewRunStats,
} from "@/lib/passgate/types";
import {
  isSfxMuted,
  playClearFanfare,
  playClick,
  playCoin,
  playConfirm,
  playLevelUp,
  setSfxMuted,
} from "@/lib/passgate/sfx";
import {
  FractionalPixelStar,
  PixelAvatarById,
  PixelCharacter,
  PixelStar,
  PixelTrophy,
} from "@/components/passgate/PixelSprites";
import { ApiKeyHeaderButton } from "@/components/passgate/ApiKeySettingsModal";
import { SocialHubHeaderButton } from "@/components/passgate/SocialHubModal";
import ShadowPracticeBox from "@/components/passgate/ShadowPracticeBox";
import type { RecordRunResponse } from "@/lib/passgate/socialClient";
import { getAdmissionGrade } from "@/lib/passgate/cosmetics";

type Props = {
  feedback: FeedbackSummary;
  source: "ai" | "local";
  isGuest: boolean;
  targetSchool?: string;
  runStats?: InterviewRunStats | null;
  runReward?: RecordRunResponse | null;
  onRestart: () => void;
  onHome: () => void;
};

function getRankInfo(score: number): {
  rank: "S" | "A" | "B" | "C";
  title: string;
  color: string;
  border: string;
  mood: "happy" | "normal" | "sweat";
} {
  if (score >= 85) {
    return {
      rank: "S",
      title: "최우수 합격권! 완벽한 실전 감각",
      color: "#ffd700",
      border: "border-[#ffd700]",
      mood: "happy",
    };
  }
  if (score >= 70) {
    return {
      rank: "A",
      title: "우수한 면접 태도! 조금만 더 다듬으면 완벽",
      color: "#34d399",
      border: "border-[#34d399]",
      mood: "happy",
    };
  }
  if (score >= 50) {
    return {
      rank: "B",
      title: "무난한 흐름! 구체적 근거를 보완해 보세요",
      color: "#60a5fa",
      border: "border-[#60a5fa]",
      mood: "normal",
    };
  }
  return {
    rank: "C",
    title: "레벨업 필요! 예시 답변으로 다시 연습해 보세요",
    color: "#ff8a93",
    border: "border-[#ff4757]",
    mood: "sweat",
  };
}

export default function FeedbackScreen({
  feedback,
  source,
  isGuest,
  targetSchool = "",
  runStats,
  runReward,
  onRestart,
  onHome,
}: Props) {
  const {
    overall,
    praiseLine,
    urgentFixLine,
    strengths,
    improvements,
    advice,
    items,
  } = feedback;
  const [muted, setMuted] = useState(() => isSfxMuted());
  const rankInfo = getRankInfo(overall);
  const resolvedPraise =
    praiseLine ||
    strengths[0] ||
    "질문의 핵심을 끝까지 포기하지 않고 답변한 성실함이 돋보입니다.";
  const resolvedUrgentFix =
    urgentFixLine ||
    improvements[0] ||
    "첫 문장에 결론을 두괄식으로 먼저 말하고 구체적 수치를 1개 덧붙이세요.";

  useEffect(() => {
    playClearFanfare();
  }, []);

  useEffect(() => {
    if (runReward?.leveledUp) {
      playLevelUp();
    } else if (runReward && runReward.coinsEarned > 0) {
      playCoin();
    }
  }, [runReward]);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setSfxMuted(next);
      if (!next) playClick();
      return next;
    });
  };

  const answeredCount = items.filter((i) => !i.skipped).length;
  const bestScore = items.reduce((max, i) => Math.max(max, i.scores.total), 0);
  const overallBlocks = Math.round(
    (Math.min(100, Math.max(0, overall)) / 100) * 16,
  );
  const finalStars = runStats?.finalStars ?? 0;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b-2 border-[#7d98e0] bg-[#293d78]/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <PixelTrophy className="w-8 h-8 shrink-0" />
            <div>
              <h1 className="font-pixel text-sm md:text-base text-[#ffd700] tracking-tight">
                STAGE CLEAR!
              </h1>
              <p className="font-kr text-xs text-[#dce7ff] mt-0.5">
                면접 결과 리포트 · AI 면접관 채점
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SocialHubHeaderButton isGuest={isGuest} compact />
            <ApiKeyHeaderButton compact />
            {targetSchool.trim() && (
              <span className="pixel-tag border-[#7de2ff] text-[#7de2ff] font-kr text-[11px]">
                🏫 {targetSchool.trim()}
              </span>
            )}
            <span
              className={`pixel-tag ${rankInfo.border}`}
              style={{ color: rankInfo.color }}
            >
              RANK {rankInfo.rank}
            </span>
            <button
              type="button"
              onClick={toggleMute}
              className="pixel-btn p-2"
              title={muted ? "효과음 켜기" : "효과음 끄기"}
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#ffd700]" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 space-y-8">
        {/* Settlement XP · Re-challenge Bonus · Coins · Weekly League Rank Banner */}
        {runReward && (
          <section
            className={`p-5 border-2 animate-fade-in-up space-y-3 ${
              runReward.leveledUp
                ? "border-[#ffd700] bg-[#4663b0] shadow-[4px_4px_0px_#162047]"
                : "border-[#2ee59d]/85 bg-[#354e94]"
            }`}
          >
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="border-2 border-[#ffd700] bg-[#24366b] p-1.5">
                  <PixelAvatarById
                    avatarId={runReward.state.profile.avatarId}
                    className="w-10 h-10"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-pixel text-xs text-[#ffd700]">
                      {runReward.leveledUp
                        ? `LEVEL UP! LV.${runReward.oldLevel} → LV.${runReward.newLevel}`
                        : `LV.${runReward.newLevel} · ${getAdmissionGrade(runReward.newLevel).title}`}
                    </span>
                    <span className="pixel-tag border-[#2ee59d] text-[#2ee59d] text-[9px]">
                      총 +{runReward.gainedXp} EXP
                    </span>
                    <span className="pixel-tag border-[#ffd700] text-[#ffd700] text-[9px]">
                      +{runReward.coinsEarned} COIN
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-kr text-xs text-[#e2ddff] mt-1.5">
                    <span>
                      • AI 총점 기본 EXP:{" "}
                      <strong className="text-[#2ee59d]">
                        +{runReward.baseXp} EXP
                      </strong>
                    </span>
                    {runReward.bonusXp > 0 && (
                      <span>
                        • 재도전 최고점 경신 2배 보너스:{" "}
                        <strong className="text-[#ffd700]">
                          +{runReward.bonusXp} EXP (+
                          {runReward.improvementPoints}점 × 2)
                        </strong>
                      </span>
                    )}
                    <span>
                      • 주간 입시 리그 순위:{" "}
                      <strong className="text-[#4cc9f0]">
                        {runReward.prevLeagueRank > 0
                          ? `#${runReward.prevLeagueRank} → `
                          : ""}
                        #{runReward.newLeagueRank}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {(runReward.unlockedAvatars.length > 0 ||
              runReward.unlockedBackgrounds.length > 0 ||
              runReward.unlockedInterviewers.length > 0) && (
              <div className="border-t border-[#48427a] pt-2.5 font-kr text-xs text-[#ffd700]">
                ★ 새 해금 보상:{" "}
                {[
                  ...runReward.unlockedInterviewers.map(
                    (iv) => `면접관 [${iv.name}]`,
                  ),
                  ...runReward.unlockedAvatars.map((a) => `캐릭터 [${a.name}]`),
                  ...runReward.unlockedBackgrounds.map(
                    (b) => `배경 [${b.name}]`,
                  ),
                ].join(", ")}{" "}
                — 로비 및 상단 [광장 · 랭킹]에서 바로 선택할 수 있습니다!
              </div>
            )}
          </section>
        )}
        {/* Hero RPG Clear Window */}
        <section className="pixel-box-accent pixel-scanlines p-6 md:p-8 relative animate-fade-in-up">
          <CornerDots />
          <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8">
            {/* Pixel Character + Rank Stamp */}
            <div className="flex flex-col items-center gap-3 shrink-0">
              <div className="border-2 border-[#ffd700] bg-[#24366b] p-4 relative flex items-center gap-3">
                <PixelCharacter mood={rankInfo.mood} className="w-16 h-16" />
                <div className="text-center border-l-2 border-[#7d98e0] pl-3">
                  <p className="font-pixel text-[10px] text-[#dce7ff]">RANK</p>
                  <p
                    className="font-pixel text-4xl leading-none mt-1"
                    style={{ color: rankInfo.color }}
                  >
                    {rankInfo.rank}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-pixel text-xl text-[#ffd700]">
                  {overall}
                </span>
                <span className="font-pixel text-xs text-[#dce7ff]">
                  / 100 PT
                </span>
              </div>
              {/* 16-segment Pixel HP/Score Gauge */}
              <div className="flex items-center gap-0.5" aria-hidden="true">
                {Array.from({ length: 16 }).map((_, i) => {
                  const active = i < overallBlocks;
                  return (
                    <span
                      key={i}
                      className={`w-2 h-3 border ${
                        active
                          ? "border-[#fff099]"
                          : "bg-[#24366b] border-[#7d98e0]"
                      }`}
                      style={
                        active ? { backgroundColor: rankInfo.color } : undefined
                      }
                    />
                  );
                })}
              </div>
            </div>

            {/* Dialogue & Summary Stats */}
            <div className="flex-1 w-full space-y-4 text-center md:text-left">
              <div>
                <p className="font-pixel text-[10px] text-[#ffd700] mb-1">
                  FINAL EVALUATION
                </p>
                <h2 className="font-kr text-xl md:text-2xl font-bold text-[#f3f1ff]">
                  {rankInfo.title}
                </h2>
              </div>

              {/* Highlighted 1-line Praise & 1-line Urgent Fix */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-left">
                <div className="border-2 border-[#2ee59d] bg-[#1e5953]/85 p-3.5">
                  <p className="font-pixel text-[9px] text-[#6ee7b7] mb-1">
                    PRAISE · 자신감 칭찬 한 줄
                  </p>
                  <p className="font-kr text-sm text-[#ffffff] leading-relaxed font-medium">
                    {resolvedPraise}
                  </p>
                </div>
                <div className="border-2 border-[#ff6b8b] bg-[#5c2749]/85 p-3.5">
                  <p className="font-pixel text-[9px] text-[#ff9eb3] mb-1">
                    URGENT FIX · 가장 시급한 감점 요인
                  </p>
                  <p className="font-kr text-sm text-[#ffffff] leading-relaxed font-medium">
                    {resolvedUrgentFix}
                  </p>
                </div>
              </div>

              <div className="border-2 border-[#7d98e0] bg-[#24366b] p-4 text-left relative">
                <p className="font-kr text-sm text-[#ffffff] leading-relaxed">
                  {advice}
                  <span className="animate-blink text-[#ffd700] ml-1.5">▼</span>
                </p>
                <ShadowPracticeBox
                  targetText={advice}
                  label="조언 문장 따라 쓰기 · 따라 말하기"
                  defaultOpen
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <StatPill
                  label="획득 별 포인트"
                  value={`★ ${finalStars.toFixed(2)}`}
                  color="#ffd700"
                />
                <StatPill
                  label="5점 달성 기록"
                  value={
                    runStats?.timeToFiveStarsSec != null
                      ? `${runStats.timeToFiveStarsSec.toFixed(1)}s`
                      : "미달성"
                  }
                  color="#2ee59d"
                />
                <StatPill
                  label="답변 완료"
                  value={`${answeredCount}/${items.length}`}
                  color="#4cc9f0"
                />
                <StatPill
                  label="최고 점수"
                  value={`${bestScore}점`}
                  color="#c084fc"
                />
              </div>

              {runStats && (
                <div className="flex items-center justify-center md:justify-start gap-1.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <FractionalPixelStar
                      key={i}
                      fillRatio={Math.max(0, Math.min(1, finalStars - i))}
                      className="w-4 h-4"
                    />
                  ))}
                  <span className="font-kr text-xs text-[#b8b2d8] ml-1">
                    최종 {finalStars.toFixed(2)} / 5.00
                  </span>
                </div>
              )}

              {source === "local" && (
                <p className="text-xs text-[#ffd700]/85 flex items-center gap-1.5 justify-center md:justify-start font-kr">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  기본 로컬 평가로 표시되었습니다. 상단 [API 키 설정]에서 Gemini
                  키를 입력하면 AI 상세 분석을 받을 수 있습니다.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Buffs & Quests (Strengths & Improvements) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <PixelStatusCard
            tag="BUFF +"
            title="잘한 점"
            icon={<CheckCircle2 className="w-4 h-4 text-[#34d399]" />}
            accent="green"
          >
            {strengths.length ? (
              <ul className="space-y-2.5 font-kr text-sm text-[#d0d0d0]">
                {strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="pixel-tag border-[#34d399] text-[#34d399] text-[9px] shrink-0 mt-0.5">
                      +
                    </span>
                    <span className="leading-relaxed">{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-kr text-sm text-[#707070]">
                아직 획득한 강점 버프가 없습니다. 답변을 더 많이 시도해 보세요!
              </p>
            )}
          </PixelStatusCard>

          <PixelStatusCard
            tag="QUEST !"
            title="보완할 점"
            icon={<TrendingUp className="w-4 h-4 text-[#60a5fa]" />}
            accent="blue"
          >
            {improvements.length ? (
              <ul className="space-y-2.5 font-kr text-sm text-[#d0d0d0]">
                {improvements.map((s, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="pixel-tag border-[#ffd700] text-[#ffd700] text-[9px] shrink-0 mt-0.5">
                      !
                    </span>
                    <span className="leading-relaxed">{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-kr text-sm text-[#707070]">
                특별한 보완 퀘스트가 감지되지 않았습니다.
              </p>
            )}
          </PixelStatusCard>
        </section>

        {/* Per-question Quest Log */}
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#ffd700]" />
            <h3 className="font-kr text-lg font-bold text-[#e0e0e0]">
              질문별 스테이지 기록 & 예시 답변
            </h3>
            <span className="pixel-tag border-[#333a56] text-[#909090]">
              LOG {items.length}
            </span>
          </div>
          <div className="space-y-5">
            {items.map((it, i) => (
              <ItemCard key={i} n={i + 1} item={it} />
            ))}
          </div>
        </section>

        {/* Game Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 pb-12 pt-2">
          <button
            onClick={() => {
              playConfirm();
              onRestart();
            }}
            className="pixel-btn-primary px-6 py-3.5 text-sm flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            다시 도전하기 (RETRY)
          </button>
          <button
            onClick={() => {
              playClick();
              onHome();
            }}
            className="pixel-btn px-6 py-3.5 text-sm flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            로비로 돌아가기 (LOBBY)
          </button>
        </div>
      </main>
    </div>
  );
}

function CornerDots() {
  return (
    <>
      <span className="pointer-events-none absolute top-0 left-0 w-1.5 h-1.5 bg-[#ffd700]" />
      <span className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#ffd700]" />
      <span className="pointer-events-none absolute bottom-0 left-0 w-1.5 h-1.5 bg-[#ffd700]" />
      <span className="pointer-events-none absolute bottom-0 right-0 w-1.5 h-1.5 bg-[#ffd700]" />
    </>
  );
}

function StatPill({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="border-2 border-[#7d98e0] bg-[#24366b] px-3 py-2 text-center">
      <p className="font-kr text-[11px] text-[#dce7ff]">{label}</p>
      <p className="font-pixel text-xs mt-1" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

function PixelStatusCard({
  tag,
  title,
  icon,
  accent,
  children,
}: {
  tag: string;
  title: string;
  icon: React.ReactNode;
  accent: "green" | "blue";
  children: React.ReactNode;
}) {
  const borderClass =
    accent === "green" ? "border-[#2ee59d]/80" : "border-[#56d7ff]/80";
  const tagClass =
    accent === "green"
      ? "border-[#2ee59d] text-[#6ee7b7]"
      : "border-[#56d7ff] text-[#7de2ff]";
  return (
    <div className={`pixel-box ${borderClass} p-5 relative`}>
      <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b-2 border-[#7d98e0]/60">
        <div className="flex items-center gap-2">
          {icon}
          <h4 className="font-kr font-bold text-base">{title}</h4>
        </div>
        <span className={`pixel-tag ${tagClass} text-[10px]`}>{tag}</span>
      </div>
      {children}
    </div>
  );
}

function ItemCard({ n, item }: { n: number; item: FeedbackItem }) {
  const diffLabel: Record<string, string> = {
    warmup: "준비",
    core: "핵심",
    pressure: "압박",
    followup: "꼬리",
  };
  const diffTagColor: Record<string, string> = {
    warmup: "border-[#34d399] text-[#6ee7b7]",
    core: "border-[#60a5fa] text-[#93c5fd]",
    pressure: "border-[#ff6b8b] text-[#ff9eb3]",
    followup: "border-[#c084fc] text-[#e9d5ff]",
  };
  const stars = Math.max(1, Math.min(5, Math.round(item.scores.total / 20)));
  const scoreColor =
    item.scores.total >= 70
      ? "#6ee7b7"
      : item.scores.total >= 50
        ? "#ffd700"
        : "#ff9eb3";

  return (
    <div className="pixel-box pixel-scanlines p-5 md:p-6 relative space-y-4">
      <CornerDots />
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <span className="pixel-tag border-[#ffd700] text-[#ffd700] text-[10px]">
              STAGE {String(n).padStart(2, "0")}
            </span>
            <span
              className={`pixel-tag text-[10px] ${
                diffTagColor[item.difficulty] ??
                "border-[#60a5fa] text-[#93c5fd]"
              }`}
            >
              {diffLabel[item.difficulty] ?? item.difficulty}
            </span>
            {item.skipped && (
              <span className="pixel-tag border-[#ff6b8b] text-[#ff9eb3] text-[10px]">
                SKIP
              </span>
            )}
            <div className="flex items-center gap-0.5 ml-1" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <PixelStar key={i} filled={!item.skipped && i < stars} />
              ))}
            </div>
          </div>
          <p className="font-kr font-bold text-base md:text-lg text-[#ffffff] leading-snug">
            {item.question}
          </p>
        </div>

        <div className="border-2 border-[#7d98e0] bg-[#24366b] px-3.5 py-2 text-center shrink-0">
          <p
            className="font-pixel text-xl leading-none"
            style={{ color: scoreColor }}
          >
            {item.scores.total}
          </p>
          <p className="font-pixel text-[9px] text-[#dce7ff] mt-1">/ 100 PT</p>
        </div>
      </div>

      {/* 1-line Praise & 1-line Urgent Deduction Factor */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="border-2 border-[#2ee59d]/80 bg-[#1e5953]/75 p-3">
          <p className="font-pixel text-[9px] text-[#6ee7b7] mb-1">
            PRAISE · 구체적 칭찬 한 줄
          </p>
          <p className="font-kr text-xs md:text-sm text-[#ffffff] leading-relaxed">
            {item.praiseLine ||
              (item.skipped
                ? "다음 도전을 위해 침착하게 질문 의도를 먼저 파악해 보세요."
                : "핵심 키워드를 중심으로 답변을 끝까지 완성하려 노력한 점이 좋습니다.")}
          </p>
        </div>
        <div className="border-2 border-[#ff6b8b]/80 bg-[#5c2749]/75 p-3">
          <p className="font-pixel text-[9px] text-[#ff9eb3] mb-1">
            URGENT FIX · 가장 시급한 감점 요인
          </p>
          <p className="font-kr text-xs md:text-sm text-[#ffffff] leading-relaxed">
            {item.urgentFixLine || item.comment}
          </p>
        </div>
      </div>

      {/* Side-by-Side Comparison: Student Original vs AI Polished Two-Column Model Answer */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border-2 border-[#7d98e0] bg-[#24366b] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <span className="pixel-tag border-[#56d7ff] text-[#7de2ff] text-[9px]">
              ORIGINAL
            </span>
            <span className="font-kr text-xs font-bold text-[#9be3fa]">
              학생이 말한 원문
            </span>
          </div>
          <p className="font-kr text-sm text-[#ffffff] leading-relaxed">
            {item.answer ? (
              `“${item.answer}”`
            ) : (
              <span className="text-[#b8ccff]">(답변 없음)</span>
            )}
          </p>
        </div>

        <div className="border-2 border-[#ffd700]/85 bg-[#ffd700]/15 p-4 space-y-2">
          <div className="flex items-center gap-2">
            <span className="pixel-tag border-[#ffd700] bg-[#ffd700] text-[#18234a] text-[9px]">
              MODEL ▶
            </span>
            <span className="font-kr text-xs font-bold text-[#ffd700]">
              입학사정관 선호 두괄식 모범 답안
            </span>
          </div>
          <p className="font-kr text-sm text-[#ffffff] leading-relaxed">
            {item.exampleAnswer
              ? `“${item.exampleAnswer}”`
              : "결론부터 제시하고 구체적 활동 근거를 덧붙여 답변해 보세요."}
          </p>
        </div>
      </div>

      {item.exampleAnswer && (
        <ShadowPracticeBox
          targetText={item.exampleAnswer}
          label="모범 답안 따라 쓰기 · 따라 말하기"
        />
      )}

      {/* 8-bit Segmented Stat Bars */}
      {!item.skipped && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <PixelStatBar
            label="내용 HP"
            v={item.scores.content}
            color="#2ee59d"
          />
          <PixelStatBar
            label="구성 MP"
            v={item.scores.clarity}
            color="#56d7ff"
          />
          <PixelStatBar
            label="태도 EXP"
            v={item.scores.attitude}
            color="#ffd700"
          />
        </div>
      )}

      {/* Reviewer Comment */}
      <div className="border-2 border-[#56d7ff]/60 bg-[#24366b] px-3.5 py-2.5">
        <p className="font-kr text-xs font-bold text-[#7de2ff] mb-1">
          면접관 상세 코멘트
        </p>
        <p className="font-kr text-sm text-[#ffffff] leading-relaxed">
          {item.comment}
        </p>
      </div>

      {item.keywords.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {item.keywords.map((k, i) => (
            <span
              key={i}
              className="border-2 border-[#7d98e0] bg-[#24366b] px-2.5 py-0.5 font-kr text-xs text-[#dce7ff]"
            >
              #{k}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function PixelStatBar({
  label,
  v,
  color,
}: {
  label: string;
  v: number;
  color: string;
}) {
  const filled = Math.round((Math.min(100, Math.max(0, v)) / 100) * 8);
  return (
    <div className="border-2 border-[#7d98e0] bg-[#24366b] px-3 py-2">
      <div className="flex items-center justify-between mb-1.5">
        <span className="font-kr text-[11px] font-bold text-[#dce7ff]">
          {label}
        </span>
        <span className="font-pixel text-[11px]" style={{ color }}>
          {v}
        </span>
      </div>
      <div className="grid grid-cols-8 gap-1" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, i) => {
          const on = i < filled;
          return (
            <span
              key={i}
              className={`h-2 border ${
                on ? "border-white/40" : "bg-[#1a2954] border-[#7d98e0]/60"
              }`}
              style={on ? { backgroundColor: color } : undefined}
            />
          );
        })}
      </div>
    </div>
  );
}
