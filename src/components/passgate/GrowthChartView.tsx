import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, History, Lock, TrendingUp } from "lucide-react";
import {
  computeGrowthAnalytics,
  type GrowthPoint,
} from "@/lib/passgate/historyStore";
import type {
  InterviewHistoryEntry,
  InterviewLevel,
} from "@/lib/passgate/types";

type Props = {
  entries: InterviewHistoryEntry[];
  hasPremium?: boolean;
  onRequirePremium?: (() => void) | undefined;
  onStartInterview: () => void;
  onOpenHistory: () => void;
};

type ChartPalette = {
  accent: string;
  success: string;
  warning: string;
  border: string;
  ink: string;
  inkSubtle: string;
  surface: string;
};

function readPaletteFromDom(): ChartPalette {
  if (typeof window === "undefined") {
    return {
      accent: "#1d4ed8",
      success: "#059669",
      warning: "#d97706",
      border: "#e2e8f0",
      ink: "#0f172a",
      inkSubtle: "#64748b",
      surface: "#ffffff",
    };
  }
  const style = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) =>
    style.getPropertyValue(name).trim() || fallback;
  return {
    accent: pick("--pg-accent", "#1d4ed8"),
    success: pick("--pg-success", "#059669"),
    warning: pick("--pg-warning", "#d97706"),
    border: pick("--pg-border", "#e2e8f0"),
    ink: pick("--pg-ink", "#0f172a"),
    inkSubtle: pick("--pg-ink-subtle", "#64748b"),
    surface: pick("--pg-surface", "#ffffff"),
  };
}

function useChartPalette(): ChartPalette {
  const [palette, setPalette] = useState<ChartPalette>(() =>
    readPaletteFromDom(),
  );

  useEffect(() => {
    const refresh = () => setPalette(readPaletteFromDom());
    refresh();

    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    media?.addEventListener("change", refresh);

    return () => {
      observer.disconnect();
      media?.removeEventListener("change", refresh);
    };
  }, []);

  return palette;
}

type CustomTooltipProps = {
  active?: boolean;
  payload?: Array<{ payload?: GrowthPoint }>;
};

function GrowthTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-lg border border-border-strong bg-surface-elevated p-3 shadow-md space-y-1.5 font-kr text-xs min-w-[190px]">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5">
        <span className="font-mono-num font-bold text-ink">
          {point.runLabel} · {point.levelLabel}
        </span>
        <span className="font-mono-num text-[11px] text-ink-subtle">
          {point.fullDate}
        </span>
      </div>
      <p className="font-semibold text-ink truncate">{point.school}</p>
      <div className="space-y-0.5 pt-0.5">
        <div className="flex items-center justify-between">
          <span className="text-ink-muted">종합 점수</span>
          <span className="font-mono-num font-bold text-accent-ink">
            {point.overall}점
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-ink-subtle">내용 충실도</span>
          <span className="font-mono-num text-ink">{point.content}점</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-ink-subtle">논리 · 구성력</span>
          <span className="font-mono-num text-ink">{point.clarity}점</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-ink-subtle">표현 · 태도</span>
          <span className="font-mono-num text-ink">{point.attitude}점</span>
        </div>
      </div>
    </div>
  );
}

