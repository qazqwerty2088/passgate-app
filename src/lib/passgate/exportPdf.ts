import type {
  FeedbackSummary,
  InterviewRunStats,
  SchoolBriefing,
} from "@/lib/passgate/types";

export type ExportPdfOptions = {
  feedback: FeedbackSummary;
  source: "ai" | "local";
  targetSchool?: string;
  schoolBriefing?: SchoolBriefing | null;
  runStats?: InterviewRunStats | null;
  generatedAt?: Date;
};

export type ExportPdfResult = {
  filename: string;
  pageCount: number;
};

const DIFF_LABELS: Record<string, string> = {
  warmup: "기본 질문",
  core: "핵심 질문",
  pressure: "압박 질문",
  followup: "꼬리 질문",
};

function getScoreBandLabel(score: number): string {
  if (score >= 85) return "최우수 평가";
  if (score >= 70) return "우수 평가";
  if (score >= 50) return "보완 권장";
  return "심화 연습 필요";
}

function formatFilenameDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

export function buildSummaryPdfFilename(
  targetSchool: string | undefined,
  date = new Date(),
): string {
  const safeSchool = (targetSchool ?? "")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 32);
  const datePart = formatFilenameDate(date);
  return safeSchool
    ? `passgate_면접리포트_${safeSchool}_${datePart}.pdf`
    : `passgate_면접리포트_${datePart}.pdf`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmedPara = para.trim();
    if (!trimmedPara) {
      lines.push("");
      continue;
    }

    const words = trimmedPara.split(/\s+/);
    let currentLine = "";

    const pushToken = (token: string) => {
      const candidate = currentLine ? `${currentLine} ${token}` : token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
        return;
      }
      if (currentLine) {
        lines.push(currentLine);
        currentLine = "";
      }
      if (ctx.measureText(token).width <= maxWidth) {
        currentLine = token;
        return;
      }
      // Break long unbroken strings character by character
      let chunk = "";
      for (const ch of token) {
        const nextChunk = chunk + ch;
        if (ctx.measureText(nextChunk).width > maxWidth && chunk) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk = nextChunk;
        }
      }
      currentLine = chunk;
    };

    for (const word of words) {
      pushToken(word);
    }
    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

const FONT_STACK =
  '"Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

