import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Check,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  LineChart as LineChartIcon,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { AcademicGradeRow, InterviewLevel } from "@/lib/passgate/types";
import {
  createDefaultGradeRows,
  createMatrixSubjectRows,
  createSampleGradeRows,
  formatNumericScoreLabel,
  formatTermLabel,
  getDefaultExcludedTerms,
  gradeToNumericScore,
  HIGH_GRADE_OPTIONS,
  parseTermParts,
  TERM_CODES,
  UNIV_GRADE_OPTIONS,
  type GradeYear,
  type SemesterNum,
  type TermCode,
} from "@/lib/passgate/academicRecords";

type Props = {
  level: InterviewLevel;
  gradeRows: AcademicGradeRow[];
  onChangeRows: (
    updater:
      AcademicGradeRow[] | ((prev: AcademicGradeRow[]) => AcademicGradeRow[]),
  ) => void;
};

type ChartPalette = {
  accent: string;
  success: string;
  warning: string;
  danger: string;
  border: string;
  ink: string;
  inkSubtle: string;
  surface: string;
};

function readChartPalette(): ChartPalette {
  if (typeof window === "undefined") {
    return {
      accent: "#1d4ed8",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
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
    danger: pick("--pg-danger", "#dc2626"),
    border: pick("--pg-border", "#e2e8f0"),
    ink: pick("--pg-ink", "#0f172a"),
    inkSubtle: pick("--pg-ink-subtle", "#64748b"),
    surface: pick("--pg-surface", "#ffffff"),
  };
}

function useChartPalette(): ChartPalette {
  const [palette, setPalette] = useState<ChartPalette>(() =>
    readChartPalette(),
  );

  useEffect(() => {
    const refresh = () => setPalette(readChartPalette());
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

const LINE_COLORS = [
  "#2563eb",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#e11d48",
  "#0891b2",
  "#16a34a",
  "#9333ea",
] as const;

type GradeTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    payload?: Record<string, unknown>;
  }>;
  level: InterviewLevel;
};

function GradeTooltip({ active, label, payload, level }: GradeTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-border-strong bg-surface-elevated p-3 shadow-md space-y-1.5 font-kr text-xs min-w-[170px]">
      <p className="font-mono-num font-bold text-ink border-b border-border pb-1">
        {label ? formatTermLabel(label) : ""} ({label})
      </p>
      <div className="space-y-1">
        {payload.map((item) => {
          const subjectName = item.name ?? "";
          const rawGrade =
            typeof item.payload?.[`__grade_${subjectName}`] === "string"
              ? (item.payload[`__grade_${subjectName}`] as string)
              : typeof item.value === "number"
                ? formatNumericScoreLabel(item.value, level)
                : "—";
          return (
            <div
              key={subjectName}
              className="flex items-center justify-between gap-3"
            >
              <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: item.color ?? "#2563eb" }}
                />
                {subjectName}
              </span>
              <span className="font-mono-num font-bold text-ink">
                {rawGrade}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AcademicAchievementPanel({
  level,
  gradeRows,
  onChangeRows,
}: Props) {
  const palette = useChartPalette();
  const [expanded, setExpanded] = useState(true);
  const [newSubject, setNewSubject] = useState("");
  const [yearFilter, setYearFilter] = useState<"all" | GradeYear>("all");
  const [semesterFilter, setSemesterFilter] = useState<"all" | SemesterNum>(
    "all",
  );
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);

  const gradeOptions =
    level === "high" ? HIGH_GRADE_OPTIONS : UNIV_GRADE_OPTIONS;

  // Ordered unique subject names + cell map [subject][term] -> row
  const { subjectNames, matrixMap } = useMemo(() => {
    const names: string[] = [];
    const seen = new Set<string>();
    const map = new Map<string, Map<TermCode, AcademicGradeRow>>();

    for (const r of gradeRows) {
      const subj = r.subject.trim();
      if (!subj) continue;
      if (!seen.has(subj)) {
        seen.add(subj);
        names.push(subj);
      }
      const { termCode } = parseTermParts(r.term);
      let rowMap = map.get(subj);
      if (!rowMap) {
        rowMap = new Map();
        map.set(subj, rowMap);
      }
      rowMap.set(termCode, r);
    }

    return { subjectNames: names, matrixMap: map };
  }, [gradeRows]);

  const subjectActiveStatus = useMemo(() => {
    const status = new Map<string, boolean>();
    for (const subj of subjectNames) {
      const rowMap = matrixMap.get(subj);
      const anyIncluded = TERM_CODES.some((tc) => {
        const cell = rowMap?.get(tc);
        return cell ? !cell.excluded : false;
      });
      status.set(subj, anyIncluded);
    }
    return status;
  }, [subjectNames, matrixMap]);

  const termExcludedStatus = useMemo(() => {
    const status = new Map<TermCode, boolean>();
    const includedSubjects = subjectNames.filter((s) =>
      subjectActiveStatus.get(s),
    );
    const basis = includedSubjects.length > 0 ? includedSubjects : subjectNames;

    for (const tc of TERM_CODES) {
      const allExcluded =
        basis.length > 0 &&
        basis.every((subj) => {
          const cell = matrixMap.get(subj)?.get(tc);
          return cell ? Boolean(cell.excluded) : true;
        });
      status.set(tc, allExcluded);
    }
    return status;
  }, [subjectNames, subjectActiveStatus, matrixMap]);

  const filledRows = useMemo(
    () =>
      gradeRows.filter(
        (r) =>
          !r.excluded &&
          r.grade.trim() !== "✕" &&
          r.subject.trim().length > 0 &&
          r.grade.trim().length > 0,
      ),
    [gradeRows],
  );

  // Collect reflected subjects with convertible scores for the chart
  const chartableRows = useMemo(() => {
    return gradeRows
      .filter((r) => !r.excluded && r.grade.trim() !== "✕")
      .map((r) => {
        const score = gradeToNumericScore(r.grade, level);
        if (score === null || !r.subject.trim()) return null;
        const { year, semester, termCode } = parseTermParts(r.term);
        return {
          ...r,
          subject: r.subject.trim(),
          year,
          semester,
          termCode,
          score,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [gradeRows, level]);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const r of chartableRows) set.add(r.subject);
    return Array.from(set);
  }, [chartableRows]);

  const activeSubjects = useMemo(() => {
    if (selectedSubjects.length === 0) return availableSubjects;
    const valid = selectedSubjects.filter((s) => availableSubjects.includes(s));
    return valid.length > 0 ? valid : availableSubjects;
  }, [selectedSubjects, availableSubjects]);

  const chartData = useMemo(() => {
    const terms = TERM_CODES.filter((tc) => {
      const { year, semester } = parseTermParts(tc);
      if (yearFilter !== "all" && year !== yearFilter) return false;
      if (semesterFilter !== "all" && semester !== semesterFilter) return false;
      return true;
    });

    return terms.map((tc) => {
      const point: Record<string, unknown> = {
        term: tc,
        termLabel: formatTermLabel(tc),
      };
      for (const subj of activeSubjects) {
        const match = chartableRows.find(
          (r) => r.termCode === tc && r.subject === subj,
        );
        if (match) {
          point[subj] = match.score;
          point[`__grade_${subj}`] = match.grade;
        }
      }
      return point;
    });
  }, [yearFilter, semesterFilter, activeSubjects, chartableRows]);

  const toggleSubjectRow = (subject: string) => {
    const currentlyActive = subjectActiveStatus.get(subject) ?? false;
    onChangeRows((prev) => {
      const next = [...prev];
      const existingTerms = new Set<TermCode>();
      for (let i = 0; i < next.length; i++) {
        const r = next[i]!;
        if (r.subject.trim() === subject) {
          const { termCode } = parseTermParts(r.term);
          existingTerms.add(termCode);
          if (currentlyActive) {
            // Mark entire subject excluded (✕)
            next[i] = { ...r, excluded: true, grade: "" };
          } else {
            // Re-enable subject only for active semester columns
            const colExcluded = termExcludedStatus.get(termCode) ?? false;
            next[i] = { ...r, excluded: colExcluded };
          }
        }
      }
      if (!currentlyActive) {
        const defaultExcl = getDefaultExcludedTerms(level);
        for (const tc of TERM_CODES) {
          if (!existingTerms.has(tc)) {
            const colExcluded =
              termExcludedStatus.get(tc) ?? defaultExcl.has(tc);
            next.push({
              id: `row-${subject}-${tc}-${Date.now()}`,
              term: tc,
              subject,
              grade: "",
              note: "",
              ...(colExcluded ? { excluded: true } : {}),
            });
          }
        }
      }
      return next;
    });
  };

  const toggleTermColumn = (termCode: TermCode) => {
    const currentlyExcluded = termExcludedStatus.get(termCode) ?? false;
    onChangeRows((prev) => {
      const next = [...prev];
      for (let i = 0; i < next.length; i++) {
        const r = next[i]!;
        const subj = r.subject.trim();
        const { termCode: cellTerm } = parseTermParts(r.term);
        if (cellTerm !== termCode) continue;
        if (!currentlyExcluded) {
          next[i] = { ...r, excluded: true, grade: "" };
        } else if (subjectActiveStatus.get(subj)) {
          next[i] = { ...r, excluded: false };
        }
      }
      return next;
    });
  };

  const toggleSingleCell = (subject: string, termCode: TermCode) => {
    onChangeRows((prev) => {
      const idx = prev.findIndex(
        (r) =>
          r.subject.trim() === subject &&
          parseTermParts(r.term).termCode === termCode,
      );
      if (idx >= 0) {
        const target = prev[idx]!;
        const nextExcluded = !target.excluded;
        const copy = [...prev];
        copy[idx] = {
          ...target,
          excluded: nextExcluded,
          ...(nextExcluded ? { grade: "" } : {}),
        };
        return copy;
      }
      return [
        ...prev,
        {
          id: `row-${subject}-${termCode}-${Date.now()}`,
          term: termCode,
          subject,
          grade: "",
          note: "",
          excluded: false,
        },
      ];
    });
  };

  const updateCellGrade = (
    subject: string,
    termCode: TermCode,
    grade: string,
  ) => {
    onChangeRows((prev) => {
      const idx = prev.findIndex(
        (r) =>
          r.subject.trim() === subject &&
          parseTermParts(r.term).termCode === termCode,
      );
      if (idx >= 0) {
        const target = prev[idx]!;
        const copy = [...prev];
        copy[idx] = { ...target, grade, excluded: false };
        return copy;
      }
      return [
        ...prev,
        {
          id: `row-${subject}-${termCode}-${Date.now()}`,
          term: termCode,
          subject,
          grade,
          note: "",
          excluded: false,
        },
      ];
    });
  };

  const applySemesterPreset = (presetTerms: ReadonlySet<TermCode>) => {
    onChangeRows((prev) => {
      return prev.map((r) => {
        const subj = r.subject.trim();
        const { termCode } = parseTermParts(r.term);
        const subjActive = subjectActiveStatus.get(subj) ?? true;
        const shouldExclude = !subjActive || presetTerms.has(termCode);
        return {
          ...r,
          excluded: shouldExclude,
          ...(shouldExclude ? { grade: "" } : {}),
        };
      });
    });
  };

  const handleAddSubject = () => {
    const clean = newSubject.trim().slice(0, 28);
    if (!clean || subjectNames.includes(clean)) {
      setNewSubject("");
      return;
    }
    const excludedSet = new Set<TermCode>(
      TERM_CODES.filter((tc) => termExcludedStatus.get(tc)),
    );
    const addedRows = createMatrixSubjectRows(
      clean,
      excludedSet,
      true,
      `row-custom-${Date.now()}`,
    );
    onChangeRows((prev) => [...prev, ...addedRows]);
    setNewSubject("");
  };

  const removeSubject = (subject: string) => {
    if (subjectNames.length <= 1) return;
    onChangeRows((prev) => prev.filter((r) => r.subject.trim() !== subject));
  };

  const toggleChartSubject = (subj: string) => {
    setSelectedSubjects((prev) => {
      if (prev.length === 0) return [subj];
      if (prev.includes(subj)) return prev.filter((s) => s !== subj);
      return [...prev, subj];
    });
  };

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 bg-surface-muted border-b border-border flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <GraduationCap className="w-4 h-4 text-accent-ink shrink-0" />
          <div>
            <p className="font-kr text-xs sm:text-sm font-bold text-ink">
              가. 1학년 1학기 ~ 3학년 2학기 학업 성취도 기록표{" "}
              <span className="text-accent-ink font-semibold">(자율)</span>
            </p>
            <p className="font-kr text-[11px] text-ink-subtle">
              반영되는 과목·학기만 성적을 선택하고, 미반영 과목이나 칸은{" "}
              <strong className="text-ink">✕</strong>로 비워 둘 수 있습니다.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onChangeRows(createSampleGradeRows(level));
              setSelectedSubjects([]);
            }}
            className="pg-btn px-2.5 py-1 text-xs font-kr"
            title="예시 성적 채워보기"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent-ink" />
            예시 채우기
          </button>
          {filledRows.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onChangeRows(createDefaultGradeRows(level));
                setSelectedSubjects([]);
              }}
              className="font-kr text-xs text-ink-subtle hover:text-ink px-1.5"
            >
              표 초기화
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="pg-btn px-2.5 py-1 text-xs"
          >
            {expanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                접기
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                펼치기 ({filledRows.length}칸 입력)
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="bg-surface divide-y divide-border">
          {/* Quick Admissions Reflection Presets */}
          <div className="px-4 py-2.5 bg-canvas/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-kr">
              <span className="text-ink-subtle font-medium mr-1">
                반영 학기 빠른 설정:
              </span>
              <button
                type="button"
                onClick={() => applySemesterPreset(new Set(["1-1", "3-2"]))}
                className="pg-btn px-2.5 py-1 text-[11px]"
              >
                고입 표준 (1-1 · 3-2 ✕)
              </button>
              <button
                type="button"
                onClick={() => applySemesterPreset(new Set(["3-2"]))}
                className="pg-btn px-2.5 py-1 text-[11px]"
              >
                대입 수시 표준 (3-2 ✕)
              </button>
              <button
                type="button"
                onClick={() => applySemesterPreset(new Set())}
                className="pg-btn px-2.5 py-1 text-[11px]"
              >
                전 학기(1-1~3-2) 반영
              </button>
            </div>
            <span className="font-kr text-[11px] text-ink-subtle">
              칸 클릭으로 <strong className="text-ink">반영 ↔ ✕ 미반영</strong>{" "}
              전환 가능
            </span>
          </div>

          {/* Fixed 1-1 through 3-2 Application-Style Grade Matrix */}
          <div>
            {/* Mobile Stacked Subject Cards (< md) */}
            <div className="md:hidden divide-y divide-border">
              {subjectNames.map((subj) => {
                const rowActive = subjectActiveStatus.get(subj) ?? false;
                const rowMap = matrixMap.get(subj);
                return (
                  <div
                    key={subj}
                    className={`p-3.5 space-y-2.5 ${
                      rowActive ? "bg-surface" : "bg-surface-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-kr text-sm font-bold truncate ${
                          rowActive
                            ? "text-ink"
                            : "text-ink-subtle line-through"
                        }`}
                      >
                        {subj}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleSubjectRow(subj)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded text-xs font-kr font-semibold border transition-colors ${
                            rowActive
                              ? "border-accent-border bg-accent-soft text-accent-ink"
                              : "border-border bg-surface text-ink-subtle"
                          }`}
                        >
                          {rowActive ? (
                            <>
                              <Check className="w-3 h-3" />
                              반영
                            </>
                          ) : (
                            <>
                              <X className="w-3 h-3" />
                              미반영
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={subjectNames.length <= 1}
                          onClick={() => removeSubject(subj)}
                          className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center text-ink-subtle hover:text-danger-ink disabled:opacity-30 rounded border border-border bg-surface"
                          aria-label={`${subj} 모바일 과목 행 삭제`}
                          title="과목 삭제"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {TERM_CODES.map((tc) => {
                        const cell = rowMap?.get(tc);
                        const isExcluded = cell
                          ? Boolean(cell.excluded)
                          : !rowActive;
                        const val = cell?.grade ?? "";

                        if (isExcluded) {
                          return (
                            <button
                              key={tc}
                              type="button"
                              onClick={() => toggleSingleCell(subj, tc)}
                              className="rounded-lg border border-dashed border-border-strong/70 bg-canvas/60 px-2.5 py-2 min-h-[44px] flex flex-col items-start justify-center gap-0.5 text-left text-ink-subtle hover:text-accent-ink hover:border-accent-border transition-colors"
                              aria-label={`${subj} ${formatTermLabel(tc)} 모바일 미반영 (클릭해 반영 전환)`}
                            >
                              <span className="font-kr text-[11px] font-medium text-ink-subtle">
                                {formatTermLabel(tc)}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-kr font-semibold">
                                <X className="w-3 h-3" />
                                미반영
                              </span>
                            </button>
                          );
                        }

                        return (
                          <div
                            key={tc}
                            className="rounded-lg border border-border bg-canvas px-2 py-1.5 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-kr text-[11px] font-medium text-ink-secondary">
                                {formatTermLabel(tc)}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleSingleCell(subj, tc)}
                                className="p-1 text-ink-subtle hover:text-danger-ink rounded"
                                aria-label={`${subj} ${formatTermLabel(tc)} 모바일 미반영으로 표시`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            <select
                              aria-label={`${subj} ${formatTermLabel(tc)} 모바일 성적`}
                              value={val}
                              onChange={(e) =>
                                updateCellGrade(subj, tc, e.target.value)
                              }
                              className={`w-full bg-surface border rounded px-2 py-1.5 text-base sm:text-xs font-mono-num focus:outline-none focus:border-accent ${
                                val
                                  ? "border-accent-border text-ink font-semibold"
                                  : "border-border text-ink-subtle"
                              }`}
                            >
                              <option value="">선택</option>
                              {gradeOptions.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Matrix Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse font-kr text-xs min-w-[740px]">
                <thead>
                  <tr className="border-b border-border bg-canvas text-ink-secondary">
                    <th
                      rowSpan={2}
                      className="py-2 px-3 font-semibold w-44 border-r border-border align-middle"
                    >
                      교과 · 과목 (반영 여부)
                    </th>
                    <th
                      colSpan={2}
                      className="py-1.5 px-2 font-semibold text-center border-r border-border"
                    >
                      1학년
                    </th>
                    <th
                      colSpan={2}
                      className="py-1.5 px-2 font-semibold text-center border-r border-border"
                    >
                      2학년
                    </th>
                    <th
                      colSpan={2}
                      className="py-1.5 px-2 font-semibold text-center border-r border-border"
                    >
                      3학년
                    </th>
                    <th
                      rowSpan={2}
                      className="py-2 px-2 font-semibold w-10 text-center align-middle"
                    >
                      삭제
                    </th>
                  </tr>
                  <tr className="border-b border-border bg-surface-muted/60 text-ink-secondary">
                    {TERM_CODES.map((tc) => {
                      const { semester } = parseTermParts(tc);
                      const colExcluded = termExcludedStatus.get(tc) ?? false;
                      return (
                        <th
                          key={tc}
                          className="py-1.5 px-1.5 font-medium text-center border-r border-border w-24"
                        >
                          <button
                            type="button"
                            onClick={() => toggleTermColumn(tc)}
                            className={`w-full inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded text-[11px] transition-colors ${
                              colExcluded
                                ? "bg-surface-muted text-ink-subtle line-through hover:text-ink"
                                : "text-ink hover:bg-accent-soft hover:text-accent-ink font-semibold"
                            }`}
                            title={
                              colExcluded
                                ? `${formatTermLabel(tc)} 미반영(✕) 상태 — 클릭하여 입력 열기`
                                : `${formatTermLabel(tc)} 반영 중 — 클릭하여 학기 전체 미반영(✕) 처리`
                            }
                          >
                            <span>{semester}학기</span>
                            {colExcluded && (
                              <X className="w-3 h-3 text-ink-subtle" />
                            )}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {subjectNames.map((subj) => {
                    const rowActive = subjectActiveStatus.get(subj) ?? false;
                    const rowMap = matrixMap.get(subj);

                    return (
                      <tr
                        key={subj}
                        className={`border-b border-border last:border-b-0 ${
                          rowActive ? "bg-surface" : "bg-surface-muted/40"
                        }`}
                      >
                        {/* Subject + Row Reflection Toggle */}
                        <td className="px-2.5 py-2 border-r border-border">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-medium truncate ${
                                rowActive
                                  ? "text-ink"
                                  : "text-ink-subtle line-through"
                              }`}
                              title={subj}
                            >
                              {subj}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleSubjectRow(subj)}
                              className={`shrink-0 inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                                rowActive
                                  ? "border-accent-border bg-accent-soft text-accent-ink hover:opacity-90"
                                  : "border-border bg-surface text-ink-subtle hover:text-ink"
                              }`}
                              title={
                                rowActive
                                  ? "반영 과목 (클릭 시 과목 전체 ✕ 미반영 전환)"
                                  : "미반영 과목 (클릭 시 성적 입력 활성화)"
                              }
                            >
                              {rowActive ? (
                                <>
                                  <Check className="w-2.5 h-2.5" />
                                  반영
                                </>
                              ) : (
                                <>
                                  <X className="w-2.5 h-2.5" />
                                  미반영
                                </>
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Fixed 1-1 ~ 3-2 Cells */}
                        {TERM_CODES.map((tc) => {
                          const cell = rowMap?.get(tc);
                          const isExcluded = cell
                            ? Boolean(cell.excluded)
                            : !rowActive;
                          const val = cell?.grade ?? "";

                          if (isExcluded) {
                            return (
                              <td
                                key={tc}
                                className="p-1 border-r border-border bg-surface-muted/75 text-center align-middle"
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleSingleCell(subj, tc)}
                                  className="w-full h-8 rounded border border-dashed border-border-strong/70 bg-canvas/50 flex items-center justify-center gap-1 text-ink-subtle hover:text-accent-ink hover:border-accent-border transition-colors"
                                  aria-label={`${subj} ${formatTermLabel(tc)} 미반영 (클릭해 반영 전환)`}
                                  title={`${subj} ${formatTermLabel(tc)} 미반영(✕) — 클릭하면 성적을 입력할 수 있습니다`}
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span className="text-[10px] font-medium">
                                    미반영
                                  </span>
                                </button>
                              </td>
                            );
                          }

                          return (
                            <td
                              key={tc}
                              className="p-1 border-r border-border align-middle"
                            >
                              <div className="flex items-center gap-1">
                                <select
                                  aria-label={`${subj} ${formatTermLabel(tc)} 성적`}
                                  value={val}
                                  onChange={(e) =>
                                    updateCellGrade(subj, tc, e.target.value)
                                  }
                                  className={`w-full bg-surface border rounded px-1.5 py-1.5 text-[11px] font-mono-num focus:outline-none focus:border-accent ${
                                    val
                                      ? "border-accent-border text-ink font-semibold"
                                      : "border-border text-ink-subtle"
                                  }`}
                                >
                                  <option value="">선택</option>
                                  {gradeOptions.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => toggleSingleCell(subj, tc)}
                                  className="p-1 text-ink-subtle hover:text-danger-ink shrink-0 rounded"
                                  title={`${subj} ${formatTermLabel(tc)} 칸 미반영(✕) 처리`}
                                  aria-label={`${subj} ${formatTermLabel(tc)} 미반영으로 표시`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          );
                        })}

                        <td className="p-1 text-center align-middle">
                          <button
                            type="button"
                            disabled={subjectNames.length <= 1}
                            onClick={() => removeSubject(subj)}
                            className="p-1 text-ink-subtle hover:text-danger-ink disabled:opacity-30"
                            aria-label={`${subj} 과목 행 삭제`}
                            title="과목 삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Add Reflected Subject Bar */}
            <div className="px-3.5 py-2.5 bg-canvas border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddSubject();
                    }
                  }}
                  maxLength={24}
                  placeholder="과목 추가 (예: 물리학Ⅰ, 세계사)"
                  className="pg-input px-2.5 py-1.5 text-base sm:text-xs flex-1 sm:flex-initial sm:w-56 min-w-0"
                />
                <button
                  type="button"
                  onClick={handleAddSubject}
                  disabled={!newSubject.trim()}
                  className="pg-btn px-3 py-1.5 min-h-[40px] sm:min-h-0 text-xs font-kr text-accent-ink disabled:opacity-40 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  반영 과목 추가
                </button>
              </div>
              <span className="font-kr text-[11px] text-ink-subtle">
                입력된 반영 성적: {filledRows.length}칸 (미반영 ✕ 칸은 면접
                질문에서 제외됨)
              </span>
            </div>
          </div>

          {/* Interactive Grade & Semester Subject Achievement Graph */}
          <div className="p-4 sm:p-5 bg-surface space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <LineChartIcon className="w-4 h-4 text-accent-ink shrink-0" />
                <div>
                  <h3 className="font-kr text-xs sm:text-sm font-bold text-ink">
                    학년 · 학기별 성적 성취도 추이 그래프
                  </h3>
                  <p className="font-kr text-[11px] text-ink-subtle">
                    반영된 과목의 1학년 1학기~3학년 2학기 성적 변화 추이입니다.
                    (위쪽일수록 높은 성취도)
                  </p>
                </div>
              </div>
            </div>

            {/* Filters: Year, Semester, Subject Selection */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-md">
                  {(
                    [
                      { id: "all", label: "전체 학년" },
                      { id: "1", label: "1학년" },
                      { id: "2", label: "2학년" },
                      { id: "3", label: "3학년" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setYearFilter(item.id)}
                      className={`px-2.5 py-1 text-xs font-kr rounded transition-colors ${
                        yearFilter === item.id
                          ? "bg-surface text-ink font-semibold shadow-sm"
                          : "text-ink-subtle hover:text-ink"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-md">
                  {(
                    [
                      { id: "all", label: "전체 학기" },
                      { id: "1", label: "1학기" },
                      { id: "2", label: "2학기" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSemesterFilter(item.id)}
                      className={`px-2.5 py-1 text-xs font-kr rounded transition-colors ${
                        semesterFilter === item.id
                          ? "bg-surface text-ink font-semibold shadow-sm"
                          : "text-ink-subtle hover:text-ink"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {availableSubjects.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-kr text-[11px] text-ink-subtle mr-1">
                    과목 선택:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjects([])}
                    className={`px-2.5 py-1 text-xs font-kr rounded-md border transition-colors ${
                      selectedSubjects.length === 0
                        ? "border-accent bg-accent-soft text-accent-ink font-semibold"
                        : "border-border bg-surface text-ink-muted hover:text-ink"
                    }`}
                  >
                    전체 과목
                  </button>
                  {availableSubjects.map((subj, sIdx) => {
                    const active =
                      selectedSubjects.length === 0 ||
                      selectedSubjects.includes(subj);
                    const color = LINE_COLORS[sIdx % LINE_COLORS.length]!;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => toggleChartSubject(subj)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-kr rounded-md border transition-colors ${
                          active
                            ? "border-border-strong bg-surface text-ink font-semibold"
                            : "border-border bg-surface-muted text-ink-subtle opacity-60 hover:opacity-100"
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: color }}
                        />
                        {subj}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {chartableRows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border-strong bg-canvas px-4 py-8 text-center space-y-2.5">
                <p className="font-kr text-xs text-ink-muted">
                  위 표의 반영 과목·학기 칸에서 성취도를 한 개 이상 선택하면
                  1학년 1학기~3학년 2학기 성적 그래프가 표시됩니다.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onChangeRows(createSampleGradeRows(level));
                    setSelectedSubjects([]);
                  }}
                  className="pg-btn px-3 py-1.5 text-xs font-kr mx-auto"
                >
                  <Sparkles className="w-3.5 h-3.5 text-accent-ink" />
                  예시 성적으로 그래프 미리보기
                </button>
              </div>
            ) : (
              <div className="w-full h-56 sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 10, right: 10, left: -14, bottom: 4 }}
                  >
                    <CartesianGrid
                      stroke={palette.border}
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="term"
                      tick={{ fill: palette.inkSubtle, fontSize: 11 }}
                      axisLine={{ stroke: palette.border }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={level === "high" ? [1, 5] : [1, 9]}
                      ticks={
                        level === "high" ? [1, 2, 3, 4, 5] : [1, 3, 5, 7, 9]
                      }
                      tickFormatter={(val: number) =>
                        formatNumericScoreLabel(val, level)
                      }
                      tick={{ fill: palette.inkSubtle, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<GradeTooltip level={level} />} />
                    {activeSubjects.map((subj) => {
                      const origIdx = Math.max(
                        0,
                        availableSubjects.indexOf(subj),
                      );
                      const color = LINE_COLORS[origIdx % LINE_COLORS.length]!;
                      return (
                        <Line
                          key={subj}
                          type="monotone"
                          dataKey={subj}
                          name={subj}
                          stroke={color}
                          strokeWidth={2.25}
                          connectNulls
                          dot={{
                            r: 4,
                            fill: palette.surface,
                            stroke: color,
                            strokeWidth: 2,
                          }}
                          activeDot={{ r: 6, fill: color }}
                        />
                      );
                    })}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
