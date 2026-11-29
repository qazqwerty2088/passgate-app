/**
 * Local account & guest session storage (browser-side, no external auth server required).
 */

import {
  applyUserBackgroundTheme,
  disconnectSocialSocket,
  setSocialToken,
  socialAuthRequest,
} from "@/lib/passgate/socialClient";

export type AppUser = {
  id: string;
  username: string | null;
  isGuest: boolean;
};

type StoredAccount = {
  id: string;
  username: string;
  passwordHash: string;
};

const ACCOUNTS_KEY = "passgate_accounts_v1";
const SESSION_KEY = "passgate_session_v1";

function simpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function readAccounts(): StoredAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    /* ignore quota errors */
  }
}

export function getStoredSession(): AppUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppUser;
    return parsed && typeof parsed.id === "string" ? parsed : null;
  } catch {
    return null;
  }
}

function saveSession(user: AppUser | null) {
  if (typeof window === "undefined") return;
  try {
    if (!user) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    /* ignore */
  }
}

export function signUpLocal(
  username: string,
  password: string,
): { ok: true; user: AppUser } | { ok: false; error: string } {
  const clean = username.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(clean)) {
    return {
      ok: false,
      error: "아이디는 영문 소문자·숫자·밑줄로 3~20자여야 해요.",
    };
  }
  if (password.length < 6) {
    return { ok: false, error: "비밀번호는 6자 이상이어야 해요." };
  }
  const accounts = readAccounts();
  if (accounts.some((a) => a.username === clean)) {
    return { ok: false, error: "이미 사용 중인 아이디예요." };
  }
  const account: StoredAccount = {
    id: `u_${Date.now().toString(36)}`,
    username: clean,
    passwordHash: simpleHash(`${clean}:${password}`),
  };
  writeAccounts([...accounts, account]);
  const user: AppUser = { id: account.id, username: clean, isGuest: false };
  saveSession(user);
  return { ok: true, user };
}

export function signInLocal(
  username: string,
  password: string,
): { ok: true; user: AppUser } | { ok: false; error: string } {
  const clean = username.trim().toLowerCase();
  if (clean.length < 3 || password.length < 6) {
    return {
      ok: false,
      error: "아이디(3자 이상)와 비밀번호(6자 이상)를 입력하세요.",
    };
  }
  const accounts = readAccounts();
  const found = accounts.find((a) => a.username === clean);
  if (!found || found.passwordHash !== simpleHash(`${clean}:${password}`)) {
    return { ok: false, error: "아이디 또는 비밀번호가 올바르지 않습니다." };
  }
  const user: AppUser = {
    id: found.id,
    username: found.username,
    isGuest: false,
  };
  saveSession(user);
  return { ok: true, user };
}

export function signInGuest(): AppUser {
  const user: AppUser = { id: "guest", username: null, isGuest: true };
  saveSession(null);
  setSocialToken(null);
  applyUserBackgroundTheme("arcade_indigo");
  return user;
}

export function signOutLocal() {
  saveSession(null);
  setSocialToken(null);
  disconnectSocialSocket();
  applyUserBackgroundTheme("arcade_indigo");
}

export async function signUpAccount(
  username: string,
  password: string,
): Promise<{ ok: true; user: AppUser } | { ok: false; error: string }> {
  const clean = username.trim().toLowerCase();
  const serverRes = await socialAuthRequest({
    username: clean,
    password,
    mode: "signup",
  });
  if (!serverRes.ok) {
    return { ok: false, error: serverRes.error };
  }
  const user: AppUser = {
    id: `u_${clean}`,
    username: serverRes.state.profile.username,
    isGuest: false,
  };
  saveSession(user);
  return { ok: true, user };
}

export async function signInAccount(
  username: string,
  password: string,
): Promise<{ ok: true; user: AppUser } | { ok: false; error: string }> {
  const clean = username.trim().toLowerCase();
  const serverRes = await socialAuthRequest({
    username: clean,
    password,
    mode: "signin",
  });
  if (serverRes.ok) {
    const user: AppUser = {
      id: `u_${clean}`,
      username: serverRes.state.profile.username,
      isGuest: false,
    };
    saveSession(user);
    return { ok: true, user };
  }
  // Smooth migration if user had a legacy browser-local account before server persistence
  const localCheck = signInLocal(clean, password);
  if (localCheck.ok && localCheck.user.username) {
    await socialAuthRequest({
      username: localCheck.user.username,
      password,
      mode: "sync",
    });
    return localCheck;
  }
  return { ok: false, error: serverRes.error };
}

export async function syncSessionWithServer(user: AppUser | null) {
  if (!user || user.isGuest || !user.username) return;
  await socialAuthRequest({ username: user.username, mode: "sync" });
}
