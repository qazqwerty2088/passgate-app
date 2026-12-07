import { CalendarClock, Crown, Ticket, Plus } from "lucide-react";
import { PAYMENT_CONFIG } from "@/config/paymentConfig";

type Props = {
  credits: number | null;
  passExpiresAt?: number | null;
  hasActivePass?: boolean;
  hasPremium?: boolean;
  dailyPassCount?: number | null;
  dailyPassLimit?: number | null;
  dailyPassRemaining?: number | null;
  loading?: boolean;
  onClick?: (() => void) | undefined;
};

export default function CreditStatusBadge({
  credits,
  passExpiresAt = null,
  hasActivePass = false,
  hasPremium = false,
  dailyPassCount = null,
  dailyPassLimit = null,
  dailyPassRemaining = null,
  loading = false,
  onClick,
}: Props) {
  const activePass = Boolean(
    hasActivePass || (passExpiresAt && passExpiresAt > Date.now()),
  );
  const limit = dailyPassLimit ?? PAYMENT_CONFIG.sevenDayPass.dailyLimit;
  const remainingToday =
    dailyPassRemaining ?? Math.max(0, limit - (dailyPassCount ?? 0));

  if (activePass) {
    const exhaustedToday = remainingToday <= 0;
    return (
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1.5 text-xs font-kr transition-colors whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0 ${
          exhaustedToday
            ? "border-warning-border bg-warning-soft text-warning-ink font-semibold hover:opacity-90"
            : "border-success-border bg-success-soft text-success-ink font-semibold hover:opacity-90"
        }`}
        aria-label={
          loading
            ? "7일 사용권 확인 중"
            : `7일 사용권 · 오늘 ${remainingToday}/${limit}회`
        }
        title={
          exhaustedToday
            ? `7일 사용권 일일 최대 ${limit}회를 모두 사용했습니다.`
            : `7일 사용권 활성 중 · 오늘 ${remainingToday}/${limit}회 이용 가능`
        }
      >
        <CalendarClock className="w-3.5 h-3.5 shrink-0" />
        <span className="font-mono-num">
          {loading ? (
            <>
              <span className="hidden sm:inline">7일 패스 …</span>
              <span className="sm:hidden">패스 …</span>
            </>
          ) : (
            <>
              <span className="hidden sm:inline">
                7일 패스 · 오늘 {remainingToday}/{limit}
              </span>
              <span className="sm:hidden">
                패스 {remainingToday}/{limit}
              </span>
            </>
          )}
        </span>
        {hasPremium && (
          <span
            className="inline-flex items-center gap-0.5 rounded bg-surface px-1 py-0.5 text-[10px] font-bold text-accent-ink border border-accent-border"
            title="프리미엄 기능 사용 중"
          >
            <Crown className="w-2.5 h-2.5" />
            <span className="hidden sm:inline">PRO</span>
          </span>
        )}
      </button>
    );
  }

  const isZero = credits !== null && credits <= 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1.5 text-xs font-kr transition-colors whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0 ${
        isZero
          ? "border-danger-border bg-danger-soft text-danger-ink font-semibold hover:opacity-90"
          : "border-accent-border bg-accent-soft text-accent-ink font-semibold hover:opacity-90"
      }`}
      aria-label={
        credits === null
          ? "이용권 확인"
          : loading
            ? "잔여 횟수 확인 중"
            : `잔여 횟수: ${credits}회`
      }
      title={
        credits === null
          ? "Google 로그인 시 무료 면접 1회 제공"
          : isZero
            ? "3회 이용권(825원), 7일 사용권(2,500원), 프리미엄(200원) 안내"
            : "모의면접 이용권 잔여 횟수"
      }
    >
      <Ticket className="w-3.5 h-3.5 shrink-0" />
      <span className="font-mono-num">
        {credits === null ? (
          <>
            <span className="hidden sm:inline">이용권 확인</span>
            <span className="sm:hidden">이용권</span>
          </>
        ) : loading ? (
          <>
            <span className="hidden sm:inline">잔여 횟수: …</span>
            <span className="sm:hidden">…</span>
          </>
        ) : (
          <>
            <span className="hidden sm:inline">잔여 횟수: </span>
            {credits}회
          </>
        )}
      </span>
      {hasPremium && (
        <span
          className="inline-flex items-center gap-0.5 rounded bg-surface px-1 py-0.5 text-[10px] font-bold text-accent-ink border border-accent-border"
          title="프리미엄 기능 사용 중"
        >
          <Crown className="w-2.5 h-2.5" />
          <span className="hidden sm:inline">PRO</span>
        </span>
      )}
      {isZero && <Plus className="w-3 h-3 shrink-0" />}
    </button>
  );
}
