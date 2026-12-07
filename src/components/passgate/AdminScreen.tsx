import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  getPlanLabel,
  isAdminEmail,
  PAYMENT_CONFIG,
} from "@/config/paymentConfig";
import {
  approvePaymentRequest,
  fetchAdminPaymentRequests,
  rejectPaymentRequest,
  type PaymentRequestRecord,
  type PaymentRequestStatus,
} from "@/lib/passgate/firebase";
import { syncAdminApprovalApi } from "@/lib/passgate/ai";
import PassgateLogo from "@/components/passgate/PassgateLogo";
import ThemeToggleButton from "@/components/passgate/ThemeToggleButton";

type Props = {
  isGoogleSignedIn: boolean;
  firebaseEmail: string | null;
  emailVerified: boolean;
  onGoogleSignIn: () => Promise<void>;
  onBackHome: () => void;
  onEntitlementsUpdated?: () => void;
};

type FilterTab = "pending" | "all" | PaymentRequestStatus;

function formatDateTimeKr(ms: number): string {
  if (!ms) return "방금 전";
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString("ko-KR");
  }
}

export default function AdminScreen({
  isGoogleSignedIn,
  firebaseEmail,
  emailVerified,
  onGoogleSignIn,
  onBackHome,
  onEntitlementsUpdated,
}: Props) {
  const [requests, setRequests] = useState<PaymentRequestRecord[]>([]);
  const [filter, setFilter] = useState<FilterTab>("pending");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const adminEmailConfigured = PAYMENT_CONFIG.adminEmail.trim().length > 0;
  const authorized =
    isGoogleSignedIn && emailVerified && isAdminEmail(firebaseEmail);

  const loadRequests = useCallback(async () => {
    if (!authorized) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminPaymentRequests();
      setRequests(list);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "입금 요청 목록을 불러오지 못했습니다. firestore.rules의 configuredAdminEmail()도 동일하게 설정했는지 확인해 주세요.",
      );
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => {
    if (authorized) {
      void loadRequests();
    }
  }, [authorized, loadRequests]);

  const filteredRequests = useMemo(() => {
    if (filter === "all") return requests;
    return requests.filter((r) => r.status === filter);
  }, [requests, filter]);

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === "pending").length,
    [requests],
  );

  const handleApprove = async (item: PaymentRequestRecord) => {
    if (busyId) return;
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      const { creditsAfter, passExpiresAt, hasPremium } =
        await approvePaymentRequest(item);
      await syncAdminApprovalApi({
        targetUid: item.uid,
        planType: item.planType,
        creditsAfter,
        passExpiresAt,
        hasPremium,
      });
      setNotice(
        `${item.depositorName} (${item.email}) 님의 ${getPlanLabel(
          item.planType,
        )} 요청을 승인했습니다.`,
      );
      await loadRequests();
      onEntitlementsUpdated?.();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "승인 처리 중 오류가 발생했습니다.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (item: PaymentRequestRecord) => {
    if (busyId) return;
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await rejectPaymentRequest(item.id);
      setNotice(`${item.depositorName} 님의 요청을 반려 처리했습니다.`);
      await loadRequests();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "반려 처리 중 오류가 발생했습니다.",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <header className="border-b border-border bg-header backdrop-blur sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-kr font-medium text-ink-muted hover:text-ink whitespace-nowrap min-h-[38px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              홈으로
            </button>
            <span className="text-border-strong">|</span>
            <PassgateLogo size={24} />
            <span className="font-kr text-xs font-semibold text-accent-ink hidden sm:inline truncate">
              관리자 결제 승인 (/admin)
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton compact />
            {authorized && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadRequests()}
                className="pg-btn px-2.5 sm:px-3 py-1.5 min-h-[38px] text-xs font-kr"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">새로고침</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5 sm:space-y-6">
        {!isGoogleSignedIn ? (
          <section className="pg-card p-6 sm:p-8 max-w-lg mx-auto space-y-4 text-center">
            <ShieldAlert className="w-8 h-8 text-warning-ink mx-auto" />
            <h1 className="font-display text-xl font-bold text-ink">
              관리자 Google 계정 로그인 필요
            </h1>
            <p className="font-kr text-xs text-ink-muted leading-relaxed">
              /admin 승인 콘솔은 설정 파일에 지정된 관리자 Google 계정으로
              로그인해야 열람 및 승인이 가능합니다.
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void onGoogleSignIn()}
                className="pg-btn-primary px-5 py-2.5 text-xs font-kr"
              >
                <ShieldCheck className="w-4 h-4" />
                Google 계정으로 로그인
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="pg-btn px-4 py-2.5 text-xs font-kr"
              >
                홈으로 돌아가기
              </button>
            </div>
          </section>
        ) : !adminEmailConfigured ? (
          <section className="pg-card p-6 sm:p-8 max-w-xl mx-auto space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-warning-ink shrink-0 mt-0.5" />
              <div className="space-y-2 font-kr">
                <h1 className="font-display text-lg font-bold text-ink">
                  관리자 이메일 설정이 비어 있습니다
                </h1>
                <p className="text-xs text-ink-muted leading-relaxed">
                  현재 <code>src/config/paymentConfig.ts</code>의{" "}
                  <code>adminEmail</code>이 비어 있어 관리자 접근이 잠겨
                  있습니다. 추후 정산 계좌와 함께 관리자 Google 이메일을{" "}
                  <code>paymentConfig.ts</code> 및 <code>firestore.rules</code>
                  의 <code>configuredAdminEmail()</code>에 입력해 주세요.
                </p>
              </div>
            </div>
            <div>
              <button
                type="button"
                onClick={onBackHome}
                className="pg-btn px-4 py-2 text-xs font-kr"
              >
                홈으로 돌아가기
              </button>
            </div>
          </section>
        ) : !authorized ? (
          <section className="pg-card p-6 sm:p-8 max-w-lg mx-auto space-y-4 text-center">
            <ShieldAlert className="w-8 h-8 text-danger-ink mx-auto" />
            <h1 className="font-display text-xl font-bold text-ink">
              관리자 접근 권한이 없습니다
            </h1>
            <p className="font-kr text-xs text-ink-muted leading-relaxed">
              현재 로그인된 계정(
              <span className="font-mono-num text-ink">
                {firebaseEmail ?? "알 수 없음"}
              </span>
              )은 <code>adminEmail</code>과 일치하지 않습니다.
            </p>
            <button
              type="button"
              onClick={onBackHome}
              className="pg-btn px-5 py-2.5 text-xs font-kr mx-auto"
            >
              홈으로 돌아가기
            </button>
          </section>
        ) : (
          <>
            <section className="pg-card p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-bold text-ink">
                    입금 완료 신청 및 이용권 승인 콘솔
                  </h1>
                  <p className="font-kr text-xs text-ink-muted mt-0.5">
                    승인 시 3회 이용권은 +3회 적립, 7일 사용권은 승인 시점부터
                    7일간 이용 가능하며, 프리미엄 기능(200원)은 즉시 영구
                    해금됩니다.
                  </p>
                </div>
                <div className="text-xs font-kr text-ink-subtle text-left sm:text-right">
                  <p>
                    결제 활성화:{" "}
                    <strong
                      className={
                        PAYMENT_CONFIG.isPaymentReady
                          ? "text-success"
                          : "text-warning-ink"
                      }
                    >
                      {PAYMENT_CONFIG.isPaymentReady
                        ? "활성(true)"
                        : "대기(false)"}
                    </strong>
                  </p>
                  <p className="font-mono-num">관리자: {firebaseEmail}</p>
                </div>
              </div>
            </section>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto scrollbar-none max-w-full">
                {(
                  [
                    { id: "pending", label: `대기 중 (${pendingCount})` },
                    { id: "all", label: `전체 (${requests.length})` },
                    { id: "approved", label: "승인 완료" },
                    { id: "rejected", label: "반려됨" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap ${
                      filter === tab.id
                        ? "bg-surface text-ink shadow-sm font-semibold"
                        : "text-ink-subtle hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-danger-border bg-danger-soft text-danger-ink px-4 py-3 text-xs font-kr flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="rounded-lg border border-success-border bg-success-soft text-success-ink px-4 py-3 text-xs font-kr flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-success" />
                <span>{notice}</span>
              </div>
            )}

            {loading && requests.length === 0 ? (
              <div className="pg-card p-10 text-center space-y-2">
                <Loader2 className="w-6 h-6 animate-spin text-accent-ink mx-auto" />
                <p className="font-kr text-xs text-ink-muted">
                  결제 요청 목록을 불러오는 중입니다…
                </p>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="pg-card p-10 text-center font-kr text-sm text-ink-muted">
                해당 조건의 입금 완료 신청 내역이 없습니다.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border bg-surface overflow-hidden">
                {filteredRequests.map((item) => {
                  const isBusy = busyId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-kr">
                          <span className="font-bold text-ink">
                            {item.depositorName}
                          </span>
                          <span className="text-accent-ink font-semibold">
                            {getPlanLabel(item.planType)}
                          </span>
                          <span
                            className={`font-semibold ${
                              item.status === "approved"
                                ? "text-success"
                                : item.status === "rejected"
                                  ? "text-danger-ink"
                                  : "text-warning-ink"
                            }`}
                          >
                            {item.status === "approved"
                              ? "· 승인 완료"
                              : item.status === "rejected"
                                ? "· 반려됨"
                                : "· 승인 대기"}
                          </span>
                        </div>
                        <p className="font-mono-num text-xs text-ink-muted truncate">
                          {item.email} · UID: {item.uid}
                        </p>
                        <p className="font-kr text-[11px] text-ink-subtle">
                          신청 시각: {formatDateTimeKr(item.createdAtMs)}
                          {item.approvedAtMs
                            ? ` · 처리 시각: ${formatDateTimeKr(
                                item.approvedAtMs,
                              )}`
                            : ""}
                        </p>
                      </div>

                      {item.status === "pending" && (
                        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => void handleApprove(item)}
                            className="pg-btn-primary flex-1 sm:flex-initial px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-kr"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            승인
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => void handleReject(item)}
                            className="pg-btn flex-1 sm:flex-initial px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-kr text-danger-ink hover:border-danger-border"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            반려
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
