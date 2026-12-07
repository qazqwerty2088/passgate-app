export type PaymentPlanType = "credit_pack" | "seven_day_pass" | "premium";

/**
 * 결제 계좌 및 관리자 권한 통합 설정 파일
 * ------------------------------------------------------------------
 * 나중에 정산 계좌와 관리자 구글 이메일이 준비되면 아래 값만 채우세요.
 * 1) isPaymentReady 를 true 로 변경
 * 2) bankName, accountNumber, accountHolder 입력
 * 3) adminEmail 에 본인 관리자 구글 이메일 입력
 *    (참고: Firestore 보안 규칙 firestore.rules 의 configuredAdminEmail() 도
 *     동일한 이메일로 맞춰 배포해야 /admin 승인 쓰기가 허용됩니다.)
 */
export const PAYMENT_CONFIG = {
  isPaymentReady: false,
  bankName: "",
  accountNumber: "",
  accountHolder: "",
  adminEmail: "",
  creditPack: {
    price: 825,
    credits: 3,
  },
  sevenDayPass: {
    price: 2500,
    days: 7,
    dailyLimit: 10,
  },
  premium: {
    price: 200,
  },
} as const;

export function isAdminEmail(email?: string | null): boolean {
  const configured = PAYMENT_CONFIG.adminEmail.trim().toLowerCase();
  if (!configured || !email) return false;
  return email.trim().toLowerCase() === configured;
}

export function getPlanAmountKrw(planType: PaymentPlanType): number {
  if (planType === "seven_day_pass") return PAYMENT_CONFIG.sevenDayPass.price;
  if (planType === "premium") return PAYMENT_CONFIG.premium.price;
  return PAYMENT_CONFIG.creditPack.price;
}

export function getPlanLabel(planType: PaymentPlanType): string {
  if (planType === "seven_day_pass") {
    return `7일 사용권 (${PAYMENT_CONFIG.sevenDayPass.price.toLocaleString()}원)`;
  }
  if (planType === "premium") {
    return `프리미엄 기능 (${PAYMENT_CONFIG.premium.price.toLocaleString()}원)`;
  }
  return `${PAYMENT_CONFIG.creditPack.credits}회 이용권 (${PAYMENT_CONFIG.creditPack.price.toLocaleString()}원)`;
}
