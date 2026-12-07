import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Check,
  CheckCircle,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Ticket,
  X,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  getPlanAmountKrw,
  getPlanLabel,
  PAYMENT_CONFIG,
  type PaymentPlanType,
} from "@/config/paymentConfig";
import {
  createPaymentRequest,
  fetchMyPaymentRequests,
  subscribeMyPaymentRequests,
  type PaymentRequestRecord,
} from "@/lib/passgate/firebase";

type Props = {
  open: boolean;
  initialPlan?: PaymentPlanType;
  credits: number | null;
  passExpiresAt?: number | null;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassRemaining?: number | null;
  dailyPassLimit?: number | null;
  isGoogleSignedIn: boolean;
  firebaseUid?: string | null;
  initialRequests?: PaymentRequestRecord[];
  onGoogleSignIn: () => Promise<void>;
  onSubmittedRequest?: () => void;
  onClose: () => void;
};

function formatDateTimeKr(ms: number): string {
  if (!ms) return "";
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString("ko-KR");
  }
}

export default function PaymentModal({
  open,
  initialPlan = "credit_pack",
  credits,
  passExpiresAt = null,
  hasActivePass = false,
  hasPremium = false,
  dailyPassRemaining = null,
  dailyPassLimit = null,
  isGoogleSignedIn,
  firebaseUid = null,
  initialRequests,
  onGoogleSignIn,
  onSubmittedRequest,
  onClose,
}: Props) {
  const [selectedPlan, setSelectedPlan] =
    useState<PaymentPlanType>(initialPlan);
  const [depositorName, setDepositorName] = useState("");
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [liveStatusNotice, setLiveStatusNotice] = useState<string | null>(null);
  const [myRequests, setMyRequests] = useState<PaymentRequestRecord[]>(
    () => initialRequests ?? [],
  );
  const [loadingRequests, setLoadingRequests] = useState(false);
  const prevStatusesRef = useRef<Map<string, string>>(new Map());
  const onSubmittedRequestRef = useRef(onSubmittedRequest);
  onSubmittedRequestRef.current = onSubmittedRequest;

  const applyRequestsSnapshot = useCallback(
    (nextList: PaymentRequestRecord[]) => {
      const prevMap = prevStatusesRef.current;
      let newlyApproved = false;
      for (const req of nextList) {
        const prevStatus = prevMap.get(req.id);
        if (prevStatus === "pending" && req.status === "approved") {
          newlyApproved = true;
        }
      }
      const nextMap = new Map<string, string>();
      for (const req of nextList) {
        nextMap.set(req.id, req.status);
      }
      prevStatusesRef.current = nextMap;
      setMyRequests(nextList);

      if (newlyApproved) {
        setLiveStatusNotice(
          "입금 요청이 승인 처리되어 이용권이 반영되었습니다.",
        );
        onSubmittedRequestRef.current?.();
      }
    },
    [],
  );

  useEffect(() => {
    if (initialRequests) {
      applyRequestsSnapshot(initialRequests);
    }
  }, [initialRequests, applyRequestsSnapshot]);

  const loadMyRequests = useCallback(async () => {
    if (!firebaseUid) {
      setMyRequests(initialRequests ?? []);
      return;
    }
    setLoadingRequests(true);
    try {
      const list = await fetchMyPaymentRequests(firebaseUid);
      applyRequestsSnapshot(
        list.length === 0 && initialRequests && initialRequests.length > 0
          ? initialRequests
          : list,
      );
    } catch {
      // ignore if user has no requests or offline
    } finally {
      setLoadingRequests(false);
    }
  }, [firebaseUid, initialRequests, applyRequestsSnapshot]);

  useEffect(() => {
    if (!open) return;
    setSelectedPlan(initialPlan);
    setError(null);
    setDoneMsg(null);
    setLiveStatusNotice(null);
    setCopiedAccount(false);

    let unsubscribe: (() => void) | undefined;
    if (isGoogleSignedIn && firebaseUid && !initialRequests) {
      setLoadingRequests(true);
      try {
        unsubscribe = subscribeMyPaymentRequests(
          firebaseUid,
          (list) => {
            applyRequestsSnapshot(list);
            setLoadingRequests(false);
          },
          () => {
            setLoadingRequests(false);
          },
        );
      } catch {
        void loadMyRequests();
      }
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      unsubscribe?.();
      window.removeEventListener("keydown", onKey);
    };
  }, [
    open,
    initialPlan,
    isGoogleSignedIn,
    firebaseUid,
    initialRequests,
    submitting,
    onClose,
    loadMyRequests,
    applyRequestsSnapshot,
  ]);

  const statusCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const req of myRequests) {
      if (req.status === "approved") approved += 1;
      else if (req.status === "rejected") rejected += 1;
      else pending += 1;
    }
    return { pending, approved, rejected };
  }, [myRequests]);

  if (!open) return null;

  const activePass = Boolean(
    hasActivePass || (passExpiresAt && passExpiresAt > Date.now()),
  );
  const limit = dailyPassLimit ?? PAYMENT_CONFIG.sevenDayPass.dailyLimit;
  const remainingToday = dailyPassRemaining ?? limit;
  const selectedAmount = getPlanAmountKrw(selectedPlan);

  const handleCopyAccount = async () => {
    if (!PAYMENT_CONFIG.accountNumber) return;
    try {
      await navigator.clipboard.writeText(PAYMENT_CONFIG.accountNumber);
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      /* ignore clipboard denial */
    }
  };

  const handleSubmitDepositRequest = async () => {
    setError(null);
    setDoneMsg(null);
    setSubmitting(true);
    try {
      const created = await createPaymentRequest({
        planType: selectedPlan,
        depositorName,
      });
      setMyRequests((prev) => [created, ...prev]);
      setDepositorName("");
      setDoneMsg(
        `${getPlanLabel(selectedPlan)} 입금 완료 신청이 접수되었습니다. 관리자 승인 후 이용권이 자동 반영됩니다.`,
      );
      onSubmittedRequest?.();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "입금 완료 신청 중 오류가 발생했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onGoogleSignIn();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Google 로그인 중 오류가 발생했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay backdrop-blur-[2px] px-3 sm:px-4 py-4 sm:py-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="이용권 결제 안내"
    >
      <div className="pg-card w-full max-w-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-xl animate-pg-fade-up my-auto">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-accent-soft border border-accent-border flex items-center justify-center shrink-0">
              <Ticket className="w-4 h-4 text-accent-ink" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-ink">
                {isGoogleSignedIn
                  ? "면접 이용권 · 프리미엄 선택 안내"
                  : "Google 로그인 및 무료 이용권 받기"}
              </h2>
              <p className="font-kr text-xs text-ink-subtle mt-0.5 flex flex-wrap items-center gap-1.5">
                <span>
                  {!isGoogleSignedIn
                    ? "최초 가입 시 무료 면접 1회가 자동 지급됩니다."
                    : activePass
                      ? `7일 사용권 이용 중 · 오늘 ${remainingToday}/${limit}회 남음${
                          passExpiresAt
                            ? ` (${formatDateTimeKr(passExpiresAt)} 만료)`
                            : ""
                        }`
                      : `현재 잔여 횟수: ${credits ?? 0}회`}
                </span>
                {isGoogleSignedIn && hasPremium && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-accent-soft border border-accent-border px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink">
                    <Crown className="w-3 h-3" />
                    프리미엄 보유
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="pg-btn p-2 min-w-[38px] min-h-[38px] text-ink-subtle hover:text-ink"
            aria-label="결제 모달 닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isGoogleSignedIn ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-surface-muted p-4 space-y-1.5 font-kr text-xs text-ink-secondary leading-relaxed">
              <p className="font-bold text-ink">
                AI 심층 모의면접은 계정별 이용권으로 운영됩니다
              </p>
              <p>
                Google 계정으로 로그인하면 즉시 <strong>무료 1회</strong>{" "}
                이용권이 생성되며, 이후 3회 이용권(825원), 7일
                사용권(2,500원·무제한 모드 포함), 프리미엄 기능(200원)으로
                확장할 수 있습니다.
              </p>
            </div>

            {error && (
              <div className="rounded-lg border border-danger-border bg-danger-soft text-danger-ink px-3.5 py-2.5 text-xs font-kr flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleLogin()}
              className="pg-btn-primary w-full py-3 min-h-[44px] text-sm font-kr"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Google 계정으로 시작하기 (무료 1회 제공)
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {activePass && remainingToday <= 0 && (
              <div className="rounded-lg border border-warning-border bg-warning-soft text-warning-ink px-3.5 py-2.5 text-xs font-kr flex items-start gap-2">
                <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  오늘 7일 사용권 일일 최대 이용 횟수({limit}회)를 모두
                  사용했습니다. 자정(KST) 이후 다시 이용할 수 있습니다.
                </span>
              </div>
            )}

            {/* Three-plan selector */}
            <div className="space-y-2">
              <p className="font-kr text-xs font-semibold text-ink-secondary">
                상품 선택
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedPlan("credit_pack")}
                  className={`rounded-xl border p-3.5 sm:p-4 text-left transition-colors space-y-1.5 min-h-[44px] ${
                    selectedPlan === "credit_pack"
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-kr text-xs font-semibold text-accent-ink">
                      <Ticket className="w-3.5 h-3.5" />
                      충전형
                    </span>
                    <span className="font-mono-num text-sm font-bold text-ink">
                      {PAYMENT_CONFIG.creditPack.price.toLocaleString()}원
                    </span>
                  </div>
                  <p className="font-kr text-sm font-bold text-ink">
                    {PAYMENT_CONFIG.creditPack.credits}회 이용권
                  </p>
                  <p className="font-kr text-[11px] text-ink-muted leading-relaxed">
                    승인 시 잔여 횟수 +{PAYMENT_CONFIG.creditPack.credits}회
                    적립 (유효기간 제한 없음)
                  </p>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedPlan("seven_day_pass")}
                  className={`rounded-xl border p-3.5 sm:p-4 text-left transition-colors space-y-1.5 min-h-[44px] ${
                    selectedPlan === "seven_day_pass"
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-kr text-xs font-semibold text-accent-ink">
                      <CalendarClock className="w-3.5 h-3.5" />
                      기간제 패스
                    </span>
                    <span className="font-mono-num text-sm font-bold text-ink">
                      {PAYMENT_CONFIG.sevenDayPass.price.toLocaleString()}원
                    </span>
                  </div>
                  <p className="font-kr text-sm font-bold text-ink">
                    {PAYMENT_CONFIG.sevenDayPass.days}일 사용권
                  </p>
                  <p className="font-kr text-[11px] text-ink-muted leading-relaxed">
                    자유 심층(무제한) 모드 해금 · 하루 최대{" "}
                    {PAYMENT_CONFIG.sevenDayPass.dailyLimit}회 이용
                  </p>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedPlan("premium")}
                  className={`rounded-xl border p-3.5 sm:p-4 text-left transition-colors space-y-1.5 min-h-[44px] ${
                    selectedPlan === "premium"
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-kr text-xs font-semibold text-accent-ink">
                      <Crown className="w-3.5 h-3.5" />
                      기능 업그레이드
                    </span>
                    <span className="font-mono-num text-sm font-bold text-ink">
                      {PAYMENT_CONFIG.premium.price.toLocaleString()}원
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-kr text-sm font-bold text-ink">
                      프리미엄 기능
                    </p>
                    {hasPremium && (
                      <span className="rounded bg-success-soft border border-success-border px-1.5 py-0.5 text-[10px] font-kr font-semibold text-success-ink">
                        보유 중
                      </span>
                    )}
                  </div>
                  <p className="font-kr text-[11px] text-ink-muted leading-relaxed">
                    압박·입학사정관 면접관, 시간 제한 면접 시간 선택(미가입 시
                    최대 5분), AI 학교 재학습, 영역별 성장 분석, 재답변 즉시
                    진단 영구 해금
                  </p>
                </button>
              </div>
            </div>

            {!PAYMENT_CONFIG.isPaymentReady ? (
              <div className="rounded-xl border border-warning-border bg-warning-soft p-4 space-y-2">
                <div className="flex items-start gap-2.5 text-warning-ink">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1 font-kr text-xs leading-relaxed">
                    <p className="font-bold text-ink">
                      결제 계좌 설정 전입니다. 설정 완료 후 이용권 충전이
                      가능합니다.
                    </p>
                    <p className="text-ink-muted">
                      선택 상품: {getPlanLabel(selectedPlan)} · 입금 계좌가
                      등록되면 이 화면에서 바로 계좌번호 확인 및 입금 완료
                      신청을 진행할 수 있습니다.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-surface-muted p-4 space-y-2.5 text-xs font-kr">
                  <div className="flex items-center gap-1.5 font-semibold text-ink">
                    <Building2 className="w-4 h-4 text-accent-ink" />
                    <span>무통장 입금 계좌 안내</span>
                  </div>

                  <dl className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-ink-subtle">은행명</dt>
                      <dd className="font-semibold text-ink">
                        {PAYMENT_CONFIG.bankName || "—"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-ink-subtle">계좌번호</dt>
                      <dd className="flex items-center gap-2">
                        <span className="font-mono-num font-bold text-ink">
                          {PAYMENT_CONFIG.accountNumber || "—"}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyAccount()}
                          className="pg-btn px-2 py-1 text-[11px]"
                        >
                          {copiedAccount ? (
                            <>
                              <Check className="w-3 h-3 text-success" />
                              복사됨
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              복사
                            </>
                          )}
                        </button>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-ink-subtle">예금주</dt>
                      <dd className="font-semibold text-ink">
                        {PAYMENT_CONFIG.accountHolder || "—"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border">
                      <dt className="text-ink-subtle">입금액</dt>
                      <dd className="font-mono-num text-sm font-bold text-accent-ink">
                        {selectedAmount.toLocaleString()}원
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="payment-depositor-input"
                    className="font-kr text-xs font-semibold text-ink-secondary"
                  >
                    입금자명
                  </label>
                  <input
                    id="payment-depositor-input"
                    type="text"
                    maxLength={40}
                    value={depositorName}
                    onChange={(e) => setDepositorName(e.target.value)}
                    placeholder="실제 송금하신 입금자 성함을 입력하세요"
                    className="pg-input w-full px-3.5 py-2.5 text-base sm:text-sm font-kr"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-danger-border bg-danger-soft text-danger-ink px-3.5 py-2.5 text-xs font-kr flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {doneMsg && (
                  <div className="rounded-lg border border-success-border bg-success-soft text-success-ink px-3.5 py-2.5 text-xs font-kr flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-success" />
                    <span>{doneMsg}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting || depositorName.trim().length === 0}
                  onClick={() => void handleSubmitDepositRequest()}
                  className="pg-btn-primary w-full py-3 min-h-[44px] text-sm font-kr disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      신청 접수 중…
                    </>
                  ) : (
                    `${selectedAmount.toLocaleString()}원 입금 완료 신청`
                  )}
                </button>
              </div>
            )}

            {/* User's recent payment requests */}
            {(loadingRequests || myRequests.length > 0) && (
              <div className="border-t border-border pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-kr text-xs font-semibold text-ink-secondary">
                      내 입금 확인 요청 내역
                    </p>
                    {statusCounts.pending > 0 && (
                      <Badge
                        variant="outline"
                        className="gap-1.5 px-2.5 py-0.5 text-[11px] font-kr font-semibold border-warning-border bg-warning-soft text-warning-ink"
                      >
                        <Clock
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>대기 {statusCounts.pending}건</span>
                      </Badge>
                    )}
                    {statusCounts.approved > 0 && (
                      <Badge
                        variant="outline"
                        className="gap-1.5 px-2.5 py-0.5 text-[11px] font-kr font-semibold border-success-border bg-success-soft text-success-ink"
                      >
                        <CheckCircle
                          className="w-3.5 h-3.5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        <span>완료 {statusCounts.approved}건</span>
                      </Badge>
                    )}
                    {statusCounts.rejected > 0 && (
                      <Badge
                        variant="outline"
                        className="gap-1.5 px-2.5 py-0.5 text-[11px] font-kr font-semibold border-danger-border bg-danger-soft text-danger-ink"
                      >
                        <XCircle
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>반려 {statusCounts.rejected}건</span>
                      </Badge>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={loadingRequests}
                    onClick={() => void loadMyRequests()}
                    className="inline-flex items-center gap-1 font-kr text-[11px] text-ink-subtle hover:text-ink transition-colors disabled:opacity-50"
                    aria-label="입금 확인 내역 새로고침"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${loadingRequests ? "animate-spin" : ""}`}
                    />
                    새로고침
                  </button>
                </div>

                {liveStatusNotice && (
                  <div className="rounded-lg border border-success-border bg-success-soft text-success-ink px-3 py-2 text-xs font-kr flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-success" />
                    <span>{liveStatusNotice}</span>
                  </div>
                )}

                {loadingRequests && myRequests.length === 0 ? (
                  <p className="font-kr text-xs text-ink-subtle">
                    내역 불러오는 중…
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto scrollbar-thin">
                    {myRequests.slice(0, 5).map((req) => {
                      const isApproved = req.status === "approved";
                      const isRejected = req.status === "rejected";
                      const rowTone = isApproved
                        ? "border-success-border/70 bg-success-soft/25"
                        : isRejected
                          ? "border-danger-border/70 bg-danger-soft/20"
                          : "border-warning-border/70 bg-warning-soft/25";
                      const requestTime = formatDateTimeKr(req.createdAtMs);
                      const processedTime = req.approvedAtMs
                        ? formatDateTimeKr(req.approvedAtMs)
                        : "";

                      return (
                        <div
                          key={req.id}
                          className={`flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-xs font-kr transition-colors ${rowTone}`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-semibold text-ink truncate">
                                {getPlanLabel(req.planType)}
                              </span>
                              <span className="text-ink-subtle truncate">
                                · {req.depositorName}
                              </span>
                            </div>
                            {(requestTime || processedTime) && (
                              <p className="font-mono-num text-[11px] text-ink-subtle">
                                {requestTime ? `신청: ${requestTime}` : ""}
                                {requestTime && processedTime ? " · " : ""}
                                {processedTime
                                  ? `${isRejected ? "반려" : "처리 완료"}: ${processedTime}`
                                  : ""}
                              </p>
                            )}
                          </div>

                          {isApproved ? (
                            <Badge
                              variant="outline"
                              className="shrink-0 gap-1.5 px-2.5 py-0.5 font-kr font-semibold border-success-border bg-success-soft text-success-ink"
                            >
                              <CheckCircle
                                className="w-3.5 h-3.5 shrink-0 text-success"
                                aria-hidden="true"
                              />
                              <span>처리 완료</span>
                            </Badge>
                          ) : isRejected ? (
                            <Badge
                              variant="outline"
                              className="shrink-0 gap-1.5 px-2.5 py-0.5 font-kr font-semibold border-danger-border bg-danger-soft text-danger-ink"
                            >
                              <XCircle
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>반려됨</span>
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="shrink-0 gap-1.5 px-2.5 py-0.5 font-kr font-semibold border-warning-border bg-warning-soft text-warning-ink"
                            >
                              <Clock
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>승인 대기 중</span>
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <p className="font-kr text-[11px] text-ink-subtle text-center">
              관리자 승인 시 Firestore와 서버 검증이 동시에 반영되어
              브라우저에서 임의로 변경할 수 없습니다.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
