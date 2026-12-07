import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
import SetupScreen from "@/components/passgate/SetupScreen";
import InterviewScreen from "@/components/passgate/InterviewScreen";
import GrowthChartView from "@/components/passgate/GrowthChartView";
import FeedbackScreen from "@/components/passgate/FeedbackScreen";
import { writeLocalHistory } from "@/lib/passgate/historyStore";
import {
  getPlanAmountKrw,
  getPlanLabel,
  PAYMENT_CONFIG,
} from "@/config/paymentConfig";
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
import { buildInterviewerSystemInstruction } from "../../server/gemini";
import {
  buildSummaryPdfFilename,
  exportInterviewSummaryPdf,
} from "@/lib/passgate/exportPdf";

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

    const pendingBadge = screen.getByText("승인 대기 중").closest("div");
    const approvedBadge = screen.getByText("처리 완료").closest("div");
    const rejectedBadge = screen.getByText("반려됨").closest("div");
    expect(pendingBadge?.querySelector("svg")).toBeInTheDocument();
    expect(approvedBadge?.querySelector("svg")).toBeInTheDocument();
    expect(rejectedBadge?.querySelector("svg")).toBeInTheDocument();

    const pendingCountBadge = screen.getByText("대기 1건").closest("div");
    const approvedCountBadge = screen.getByText("완료 1건").closest("div");
    const rejectedCountBadge = screen.getByText("반려 1건").closest("div");
    expect(pendingCountBadge?.querySelector("svg")).toBeInTheDocument();
    expect(approvedCountBadge?.querySelector("svg")).toBeInTheDocument();
    expect(rejectedCountBadge?.querySelector("svg")).toBeInTheDocument();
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
      screen.getAllByText("첫 문장에서 결론 먼저 말하기").length,
    ).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "다음 튜토리얼 단계" }));
    expect(selected).toBe("compare");
  });

  it("renders scroll-reveal sections and inline STEP tutorial micro-animations on LobbyScreen", () => {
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

    expect(screen.getByText("특목고 자동 매칭")).toBeInTheDocument();
    expect(screen.getByText("음성 파형 반응 중")).toBeInTheDocument();
    expect(screen.getByText("꼬리질문 검증")).toBeInTheDocument();
  });
});

