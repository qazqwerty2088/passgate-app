import { setActiveSoundPack } from "@/lib/passgate/sfx";
import type {
  AvatarItem,
  BackgroundTheme,
  DeskPropItem,
  InterviewFxItem,
  InterviewerPersonaMeta,
  PetItem,
  SoundPackItem,
} from "@/lib/passgate/cosmetics";
import type {
  ChatMessage,
  InterviewHistoryEntry,
  LeaderboardData,
  PlayerPublicProfile,
  PlayerSelfState,
  ShopRotationState,
  WeeklyLeagueInfo,
} from "@/lib/passgate/types";

const TOKEN_KEY = "passgate_social_token_v1";

export type RecordRunResponse = {
  state: PlayerSelfState;
  gainedXp: number;
  baseXp: number;
  bonusXp: number;
  improvementPoints: number;
  coinsEarned: number;
  prevLeagueRank: number;
  newLeagueRank: number;
  oldLevel: number;
  newLevel: number;
  leveledUp: boolean;
  unlockedAvatars: AvatarItem[];
  unlockedBackgrounds: BackgroundTheme[];
  unlockedInterviewers: InterviewerPersonaMeta[];
  unlockedPets?: PetItem[];
  unlockedProps?: DeskPropItem[];
  unlockedSoundPacks?: SoundPackItem[];
  unlockedFx?: InterviewFxItem[];
};

type SocialEvent =
  | { type: "presence:update"; online: string[] }
  | { type: "leaderboard:update"; leaderboard: LeaderboardData }
  | { type: "chat:message"; message: ChatMessage }
  | { type: "friend:update" }
  | { type: "self:update"; state: PlayerSelfState | null };

const listeners = new Set<(ev: SocialEvent) => void>();
let ws: WebSocket | null = null;
let wsReconnectTimer: number | null = null;
let cachedSelf: PlayerSelfState | null = null;
let onlineSet = new Set<string>();

export function subscribeSocialEvents(
  fn: (ev: SocialEvent) => void,
): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function emit(ev: SocialEvent) {
  for (const fn of listeners) fn(ev);
}

export function getSocialToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setSocialToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (!token) localStorage.removeItem(TOKEN_KEY);
    else localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* ignore */
  }
}

export function getCachedSelfState(): PlayerSelfState | null {
  return cachedSelf;
}

export function isPlayerOnline(username: string): boolean {
  return onlineSet.has(username);
}

export function applyUserBackgroundTheme(_bgId: string | null | undefined) {
  // Retained as a no-op: the workspace uses a unified clean light theme
}

function syncSelfCosmetics(state: PlayerSelfState) {
  applyUserBackgroundTheme(state.profile.bgId);
  if (state.soundPackId) {
    setActiveSoundPack(state.soundPackId);
  }
}

function authHeaders(): Record<string, string> {
  const tok = getSocialToken();
  return tok
    ? {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tok}`,
      }
    : { "Content-Type": "application/json" };
}

export function connectSocialSocket() {
  if (typeof window === "undefined") return;
  if (
    ws &&
    (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)
  ) {
    const tok = getSocialToken();
    if (tok && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "auth", token: tok }));
    }
    return;
  }

  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const url = `${proto}//${window.location.host}/ws`;
  const socket = new WebSocket(url);
  ws = socket;

  socket.onopen = () => {
    const tok = getSocialToken();
    if (tok) {
      socket.send(JSON.stringify({ type: "auth", token: tok }));
    }
  };

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(String(event.data)) as SocialEvent & {
        type: string;
      };
      if (data.type === "presence:update" && Array.isArray(data.online)) {
        onlineSet = new Set(data.online);
        emit({ type: "presence:update", online: data.online });
      } else if (data.type === "leaderboard:update") {
        emit(data);
      } else if (data.type === "chat:message") {
        emit(data);
      } else if (data.type === "friend:update") {
        void fetchSelfState();
        emit({ type: "friend:update" });
      }
    } catch {
      /* ignore malformed frame */
    }
  };

  socket.onclose = () => {
    if (ws === socket) ws = null;
    if (wsReconnectTimer !== null) window.clearTimeout(wsReconnectTimer);
    wsReconnectTimer = window.setTimeout(() => {
      connectSocialSocket();
    }, 2500);
  };
}

