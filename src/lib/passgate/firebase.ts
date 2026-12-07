import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import firebaseConfig from "../../../firebase-applet-config.json";
import {
  getPlanAmountKrw,
  isAdminEmail,
  PAYMENT_CONFIG,
  type PaymentPlanType,
} from "@/config/paymentConfig";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null | undefined;
    email?: string | null | undefined;
    emailVerified?: boolean | null | undefined;
    isAnonymous?: boolean | null | undefined;
    tenantId?: string | null | undefined;
    providerInfo?: {
      providerId?: string | null | undefined;
      email?: string | null | undefined;
    }[];
  };
}

const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(
  app,
  firebaseConfig.firestoreDatabaseId,
);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testFirestoreConnection();

export type UserFirestoreProfile = {
  uid: string;
  displayName?: string;
  credits: number;
  passExpiresAt: number;
  hasPremium: boolean;
};

export type PaymentRequestStatus = "pending" | "approved" | "rejected";

export type PaymentRequestRecord = {
  id: string;
  uid: string;
  email: string;
  planType: PaymentPlanType;
  amount: number;
  depositorName: string;
  status: PaymentRequestStatus;
  createdAtMs: number;
  approvedAtMs?: number;
  approvedBy?: string;
};

function parseTimestampMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === "object" &&
    "toMillis" in val &&
    typeof (val as { toMillis?: unknown }).toMillis === "function"
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === "number" && Number.isFinite(val)) return val;
  return 0;
}

function mapPaymentRequestDoc(
  id: string,
  data: Record<string, unknown>,
): PaymentRequestRecord {
  const planType: PaymentPlanType =
    data["planType"] === "seven_day_pass"
      ? "seven_day_pass"
      : data["planType"] === "premium"
        ? "premium"
        : "credit_pack";
  const rawStatus = data["status"];
  const status: PaymentRequestStatus =
    rawStatus === "approved" || rawStatus === "rejected"
      ? rawStatus
      : "pending";
  const approvedAtMs = parseTimestampMs(data["approvedAt"]);
  const approvedBy =
    typeof data["approvedBy"] === "string" ? data["approvedBy"] : undefined;

  return {
    id,
    uid: typeof data["uid"] === "string" ? data["uid"] : "",
    email: typeof data["email"] === "string" ? data["email"] : "",
    planType,
    amount:
      typeof data["amount"] === "number"
        ? data["amount"]
        : getPlanAmountKrw(planType),
    depositorName:
      typeof data["depositorName"] === "string" ? data["depositorName"] : "",
    status,
    createdAtMs: parseTimestampMs(data["createdAt"]),
    ...(approvedAtMs > 0 ? { approvedAtMs } : {}),
    ...(approvedBy ? { approvedBy } : {}),
  };
}

/**
 * Ensures `users/{uid}` exists on Firestore with initial `credits: 1` (free 1-time trial)
 * and isolated PII email under `users/{uid}/private/info`.
 */
