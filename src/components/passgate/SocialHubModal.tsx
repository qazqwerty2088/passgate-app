import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Trophy,
  Users,
  MessageSquare,
  Sparkles,
  X,
  UserPlus,
  Check,
  Send,
  Search,
  Lock,
  Clock,
  HelpCircle,
  Zap,
  Trash2,
} from "lucide-react";
import {
  AVATAR_CATALOG,
  BACKGROUND_CATALOG,
  BADGE_CATALOG,
  getAdmissionGrade,
  getBackgroundMeta,
  getBadgeMeta,
  xpNeededForLevel,
} from "@/lib/passgate/cosmetics";
import {
  connectSocialSocket,
  fetchChannelMessagesApi,
  fetchLeaderboard,
  fetchSelfState,
  getCachedSelfState,
  removeFriendApi,
  respondFriendRequestApi,
  saveCosmeticsApi,
  searchPlayersApi,
  sendFriendRequestApi,
  sendWsChatMessage,
  subscribeSocialEvents,
} from "@/lib/passgate/socialClient";
import { playClick, playConfirm } from "@/lib/passgate/sfx";
import type {
  ChatMessage,
  LeaderboardData,
  PlayerPublicProfile,
  PlayerSelfState,
} from "@/lib/passgate/types";
import { PixelAvatarById } from "@/components/passgate/PixelSprites";

type HubTab = "leaderboard" | "friends" | "chat" | "profile";
type RankCategory = "mostQuestions" | "fastestFiveStars" | "highestLevel";

function makeDmChannel(a: string, b: string): string {
  const pair = [a, b].sort();
  return `dm:${pair[0]}:${pair[1]}`;
}