export default function GrowthChartView({
  entries,
  hasPremium = false,
  onRequirePremium,
  onStartInterview,
  onOpenHistory,
}: Props) {
  const palette = useChartPalette();
  const [levelFilter, setLevelFilter] = useState<InterviewLevel | "all">("all");
  const [metricView, setMetricView] = useState<"overall" | "domains">(
    "overall",
  );
  const activeMetricView = hasPremium ? metricView : "overall";

  const filteredEntries = useMemo(() => {
    if (levelFilter === "all") return entries;
    return entries.filter((item) => item.level === levelFilter);
  }, [entries, levelFilter]);

  const analytics = useMemo(
    () => computeGrowthAnalytics(filteredEntries),
    [filteredEntries],
  );

  const deltaLabel =
    analytics.scoreDelta === null
      ? "—"
      : analytics.scoreDelta > 0
        ? `+${analytics.scoreDelta}점`
        : `${analytics.scoreDelta}점`;

  const deltaTone =
    analytics.scoreDelta === null
      ? "text-ink"
      : analytics.scoreDelta > 0
        ? "text-success"
        : analytics.scoreDelta < 0
          ? "text-danger-ink"
          : "text-ink";

  return (
    <section className="space-y-6 animate-pg-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            면접 성장 그래프
          </h1>
          <p className="font-kr text-sm text-ink-muted mt-1">
            회차가 쌓일수록 종합 점수와 영역별 역량(내용 · 논리 · 태도)이 어떻게
            변화하는지 그래프로 확인하세요.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={onOpenHistory}
            className="pg-btn flex-1 sm:flex-initial px-3.5 py-2 text-xs font-kr min-h-[40px] sm:min-h-0"
          >
            <History className="w-3.5 h-3.5 text-ink-muted" />
            면접 기록 목록 보기
          </button>
          <button
            type="button"
            onClick={onStartInterview}
            className="pg-btn-primary flex-1 sm:flex-initial px-3.5 py-2 text-xs font-kr min-h-[40px] sm:min-h-0"
          >
            새 면접 연습
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="pg-card p-3.5 sm:p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">누적 연습 회차</dt>
          <dd className="font-mono-num text-xl font-bold text-ink">
            {analytics.totalRuns}회
          </dd>
        </div>
        <div className="pg-card p-3.5 sm:p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">첫 면접 대비 변화</dt>
          <dd className={`font-mono-num text-xl font-bold ${deltaTone}`}>
            {deltaLabel}
          </dd>
        </div>
        <div className="pg-card p-3.5 sm:p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">최근 3회 평균</dt>
          <dd className="font-mono-num text-xl font-bold text-ink">
            {analytics.recent3Avg !== null ? `${analytics.recent3Avg}점` : "—"}
          </dd>
        </div>
        <div className="pg-card p-3.5 sm:p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">가장 오른 영역</dt>
          <dd className="font-kr text-base sm:text-lg font-bold text-ink truncate">
            {analytics.bestDomainLabel && analytics.bestDomainDelta !== null ? (
              <>
                {analytics.bestDomainLabel}{" "}
                <span
                  className={`font-mono-num text-sm ${analytics.bestDomainDelta >= 0 ? "text-success" : "text-ink-muted"}`}
                >
                  {analytics.bestDomainDelta >= 0
                    ? `+${analytics.bestDomainDelta}`
                    : analytics.bestDomainDelta}
                  점
                </span>
              </>
            ) : (
              "—"
            )}
          </dd>
        </div>
      </dl>

      {analytics.totalRuns === 0 ? (
        <div className="py-14 px-6 text-center space-y-4 border border-dashed border-border-strong rounded-xl bg-surface">
          <div className="w-11 h-11 rounded-xl bg-accent-soft border border-accent-border flex items-center justify-center mx-auto">
            <TrendingUp className="w-5 h-5 text-accent-ink" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-kr text-base font-bold text-ink">
              {entries.length === 0
                ? "아직 성장 그래프에 표시할 기록이 없습니다"
                : "선택한 조건의 면접 기록이 없습니다"}
            </h2>
            <p className="font-kr text-xs text-ink-muted leading-relaxed">
              {entries.length === 0
                ? "첫 모의면접을 완료하면 점수 기준점이 생성되고, 2회차부터 점수 상승·하락 곡선이 자동으로 이어집니다."
                : "필터를 전체로 바꾸거나 해당 단계 모의면접을 한 번 더 진행해 보세요."}
            </p>
          </div>
          <button
            type="button"
            onClick={onStartInterview}
            className="pg-btn-primary px-5 py-2.5 text-xs font-kr"
          >
            모의면접 시작하기
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="pg-card p-4 sm:p-6 space-y-5">
          {/* Chart Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex sm:inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg w-full sm:w-auto overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setMetricView("overall")}
                className={`px-3 py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-0 ${
                  activeMetricView === "overall"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                종합 점수 추이
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!hasPremium) {
                    onRequirePremium?.();
                    return;
                  }
                  setMetricView("domains");
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-0 ${
                  activeMetricView === "domains"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                {!hasPremium && (
                  <Lock className="w-3 h-3 text-ink-placeholder" />
                )}
                <span>영역별 성장 (내용·논리·태도)</span>
                {!hasPremium && (
                  <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink">
                    프리미엄 200원
                  </span>
                )}
              </button>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg self-start">
              {(
                [
                  { id: "all", label: "전체" },
                  { id: "high", label: "고입" },
                  { id: "univ", label: "대입" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLevelFilter(tab.id)}
                  className={`px-2.5 py-1.5 sm:py-1 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px] sm:min-h-0 ${
                    levelFilter === tab.id
                      ? "bg-surface text-ink shadow-sm font-semibold"
                      : "text-ink-subtle hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {analytics.totalRuns === 1 && (
            <p className="font-kr text-xs text-accent-ink bg-accent-soft border border-accent-border rounded-lg px-3.5 py-2.5">
              1회차 기준 점수({analytics.latestScore}점)가 기록되었습니다. 다음
              면접을 한 번 더 완료하면 점수 성장 추이 선이 이어집니다.
            </p>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-5 text-xs font-kr text-ink-muted">
            {activeMetricView === "overall" ? (
              <>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-3 h-0.5 rounded-full inline-block"
                    style={{ backgroundColor: palette.accent }}
                  />
                  종합 평가 점수 (100점 만점)
                </span>
                {analytics.avgScore !== null && (
                  <span className="inline-flex items-center gap-2 text-ink-subtle">
                    <span className="w-3 border-t border-dashed border-ink-subtle inline-block" />
                    평균선 ({analytics.avgScore}점)
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-3 h-0.5 rounded-full inline-block"
                    style={{ backgroundColor: palette.accent }}
                  />
                  내용 충실도
                </span>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-3 h-0.5 rounded-full inline-block"
                    style={{ backgroundColor: palette.success }}
                  />
                  논리 · 구성력
                </span>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-3 h-0.5 rounded-full inline-block"
                    style={{ backgroundColor: palette.warning }}
                  />
                  표현 · 태도
                </span>
              </>
            )}
          </div>

          {/* Recharts Canvas */}
          <div className="w-full h-60 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              {activeMetricView === "overall" ? (
                <AreaChart
                  data={analytics.points}
                  margin={{ top: 10, right: 10, left: -14, bottom: 4 }}
                >
                  <defs>
                    <linearGradient
                      id="pgScoreGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor={palette.accent}
                        stopOpacity={0.28}
                      />
                      <stop
                        offset="95%"
                        stopColor={palette.accent}
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke={palette.border}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="runLabel"
                    tick={{ fill: palette.inkSubtle, fontSize: 12 }}
                    axisLine={{ stroke: palette.border }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tick={{ fill: palette.inkSubtle, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<GrowthTooltip />} />
                  {analytics.avgScore !== null && analytics.totalRuns >= 2 && (
                    <ReferenceLine
                      y={analytics.avgScore}
                      stroke={palette.inkSubtle}
                      strokeDasharray="4 4"
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="overall"
                    name="종합 점수"
                    stroke={palette.accent}
                    strokeWidth={2.5}
                    fill="url(#pgScoreGrad)"
                    dot={{
                      r: 4.5,
                      fill: palette.surface,
                      stroke: palette.accent,
                      strokeWidth: 2.5,
                    }}
                    activeDot={{
                      r: 6,
                      fill: palette.accent,
                      stroke: palette.surface,
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              ) : (
                <LineChart
                  data={analytics.points}
                  margin={{ top: 10, right: 10, left: -14, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke={palette.border}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="runLabel"
                    tick={{ fill: palette.inkSubtle, fontSize: 12 }}
                    axisLine={{ stroke: palette.border }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tick={{ fill: palette.inkSubtle, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<GrowthTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="content"
                    name="내용 충실도"
                    stroke={palette.accent}
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: palette.accent }}
                    activeDot={{ r: 5.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="clarity"
                    name="논리 · 구성력"
                    stroke={palette.success}
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: palette.success }}
                    activeDot={{ r: 5.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="attitude"
                    name="표현 · 태도"
                    stroke={palette.warning}
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: palette.warning }}
                    activeDot={{ r: 5.5 }}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Mobile Card List */}
          <div className="sm:hidden divide-y divide-border border-t border-border">
            {[...analytics.points].reverse().map((pt) => (
              <div key={pt.id} className="py-3 space-y-1.5 font-kr text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num font-bold text-ink shrink-0">
                      {pt.runLabel}
                    </span>
                    <span className="font-mono-num text-ink-subtle shrink-0">
                      {pt.shortDate}
                    </span>
                    <span className="text-ink-subtle truncate">
                      {pt.levelLabel}
                    </span>
                  </div>
                  <span className="font-mono-num font-bold text-accent-ink shrink-0">
                    {pt.overall}점
                  </span>
                </div>
                <p className="font-medium text-ink truncate">{pt.school}</p>
                {hasPremium && (
                  <div className="flex items-center gap-3 text-[11px] text-ink-muted font-mono-num">
                    <span>내용 {pt.content}</span>
                    <span>논리 {pt.clarity}</span>
                    <span>태도 {pt.attitude}</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Compact Chronological Table (Tablet & Desktop) */}
          <div className="hidden sm:block pt-2 border-t border-border overflow-x-auto">
            <table className="w-full text-left border-collapse font-kr text-xs">
              <thead>
                <tr className="border-b border-border text-ink-subtle">
                  <th className="py-2 pr-3 font-medium">회차</th>
                  <th className="py-2 px-3 font-medium">일시</th>
                  <th className="py-2 px-3 font-medium">지원 학교</th>
                  <th className="py-2 px-3 font-medium text-right">종합</th>
                  <th className="py-2 px-3 font-medium text-right">내용</th>
                  <th className="py-2 px-3 font-medium text-right">논리</th>
                  <th className="py-2 pl-3 font-medium text-right">태도</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {[...analytics.points].reverse().map((pt) => (
                  <tr key={pt.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 pr-3 font-mono-num font-semibold text-ink whitespace-nowrap">
                      {pt.runLabel}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-ink-subtle whitespace-nowrap">
                      {pt.shortDate}
                    </td>
                    <td className="py-2.5 px-3 text-ink max-w-[200px] truncate">
                      {pt.school}{" "}
                      <span className="text-ink-subtle">· {pt.levelLabel}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono-num font-bold text-accent-ink text-right whitespace-nowrap">
                      {pt.overall}점
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-ink-secondary text-right whitespace-nowrap">
                      {hasPremium ? pt.content : "PRO"}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-ink-secondary text-right whitespace-nowrap">
                      {hasPremium ? pt.clarity : "PRO"}
                    </td>
                    <td className="py-2.5 pl-3 font-mono-num text-ink-secondary text-right whitespace-nowrap">
                      {hasPremium ? pt.attitude : "PRO"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