export async function exportInterviewSummaryPdf({
  feedback,
  source,
  targetSchool = "",
  schoolBriefing = null,
  runStats = null,
  generatedAt = new Date(),
}: ExportPdfOptions): Promise<ExportPdfResult> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const filename = buildSummaryPdfFilename(targetSchool, generatedAt);
  const answeredCount = feedback.items.filter((i) => !i.skipped).length;
  const bestScore = feedback.items.reduce(
    (max, i) => Math.max(max, i.scores.total),
    0,
  );
  const elapsedSec = runStats?.elapsedSec ?? 0;
  const bandLabel = getScoreBandLabel(feedback.overall);
  const resolvedPraise =
    feedback.praiseLine ||
    feedback.strengths[0] ||
    "질문의 의도를 파악하고 끝까지 답변을 완성한 태도가 돋보입니다.";
  const resolvedUrgentFix =
    feedback.urgentFixLine ||
    feedback.improvements[0] ||
    "첫 문장에서 결론을 먼저 제시한 뒤 구체적인 실행 근거를 한 가지 보태 보세요.";

  const isJsdom =
    typeof navigator !== "undefined" &&
    navigator.userAgent.toLowerCase().includes("jsdom");
  const testCanvas =
    !isJsdom && typeof document !== "undefined"
      ? document.createElement("canvas")
      : null;
  const testCtx = testCanvas ? testCanvas.getContext("2d") : null;

  if (!testCtx) {
    // Non-canvas fallback (e.g., jsdom tests / headless DOM without 2D canvas)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("passgate - Interview Performance Summary", 16, 22);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.text(`Overall Score: ${feedback.overall} / 100`, 16, 34);
    doc.text(`Answered: ${answeredCount} / ${feedback.items.length}`, 16, 42);
    doc.text(`Best Item Score: ${bestScore} / 100`, 16, 50);
    doc.text(
      `Duration: ${Math.floor(elapsedSec / 60)}m ${elapsedSec % 60}s`,
      16,
      58,
    );
    doc.text(
      `Evaluation Source: ${source === "ai" ? "Server AI" : "Local"}`,
      16,
      66,
    );
    if (targetSchool.trim()) {
      doc.text(`Target School: ${targetSchool.trim()}`, 16, 74);
    }

    let yMm = 86;
    feedback.items.forEach((it, idx) => {
      if (yMm > 270) {
        doc.addPage();
        yMm = 20;
      }
      doc.setFont("helvetica", "bold");
      doc.text(
        `Q${idx + 1} [${it.difficulty}] Score: ${it.scores.total}/100${it.skipped ? " (Skipped)" : ""}`,
        16,
        yMm,
      );
      yMm += 7;
      doc.setFont("helvetica", "normal");
      doc.text(
        `Content ${it.scores.content} | Clarity ${it.scores.clarity} | Attitude ${it.scores.attitude}`,
        16,
        yMm,
      );
      yMm += 10;
    });

    doc.save(filename);
    return {
      filename,
      pageCount: doc.getNumberOfPages(),
    };
  }

  // High-DPI A4 canvas rendering (1240 x 1754 px = 150 DPI A4)
  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN = 72;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const FOOTER_Y = PAGE_H - 56;
  const MAX_CONTENT_Y = PAGE_H - 92;

  const pages: HTMLCanvasElement[] = [];

  const createPage = (): {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
  } => {
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.textBaseline = "top";
    pages.push(canvas);
    return { canvas, ctx };
  };

  let current = createPage();
  let y = MARGIN;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight <= MAX_CONTENT_Y) return;
    current = createPage();
    y = MARGIN;
  };

  const drawTextLines = (
    ctx: CanvasRenderingContext2D,
    lines: string[],
    x: number,
    startY: number,
    lineHeight: number,
    color: string,
    font: string,
  ): number => {
    ctx.font = font;
    ctx.fillStyle = color;
    let cursor = startY;
    for (const line of lines) {
      if (line) {
        ctx.fillText(line, x, cursor);
      }
      cursor += lineHeight;
    }
    return cursor;
  };

  // Top Header Card
  const formattedDate = `${generatedAt.getFullYear()}.${String(generatedAt.getMonth() + 1).padStart(2, "0")}.${String(generatedAt.getDate()).padStart(2, "0")} ${String(generatedAt.getHours()).padStart(2, "0")}:${String(generatedAt.getMinutes()).padStart(2, "0")}`;
  const schoolLine = targetSchool.trim()
    ? `${targetSchool.trim()}${schoolBriefing?.location ? ` · ${schoolBriefing.location}` : ""}`
    : "자유 모의면접";

  drawRoundedRect(
    current.ctx,
    MARGIN,
    y,
    CONTENT_W,
    210,
    18,
    "#f8fafc",
    "#e2e8f0",
  );

  current.ctx.font = `700 20px ${FONT_STACK}`;
  current.ctx.fillStyle = "#1d4ed8";
  current.ctx.fillText(
    "PASSGATE · INTERVIEW PERFORMANCE SUMMARY",
    MARGIN + 32,
    y + 26,
  );

  current.ctx.font = `700 36px ${FONT_STACK}`;
  current.ctx.fillStyle = "#0f172a";
  current.ctx.fillText("모의면접 평가 요약 리포트", MARGIN + 32, y + 60);

  current.ctx.font = `500 20px ${FONT_STACK}`;
  current.ctx.fillStyle = "#475569";
  current.ctx.fillText(`${bandLabel}  |  ${schoolLine}`, MARGIN + 32, y + 112);
  current.ctx.font = `400 18px ${FONT_STACK}`;
  current.ctx.fillStyle = "#64748b";
  current.ctx.fillText(
    `발급 일시: ${formattedDate}  ·  분석 방식: ${source === "ai" ? "AI 심층 분석" : "표준 로컬 분석"}`,
    MARGIN + 32,
    y + 150,
  );

  // Score badge on right side of header
  drawRoundedRect(
    current.ctx,
    MARGIN + CONTENT_W - 230,
    y + 32,
    198,
    146,
    16,
    "#ffffff",
    "#cbd5e1",
  );
  current.ctx.font = `700 54px ${FONT_STACK}`;
  current.ctx.fillStyle =
    feedback.overall >= 80
      ? "#059669"
      : feedback.overall >= 60
        ? "#1d4ed8"
        : "#d97706";
  const scoreText = `${feedback.overall}`;
  const scoreWidth = current.ctx.measureText(scoreText).width;
  current.ctx.fillText(
    scoreText,
    MARGIN + CONTENT_W - 230 + (198 - scoreWidth) / 2,
    y + 52,
  );
  current.ctx.font = `600 18px ${FONT_STACK}`;
  current.ctx.fillStyle = "#64748b";
  const outOfText = "/ 100점";
  const outOfWidth = current.ctx.measureText(outOfText).width;
  current.ctx.fillText(
    outOfText,
    MARGIN + CONTENT_W - 230 + (198 - outOfWidth) / 2,
    y + 124,
  );

  y += 236;

  // 3 KPI Boxes
  const kpiW = (CONTENT_W - 32) / 3;
  const kpis = [
    {
      label: "답변 완료 문항",
      value: `${answeredCount} / ${feedback.items.length}문항`,
    },
    { label: "문항 최고 점수", value: `${bestScore}점` },
    {
      label: "총 연습 시간",
      value: `${Math.floor(elapsedSec / 60)}분 ${elapsedSec % 60}초`,
    },
  ];
  kpis.forEach((kpi, idx) => {
    const kx = MARGIN + idx * (kpiW + 16);
    drawRoundedRect(current.ctx, kx, y, kpiW, 102, 14, "#ffffff", "#e2e8f0");
    current.ctx.font = `500 18px ${FONT_STACK}`;
    current.ctx.fillStyle = "#64748b";
    current.ctx.fillText(kpi.label, kx + 22, y + 20);
    current.ctx.font = `700 28px ${FONT_STACK}`;
    current.ctx.fillStyle = "#0f172a";
    current.ctx.fillText(kpi.value, kx + 22, y + 52);
  });
  y += 128;

  // Core Praise & Priority Fix cards
  const halfW = (CONTENT_W - 20) / 2;
  current.ctx.font = `400 20px ${FONT_STACK}`;
  const praiseLines = wrapCanvasText(current.ctx, resolvedPraise, halfW - 48);
  const fixLines = wrapCanvasText(current.ctx, resolvedUrgentFix, halfW - 48);
  const highlightBoxH =
    78 + Math.max(praiseLines.length, fixLines.length, 2) * 30;
  ensureSpace(highlightBoxH + 24);

  drawRoundedRect(
    current.ctx,
    MARGIN,
    y,
    halfW,
    highlightBoxH,
    14,
    "#ecfdf5",
    "#a7f3d0",
  );
  current.ctx.font = `700 20px ${FONT_STACK}`;
  current.ctx.fillStyle = "#065f46";
  current.ctx.fillText("핵심 강점 요약", MARGIN + 24, y + 22);
  drawTextLines(
    current.ctx,
    praiseLines,
    MARGIN + 24,
    y + 58,
    30,
    "#0f172a",
    `400 20px ${FONT_STACK}`,
  );

  const rightX = MARGIN + halfW + 20;
  drawRoundedRect(
    current.ctx,
    rightX,
    y,
    halfW,
    highlightBoxH,
    14,
    "#fff1f2",
    "#fecdd3",
  );
  current.ctx.font = `700 20px ${FONT_STACK}`;
  current.ctx.fillStyle = "#9f1239";
  current.ctx.fillText("최우선 보완 포인트", rightX + 24, y + 22);
  drawTextLines(
    current.ctx,
    fixLines,
    rightX + 24,
    y + 58,
    30,
    "#0f172a",
    `400 20px ${FONT_STACK}`,
  );
  y += highlightBoxH + 24;

  // Overall Advice Box
  current.ctx.font = `400 20px ${FONT_STACK}`;
  const adviceLines = wrapCanvasText(
    current.ctx,
    feedback.advice || "전반적인 답변 구조를 확인해 주세요.",
    CONTENT_W - 48,
  );
  const adviceH = 74 + Math.max(adviceLines.length, 1) * 30;
  ensureSpace(adviceH + 24);
  drawRoundedRect(
    current.ctx,
    MARGIN,
    y,
    CONTENT_W,
    adviceH,
    14,
    "#f8fafc",
    "#e2e8f0",
  );
  current.ctx.font = `700 20px ${FONT_STACK}`;
  current.ctx.fillStyle = "#334155";
  current.ctx.fillText("면접관 종합 총평", MARGIN + 24, y + 20);
  drawTextLines(
    current.ctx,
    adviceLines,
    MARGIN + 24,
    y + 54,
    30,
    "#0f172a",
    `400 20px ${FONT_STACK}`,
  );
  y += adviceH + 28;

  // Strengths & Improvements list
  const strengthsText = feedback.strengths.length
    ? feedback.strengths.map((s) => `+ ${s}`).join("\n")
    : "+ 강점으로 추출된 항목이 없습니다.";
  const improvementsText = feedback.improvements.length
    ? feedback.improvements.map((s) => `• ${s}`).join("\n")
    : "• 특별히 지적된 보완 사항이 없습니다.";

  current.ctx.font = `400 19px ${FONT_STACK}`;
  const sLines = wrapCanvasText(current.ctx, strengthsText, halfW - 48);
  const iLines = wrapCanvasText(current.ctx, improvementsText, halfW - 48);
  const listH = 74 + Math.max(sLines.length, iLines.length, 1) * 29;
  ensureSpace(listH + 30);

  drawRoundedRect(
    current.ctx,
    MARGIN,
    y,
    halfW,
    listH,
    14,
    "#ffffff",
    "#e2e8f0",
  );
  current.ctx.font = `700 20px ${FONT_STACK}`;
  current.ctx.fillStyle = "#047857";
  current.ctx.fillText("잘한 점", MARGIN + 24, y + 20);
  drawTextLines(
    current.ctx,
    sLines,
    MARGIN + 24,
    y + 56,
    29,
    "#1e293b",
    `400 19px ${FONT_STACK}`,
  );

  drawRoundedRect(
    current.ctx,
    rightX,
    y,
    halfW,
    listH,
    14,
    "#ffffff",
    "#e2e8f0",
  );
  current.ctx.font = `700 20px ${FONT_STACK}`;
  current.ctx.fillStyle = "#1d4ed8";
  current.ctx.fillText("보완할 점", rightX + 24, y + 20);
  drawTextLines(
    current.ctx,
    iLines,
    rightX + 24,
    y + 56,
    29,
    "#1e293b",
    `400 19px ${FONT_STACK}`,
  );
  y += listH + 34;

  // Per-Question Breakdown
  if (feedback.items.length > 0) {
    ensureSpace(64);
    current.ctx.font = `700 26px ${FONT_STACK}`;
    current.ctx.fillStyle = "#0f172a";
    current.ctx.fillText(
      `문항별 상세 진단 및 모범 답안 (총 ${feedback.items.length}문항)`,
      MARGIN,
      y,
    );
    y += 46;

    feedback.items.forEach((item, index) => {
      current.ctx.font = `700 22px ${FONT_STACK}`;
      const qLines = wrapCanvasText(
        current.ctx,
        item.question,
        CONTENT_W - 190,
      );
      current.ctx.font = `400 19px ${FONT_STACK}`;
      const answerLines = wrapCanvasText(
        current.ctx,
        item.answer ? `내 답변: “${item.answer}”` : "내 답변: (답변 없음)",
        CONTENT_W - 48,
      );
      const commentLines = wrapCanvasText(
        current.ctx,
        `상세 평가: ${item.urgentFixLine || item.comment}`,
        CONTENT_W - 48,
      );
      const exampleLines = item.exampleAnswer
        ? wrapCanvasText(
            current.ctx,
            `권장 모범 답안: “${item.exampleAnswer}”`,
            CONTENT_W - 48,
          )
        : [];
      const tipLines = item.actionTip
        ? wrapCanvasText(
            current.ctx,
            `실전 개선 팁: ${item.actionTip}`,
            CONTENT_W - 48,
          )
        : [];

      const cardH =
        56 +
        Math.max(qLines.length, 1) * 30 +
        42 +
        Math.max(answerLines.length, 1) * 28 +
        14 +
        Math.max(commentLines.length, 1) * 28 +
        (exampleLines.length ? 14 + exampleLines.length * 28 : 0) +
        (tipLines.length ? 12 + tipLines.length * 28 : 0) +
        24;

      ensureSpace(cardH + 22);

      drawRoundedRect(
        current.ctx,
        MARGIN,
        y,
        CONTENT_W,
        cardH,
        14,
        "#ffffff",
        "#cbd5e1",
      );

      let cy = y + 22;
      const diffText = DIFF_LABELS[item.difficulty] ?? item.difficulty;
      current.ctx.font = `700 18px ${FONT_STACK}`;
      current.ctx.fillStyle = "#1d4ed8";
      current.ctx.fillText(
        `문항 ${String(index + 1).padStart(2, "0")} · ${diffText}${item.skipped ? " · 건너뜀" : ""}`,
        MARGIN + 24,
        cy,
      );

      const itemScoreLabel = `${item.scores.total} / 100점`;
      current.ctx.font = `700 24px ${FONT_STACK}`;
      current.ctx.fillStyle =
        item.scores.total >= 70
          ? "#059669"
          : item.scores.total >= 50
            ? "#d97706"
            : "#e11d48";
      const sW = current.ctx.measureText(itemScoreLabel).width;
      current.ctx.fillText(
        itemScoreLabel,
        MARGIN + CONTENT_W - 24 - sW,
        cy - 2,
      );

      cy += 34;
      cy = drawTextLines(
        current.ctx,
        qLines,
        MARGIN + 24,
        cy,
        30,
        "#0f172a",
        `700 22px ${FONT_STACK}`,
      );

      cy += 8;
      current.ctx.font = `600 17px ${FONT_STACK}`;
      current.ctx.fillStyle = "#475569";
      current.ctx.fillText(
        `내용 충실도 ${item.scores.content}점  ·  논리/구성력 ${item.scores.clarity}점  ·  표현/태도 ${item.scores.attitude}점`,
        MARGIN + 24,
        cy,
      );
      cy += 34;

      cy = drawTextLines(
        current.ctx,
        answerLines,
        MARGIN + 24,
        cy,
        28,
        "#334155",
        `400 19px ${FONT_STACK}`,
      );
      cy += 14;

      cy = drawTextLines(
        current.ctx,
        commentLines,
        MARGIN + 24,
        cy,
        28,
        "#0f172a",
        `400 19px ${FONT_STACK}`,
      );

      if (exampleLines.length > 0) {
        cy += 14;
        cy = drawTextLines(
          current.ctx,
          exampleLines,
          MARGIN + 24,
          cy,
          28,
          "#1e40af",
          `500 19px ${FONT_STACK}`,
        );
      }

      if (tipLines.length > 0) {
        cy += 12;
        drawTextLines(
          current.ctx,
          tipLines,
          MARGIN + 24,
          cy,
          28,
          "#047857",
          `500 19px ${FONT_STACK}`,
        );
      }

      y += cardH + 20;
    });
  }

  // Stamp page footers and attach pages to jsPDF
  const pdfW = doc.internal.pageSize.getWidth();
  const pdfH = doc.internal.pageSize.getHeight();
  const totalPages = pages.length;

  pages.forEach((canvas, idx) => {
    const ctx = canvas.getContext("2d")!;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN, FOOTER_Y - 14);
    ctx.lineTo(PAGE_W - MARGIN, FOOTER_Y - 14);
    ctx.stroke();

    ctx.font = `500 16px ${FONT_STACK}`;
    ctx.fillStyle = "#64748b";
    ctx.fillText("passgate AI 입시 모의면접 리포트", MARGIN, FOOTER_Y);
    const pageNumStr = `${idx + 1} / ${totalPages}`;
    const pW = ctx.measureText(pageNumStr).width;
    ctx.fillText(pageNumStr, PAGE_W - MARGIN - pW, FOOTER_Y);

    if (idx > 0) {
      doc.addPage();
    }
    const imgData = canvas.toDataURL("image/png");
    doc.addImage(imgData, "PNG", 0, 0, pdfW, pdfH);
  });

  doc.save(filename);
  return { filename, pageCount: totalPages };
}