export function SocialHubHeaderButton({
  isGuest,
  compact = false,
}: {
  isGuest: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [initialTab, setInitialTab] = useState<HubTab>("leaderboard");
  const [self, setSelf] = useState<PlayerSelfState | null>(() =>
    getCachedSelfState(),
  );

  useEffect(() => {
    if (!isGuest) {
      connectSocialSocket();
      void fetchSelfState();
    }
    return subscribeSocialEvents((ev) => {
      if (ev.type === "self:update") {
        setSelf(ev.state);
      }
    });
  }, [isGuest]);

  const incomingCount = self?.incomingRequests.length ?? 0;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          playClick();
          setInitialTab("leaderboard");
          setOpen(true);
        }}
        className={`pixel-btn inline-flex items-center gap-1.5 relative ${
          compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-1.5 text-xs"
        } !border-[#4cc9f0] hover:!border-[#ffd700]`}
        title="리더보드 · 친구 · 채팅 · 레벨 보상"
      >
        <Trophy className="w-3.5 h-3.5 text-[#ffd700] shrink-0" />
        <span className="font-kr font-bold text-[#f3f1ff]">광장 · 랭킹</span>
        {self && (
          <span className="hidden sm:inline-block px-1.5 py-0.5 text-[9px] font-pixel border border-[#2ee59d] bg-[#2ee59d]/15 text-[#2ee59d]">
            LV.{self.profile.level}
          </span>
        )}
        {incomingCount > 0 && (
          <span className="w-4 h-4 bg-[#ff4d6d] text-white font-pixel text-[9px] flex items-center justify-center border border-[#162047]">
            {incomingCount}
          </span>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <SocialHubModal
            isGuest={isGuest}
            initialTab={initialTab}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

function SocialHubModal({
  isGuest,
  initialTab,
  onClose,
}: {
  isGuest: boolean;
  initialTab: HubTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [rankCat, setRankCat] = useState<RankCategory>("highestLevel");
  const [leaderboard, setLeaderboard] = useState<LeaderboardData>({
    mostQuestions: [],
    fastestFiveStars: [],
    highestLevel: [],
  });
  const [self, setSelf] = useState<PlayerSelfState | null>(() =>
    getCachedSelfState(),
  );
  const [players, setPlayers] = useState<PlayerPublicProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [friendInput, setFriendInput] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Chat state
  const [chatChannel, setChatChannel] = useState<string>("global");
  const [chatTargetLabel, setChatTargetLabel] = useState<string>("전체 광장");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Cosmetics draft
  const [bioDraft, setBioDraft] = useState(
    () => getCachedSelfState()?.profile.bio ?? "",
  );
  const [cosmeticNotice, setCosmeticNotice] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    const [lb, list, me] = await Promise.all([
      fetchLeaderboard(),
      searchPlayersApi(searchQuery),
      isGuest ? Promise.resolve(null) : fetchSelfState(),
    ]);
    setLeaderboard(lb);
    setPlayers(list);
    if (me) {
      setSelf(me);
      setBioDraft(me.profile.bio);
    }
  }, [isGuest, searchQuery]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    void fetchChannelMessagesApi(chatChannel).then((msgs) => {
      setMessages(msgs);
    });
  }, [chatChannel]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, tab]);

  useEffect(() => {
    const unsub = subscribeSocialEvents((ev) => {
      if (ev.type === "leaderboard:update") {
        setLeaderboard(ev.leaderboard);
      } else if (ev.type === "self:update") {
        setSelf(ev.state);
      } else if (ev.type === "chat:message") {
        if (ev.message.channel === chatChannel) {
          setMessages((prev) =>
            prev.some((m) => m.id === ev.message.id)
              ? prev
              : [...prev, ev.message],
          );
        }
      } else if (ev.type === "presence:update") {
        void fetchLeaderboard().then(setLeaderboard);
      }
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      unsub();
      window.removeEventListener("keydown", onKey);
    };
  }, [chatChannel, onClose]);

  const handleAddFriend = async (targetUsername: string) => {
    const target = targetUsername.trim().toLowerCase();
    if (!target) return;
    playClick();
    const res = await sendFriendRequestApi(target);
    if (!res.ok) {
      setStatusMsg(res.error ?? "요청 실패");
      return;
    }
    playConfirm();
    setFriendInput("");
    setStatusMsg(
      res.accepted
        ? `${target}님과 친구가 되었습니다!`
        : `${target}님에게 친구 요청을 보냈습니다.`,
    );
  };

  const openDmWith = (targetUsername: string) => {
    if (!self) return;
    playClick();
    const ch = makeDmChannel(self.profile.username, targetUsername);
    setChatChannel(ch);
    setChatTargetLabel(`1:1 · ${targetUsername}`);
    setTab("chat");
  };

  const handleSendChat = () => {
    const txt = chatDraft.trim();
    if (!txt) return;
    if (isGuest || !self) {
      setStatusMsg("게스트는 채팅을 보낼 수 없습니다. 로그인해 주세요.");
      return;
    }
    playClick();
    const ok = sendWsChatMessage(chatChannel, txt);
    if (ok) {
      setChatDraft("");
    } else {
      connectSocialSocket();
      setStatusMsg("채팅 서버에 재연결 중입니다. 잠시 후 다시 시도하세요.");
    }
  };

  const handleEquipAvatar = async (avatarId: string) => {
    playConfirm();
    const res = await saveCosmeticsApi({ avatarId });
    if (res.ok) setCosmeticNotice("프로필 캐릭터가 변경되었습니다!");
    else setCosmeticNotice(res.error);
  };

  const handleEquipBg = async (bgId: string) => {
    playConfirm();
    const res = await saveCosmeticsApi({ bgId });
    if (res.ok)
      setCosmeticNotice(
        "배경 테마가 적용되었습니다! 다른 유저에게도 보입니다.",
      );
    else setCosmeticNotice(res.error);
  };

  const handleEquipBadge = async (badgeId: string) => {
    playConfirm();
    const res = await saveCosmeticsApi({ badgeId });
    if (res.ok) setCosmeticNotice("명찰 칭호가 변경되었습니다!");
    else setCosmeticNotice(res.error);
  };

  const handleSaveBio = async () => {
    playConfirm();
    const res = await saveCosmeticsApi({ bio: bioDraft });
    if (res.ok) setCosmeticNotice("상태 메시지가 저장되었습니다!");
    else setCosmeticNotice(res.error);
  };

  const activeRankList =
    rankCat === "mostQuestions"
      ? leaderboard.mostQuestions
      : rankCat === "fastestFiveStars"
        ? leaderboard.fastestFiveStars
        : leaderboard.highestLevel;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#162047]/80 px-3 py-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          playClick();
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label="플레이어 광장 및 리더보드"
    >
      <div className="pixel-box-accent pixel-scanlines w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-fade-in-up">
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b-2 border-[#7d98e0] bg-[#293d78] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {self ? (
              <div className="border-2 border-[#ffd700] bg-[#24366b] p-1">
                <PixelAvatarById
                  avatarId={self.profile.avatarId}
                  className="w-8 h-8"
                />
              </div>
            ) : (
              <Trophy className="w-7 h-7 text-[#ffd700]" />
            )}
            <div>
              <p className="font-pixel text-[10px] text-[#ffd700]">
                PASSGATE ARENA
              </p>
              <h2 className="font-kr text-base md:text-lg font-bold text-[#ffffff]">
                리더보드 · 친구 · 실시간 채팅 · 레벨 보상
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            className="pixel-btn p-1.5 text-[#dce7ff] hover:text-white"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b-2 border-[#7d98e0] bg-[#24366b] flex flex-wrap gap-2">
          <TabBtn
            active={tab === "leaderboard"}
            onClick={() => setTab("leaderboard")}
            icon={<Trophy className="w-3.5 h-3.5" />}
            label="리더보드"
          />
          <TabBtn
            active={tab === "friends"}
            onClick={() => setTab("friends")}
            icon={<Users className="w-3.5 h-3.5" />}
            label={`친구${self?.incomingRequests.length ? ` (${self.incomingRequests.length})` : ""}`}
          />
          <TabBtn
            active={tab === "chat"}
            onClick={() => setTab("chat")}
            icon={<MessageSquare className="w-3.5 h-3.5" />}
            label="채팅"
          />
          <TabBtn
            active={tab === "profile"}
            onClick={() => setTab("profile")}
            icon={<Sparkles className="w-3.5 h-3.5" />}
            label="프로필 · 보상"
          />
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
          {statusMsg && (
            <div className="border-2 border-[#4cc9f0] bg-[#4cc9f0]/15 px-3 py-2 text-xs font-kr text-[#daf6ff] flex items-center justify-between">
              <span>{statusMsg}</span>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                className="text-[#4cc9f0] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: LEADERBOARD */}
          {tab === "leaderboard" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setRankCat("mostQuestions");
                  }}
                  className={`p-3 border-2 text-left font-kr text-xs transition-colors ${
                    rankCat === "mostQuestions"
                      ? "border-[#ffd700] bg-[#ffd700]/15 text-[#ffd700]"
                      : "border-[#7d98e0] bg-[#24366b] text-[#b8b2d8] hover:border-[#ffd700]/60"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <HelpCircle className="w-4 h-4" />
                    가장 많은 질문
                  </div>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    누적 답변 질문 수 랭킹
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setRankCat("fastestFiveStars");
                  }}
                  className={`p-3 border-2 text-left font-kr text-xs transition-colors ${
                    rankCat === "fastestFiveStars"
                      ? "border-[#2ee59d] bg-[#2ee59d]/15 text-[#2ee59d]"
                      : "border-[#7d98e0] bg-[#24366b] text-[#b8b2d8] hover:border-[#2ee59d]/60"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <Clock className="w-4 h-4" />
                    가장 빠른 ★5.0 달성
                  </div>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    별 5점 최단 도달 시간
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setRankCat("highestLevel");
                  }}
                  className={`p-3 border-2 text-left font-kr text-xs transition-colors ${
                    rankCat === "highestLevel"
                      ? "border-[#4cc9f0] bg-[#4cc9f0]/15 text-[#4cc9f0]"
                      : "border-[#7d98e0] bg-[#24366b] text-[#b8b2d8] hover:border-[#4cc9f0]/60"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <Zap className="w-4 h-4" />
                    최고 레벨
                  </div>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    경험치·레벨 종합 순위
                  </p>
                </button>
              </div>

              {activeRankList.length === 0 ? (
                <div className="border-2 border-[#7d98e0] bg-[#24366b] p-8 text-center font-kr text-sm text-[#9b94c7]">
                  {rankCat === "fastestFiveStars"
                    ? "아직 별 5.0을 달성한 플레이어가 없습니다. 첫 번째 기록의 주인공이 되어보세요!"
                    : "아직 등록된 플레이어 기록이 없습니다."}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeRankList.map((p, idx) => {
                    const bg = getBackgroundMeta(p.bgId);
                    const isMe = self?.profile.username === p.username;
                    const isFriend = self?.friends.includes(p.username);
                    return (
                      <div
                        key={p.username}
                        className="p-3.5 border-2 flex items-center justify-between gap-3 flex-wrap"
                        style={{
                          backgroundColor: bg.cardBg,
                          borderColor: idx === 0 ? "#ffd700" : bg.cardBorder,
                          boxShadow: "3px 3px 0px #162047",
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`font-pixel text-sm w-7 text-center ${
                              idx === 0
                                ? "text-[#ffd700]"
                                : idx === 1
                                  ? "text-[#e2e8f0]"
                                  : idx === 2
                                    ? "text-[#fb923c]"
                                    : "text-[#9b94c7]"
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="border-2 border-[#162047] bg-[#24366b] p-1 relative">
                            <PixelAvatarById
                              avatarId={p.avatarId}
                              className="w-10 h-10"
                            />
                            {p.online && (
                              <span
                                className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#2ee59d] border border-[#162047]"
                                title="온라인"
                              />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-kr font-bold text-sm text-[#f3f1ff]">
                                {p.username}
                              </span>
                              <span
                                className="pixel-tag text-[9px]"
                                style={{
                                  borderColor: bg.accentColor,
                                  color: bg.accentColor,
                                }}
                              >
                                LV.{p.level}
                              </span>
                              <span className="font-kr text-[11px] text-[#b8b2d8]">
                                [{bg.name}]
                              </span>
                              {isMe && (
                                <span className="pixel-tag border-[#ffd700] text-[#ffd700] text-[9px]">
                                  ME
                                </span>
                              )}
                            </div>
                            <p className="font-kr text-xs text-[#b8b2d8] mt-0.5">
                              {p.bio || "면접 연습 중!"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 ml-auto">
                          <div className="text-right">
                            <p className="font-pixel text-xs text-[#ffd700]">
                              {rankCat === "mostQuestions"
                                ? `${p.totalQuestions} Q`
                                : rankCat === "fastestFiveStars"
                                  ? `${p.bestFiveStarTimeSec?.toFixed(1)}s`
                                  : `LV.${p.level}`}
                            </p>
                            <p className="font-kr text-[11px] text-[#b8b2d8]">
                              {rankCat === "mostQuestions"
                                ? `LV.${p.level} · ${p.interviewsCompleted}회`
                                : rankCat === "fastestFiveStars"
                                  ? `총 ${p.totalQuestions}문항`
                                  : `${p.xp} XP · ${p.totalQuestions}문항`}
                            </p>
                          </div>

                          {!isGuest && self && !isMe && (
                            <div className="flex items-center gap-1.5">
                              {!isFriend && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleAddFriend(p.username)
                                  }
                                  className="pixel-btn px-2.5 py-1.5 text-[11px] flex items-center gap-1"
                                  title="친구 추가"
                                >
                                  <UserPlus className="w-3.5 h-3.5 text-[#2ee59d]" />
                                  친구
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openDmWith(p.username)}
                                className="pixel-btn px-2.5 py-1.5 text-[11px] flex items-center gap-1"
                                title="1:1 대화"
                              >
                                <MessageSquare className="w-3.5 h-3.5 text-[#4cc9f0]" />
                                대화
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FRIENDS & PLAYER SEARCH */}
          {tab === "friends" && (
            <div className="space-y-5">
              {isGuest || !self ? (
                <div className="border-2 border-[#ffd700]/60 bg-[#ffd700]/10 p-5 text-center space-y-2 font-kr text-sm text-[#f3f1ff]">
                  <Lock className="w-6 h-6 text-[#ffd700] mx-auto" />
                  <p className="font-bold">
                    친구 추가와 1:1 대화는 로그인한 계정으로 이용할 수 있습니다.
                  </p>
                  <p className="text-xs text-[#b8b2d8]">
                    아이디를 만들고 시작하면 다른 플레이어와 친구를 맺고 채팅할
                    수 있습니다.
                  </p>
                </div>
              ) : (
                <>
                  {/* Direct friend add */}
                  <div className="border-2 border-[#7d98e0] bg-[#24366b] p-4 flex flex-wrap gap-2 items-center">
                    <input
                      value={friendInput}
                      onChange={(e) => setFriendInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          void handleAddFriend(friendInput);
                      }}
                      placeholder="친구 추가할 플레이어 아이디 입력"
                      className="pixel-input flex-1 min-w-[200px] px-3 py-2 text-xs font-kr"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddFriend(friendInput)}
                      className="pixel-btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      친구 요청
                    </button>
                  </div>

                  {/* Incoming requests */}
                  {self.incomingRequests.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-pixel text-[10px] text-[#ffd700]">
                        FRIEND REQUESTS ({self.incomingRequests.length})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {self.incomingRequests.map((reqUser) => (
                          <div
                            key={reqUser}
                            className="border-2 border-[#ffd700] bg-[#354e94] p-3 flex items-center justify-between gap-2"
                          >
                            <span className="font-kr text-sm font-bold text-[#f3f1ff]">
                              {reqUser}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  playConfirm();
                                  void respondFriendRequestApi(reqUser, true);
                                }}
                                className="pixel-btn-primary px-2.5 py-1 text-xs flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" />
                                수락
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playClick();
                                  void respondFriendRequestApi(reqUser, false);
                                }}
                                className="pixel-btn px-2.5 py-1 text-xs"
                              >
                                거절
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Friends list */}
                  <div className="space-y-2">
                    <p className="font-pixel text-[10px] text-[#2ee59d]">
                      MY FRIENDS ({self.friends.length})
                    </p>
                    {self.friends.length === 0 ? (
                      <p className="font-kr text-xs text-[#9b94c7] border-2 border-[#7d98e0] bg-[#24366b] p-4">
                        아직 친구가 없습니다. 아래 플레이어 목록에서 친구를
                        추가해 보세요!
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {self.friends.map((friendName) => {
                          const p = players.find(
                            (pl) => pl.username === friendName,
                          );
                          const bg = getBackgroundMeta(
                            p?.bgId ?? "arcade_indigo",
                          );
                          return (
                            <div
                              key={friendName}
                              className="p-3 border-2 flex items-center justify-between gap-2"
                              style={{
                                backgroundColor: bg.cardBg,
                                borderColor: bg.cardBorder,
                              }}
                            >
                              <div className="flex items-center gap-2.5">
                                <PixelAvatarById
                                  avatarId={p?.avatarId ?? "student"}
                                  className="w-9 h-9"
                                />
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-kr text-sm font-bold text-[#f3f1ff]">
                                      {friendName}
                                    </span>
                                    {p?.online && (
                                      <span className="w-2 h-2 bg-[#2ee59d]" />
                                    )}
                                  </div>
                                  <p className="font-kr text-[11px] text-[#b8b2d8]">
                                    LV.{p?.level ?? 1} · {p?.bio || ""}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openDmWith(friendName)}
                                  className="pixel-btn px-2.5 py-1 text-xs flex items-center gap-1"
                                >
                                  <MessageSquare className="w-3.5 h-3.5 text-[#4cc9f0]" />
                                  대화
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playClick();
                                    void removeFriendApi(friendName);
                                  }}
                                  className="pixel-btn p-1.5 text-[#ff9eb0]"
                                  title="친구 삭제"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Browse all players */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="font-pixel text-[10px] text-[#4cc9f0]">
                        ALL PLAYERS
                      </p>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#8d88b8] absolute left-2.5 top-2.5" />
                        <input
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="아이디 검색"
                          className="pixel-input pl-8 pr-3 py-1.5 text-xs font-kr"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {players
                        .filter((p) => p.username !== self.profile.username)
                        .map((p) => {
                          const bg = getBackgroundMeta(p.bgId);
                          const isFriend = self.friends.includes(p.username);
                          const sent = self.outgoingRequests.includes(
                            p.username,
                          );
                          return (
                            <div
                              key={p.username}
                              className="p-3 border-2 flex items-center justify-between gap-2"
                              style={{
                                backgroundColor: bg.cardBg,
                                borderColor: bg.cardBorder,
                              }}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <PixelAvatarById
                                  avatarId={p.avatarId}
                                  className="w-9 h-9 shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-kr text-sm font-bold text-[#f3f1ff] truncate">
                                    {p.username}{" "}
                                    <span className="text-[11px] text-[#ffd700]">
                                      LV.{p.level}
                                    </span>
                                  </p>
                                  <p className="font-kr text-[11px] text-[#b8b2d8] truncate">
                                    {p.bio || bg.name}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {isFriend ? (
                                  <span className="pixel-tag border-[#2ee59d] text-[#2ee59d] text-[9px]">
                                    친구
                                  </span>
                                ) : sent ? (
                                  <span className="pixel-tag border-[#8d88b8] text-[#b8b2d8] text-[9px]">
                                    요청됨
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleAddFriend(p.username)
                                    }
                                    className="pixel-btn px-2.5 py-1 text-xs"
                                  >
                                    + 친구
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: REAL-TIME CHAT */}
          {tab === "chat" && (
            <div className="space-y-3">
              {/* Channel selector */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setChatChannel("global");
                    setChatTargetLabel("전체 광장");
                  }}
                  className={`pixel-btn px-3 py-1.5 text-xs ${
                    chatChannel === "global"
                      ? "!border-[#ffd700] text-[#ffd700]"
                      : ""
                  }`}
                >
                  🌐 전체 광장
                </button>
                {self?.friends.map((f) => {
                  const ch = makeDmChannel(self.profile.username, f);
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        playClick();
                        setChatChannel(ch);
                        setChatTargetLabel(`1:1 · ${f}`);
                      }}
                      className={`pixel-btn px-3 py-1.5 text-xs ${
                        chatChannel === ch
                          ? "!border-[#4cc9f0] text-[#4cc9f0]"
                          : ""
                      }`}
                    >
                      💬 {f}
                    </button>
                  );
                })}
              </div>

              <div className="border-2 border-[#7d98e0] bg-[#24366b] p-3.5 h-[300px] overflow-y-auto space-y-2.5 scrollbar-thin">
                <p className="font-pixel text-[10px] text-[#4cc9f0] pb-2 border-b border-[#7d98e0]/60">
                  CHANNEL: {chatTargetLabel}
                </p>
                {messages.length === 0 ? (
                  <p className="font-kr text-xs text-[#8d88b8] py-8 text-center">
                    아직 대화가 없습니다. 첫 인사를 남겨보세요!
                  </p>
                ) : (
                  messages.map((m) => {
                    const bg = getBackgroundMeta(m.fromBgId);
                    const mine = self?.profile.username === m.from;
                    return (
                      <div
                        key={m.id}
                        className={`p-2.5 border flex items-start gap-2.5 ${
                          mine ? "ml-6" : "mr-6"
                        }`}
                        style={{
                          backgroundColor: bg.cardBg,
                          borderColor: mine ? "#ffd700" : bg.cardBorder,
                        }}
                      >
                        <PixelAvatarById
                          avatarId={m.fromAvatarId}
                          className="w-8 h-8 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-kr text-xs font-bold text-[#ffd700]">
                              {m.from}
                            </span>
                            <span className="font-pixel text-[9px] text-[#2ee59d]">
                              LV.{m.fromLevel}
                            </span>
                            <span className="font-kr text-[10px] text-[#8d88b8] ml-auto">
                              {new Date(m.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <p className="font-kr text-sm text-[#f3f1ff] mt-0.5 break-words">
                            {m.text}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="flex gap-2">
                <input
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      handleSendChat();
                    }
                  }}
                  disabled={isGuest || !self}
                  placeholder={
                    isGuest || !self
                      ? "로그인한 사용자만 채팅을 보낼 수 있습니다."
                      : `${chatTargetLabel}에 메시지 보내기… (Enter)`
                  }
                  className="pixel-input flex-1 px-3 py-2.5 text-sm font-kr"
                />
                <button
                  type="button"
                  onClick={handleSendChat}
                  disabled={isGuest || !self || !chatDraft.trim()}
                  className="pixel-btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  전송
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: PROFILE & LEVEL-UP COSMETICS */}
          {tab === "profile" && (
            <div className="space-y-5">
              {isGuest || !self ? (
                <div className="border-2 border-[#ffd700]/60 bg-[#ffd700]/10 p-5 text-center space-y-2 font-kr text-sm text-[#f3f1ff]">
                  <Lock className="w-6 h-6 text-[#ffd700] mx-auto" />
                  <p className="font-bold">
                    레벨업 및 프로필/배경 꾸미기는 로그인 계정에서 저장됩니다.
                  </p>
                </div>
              ) : (
                <>
                  {/* My Live Player Card Preview */}
                  {(() => {
                    const activeBg = getBackgroundMeta(self.profile.bgId);
                    const activeBadge = getBadgeMeta(self.equippedBadge);
                    const grade = getAdmissionGrade(self.profile.level);
                    const need = xpNeededForLevel(self.profile.level);
                    const pct = Math.min(
                      100,
                      Math.round((self.profile.xp / need) * 100),
                    );
                    return (
                      <div
                        className="p-4 border-2 space-y-3"
                        style={{
                          backgroundColor: activeBg.cardBg,
                          borderColor: activeBg.cardBorder,
                          boxShadow: "4px 4px 0px #162047",
                        }}
                      >
                        <div className="flex items-center gap-4 flex-wrap">
                          <div className="border-2 border-[#ffd700] bg-[#24366b] p-2">
                            <PixelAvatarById
                              avatarId={self.profile.avatarId}
                              className="w-14 h-14"
                            />
                          </div>
                          <div className="flex-1 min-w-[200px]">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-kr text-lg font-bold text-[#f3f1ff]">
                                {self.profile.username}
                              </span>
                              <span
                                className="pixel-tag text-[10px]"
                                style={{
                                  borderColor: activeBg.accentColor,
                                  color: activeBg.accentColor,
                                }}
                              >
                                LV.{self.profile.level}
                              </span>
                              <span
                                className="pixel-tag text-[10px]"
                                style={{
                                  borderColor: grade.color,
                                  color: grade.color,
                                }}
                              >
                                {grade.title}
                              </span>
                              {activeBadge.id !== "none" && (
                                <span
                                  className="pixel-tag text-[10px]"
                                  style={{
                                    borderColor: activeBadge.color,
                                    color: activeBadge.color,
                                  }}
                                >
                                  [{activeBadge.label}]
                                </span>
                              )}
                              <span className="pixel-tag border-[#ffd700] text-[#ffd700] text-[10px] ml-auto">
                                {self.coins} COIN
                              </span>
                            </div>
                            <p className="font-kr text-xs text-[#b8b2d8] mt-1">
                              {activeBg.name} 테마 장착 중 (5레벨마다 새
                              캐릭터·배경 보상 해금)
                            </p>
                            <div className="mt-2 space-y-1">
                              <div className="flex justify-between font-pixel text-[9px] text-[#ffd700]">
                                <span>EXP</span>
                                <span>
                                  {self.profile.xp} / {need}
                                </span>
                              </div>
                              <div className="h-2.5 bg-[#24366b] border border-[#7d98e0] overflow-hidden">
                                <div
                                  className="h-full bg-[#2ee59d]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <input
                            value={bioDraft}
                            onChange={(e) => setBioDraft(e.target.value)}
                            maxLength={60}
                            placeholder="한 줄 상태 메시지 (최대 60자)"
                            className="pixel-input flex-1 px-3 py-1.5 text-xs font-kr"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveBio()}
                            className="pixel-btn px-3 py-1.5 text-xs"
                          >
                            메시지 저장
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {cosmeticNotice && (
                    <div className="border-2 border-[#2ee59d] bg-[#2ee59d]/15 px-3 py-2 text-xs font-kr text-[#d8fff0]">
                      {cosmeticNotice}
                    </div>
                  )}

                  {/* Avatars */}
                  <div className="space-y-2">
                    <p className="font-pixel text-[10px] text-[#ffd700]">
                      AVATAR REWARDS (5레벨 보상 & 상점 캐릭터)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {AVATAR_CATALOG.map((av) => {
                        const unlocked = av.shopPrice
                          ? self.ownedItems.includes(`avatar:${av.id}`)
                          : self.profile.level >= av.minLevel;
                        const equipped = self.profile.avatarId === av.id;
                        return (
                          <button
                            key={av.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => void handleEquipAvatar(av.id)}
                            className={`p-3 border-2 text-left flex items-center gap-3 transition-colors ${
                              equipped
                                ? "border-[#ffd700] bg-[#ffd700]/15"
                                : unlocked
                                  ? "border-[#7d98e0] bg-[#24366b] hover:border-[#2ee59d]"
                                  : "border-[#332e59] bg-[#24366b]/50 opacity-55 cursor-not-allowed"
                            }`}
                          >
                            <div className="border border-[#7d98e0] bg-[#293d78] p-1 shrink-0">
                              <PixelAvatarById
                                avatarId={av.id}
                                className="w-10 h-10"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-kr text-xs font-bold text-[#f3f1ff]">
                                  {av.name}
                                </span>
                                <span className="pixel-tag border-[#4cc9f0] text-[#4cc9f0] text-[8px]">
                                  {av.badge}
                                </span>
                              </div>
                              <p className="font-kr text-[11px] text-[#9b94c7] mt-0.5 leading-snug">
                                {unlocked
                                  ? equipped
                                    ? "✓ 장착 중"
                                    : av.description
                                  : av.shopPrice
                                    ? `🛒 상점 구매 (${av.shopPrice} COIN)`
                                    : `🔒 LV.${av.minLevel} 달성 시 해금`}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Backgrounds */}
                  <div className="space-y-2">
                    <p className="font-pixel text-[10px] text-[#4cc9f0]">
                      BACKGROUND REWARDS (5레벨 보상 & 상점 배경)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {BACKGROUND_CATALOG.map((bg) => {
                        const unlocked = bg.shopPrice
                          ? self.ownedItems.includes(`bg:${bg.id}`)
                          : self.profile.level >= bg.minLevel;
                        const equipped = self.profile.bgId === bg.id;
                        return (
                          <button
                            key={bg.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => void handleEquipBg(bg.id)}
                            className={`p-3 border-2 text-left space-y-1.5 transition-colors ${
                              !unlocked ? "opacity-55 cursor-not-allowed" : ""
                            }`}
                            style={{
                              backgroundColor: bg.cardBg,
                              borderColor: equipped ? "#ffd700" : bg.cardBorder,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-kr text-xs font-bold text-[#f3f1ff]">
                                {bg.name}
                              </span>
                              <span
                                className="pixel-tag text-[8px]"
                                style={{
                                  borderColor: bg.accentColor,
                                  color: bg.accentColor,
                                }}
                              >
                                {bg.shopPrice ? "SHOP" : `LV.${bg.minLevel}`}
                              </span>
                            </div>
                            <p className="font-kr text-[11px] text-[#b8b2d8]">
                              {unlocked
                                ? equipped
                                  ? "✓ 적용 중"
                                  : bg.description
                                : bg.shopPrice
                                  ? `🛒 상점 구매 (${bg.shopPrice} COIN)`
                                  : `🔒 LV.${bg.minLevel} 달성 시 해금`}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="space-y-2">
                    <p className="font-pixel text-[10px] text-[#2ee59d]">
                      DESK BADGES (칭호 · 명찰)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {BADGE_CATALOG.map((badge) => {
                        const unlocked =
                          badge.shopPrice === 0 ||
                          self.ownedItems.includes(`badge:${badge.id}`);
                        const equipped = self.equippedBadge === badge.id;
                        return (
                          <button
                            key={badge.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => void handleEquipBadge(badge.id)}
                            className={`p-3 border-2 text-left space-y-1 transition-colors ${
                              equipped
                                ? "border-[#ffd700] bg-[#ffd700]/15"
                                : unlocked
                                  ? "border-[#7d98e0] bg-[#24366b] hover:border-[#2ee59d]"
                                  : "border-[#332e59] bg-[#24366b]/50 opacity-55 cursor-not-allowed"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-kr text-xs font-bold text-[#f3f1ff]">
                                {badge.name}
                              </span>
                              <span
                                className="pixel-tag text-[8px]"
                                style={{
                                  borderColor: badge.color,
                                  color: badge.color,
                                }}
                              >
                                [{badge.label}]
                              </span>
                            </div>
                            <p className="font-kr text-[11px] text-[#b8b2d8]">
                              {unlocked
                                ? equipped
                                  ? "✓ 장착 중"
                                  : badge.description
                                : `🛒 상점 구매 (${badge.shopPrice} COIN)`}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        playClick();
        onClick();
      }}
      className={`px-3 py-1.5 text-xs font-kr font-bold border-2 inline-flex items-center gap-1.5 transition-colors ${
        active
          ? "border-[#ffd700] bg-[#ffd700] text-[#18234a]"
          : "border-[#7d98e0] bg-[#293d78] text-[#b8b2d8] hover:border-[#ffd700]/70"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
