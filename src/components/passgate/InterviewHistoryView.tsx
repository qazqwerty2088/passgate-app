import { useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  History,
  LineChart as LineChartIcon,
  Search,
  Trash2,
} from "lucide-react";
import { INTERVIEWER_CATALOG } from "@/lib/passgate/cosmetics";
import type {
  InterviewHistoryEntry,
  InterviewLevel,
} from "@/lib/passgate/types";

type Props = {
  entries: InterviewHistoryEntry[];
  onDeleteEntry: (id: string) => void;
  onStartInterview: () => void;
  onOpenGrowth: () => void;
};

function formatDateTime(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}.${m}.${day} ${hh}:${mm}`;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  if (m <= 0) return `${s}초`;
  return `${m}분 ${s}초`;
}

function getInterviewerName(
  id: InterviewHistoryEntry["interviewerId"],
): string {
  return (
    INTERVIEWER_CATALOG.find((item) => item.id === id)?.roleTitle ??
    "담당 면접관"
  );
}

function scoreColorClass(score: number): string {
  if (score >= 80) return "text-success";
  if (score >= 60) return "text-accent-ink";
  if (score >= 45) return "text-warning-ink";
  return "text-danger-ink";
}

export default function InterviewHistoryView({
  entries,
  onDeleteEntry,
  onStartInterview,
  onOpenGrowth,
}: Props) {
  const [levelFilter, setLevelFilter] = useState<InterviewLevel | "all">("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(
    () => entries[0]?.id ?? null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (levelFilter !== "all" && entry.level !== levelFilter) return false;
      if (!clean) return true;
      const schoolText = (entry.targetSchool || "자유 면접").toLowerCase();
      return (
        schoolText.includes(clean) ||
        entry.advice.toLowerCase().includes(clean) ||
        entry.items.some((it) => it.question.toLowerCase().includes(clean))
      );
    });
  }, [entries, levelFilter, query]);

  const summary = useMemo(() => {
    if (entries.length === 0) {
      return { count: 0, avg: null, best: null, latest: null };
    }
    const sum = entries.reduce((acc, item) => acc + item.overallScore, 0);
    const best = entries.reduce(
      (mx, item) => Math.max(mx, item.overallScore),
      0,
    );
    return {
      count: entries.length,
      avg: Math.round(sum / entries.length),
      best,
      latest: entries[0]?.overallScore ?? null,
    };
  }, [entries]);

  return (
    <section className="space-y-6 animate-pg-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            이전 면접 기록
          </h1>
          <p className="font-kr text-sm text-ink-muted mt-1">
            완료한 모의면접별 종합 점수, 영역별 세부 평가, 질문과 내 답변을
            언제든 다시 살펴볼 수 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={onOpenGrowth}
            className="pg-btn flex-1 sm:flex-initial px-3.5 py-2 text-xs font-kr min-h-[40px] sm:min-h-0"
          >
            <LineChartIcon className="w-3.5 h-3.5 text-accent-ink" />
            성장 그래프 보기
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

      {/* Summary Strip */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="pg-card p-3.5 sm:p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">총 완료 횟수</dt>
          <dd className="font-mono-num text-xl font-bold text-ink">
            {summary.count}회
          </dd>
        </div>
        <div className="pg-card p-3.5 sm:p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">최근 면접 점수</dt>
          <dd className="font-mono-num text-xl font-bold text-ink">
            {summary.latest !== null ? `${summary.latest}점` : "—"}
          </dd>
        </div>
        <div className="pg-card p-3.5 sm:p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">전체 평균 점수</dt>
          <dd className="font-mono-num text-xl font-bold text-ink">
            {summary.avg !== null ? `${summary.avg}점` : "—"}
          </dd>
        </div>
        <div className="pg-card p-3.5 sm:p-4 space-y-1">
          <dt className="font-kr text-xs text-ink-subtle">역대 최고 점수</dt>
          <dd className="font-mono-num text-xl font-bold text-accent-ink">
            {summary.best !== null ? `${summary.best}점` : "—"}
          </dd>
        </div>
      </dl>

      {entries.length === 0 ? (
        <div className="py-14 px-6 text-center space-y-4 border border-dashed border-border-strong rounded-xl bg-surface">
          <div className="w-11 h-11 rounded-xl bg-accent-soft border border-accent-border flex items-center justify-center mx-auto">
            <History className="w-5 h-5 text-accent-ink" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-kr text-base font-bold text-ink">
              아직 저장된 면접 기록이 없습니다
            </h2>
            <p className="font-kr text-xs text-ink-muted leading-relaxed">
              모의면접을 끝까지 완료하고 평가 리포트를 받으면 날짜, 지원 학교,
              문항별 답변과 개선 포인트가 자동으로 기록됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartInterview}
            className="pg-btn-primary px-5 py-2.5 text-xs font-kr"
          >
            첫 모의면접 시작하기
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <>
          {/* Filter Controls */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="학교명 또는 질문 키워드로 이전 기록 검색…"
                className="pg-input w-full pl-10 pr-4 py-2 font-kr text-base sm:text-sm min-h-[42px] sm:min-h-0"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg shrink-0 w-full sm:w-auto overflow-x-auto scrollbar-none">
              {(
                [
                  { id: "all", label: "전체" },
                  { id: "high", label: "고등학교" },
                  { id: "univ", label: "대학교" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLevelFilter(tab.id)}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap min-h-[36px] sm:min-h-0 ${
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

          {filtered.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-border-strong rounded-xl bg-surface">
              <p className="font-kr text-sm text-ink-muted">
                검색 조건에 맞는 면접 기록이 없습니다.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-surface overflow-hidden">
              {filtered.map((entry) => {
                const isOpen = expandedId === entry.id;
                const isConfirmingDelete = confirmDeleteId === entry.id;
                return (
                  <div key={entry.id} className="p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-kr text-ink-subtle">
                          <span className="font-mono-num">
                            {formatDateTime(entry.completedAt)}
                          </span>
                          <span>·</span>
                          <span className="font-medium text-accent-ink">
                            {entry.level === "high" ? "고입" : "대입"}
                          </span>
                          <span>·</span>
                          <span>{getInterviewerName(entry.interviewerId)}</span>
                          <span>·</span>
                          <span>{entry.modeLabel}</span>
                          <span>·</span>
                          <span className="font-mono-num">
                            {formatDuration(entry.durationSec)}
                          </span>
                        </div>

                        <h2 className="font-kr text-base font-bold text-ink truncate">
                          {entry.targetSchool || "자유 주제 모의면접"}
                        </h2>

                        <p className="font-kr text-xs text-ink-muted line-clamp-1">
                          {entry.urgentFixLine || entry.advice}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 shrink-0">
                        <div className="flex items-center gap-3 text-xs font-kr text-ink-muted">
                          <span>
                            내용{" "}
                            <strong className="font-mono-num text-ink">
                              {entry.contentAvg}
                            </strong>
                          </span>
                          <span>
                            논리{" "}
                            <strong className="font-mono-num text-ink">
                              {entry.clarityAvg}
                            </strong>
                          </span>
                          <span>
                            태도{" "}
                            <strong className="font-mono-num text-ink">
                              {entry.attitudeAvg}
                            </strong>
                          </span>
                          <span className="text-ink-subtle">
                            · {entry.answeredCount}/{entry.totalCount}문항
                          </span>
                        </div>

                        <div className="text-right min-w-[64px]">
                          <span
                            className={`font-mono-num text-xl font-bold ${scoreColorClass(entry.overallScore)}`}
                          >
                            {entry.overallScore}
                          </span>
                          <span className="font-mono-num text-xs text-ink-subtle ml-0.5">
                            점
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isOpen ? null : entry.id)
                            }
                            className="pg-btn px-3 py-1.5 text-xs font-kr min-h-[40px] sm:min-h-0"
                          >
                            {isOpen ? "접기" : "상세 보기"}
                            {isOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteEntry(entry.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-kr font-semibold rounded-lg bg-danger text-white min-h-[40px] sm:min-h-0"
                              >
                                삭제 확인
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="pg-btn px-2 py-1.5 text-xs font-kr min-h-[40px] sm:min-h-0"
                              >
                                취소
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              className="pg-btn p-2 sm:p-1.5 text-ink-subtle hover:text-danger-ink min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0"
                              title="이 기록 삭제"
                              aria-label="이 기록 삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="pt-4 border-t border-border space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="rounded-lg border border-success-border bg-success-soft p-3.5 space-y-1">
                            <p className="font-kr text-xs font-semibold text-success-ink">
                              당시 강점 평가
                            </p>
                            <p className="font-kr text-xs text-ink leading-relaxed">
                              {entry.praiseLine}
                            </p>
                          </div>
                          <div className="rounded-lg border border-danger-border bg-danger-soft p-3.5 space-y-1">
                            <p className="font-kr text-xs font-semibold text-danger-ink">
                              당시 보완 포인트
                            </p>
                            <p className="font-kr text-xs text-ink leading-relaxed">
                              {entry.urgentFixLine}
                            </p>
                          </div>
                        </div>

                        {entry.advice && (
                          <div className="rounded-lg border border-border bg-surface-muted p-3.5 space-y-1">
                            <p className="font-kr text-xs font-semibold text-ink-muted">
                              면접관 종합 총평
                            </p>
                            <p className="font-kr text-xs sm:text-sm text-ink leading-relaxed">
                              {entry.advice}
                            </p>
                          </div>
                        )}

                        {entry.items.length > 0 && (
                          <div className="space-y-2.5">
                            <p className="font-kr text-xs font-semibold text-ink-muted">
                              문항별 질문 · 내 답변 기록 ({entry.items.length}
                              문항)
                            </p>
                            <div className="space-y-2.5">
                              {entry.items.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-lg border border-border bg-canvas/50 p-3.5 space-y-2"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <p className="font-kr text-xs sm:text-sm font-bold text-ink leading-snug">
                                      <span className="font-mono-num text-accent-ink mr-1.5">
                                        Q{idx + 1}.
                                      </span>
                                      {item.question}
                                    </p>
                                    <span
                                      className={`font-mono-num text-xs font-bold shrink-0 ${scoreColorClass(item.scores.total)}`}
                                    >
                                      {item.skipped
                                        ? "건너뜀"
                                        : `${item.scores.total}점`}
                                    </span>
                                  </div>

                                  <p className="font-kr text-xs text-ink-secondary leading-relaxed">
                                    <strong className="text-ink">
                                      내 답변:{" "}
                                    </strong>
                                    {item.answer
                                      ? `“${item.answer}”`
                                      : "(답변 없음)"}
                                  </p>

                                  {item.comment && (
                                    <p className="font-kr text-xs text-ink-muted leading-relaxed">
                                      <strong className="text-ink-secondary">
                                        코멘트:{" "}
                                      </strong>
                                      {item.comment}
                                    </p>
                                  )}

                                  {item.exampleAnswer && (
                                    <p className="font-kr text-xs text-accent-ink leading-relaxed">
                                      <strong>권장 방향: </strong>
                                      {item.exampleAnswer}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