export function disconnectSocialSocket() {
  if (wsReconnectTimer !== null) {
    window.clearTimeout(wsReconnectTimer);
    wsReconnectTimer = null;
  }
  if (ws) {
    try {
      ws.close();
    } catch {
      /* ignore */
    }
    ws = null;
  }
  cachedSelf = null;
  emit({ type: "self:update", state: null });
}

export function sendWsChatMessage(channel: string, text: string): boolean {
  if (!ws || ws.readyState !== WebSocket.OPEN) return false;
  ws.send(JSON.stringify({ type: "chat:send", channel, text }));
  return true;
}

export async function socialAuthRequest(args: {
  username: string;
  password?: string;
  mode: "signup" | "signin" | "sync";
}): Promise<
  | { ok: true; state: PlayerSelfState; token: string }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch("/api/social/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    const data = (await res.json().catch(() => ({}))) as {
      token?: string;
      state?: PlayerSelfState;
      error?: string;
    };
    if (!res.ok || !data.token || !data.state) {
      return { ok: false, error: data.error || "인증에 실패했습니다." };
    }
    setSocialToken(data.token);
    cachedSelf = data.state;
    syncSelfCosmetics(data.state);
    connectSocialSocket();
    emit({ type: "self:update", state: data.state });
    return { ok: true, state: data.state, token: data.token };
  } catch {
    return { ok: false, error: "서버와 연결할 수 없습니다." };
  }
}