export async function ensureFirestoreUserDoc(
  user: User,
): Promise<UserFirestoreProfile> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, "users", uid);

  let snapData: Record<string, unknown> | undefined;
  let exists = false;
  try {
    const snap = await getDoc(userRef);
    exists = snap.exists();
    snapData = snap.data() as Record<string, unknown> | undefined;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const safeDisplayName = (user.displayName ?? "").trim().slice(0, 80);

  if (!exists) {
    const payload: Record<string, unknown> = {
      uid,
      credits: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safeDisplayName.length > 0) {
      payload["displayName"] = safeDisplayName;
    }
    try {
      await setDoc(userRef, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  }

  const rawEmail = (user.email ?? "").trim();
  if (rawEmail.length >= 3 && rawEmail.length <= 254) {
    const privatePath = `users/${uid}/private/info`;
    const privateRef = doc(db, "users", uid, "private", "info");
    try {
      const pSnap = await getDoc(privateRef);
      if (!pSnap.exists()) {
        await setDoc(privateRef, {
          uid,
          email: rawEmail,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }

  const credits =
    snapData && typeof snapData["credits"] === "number"
      ? snapData["credits"]
      : 1;
  const passExpiresAt =
    snapData && typeof snapData["passExpiresAt"] === "number"
      ? snapData["passExpiresAt"]
      : 0;
  const hasPremium = Boolean(snapData && snapData["hasPremium"] === true);

  return {
    uid,
    ...(safeDisplayName ? { displayName: safeDisplayName } : {}),
    credits,
    passExpiresAt,
    hasPremium,
  };
}

export function subscribeUserProfileDoc(
  uid: string,
  onEntitlements: (ent: {
    credits: number;
    passExpiresAt: number;
    hasPremium: boolean;
  }) => void,
): () => void {
  const userPath = `users/${uid}`;
  const userRef = doc(db, "users", uid);
  return onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const credits = typeof data["credits"] === "number" ? data["credits"] : 1;
      const passExpiresAt =
        typeof data["passExpiresAt"] === "number" ? data["passExpiresAt"] : 0;
      const hasPremium = data["hasPremium"] === true;
      onEntitlements({ credits, passExpiresAt, hasPremium });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, userPath);
    },
  );
}

export async function createPaymentRequest(args: {
  planType: PaymentPlanType;
  depositorName: string;
}): Promise<PaymentRequestRecord> {
  if (!PAYMENT_CONFIG.isPaymentReady) {
    throw new Error(
      "결제 계좌 설정 전입니다. 설정 완료 후 이용권 충전이 가능합니다.",
    );
  }
  const cur = auth.currentUser;
  if (!cur || !cur.email) {
    throw new Error("Google 계정으로 로그인한 뒤 입금 완료 신청을 해 주세요.");
  }
  const cleanDepositor = args.depositorName.trim().slice(0, 40);
  if (!cleanDepositor) {
    throw new Error("입금자명을 입력해 주세요.");
  }

  const amount = getPlanAmountKrw(args.planType);
  const colPath = "payment_requests";
  try {
    const docRef = await addDoc(collection(db, "payment_requests"), {
      uid: cur.uid,
      email: cur.email,
      planType: args.planType,
      amount,
      depositorName: cleanDepositor,
      status: "pending",
      createdAt: serverTimestamp(),
    });
    return {
      id: docRef.id,
      uid: cur.uid,
      email: cur.email,
      planType: args.planType,
      amount,
      depositorName: cleanDepositor,
      status: "pending",
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function fetchMyPaymentRequests(
  uid: string,
): Promise<PaymentRequestRecord[]> {
  const colPath = "payment_requests";
  try {
    const q = query(
      collection(db, "payment_requests"),
      where("uid", "==", uid),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) =>
        mapPaymentRequestDoc(d.id, d.data() as Record<string, unknown>),
      )
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export function subscribeMyPaymentRequests(
  uid: string,
  onRequests: (list: PaymentRequestRecord[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, "payment_requests"),
    where("uid", "==", uid),
    limit(20),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) =>
          mapPaymentRequestDoc(d.id, d.data() as Record<string, unknown>),
        )
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onRequests(list);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function fetchAdminPaymentRequests(): Promise<
  PaymentRequestRecord[]
> {
  const cur = auth.currentUser;
  if (!cur || !cur.emailVerified || !isAdminEmail(cur.email)) {
    throw new Error("관리자 계정 권한이 필요합니다.");
  }
  const colPath = "payment_requests";
  try {
    const q = query(
      collection(db, "payment_requests"),
      orderBy("createdAt", "desc"),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapPaymentRequestDoc(d.id, d.data() as Record<string, unknown>),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function approvePaymentRequest(
  reqItem: PaymentRequestRecord,
): Promise<{
  creditsAfter: number;
  passExpiresAt: number;
  hasPremium: boolean;
}> {
  const cur = auth.currentUser;
  if (!cur || !cur.email || !cur.emailVerified || !isAdminEmail(cur.email)) {
    throw new Error("관리자 계정으로 인증된 경우에만 승인할 수 있습니다.");
  }

  const userPath = `users/${reqItem.uid}`;
  const reqPath = `payment_requests/${reqItem.id}`;
  const userRef = doc(db, "users", reqItem.uid);
  const reqRef = doc(db, "payment_requests", reqItem.id);

  let userData: Record<string, unknown> = {};
  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      throw new Error("대상 사용자 프로필 문서가 존재하지 않습니다.");
    }
    userData = userSnap.data() as Record<string, unknown>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const now = Date.now();
  const existingCredits =
    typeof userData["credits"] === "number"
      ? Math.max(0, Math.floor(userData["credits"]))
      : 1;
  const existingPassExpiresAt =
    typeof userData["passExpiresAt"] === "number"
      ? Math.max(0, Math.floor(userData["passExpiresAt"]))
      : 0;
  const existingHasPremium = userData["hasPremium"] === true;

  const creditsAfter =
    reqItem.planType === "credit_pack"
      ? existingCredits + PAYMENT_CONFIG.creditPack.credits
      : existingCredits;
  const passExpiresAt =
    reqItem.planType === "seven_day_pass"
      ? Math.max(existingPassExpiresAt, now) +
        PAYMENT_CONFIG.sevenDayPass.days * 24 * 60 * 60 * 1000
      : existingPassExpiresAt;
  const hasPremium = reqItem.planType === "premium" ? true : existingHasPremium;

  try {
    const batch = writeBatch(db);
    const sharedTs = serverTimestamp();
    batch.update(userRef, {
      credits: creditsAfter,
      passExpiresAt,
      hasPremium,
      updatedAt: sharedTs,
    });
    batch.update(reqRef, {
      status: "approved",
      approvedAt: sharedTs,
      approvedBy: cur.email,
    });
    await batch.commit();
    return { creditsAfter, passExpiresAt, hasPremium };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reqPath);
  }
}

export async function rejectPaymentRequest(requestId: string): Promise<void> {
  const cur = auth.currentUser;
  if (!cur || !cur.email || !cur.emailVerified || !isAdminEmail(cur.email)) {
    throw new Error("관리자 계정으로 인증된 경우에만 거절할 수 있습니다.");
  }
  const reqPath = `payment_requests/${requestId}`;
  try {
    await updateDoc(doc(db, "payment_requests", requestId), {
      status: "rejected",
      approvedAt: serverTimestamp(),
      approvedBy: cur.email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, reqPath);
  }
}

export async function signInWithGoogleFirebase(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureFirestoreUserDoc(cred.user);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function getCurrentFirebaseIdToken(
  forceRefresh = false,
): Promise<string | null> {
  const cur = auth.currentUser;
  if (!cur) return null;
  try {
    return await cur.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export function subscribeFirebaseAuth(
  cb: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, cb);
}