describe("7-day pass Unlimited restriction & 200 KRW Premium feature gating", () => {
  it("configures 200 KRW premium plan and unlocks hasPremium via server approval sync & package purchase", () => {
    expect(PAYMENT_CONFIG.premium.price).toBe(200);
    expect(getPlanAmountKrw("premium")).toBe(200);
    expect(getPlanLabel("premium")).toContain("프리미엄");

    const testUid = `vitest_prem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const creditsFile = path.resolve(process.cwd(), "data/credits.json");
    const existedBefore = fs.existsSync(creditsFile);
    const snapshotBefore = existedBefore
      ? fs.readFileSync(creditsFile, "utf8")
      : null;

    try {
      ensureCreditAccount(testUid, 1);
      expect(getCreditSummary(testUid).hasPremium).toBe(false);

      const syncRes = applyAdminApprovalSync({
        targetUid: testUid,
        planType: "premium",
        hasPremium: true,
      });
      expect(syncRes.ok).toBe(true);
      expect(syncRes.hasPremium).toBe(true);
      expect(getCreditSummary(testUid).hasPremium).toBe(true);

      const testUid2 = `${testUid}_2`;
      ensureCreditAccount(testUid2, 1);
      const buyRes = purchaseCreditPackage({
        uid: testUid2,
        packageId: "premium",
        paymentMethod: "계좌이체",
      });
      expect(buyRes.ok).toBe(true);
      if (buyRes.ok) {
        expect(buyRes.hasPremium).toBe(true);
        expect(buyRes.order.amountKrw).toBe(200);
      }
      expect(getCreditSummary(testUid2).hasPremium).toBe(true);
    } finally {
      if (snapshotBefore !== null) {
        fs.writeFileSync(creditsFile, snapshotBefore, "utf8");
      } else if (fs.existsSync(creditsFile)) {
        fs.unlinkSync(creditsFile);
      }
    }
  });

  it("renders 200 KRW premium option and active status in PaymentModal", () => {
    const { rerender } = render(
      <PaymentModal
        open
        credits={1}
        hasPremium={false}
        isGoogleSignedIn
        firebaseUid="uid-1"
        onGoogleSignIn={async () => {}}
        onClose={() => {}}
      />,
    );

    expect(screen.getByText("프리미엄 기능")).toBeInTheDocument();
    expect(screen.getByText("200원")).toBeInTheDocument();

    rerender(
      <PaymentModal
        open
        credits={1}
        hasPremium
        isGoogleSignedIn
        firebaseUid="uid-1"
        onGoogleSignIn={async () => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText("보유 중")).toBeInTheDocument();
  });

  it("locks Unlimited mode to active 7-day pass users and locks advanced interviewers behind 200 KRW premium in SetupScreen", () => {
    let openedPlan: string | undefined;
    const { rerender } = render(
      <SetupScreen
        onStart={async () => true}
        selectedInterviewer="warm_mentor"
        onChangeInterviewer={() => {}}
        onBackToLobby={() => {}}
        isGuest={false}
        userEmail="student"
        isGoogleSignedIn
        credits={3}
        hasActivePass={false}
        hasPremium={false}
        onOpenPaymentModal={(plan) => {
          openedPlan = plan;
        }}
        onSignOut={() => {}}
      />,
    );

    expect(screen.getByText("7일 패스 전용")).toBeInTheDocument();
    expect(screen.getAllByText("프리미엄 200원").length).toBe(2);

    fireEvent.click(screen.getByText("자유 심층(무제한)"));
    expect(openedPlan).toBe("seven_day_pass");

    fireEvent.click(screen.getByText("입학사정관"));
    expect(openedPlan).toBe("premium");

    rerender(
      <SetupScreen
        onStart={async () => true}
        selectedInterviewer="warm_mentor"
        onChangeInterviewer={() => {}}
        onBackToLobby={() => {}}
        isGuest={false}
        userEmail="student"
        isGoogleSignedIn
        credits={0}
        hasActivePass
        hasPremium
        onOpenPaymentModal={(plan) => {
          openedPlan = plan;
        }}
        onSignOut={() => {}}
      />,
    );

    expect(screen.queryByText("7일 패스 전용")).not.toBeInTheDocument();
    expect(screen.queryByText("프리미엄 200원")).not.toBeInTheDocument();
  });

  it("gates GrowthChartView domains tab and FeedbackScreen inline rewrite behind hasPremium", () => {
    let requiredFromGrowth = false;
    const sampleEntry = {
      id: "run-1",
      completedAt: Date.now(),
      level: "univ" as const,
      targetSchool: "서울대학교",
      interviewerId: "warm_mentor" as const,
      modeLabel: "7문항",
      durationSec: 180,
      answeredCount: 5,
      skippedCount: 0,
      totalCount: 5,
      source: "ai" as const,
      overallScore: 82,
      contentAvg: 84,
      clarityAvg: 80,
      attitudeAvg: 81,
      praiseLine: "좋습니다",
      urgentFixLine: "근거를 보강하세요",
      advice: "두괄식으로 답하세요",
      items: [],
    };

    const { rerender } = render(
      <GrowthChartView
        entries={[sampleEntry]}
        hasPremium={false}
        onRequirePremium={() => {
          requiredFromGrowth = true;
        }}
        onStartInterview={() => {}}
        onOpenHistory={() => {}}
      />,
    );

    fireEvent.click(screen.getByText("영역별 성장 (내용·논리·태도)"));
    expect(requiredFromGrowth).toBe(true);

    rerender(
      <GrowthChartView
        entries={[sampleEntry]}
        hasPremium
        onRequirePremium={() => {}}
        onStartInterview={() => {}}
        onOpenHistory={() => {}}
      />,
    );
    expect(screen.queryByText("프리미엄 200원")).not.toBeInTheDocument();

    let modalPlan: string | undefined;
    render(
      <FeedbackScreen
        feedback={{
          overall: 78,
          strengths: ["명확함"],
          improvements: ["수치 보강"],
          advice: "좋습니다",
          items: [
            {
              question: "지원 동기는 무엇인가요?",
              difficulty: "core",
              answer: "데이터 분석에 관심이 있습니다.",
              skipped: false,
              scores: { content: 78, clarity: 76, attitude: 80, total: 78 },
              comment: "구체적 활동 사례를 덧붙이세요.",
              keywords: ["데이터"],
              exampleAnswer: "교내 급식 데이터를 분석했습니다.",
            },
          ],
        }}
        source="ai"
        isGuest={false}
        hasPremium={false}
        onOpenPaymentModal={(plan) => {
          modalPlan = plan;
        }}
        onRestart={() => {}}
        onHome={() => {}}
      />,
    );

    fireEvent.click(screen.getByText("직접 고쳐 쓰기"));
    expect(modalPlan).toBe("premium");
  });

  it("gates timed interview duration picking behind 200 KRW premium and caps non-premium duration at max 5 minutes", () => {
    let openedPlan: string | undefined;
    const { rerender } = render(
      <SetupScreen
        onStart={async () => true}
        selectedInterviewer="warm_mentor"
        onChangeInterviewer={() => {}}
        onBackToLobby={() => {}}
        isGuest={false}
        userEmail="student"
        isGoogleSignedIn
        credits={3}
        hasActivePass={false}
        hasPremium={false}
        onOpenPaymentModal={(plan) => {
          openedPlan = plan;
        }}
        onSignOut={() => {}}
      />,
    );

    expect(
      screen.getByText("최대 5분 진행 · 시간 선택은 200원 프리미엄"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText("시간 제한 면접"));
    expect(screen.getAllByText("프리미엄 200원").length).toBe(3);
    expect(
      screen.getByText(/면접 시간은 최대 5분\(5분 고정\)으로 진행/),
    ).toBeInTheDocument();

    const durationInput = screen.getByLabelText(
      "면접 진행 시간(분)",
    ) as HTMLInputElement;
    expect(durationInput.value).toBe("5");

    fireEvent.click(screen.getByText("10분"));
    expect(openedPlan).toBe("premium");
    expect(durationInput.value).toBe("5");

    openedPlan = undefined;
    fireEvent.click(screen.getByText("3분"));
    expect(openedPlan).toBe("premium");
    expect(durationInput.value).toBe("5");

    openedPlan = undefined;
    fireEvent.click(screen.getByLabelText("1분 늘리기"));
    expect(openedPlan).toBe("premium");
    expect(durationInput.value).toBe("5");

    rerender(
      <SetupScreen
        onStart={async () => true}
        selectedInterviewer="warm_mentor"
        onChangeInterviewer={() => {}}
        onBackToLobby={() => {}}
        isGuest={false}
        userEmail="student"
        isGoogleSignedIn
        credits={3}
        hasActivePass={false}
        hasPremium
        onOpenPaymentModal={(plan) => {
          openedPlan = plan;
        }}
        onSignOut={() => {}}
      />,
    );

    expect(screen.getByText("설정한 분 동안 연속 진행")).toBeInTheDocument();
    fireEvent.click(screen.getByText("15분"));
    expect(durationInput.value).toBe("15");
    fireEvent.click(screen.getByLabelText("1분 늘리기"));
    expect(durationInput.value).toBe("16");
  });

  it("caps InterviewScreen timed session countdown at 05:00 when hasPremium is false", () => {
    const sampleQuestions = [
      {
        id: "q-1",
        difficulty: "core" as const,
        text: "지원 동기를 말씀해 주세요.",
      },
    ];

    const { rerender } = render(
      <InterviewScreen
        level="univ"
        interviewerId="warm_mentor"
        resume="테스트 자기소개서입니다."
        useMic={false}
        mode={{ kind: "timed", minutes: 15 }}
        questions={sampleQuestions}
        hasPremium={false}
        isGuest={false}
        onFinish={() => {}}
        onExit={() => {}}
      />,
    );

    expect(screen.getByText(/05:00/)).toBeInTheDocument();

    rerender(
      <InterviewScreen
        key="premium-run"
        level="univ"
        interviewerId="warm_mentor"
        resume="테스트 자기소개서입니다."
        useMic={false}
        mode={{ kind: "timed", minutes: 15 }}
        questions={sampleQuestions}
        hasPremium
        isGuest={false}
        onFinish={() => {}}
        onExit={() => {}}
      />,
    );

    expect(screen.getByText(/15:00/)).toBeInTheDocument();
  });

  it("renders a completed mock interviews progress bar in the LobbyScreen dashboard", () => {
    const progressUser = "progress_tester";
    writeLocalHistory(progressUser, false, []);

    const { unmount } = render(
      <LobbyScreen
        isGuest={false}
        username={progressUser}
        credits={1}
        selectedInterviewer="warm_mentor"
        onSelectInterviewer={() => {}}
        onGoSetup={() => {}}
        onSignOut={() => {}}
      />,
    );

    const barEmpty = screen.getByRole("progressbar", {
      name: "완료한 모의면접 진행률",
    });
    expect(barEmpty).toHaveAttribute("aria-valuenow", "0");
    expect(barEmpty).toHaveAttribute("aria-valuemax", "5");
    expect(screen.getByText("0 / 5회")).toBeInTheDocument();
    expect(
      screen.getByTestId("completed-interviews-progress-fill"),
    ).toHaveStyle({
      width: "0%",
    });
    unmount();

    const makeEntry = (idx: number) => ({
      id: `run-${idx}`,
      completedAt: Date.now() - idx * 60000,
      level: "univ" as const,
      targetSchool: "서울대학교",
      interviewerId: "warm_mentor" as const,
      modeLabel: "7문항",
      durationSec: 180,
      answeredCount: 5,
      skippedCount: 0,
      totalCount: 5,
      source: "ai" as const,
      overallScore: 80 + idx,
      contentAvg: 80,
      clarityAvg: 80,
      attitudeAvg: 80,
      praiseLine: "좋습니다",
      urgentFixLine: "근거를 보강하세요",
      advice: "두괄식으로 답하세요",
      items: [],
    });

    writeLocalHistory(progressUser, false, [
      makeEntry(1),
      makeEntry(2),
      makeEntry(3),
    ]);

    render(
      <LobbyScreen
        isGuest={false}
        username={progressUser}
        credits={1}
        selectedInterviewer="warm_mentor"
        onSelectInterviewer={() => {}}
        onGoSetup={() => {}}
        onSignOut={() => {}}
      />,
    );

    const barPopulated = screen.getByRole("progressbar", {
      name: "완료한 모의면접 진행률",
    });
    expect(barPopulated).toHaveAttribute("aria-valuenow", "3");
    expect(barPopulated).toHaveAttribute("aria-valuemax", "5");
    expect(screen.getByText("3 / 5회")).toBeInTheDocument();
    expect(screen.getByText("(60%)")).toBeInTheDocument();
    const fillPopulated = screen.getByTestId(
      "completed-interviews-progress-fill",
    );
    expect(fillPopulated).toHaveStyle({
      width: "60%",
    });
    expect(fillPopulated).toHaveClass("animate-pulse");
    expect(fillPopulated.className).toContain("transition-");
    writeLocalHistory(progressUser, false, []);
  });

  it("triggers confetti celebration on FeedbackScreen only for high overall scores", () => {
    const baseFeedback = {
      overall: 68,
      strengths: ["명확한 태도"],
      improvements: ["구체적 근거 보강"],
      advice: "두괄식으로 답변하세요.",
      items: [],
    };

    const { rerender } = render(
      <FeedbackScreen
        feedback={baseFeedback}
        source="ai"
        isGuest={false}
        onRestart={() => {}}
        onHome={() => {}}
      />,
    );

    expect(screen.queryByTestId("feedback-confetti")).not.toBeInTheDocument();

    rerender(
      <FeedbackScreen
        feedback={{ ...baseFeedback, overall: 88 }}
        source="ai"
        isGuest={false}
        onRestart={() => {}}
        onHome={() => {}}
      />,
    );

    const confetti = screen.getByTestId("feedback-confetti");
    expect(confetti).toBeInTheDocument();
    expect(confetti.querySelectorAll(".pg-confetti-piece").length).toBe(36);
  });

  it("toggles between Formal and Conversational interview tones in SetupScreen and updates AI system instruction prompt", () => {
    const formalPrompt = buildInterviewerSystemInstruction(
      "warm_mentor",
      "formal",
    );
    const conversationalPrompt = buildInterviewerSystemInstruction(
      "warm_mentor",
      "conversational",
    );
    expect(formalPrompt).toContain("Formal");
    expect(formalPrompt).toContain("합쇼체");
    expect(conversationalPrompt).toContain("Conversational");
    expect(conversationalPrompt).toContain("해요체");
    expect(formalPrompt).not.toBe(conversationalPrompt);

    const toneChanges: string[] = [];
    render(
      <SetupScreen
        onStart={async () => true}
        selectedInterviewer="warm_mentor"
        onChangeInterviewer={() => {}}
        onChangeTone={(tone) => toneChanges.push(tone)}
        onBackToLobby={() => {}}
        isGuest={false}
        userEmail="student"
        isGoogleSignedIn
        credits={3}
        onSignOut={() => {}}
      />,
    );

    const formalBtn = screen
      .getByText("격식 있는 어조 (Formal)")
      .closest("button");
    const conversationalBtn = screen
      .getByText("대화형 어조 (Conversational)")
      .closest("button");

    expect(formalBtn).not.toBeNull();
    expect(conversationalBtn).not.toBeNull();
    expect(formalBtn).toHaveAttribute("aria-pressed", "true");
    expect(conversationalBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(conversationalBtn!);
    expect(conversationalBtn).toHaveAttribute("aria-pressed", "true");
    expect(formalBtn).toHaveAttribute("aria-pressed", "false");
    expect(toneChanges).toContain("conversational");

    fireEvent.click(formalBtn!);
    expect(formalBtn).toHaveAttribute("aria-pressed", "true");
    expect(toneChanges).toContain("formal");
  });

  it("renders a Download Summary button on FeedbackScreen and generates a PDF report via jspdf", async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-pdf");
    const revokeObjectUrlSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    try {
      const sampleFeedback = {
        overall: 84,
        praiseLine: "두괄식 결론과 구체적 실험 수치가 인상적입니다.",
        urgentFixLine: "지원 학교 교육과정과의 연결을 한 문장 더 보태세요.",
        strengths: ["명확한 논리 전개"],
        improvements: ["학교 특색 프로그램 언급"],
        advice: "전체적으로 안정적인 합격권 답변입니다.",
        items: [
          {
            question: "이 학과에 지원한 동기는 무엇입니까?",
            difficulty: "core" as const,
            answer: "생명과학 실험에서 데이터 분석의 중요성을 깨달았습니다.",
            skipped: false,
            scores: { content: 86, clarity: 84, attitude: 82, total: 84 },
            comment: "동기 연결이 자연스럽습니다.",
            exampleAnswer: "생명과학 데이터를 분석하며 전공 확신을 얻었습니다.",
            keywords: ["데이터", "탐구"],
          },
        ],
      };

      const fixedDate = new Date(2026, 11, 7, 10, 30);
      expect(buildSummaryPdfFilename("서울대학교", fixedDate)).toBe(
        "passgate_면접리포트_서울대학교_20261207.pdf",
      );

      const exported = await exportInterviewSummaryPdf({
        feedback: sampleFeedback,
        source: "ai",
        targetSchool: "서울대학교",
        runStats: {
          answeredCount: 1,
          totalQuestions: 1,
          finalStars: 5,
          timeToFiveStarsSec: 45,
          elapsedSec: 95,
          interviewerId: "warm_mentor",
          questionScores: [],
        },
        generatedAt: fixedDate,
      });
      expect(exported.filename).toBe(
        "passgate_면접리포트_서울대학교_20261207.pdf",
      );
      expect(exported.pageCount).toBeGreaterThanOrEqual(1);

      render(
        <FeedbackScreen
          feedback={sampleFeedback}
          source="ai"
          isGuest={false}
          targetSchool="서울대학교"
          onRestart={() => {}}
          onHome={() => {}}
        />,
      );

      const downloadBtn = screen.getByRole("button", {
        name: /Download Summary/i,
      });
      expect(downloadBtn).toBeInTheDocument();

      fireEvent.click(downloadBtn);

      await waitFor(() => {
        expect(screen.getByText(/파일이 저장되었습니다/)).toBeInTheDocument();
      });
    } finally {
      createObjectUrlSpy.mockRestore();
      revokeObjectUrlSpy.mockRestore();
      anchorClickSpy.mockRestore();
    }
  });
});
