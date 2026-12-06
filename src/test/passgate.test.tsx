import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  findKnownSchool,
  searchSchoolDirectory,
} from "@/lib/passgate/schoolKnowledge";
import {
  createDefaultGradeRows,
  formatTermCode,
  getFilledGradeRows,
  gradeToNumericScore,
  parseTermParts,
  TERM_CODES,
} from "@/lib/passgate/academicRecords";
import AcademicAchievementPanel from "@/components/passgate/AcademicAchievementPanel";
import LobbyScreen from "@/components/passgate/LobbyScreen";
import LoginScreen from "@/components/passgate/LoginScreen";
import PaymentModal from "@/components/passgate/PaymentModal";
import ScrollTutorialDock from "@/components/passgate/ScrollTutorialDock";
import AdminScreen from "@/components/passgate/AdminScreen";
import { PAYMENT_CONFIG } from "@/config/paymentConfig";
import {
  applyAdminApprovalSync,
  checkHasCredits,
  consumeCreditForInterviewStart,
  ensureCreditAccount,
  getCreditSummary,
  getKstDateString,
  isValidInterviewSession,
  purchaseCreditPackage,
} from "../../server/credits";

describe("School search fixes ('전남외고' and aliases)", () => {
  it("finds 전남외국어고등학교 when searching for '전남외고'", () => {
    const exact = findKnownSchool("전남외고");
    expect(exact).not.toBeNull();
    expect(exact?.canonical).toBe("전남외국어고등학교");

    const results = searchSchoolDirectory("전남외고", "high");
    expect(results.some((s) => s.canonical === "전남외국어고등학교")).toBe(
      true,
    );
  });

  it("finds universities and high schools across regions by abbreviations", () => {
    const univResults = searchSchoolDirectory("서울대", "univ");
    expect(univResults.some((s) => s.canonical === "서울대학교")).toBe(true);
  });
});

describe("Academic achievement term & score parsing", () => {
  it("parses and formats gradeYear and semester reliably", () => {
    expect(parseTermParts("2학년 1학기")).toEqual({
      year: "2",
      semester: "1",
      termCode: "2-1",
    });
    expect(parseTermParts("1-2")).toEqual({
      year: "1",
      semester: "2",
      termCode: "1-2",
    });
    expect(formatTermCode("3", "1")).toBe("3-1");
  });

  it("normalizes Korean 9-tier grades and middle-school A~E grades", () => {
    expect(gradeToNumericScore("1등급", "univ")).toBe(9);
    expect(gradeToNumericScore("3등급", "univ")).toBe(7);
    expect(gradeToNumericScore("A", "high")).toBe(5);
    expect(gradeToNumericScore("B", "high")).toBe(4);
  });
});

