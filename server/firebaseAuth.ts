import fs from "node:fs";
import path from "node:path";
import type { Request } from "express";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

export type VerifiedFirebaseUser = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  idToken: string;
};

export type FirestoreUserEntitlements = {
  credits: number | null;
  passExpiresAt: number | null;
  hasPremium: boolean | null;
};

type FirebaseAppletConfig = {
  projectId?: string;
  firestoreDatabaseId?: string;
};

function loadFirebaseConfig(): FirebaseAppletConfig {
  try {
    const cfgPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(cfgPath)) return {};
    const parsed = JSON.parse(
      fs.readFileSync(cfgPath, "utf8"),
    ) as FirebaseAppletConfig;
    if (
      !parsed.projectId ||
      parsed.projectId === "remixed-project-id" ||
      parsed.firestoreDatabaseId === "remixed-firestore-database-id"
    ) {
      return {};
    }
    return parsed;
  } catch {
    return {};
  }
}

const firebaseConfig = loadFirebaseConfig();

function getFirebaseAuthAdmin() {
  if (!firebaseConfig.projectId) return null;
  const app = getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });
  return getAuth(app);
}

export function isFirebaseAuthConfigured(): boolean {
  return Boolean(firebaseConfig.projectId);
}

export function extractBearerToken(req: Request): string | null {
  const raw = req.header("authorization")?.trim();
  if (!raw || !raw.startsWith("Bearer ")) return null;
  const token = raw.slice(7).trim();
  return token.length > 20 ? token : null;
}

export async function verifyFirebaseBearerToken(
  req: Request,
): Promise<VerifiedFirebaseUser | null> {
  const idToken = extractBearerToken(req);
  if (!idToken) return null;
  const authAdmin = getFirebaseAuthAdmin();
  if (!authAdmin) return null;

  try {
    const decoded = await authAdmin.verifyIdToken(idToken);
    if (!decoded.uid) return null;
    return {
      uid: decoded.uid,
      email: typeof decoded.email === "string" ? decoded.email : null,
      emailVerified: Boolean(decoded.email_verified),
      displayName: typeof decoded["name"] === "string" ? decoded["name"] : null,
      idToken,
    };
  } catch {
    return null;
  }
}

function parseFirestoreIntField(
  field?: { integerValue?: string; doubleValue?: number } | null,
): number | null {
  if (!field) return null;
  if (typeof field.integerValue === "string") {
    const parsed = Number.parseInt(field.integerValue, 10);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  if (
    typeof field.doubleValue === "number" &&
    Number.isFinite(field.doubleValue)
  ) {
    return Math.max(0, Math.floor(field.doubleValue));
  }
  return null;
}

/**
 * Reads /users/{uid} from Firestore REST API using the caller's verified ID token.
 * Respects firestore.rules (`allow get: if isOwner(userId)`).
 */
export async function readUserFirestoreEntitlements(
  idToken: string,
  uid: string,
): Promise<FirestoreUserEntitlements> {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
  if (!projectId || !uid || !idToken) {
    return { credits: null, passExpiresAt: null, hasPremium: null };
  }

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId,
  )}/databases/${encodeURIComponent(databaseId)}/documents/users/${encodeURIComponent(uid)}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      signal: ctrl.signal,
    });
    if (!res.ok)
      return { credits: null, passExpiresAt: null, hasPremium: null };
    const docData = (await res.json()) as {
      fields?: {
        credits?: { integerValue?: string; doubleValue?: number };
        passExpiresAt?: { integerValue?: string; doubleValue?: number };
        hasPremium?: { booleanValue?: boolean };
      };
    };
    const rawPremium = docData.fields?.hasPremium?.booleanValue;
    return {
      credits: parseFirestoreIntField(docData.fields?.credits),
      passExpiresAt: parseFirestoreIntField(docData.fields?.passExpiresAt),
      hasPremium: typeof rawPremium === "boolean" ? rawPremium : null,
    };
  } catch {
    return { credits: null, passExpiresAt: null, hasPremium: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function readUserFirestoreInitialCredits(
  idToken: string,
  uid: string,
): Promise<number | null> {
  const ent = await readUserFirestoreEntitlements(idToken, uid);
  return ent.credits;
}
