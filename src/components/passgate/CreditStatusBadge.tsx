import { CalendarClock, Ticket, Plus } from "lucide-react";
import { PAYMENT_CONFIG } from "@/config/paymentConfig";

type Props = {
  credits: number | null;
  passExpiresAt?: number | null;
  hasActivePass?: boolean;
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
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-kr transition-colors whitespace-nowrap shrink-0 ${
          exhaustedToday
            ? "border-warning-border bg-warning-soft text-warning-ink font-semibold hover:opacity-90"
            : "border-success-border bg-success-soft text-success-ink font-semibold hover:opacity-90"
        }`}
        title={
          exhaustedToday
            ? `7일 사용권 일일 최대 ${limit}회를 모두 사용했습니다.`
            : `7일 사용권 활성 중 · 오늘 ${remainingToday}/${limit}회 이용 가능`
        }
      >
        <CalendarClock className="w-3.5 h-3.5 shrink-0" />
        <span className="font-mono-num">
          {loading
            ? "7일 패스 …"
            : `7일 패스 · 오늘 ${remainingToday}/${limit}`}
        </span>
      </button>
    );
  }

  const isZero = credits !== null && credits <= 0;
  const label =
    credits === null
      ? "이용권 확인"
      : loading
        ? "잔여 횟수: …"
        : `잔여 횟수: ${credits}회`;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-kr transition-colors whitespace-nowrap shrink-0 ${
        isZero
          ? "border-danger-border bg-danger-soft text-danger-ink font-semibold hover:opacity-90"
          : "border-accent-border bg-accent-soft text-accent-ink font-semibold hover:opacity-90"
      }`}
      title={
        credits === null
          ? "Google 로그인 시 무료 면접 1회 제공"
          : isZero
            ? "3회 이용권(825원) 또는 7일 사용권(2,500원) 충전하기"
            : "모의면접 이용권 잔여 횟수"
      }
    >
      <Ticket className="w-3.5 h-3.5 shrink-0" />
      <span className="font-mono-num">{label}</span>
      {isZero && <Plus className="w-3 h-3 shrink-0" />}
    </button>
  );
}