describe("Server credit deduction and 825 KRW / 3-pack purchase", () => {
  it("initializes with 1 free credit, deducts 1 on start, blocks at 0, and adds 3 on purchase", () => {
    const testUid = `vitest_uid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const creditsFile = path.resolve(process.cwd(), "data/credits.json");
    const existedBefore = fs.existsSync(creditsFile);
    const snapshotBefore = existedBefore
      ? fs.readFileSync(creditsFile, "utf8")
      : null;

    try {
      const account = ensureCreditAccount(testUid, 1);
      expect(account.credits).toBe(1);
      expect(checkHasCredits(testUid, 1).ok).toBe(true);

      const start1 = consumeCreditForInterviewStart(testUid, true);
      expect(start1.ok).toBe(true);
      expect(start1.creditsRemaining).toBe(0);
      expect(start1.interviewSessionId).toBeTruthy();
      expect(isValidInterviewSession(testUid, start1.interviewSessionId)).toBe(
        true,
      );

      expect(checkHasCredits(testUid, 1).ok).toBe(false);
      const start2 = consumeCreditForInterviewStart(testUid, true);
      expect(start2.ok).toBe(false);
      expect(start2.creditsRemaining).toBe(0);

      const orderRes = purchaseCreditPackage({
        uid: testUid,
        packageId: "credit_pack",
        paymentMethod: "카드결제",
      });
      expect(orderRes.ok).toBe(true);
      if (orderRes.ok) {
        expect(orderRes.credits).toBe(3);
        expect(orderRes.order.amountKrw).toBe(825);
        expect(orderRes.order.creditsAdded).toBe(3);
      }
      expect(checkHasCredits(testUid, 1).ok).toBe(true);
    } finally {
      if (snapshotBefore !== null) {
        fs.writeFileSync(creditsFile, snapshotBefore, "utf8");
      } else if (fs.existsSync(creditsFile)) {
        fs.unlinkSync(creditsFile);
      }
    }
  });
});

describe("7-day pass, daily 10-interview limit, and admin approval sync", () => {
  it("grants +3 credits or 7-day pass via applyAdminApprovalSync, skips credit deduction during active pass, and enforces 10/day KST limit", () => {
    const testUid = `vitest_pass_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const creditsFile = path.resolve(process.cwd(), "data/credits.json");
    const existedBefore = fs.existsSync(creditsFile);
    const snapshotBefore = existedBefore
      ? fs.readFileSync(creditsFile, "utf8")
      : null;

    try {
      const baseTime = new Date("2026-06-01T01:00:00Z").getTime(); // 10:00 KST
      ensureCreditAccount(testUid, 1);

      // Spend initial 1 free credit -> 0 credits
      const firstRun = consumeCreditForInterviewStart(testUid, true, baseTime);
      expect(firstRun.ok).toBe(true);
      expect(firstRun.creditsRemaining).toBe(0);
      expect(checkHasCredits(testUid, 1, baseTime).ok).toBe(false);

      // Admin approves 7-day pass
      const passSync = applyAdminApprovalSync({
        targetUid: testUid,
        planType: "seven_day_pass",
        now: baseTime,
      });
      expect(passSync.ok).toBe(true);
      expect(passSync.passExpiresAt).toBe(baseTime + 7 * 24 * 60 * 60 * 1000);

      // User can now start 10 interviews in the same KST day even with credits === 0
      for (let i = 1; i <= PAYMENT_CONFIG.sevenDayPass.dailyLimit; i += 1) {
        const res = consumeCreditForInterviewStart(
          testUid,
          true,
          baseTime + i * 1000,
        );
        expect(res.ok).toBe(true);
        expect(res.usedPass).toBe(true);
        expect(res.creditsRemaining).toBe(0);
        expect(res.dailyPassCount).toBe(i);
        expect(res.dailyPassRemaining).toBe(
          PAYMENT_CONFIG.sevenDayPass.dailyLimit - i,
        );
      }

      // 11th attempt same KST day is blocked with DAILY_PASS_LIMIT_REACHED
      const blockedCheck = checkHasCredits(testUid, 1, baseTime + 20000);
      expect(blockedCheck.ok).toBe(false);
      expect(blockedCheck.reason).toBe("DAILY_PASS_LIMIT_REACHED");
      const blockedConsume = consumeCreditForInterviewStart(
        testUid,
        true,
        baseTime + 20000,
      );
      expect(blockedConsume.ok).toBe(false);
      expect(blockedConsume.reason).toBe("DAILY_PASS_LIMIT_REACHED");

      // Next KST day resets dailyPassCount while pass is still active
      const nextDayTime = baseTime + 24 * 60 * 60 * 1000;
      expect(getKstDateString(nextDayTime)).not.toBe(
        getKstDateString(baseTime),
      );
      const nextSummary = getCreditSummary(testUid, null, nextDayTime);
      expect(nextSummary.hasActivePass).toBe(true);
      expect(nextSummary.dailyPassCount).toBe(0);
      expect(nextSummary.dailyPassRemaining).toBe(
        PAYMENT_CONFIG.sevenDayPass.dailyLimit,
      );
      expect(checkHasCredits(testUid, 1, nextDayTime).ok).toBe(true);

      // Admin approves 3-use credit pack
      const packSync = applyAdminApprovalSync({
        targetUid: testUid,
        planType: "credit_pack",
        creditsAfter: 3,
        now: nextDayTime,
      });
      expect(packSync.credits).toBe(3);
    } finally {
      if (snapshotBefore !== null) {
        fs.writeFileSync(creditsFile, snapshotBefore, "utf8");
      } else if (fs.existsSync(creditsFile)) {
        fs.unlinkSync(creditsFile);
      }
    }
  });
});

