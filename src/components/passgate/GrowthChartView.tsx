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
import { ArrowRight, History, TrendingUp } from "lucide-react";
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

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", refresh);

    return () => {
      observer.disconnect();
      media.removeEventListener("change", refresh);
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
  onStartInterview,
  onOpenHistory,
}: Props) {
  const palette = useChartPalette();
  const [levelFilter, setLevelFilter] = useState<InterviewLevel | "all">("all");
  const [metricView, setMetricView] = useState<"overall" | "domains">(
    "overall",
  );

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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenHistory}
            className="pg-btn px-3.5 py-2 text-xs font-kr"
          >
            <History className="w-3.5 h-3.5 text-ink-muted" />
            면접 기록 목록 보기
          </button>
          <button
            type="button"
            onClick={onStartInterview}
            className="pg-btn-primary px-3.5 py-2 text-xs font-kr"
          >
            새 면접 연습
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="pg-card p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">누적 연습 회차</dt>
          <dd className="font-mono-num text-xl font-bold text-ink">
            {analytics.totalRuns}회
          </dd>
        </div>
        <div className="pg-card p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">첫 면접 대비 변화</dt>
          <dd className={`font-mono-num text-xl font-bold ${deltaTone}`}>
            {deltaLabel}
          </dd>
        </div>
        <div className="pg-card p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">최근 3회 평균</dt>
          <dd className="font-mono-num text-xl font-bold text-ink">
            {analytics.recent3Avg !== null ? `${analytics.recent3Avg}점` : "—"}
          </dd>
        </div>
        <div className="pg-card p-4 space-y-1">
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
        <div className="pg-card p-5 sm:p-6 space-y-5">
          {/* Chart Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg self-start">
              <button
                type="button"
                onClick={() => setMetricView("overall")}
                className={`px-3 py-1.5 text-xs font-kr font-medium rounded-md transition-colors ${
                  metricView === "overall"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                종합 점수 추이
              </button>
              <button
                type="button"
                onClick={() => setMetricView("domains")}
                className={`px-3 py-1.5 text-xs font-kr font-medium rounded-md transition-colors ${
                  metricView === "domains"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                영역별 성장 (내용·논리·태도)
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
                  className={`px-2.5 py-1 text-xs font-kr font-medium rounded-md transition-colors ${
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
          <div className="flex flex-wrap items-center gap-5 text-xs font-kr text-ink-muted">
            {metricView === "overall" ? (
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
          <div className="w-full h-72 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              {metricView === "overall" ? (
                <AreaChart
                  data={analytics.points}
                  margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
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
                  margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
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

          {/* Compact Chronological Table */}
          <div className="pt-2 border-t border-border overflow-x-auto">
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
                      {pt.content}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-ink-secondary text-right whitespace-nowrap">
                      {pt.clarity}
                    </td>
                    <td className="py-2.5 pl-3 font-mono-num text-ink-secondary text-right whitespace-nowrap">
                      {pt.attitude}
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