export async function fetchSelfState(): Promise<PlayerSelfState | null> {
  const tok = getSocialToken();
  if (!tok) return null;
  try {
    const res = await fetch("/api/social/me", { headers: authHeaders() });
    if (!res.ok) return null;
    const data = (await res.json()) as { state?: PlayerSelfState };
    if (data.state) {
      cachedSelf = data.state;
      syncSelfCosmetics(data.state);
      emit({ type: "self:update", state: data.state });
      return data.state;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchShopStateApi(): Promise<ShopRotationState | null> {
  try {
    const res = await fetch("/api/social/shop/state");
    if (!res.ok) return null;
    const data = (await res.json()) as { rotation?: ShopRotationState };
    return data.rotation ?? null;
  } catch {
    return null;
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardData> {
  try {
    const res = await fetch("/api/social/leaderboard");
    if (!res.ok) {
      return { mostQuestions: [], fastestFiveStars: [], highestLevel: [] };
    }
    const data = (await res.json()) as { leaderboard?: LeaderboardData };
    return (
      data.leaderboard ?? {
        mostQuestions: [],
        fastestFiveStars: [],
        highestLevel: [],
      }
    );
  } catch {
    return { mostQuestions: [], fastestFiveStars: [], highestLevel: [] };
  }
}

export async function fetchWeeklyLeagueApi(): Promise<WeeklyLeagueInfo | null> {
  try {
    const res = await fetch("/api/social/league", { headers: authHeaders() });
    if (!res.ok) return null;
    const data = (await res.json()) as { league?: WeeklyLeagueInfo };
    return data.league ?? null;
  } catch {
    return null;
  }
}

export async function searchPlayersApi(
  query = "",
): Promise<PlayerPublicProfile[]> {
  try {
    const res = await fetch(
      `/api/social/players?q=${encodeURIComponent(query)}`,
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { players?: PlayerPublicProfile[] };
    return data.players ?? [];
  } catch {
    return [];
  }
}

export async function recordRunToServer(args: {
  answeredCount: number;
  overall: number;
  finalStars: number;
  timeToFiveStarsSec: number | null;
  questionScores?: { question: string; score: number }[];
  historyEntry?: InterviewHistoryEntry;
}): Promise<RecordRunResponse | null> {
  if (!getSocialToken()) return null;
  try {
    const res = await fetch("/api/social/record-run", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as RecordRunResponse;
    if (data.state) {
      cachedSelf = data.state;
      syncSelfCosmetics(data.state);
      emit({ type: "self:update", state: data.state });
    }
    return data;
  } catch {
    return null;
  }
}

export async function fetchInterviewHistoryApi(): Promise<
  InterviewHistoryEntry[]
> {
  if (!getSocialToken()) return [];
  try {
    const res = await fetch("/api/social/history", { headers: authHeaders() });
    if (!res.ok) return [];
    const data = (await res.json()) as { history?: InterviewHistoryEntry[] };
    return Array.isArray(data.history) ? data.history : [];
  } catch {
    return [];
  }
}

export async function deleteInterviewHistoryApi(
  entryId: string,
): Promise<InterviewHistoryEntry[] | null> {
  if (!getSocialToken()) return null;
  try {
    const res = await fetch(
      `/api/social/history/${encodeURIComponent(entryId)}`,
      {
        method: "DELETE",
        headers: authHeaders(),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { history?: InterviewHistoryEntry[] };
    return Array.isArray(data.history) ? data.history : [];
  } catch {
    return null;
  }
}

export async function claimDailyQuestApi(questId: string): Promise<
  | {
      ok: true;
      state: PlayerSelfState;
      rewardXp: number;
      rewardCoins: number;
      leveledUp: boolean;
    }
  | { ok: false; error: string }
> {
  if (!getSocialToken()) {
    return { ok: false, error: "로그인 후 퀘스트 보상을 받을 수 있습니다." };
  }
  try {
    const res = await fetch("/api/social/quest/claim", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ questId }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      state?: PlayerSelfState;
      rewardXp?: number;
      rewardCoins?: number;
      leveledUp?: boolean;
      error?: string;
    };
    if (!res.ok || !data.state) {
      return { ok: false, error: data.error || "보상 수령에 실패했습니다." };
    }
    cachedSelf = data.state;
    syncSelfCosmetics(data.state);
    emit({ type: "self:update", state: data.state });
    return {
      ok: true,
      state: data.state,
      rewardXp: data.rewardXp ?? 0,
      rewardCoins: data.rewardCoins ?? 0,
      leveledUp: Boolean(data.leveledUp),
    };
  } catch {
    return { ok: false, error: "네트워크 오류가 발생했습니다." };
  }
}

export async function buyShopItemApi(
  itemId: string,
): Promise<
  | { ok: true; state: PlayerSelfState; itemName: string }
  | { ok: false; error: string }
> {
  if (!getSocialToken()) {
    return { ok: false, error: "로그인 후 상점을 이용할 수 있습니다." };
  }
  try {
    const res = await fetch("/api/social/shop/buy", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ itemId }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      state?: PlayerSelfState;
      itemName?: string;
      error?: string;
    };
    if (!res.ok || !data.state) {
      return { ok: false, error: data.error || "구매에 실패했습니다." };
    }
    cachedSelf = data.state;
    syncSelfCosmetics(data.state);
    emit({ type: "self:update", state: data.state });
    return {
      ok: true,
      state: data.state,
      itemName: data.itemName || "상품",
    };
  } catch {
    return { ok: false, error: "네트워크 오류가 발생했습니다." };
  }
}

export async function consumeBananaApi(): Promise<
  { ok: true; state: PlayerSelfState } | { ok: false; error: string }
> {
  if (!getSocialToken()) {
    return { ok: false, error: "로그인이 필요합니다." };
  }
  try {
    const res = await fetch("/api/social/banana/use", {
      method: "POST",
      headers: authHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as {
      state?: PlayerSelfState;
      error?: string;
    };
    if (!res.ok || !data.state) {
      return { ok: false, error: data.error || "사용에 실패했습니다." };
    }
    cachedSelf = data.state;
    syncSelfCosmetics(data.state);
    emit({ type: "self:update", state: data.state });
    return { ok: true, state: data.state };
  } catch {
    return { ok: false, error: "네트워크 오류가 발생했습니다." };
  }
}

export async function recordMiniGameApi(args: {
  gameId: string;
  score: number;
  maxScore: number;
}): Promise<{
  state: PlayerSelfState;
  gainedXp: number;
  coinsEarned: number;
  leveledUp: boolean;
} | null> {
  if (!getSocialToken()) return null;
  try {
    const res = await fetch("/api/social/minigame/reward", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      state: PlayerSelfState;
      gainedXp: number;
      coinsEarned: number;
      leveledUp: boolean;
    };
    if (data.state) {
      cachedSelf = data.state;
      syncSelfCosmetics(data.state);
      emit({ type: "self:update", state: data.state });
    }
    return data;
  } catch {
    return null;
  }
}

export async function recordBattleApi(args: {
  interviewerId: string;
  won: boolean;
  damageDealt: number;
}): Promise<{
  state: PlayerSelfState;
  gainedXp: number;
  coinsEarned: number;
  leveledUp: boolean;
} | null> {
  if (!getSocialToken()) return null;
  try {
    const res = await fetch("/api/social/battle/record", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      state: PlayerSelfState;
      gainedXp: number;
      coinsEarned: number;
      leveledUp: boolean;
    };
    if (data.state) {
      cachedSelf = data.state;
      syncSelfCosmetics(data.state);
      emit({ type: "self:update", state: data.state });
    }
    return data;
  } catch {
    return null;
  }
}

export async function saveCosmeticsApi(args: {
  avatarId?: string;
  bgId?: string;
  badgeId?: string;
  petId?: string;
  propId?: string;
  soundPackId?: string;
  fxId?: string;
  bio?: string;
}): Promise<
  { ok: true; state: PlayerSelfState } | { ok: false; error: string }
> {
  if (!getSocialToken()) {
    return { ok: false, error: "로그인이 필요합니다." };
  }
  try {
    const res = await fetch("/api/social/cosmetics", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(args),
    });
    const data = (await res.json().catch(() => ({}))) as {
      state?: PlayerSelfState;
      error?: string;
    };
    if (!res.ok || !data.state) {
      return { ok: false, error: data.error || "저장하지 못했습니다." };
    }
    cachedSelf = data.state;
    syncSelfCosmetics(data.state);
    emit({ type: "self:update", state: data.state });
    return { ok: true, state: data.state };
  } catch {
    return { ok: false, error: "네트워크 오류가 발생했습니다." };
  }
}

export async function sendFriendRequestApi(target: string): Promise<{
  ok: boolean;
  accepted?: boolean;
  error?: string;
  state?: PlayerSelfState;
}> {
  try {
    const res = await fetch("/api/social/friends/request", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ target }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      state?: PlayerSelfState;
      accepted?: boolean;
      error?: string;
    };
    if (!res.ok || !data.state) {
      return { ok: false, error: data.error || "친구 요청에 실패했습니다." };
    }
    cachedSelf = data.state;
    emit({ type: "self:update", state: data.state });
    return { ok: true, accepted: Boolean(data.accepted), state: data.state };
  } catch {
    return { ok: false, error: "네트워크 오류가 발생했습니다." };
  }
}

export async function respondFriendRequestApi(
  requester: string,
  accept: boolean,
): Promise<PlayerSelfState | null> {
  try {
    const res = await fetch("/api/social/friends/respond", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ requester, accept }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { state?: PlayerSelfState };
    if (data.state) {
      cachedSelf = data.state;
      emit({ type: "self:update", state: data.state });
      return data.state;
    }
    return null;
  } catch {
    return null;
  }
}

export async function removeFriendApi(
  target: string,
): Promise<PlayerSelfState | null> {
  try {
    const res = await fetch("/api/social/friends/remove", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ target }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { state?: PlayerSelfState };
    if (data.state) {
      cachedSelf = data.state;
      emit({ type: "self:update", state: data.state });
      return data.state;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchChannelMessagesApi(
  channel: string,
): Promise<ChatMessage[]> {
  try {
    const res = await fetch(
      `/api/social/messages?channel=${encodeURIComponent(channel)}`,
      { headers: authHeaders() },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { messages?: ChatMessage[] };
    return data.messages ?? [];
  } catch {
    return [];
  }
}