describe("PaymentConfig, PaymentModal, and AdminScreen UI", () => {
  it("renders 3-use pack & 7-day pass options and shows not-ready notice when isPaymentReady is false", () => {
    expect(PAYMENT_CONFIG.isPaymentReady).toBe(false);
    expect(PAYMENT_CONFIG.bankName).toBe("");
    expect(PAYMENT_CONFIG.accountNumber).toBe("");
    expect(PAYMENT_CONFIG.accountHolder).toBe("");
    expect(PAYMENT_CONFIG.adminEmail).toBe("");

    render(
      <PaymentModal
        open
        credits={0}
        isGoogleSignedIn
        firebaseUid="uid-1"
        onGoogleSignIn={async () => {}}
        onClose={() => {}}
      />,
    );

    expect(screen.getByText("3회 이용권")).toBeInTheDocument();
    expect(screen.getByText("7일 사용권")).toBeInTheDocument();
    expect(
      screen.getByText(
        "결제 계좌 설정 전입니다. 설정 완료 후 이용권 충전이 가능합니다.",
      ),
    ).toBeInTheDocument();
  });

  it("renders intuitive status badges (pending, approved, rejected) and summary counts in PaymentModal", () => {
    render(
      <PaymentModal
        open
        credits={0}
        isGoogleSignedIn
        firebaseUid="uid-1"
        initialRequests={[
          {
            id: "req-1",
            uid: "uid-1",
            email: "student@example.com",
            planType: "credit_pack",
            amount: 825,
            depositorName: "홍길동",
            status: "pending",
            createdAtMs: Date.now() - 60000,
          },
          {
            id: "req-2",
            uid: "uid-1",
            email: "student@example.com",
            planType: "seven_day_pass",
            amount: 2500,
            depositorName: "홍길동",
            status: "approved",
            createdAtMs: Date.now() - 3600000,
            approvedAtMs: Date.now() - 1800000,
          },
          {
            id: "req-3",
            uid: "uid-1",
            email: "student@example.com",
            planType: "credit_pack",
            amount: 825,
            depositorName: "미확인",
            status: "rejected",
            createdAtMs: Date.now() - 7200000,
            approvedAtMs: Date.now() - 5400000,
          },
        ]}
        onGoogleSignIn={async () => {}}
        onClose={() => {}}
      />,
    );

    expect(screen.getByText("승인 대기 중")).toBeInTheDocument();
    expect(screen.getByText("처리 완료")).toBeInTheDocument();
    expect(screen.getByText("반려됨")).toBeInTheDocument();
    expect(screen.getByText("대기 1건")).toBeInTheDocument();
    expect(screen.getByText("완료 1건")).toBeInTheDocument();
    expect(screen.getByText("반려 1건")).toBeInTheDocument();
  });

  it("blocks /admin console when adminEmail is not configured or user is not authorized", () => {
    render(
      <AdminScreen
        isGoogleSignedIn
        firebaseEmail="student@example.com"
        emailVerified
        onGoogleSignIn={async () => {}}
        onBackHome={() => {}}
      />,
    );

    expect(
      screen.getByText("관리자 이메일 설정이 비어 있습니다"),
    ).toBeInTheDocument();
  });
});

describe("Fixed 1-1 through 3-2 grade matrix & FAQ section", () => {
  it("generates fixed 1-1..3-2 rows per subject with excluded flags on non-reflected cells", () => {
    const highRows = createDefaultGradeRows("high");
    expect(highRows.length).toBe(8 * TERM_CODES.length);

    const korean32 = highRows.find(
      (r) => r.subject === "국어" && r.term === "3-2",
    );
    const korean21 = highRows.find(
      (r) => r.subject === "국어" && r.term === "2-1",
    );
    const moral21 = highRows.find(
      (r) => r.subject === "도덕" && r.term === "2-1",
    );
    expect(korean32?.excluded).toBe(true);
    expect(korean21?.excluded).toBeFalsy();
    expect(moral21?.excluded).toBe(true);

    const filled = getFilledGradeRows({
      gradeRows: [
        { id: "a", term: "2-1", subject: "국어", grade: "A", note: "" },
        {
          id: "b",
          term: "3-2",
          subject: "국어",
          grade: "A",
          note: "",
          excluded: true,
        },
      ],
      subjectNotes: "",
      creativeActivities: "",
      behaviorReading: "",
    });
    expect(filled).toHaveLength(1);
    expect(filled[0]?.id).toBe("a");
  });

  it("renders fixed 1학년 1학기~3학년 2학기 headers and non-reflected X cells in AcademicAchievementPanel", () => {
    const rows = createDefaultGradeRows("univ");
    render(
      <AcademicAchievementPanel
        level="univ"
        gradeRows={rows}
        onChangeRows={() => {}}
      />,
    );
    expect(
      screen.getByRole("columnheader", { name: "1학년" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "2학년" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "3학년" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("미반영").length).toBeGreaterThan(0);
  });

  it("renders FAQ section on LobbyScreen covering interview tips and account management", () => {
    render(
      <LobbyScreen
        isGuest={false}
        username="tester"
        credits={1}
        selectedInterviewer="warm_mentor"
        onSelectInterviewer={() => {}}
        onGoSetup={() => {}}
        onSignOut={() => {}}
      />,
    );

    expect(screen.getByText("자주 묻는 질문 (FAQ)")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Google 계정 로그인 시 최초 무료 1회는 어떻게 지급되나요?",
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "계정 · 이용권" }));
    const accountQ = screen.getByText(
      "잔여 횟수가 0회가 되었을 때는 어떻게 추가 이용할 수 있나요?",
    );
    fireEvent.click(accountQ);
    expect(
      screen.getByText(/825원 결제하고 3회 추가 이용하기/),
    ).toBeInTheDocument();
  });
});

describe("Pre-login past questions & ScrollTutorialDock", () => {
  it("shows searchable & filterable past interview questions before login on LoginScreen", () => {
    render(<LoginScreen onAuth={() => {}} onGuest={() => {}} />);

    expect(
      screen.getByText("로그인 전 기출 질문 미리보기"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/굳이 우리 학교에 진학해야 하는 이유가 무엇인가요/),
    ).toBeInTheDocument();
    expect(screen.getByText("실제 이어지는 예상 꼬리질문")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "대학교 입시" }));
    expect(
      screen.getByText(/1학년 때와 3학년 때 진로 희망이 달라졌는데/),
    ).toBeInTheDocument();

    const searchInput = screen.getByLabelText("기출 질문 검색");
    fireEvent.change(searchInput, { target: { value: "세특" } });
    expect(
      screen.getByText(/세특에 적힌 심화 탐구 주제를/),
    ).toBeInTheDocument();
  });

  it("renders ScrollTutorialDock when scrolled and supports step switching & dismiss", () => {
    let selected: string | null = null;
    let dismissedState = false;
    render(
      <ScrollTutorialDock
        activeStep="criteria"
        scrollProgress={0.4}
        isScrolled
        dismissed={dismissedState}
        onDismiss={() => {
          dismissedState = true;
        }}
        onReopen={() => {
          dismissedState = false;
        }}
        onSelectStep={(step) => {
          selected = step;
        }}
        onStartSetup={() => {}}
      />,
    );

    expect(screen.getByText("01 / 05")).toBeInTheDocument();
    expect(
      screen.getByText("첫 문장에서 결론 먼저 말하기"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "다음 튜토리얼 단계" }));
    expect(selected).toBe("compare");
  });
});
