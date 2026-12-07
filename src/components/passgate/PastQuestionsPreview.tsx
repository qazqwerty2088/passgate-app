import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Search,
} from "lucide-react";
import type { InterviewLevel } from "@/lib/passgate/types";
import {
  filterPastQuestions,
  PAST_QUESTION_CATEGORIES,
  type PastQuestionCategory,
} from "@/lib/passgate/pastQuestions";

type Props = {
  onTryGuest?: () => void;
  onFocusLogin?: () => void;
};

export default function PastQuestionsPreview({
  onTryGuest,
  onFocusLogin,
}: Props) {
  const [levelFilter, setLevelFilter] = useState<InterviewLevel | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<
    PastQuestionCategory | "all"
  >("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>("pq-high-1");

  const filtered = useMemo(
    () => filterPastQuestions(query, levelFilter, categoryFilter),
    [query, levelFilter, categoryFilter],
  );

  return (
    <section
      id="prelogin-past-questions"
      aria-label="로그인 전 기출 질문 미리보기"
      className="pg-card p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-3 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-accent-ink shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold text-ink">
              로그인 전 기출 질문 미리보기
            </h2>
          </div>
          <p className="font-kr text-xs text-ink-muted leading-relaxed">
            실제 고입·대입 면접에서 자주 출제되는 기출 질문과 꼬리질문 흐름을
            로그인 없이 먼저 확인해 보세요.
          </p>
        </div>

        <span className="font-mono-num text-xs text-ink-subtle shrink-0 whitespace-nowrap">
          기출 {filtered.length}문항
        </span>
      </div>

      {/* Filters */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="기출 키워드 검색 (예: 외고, 세특, 갈등, 실패, 전공)…"
              aria-label="기출 질문 검색"
              className="pg-input w-full pl-9 pr-3 py-2 font-kr text-base sm:text-xs min-h-[42px] sm:min-h-0"
            />
          </div>

          <div
            className="flex sm:inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg shrink-0 w-full sm:w-auto overflow-x-auto scrollbar-none"
            role="tablist"
            aria-label="기출 입시 단계 선택"
          >
            {(
              [
                { id: "all", label: "전체" },
                { id: "high", label: "고등학교 입시" },
                { id: "univ", label: "대학교 입시" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={levelFilter === tab.id}
                onClick={() => setLevelFilter(tab.id)}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 sm:py-1 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-0 ${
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

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0 sm:flex-wrap">
          {PAST_QUESTION_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 sm:px-2.5 py-1.5 sm:py-1 text-xs sm:text-[11px] font-kr rounded-md border transition-colors whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-0 ${
                  active
                    ? "border-accent bg-accent-soft text-accent-ink font-semibold"
                    : "border-border bg-surface text-ink-muted hover:text-ink"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question List */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface-muted/50 py-8 px-4 text-center space-y-2">
          <p className="font-kr text-xs text-ink-muted">
            “{query}” 조건에 맞는 기출 질문이 없습니다.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setLevelFilter("all");
              setCategoryFilter("all");
            }}
            className="font-kr text-xs font-semibold text-accent-ink hover:underline"
          >
            필터 초기화
          </button>
        </div>
      ) : (
        <div className="max-h-[420px] sm:max-h-[460px] overflow-y-auto scrollbar-thin space-y-2.5 px-1.5 sm:px-2.5 py-2 -mx-1.5 sm:-mx-2.5">
          {filtered.map((item) => {
            const isOpen = expandedId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border bg-surface transition-all duration-200 ease-out hover:scale-[1.01] sm:hover:scale-[1.02] motion-reduce:hover:scale-100 hover:shadow-md hover:border-border-strong ${
                  isOpen
                    ? "border-accent-border shadow-sm"
                    : "border-border shadow-2xs"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedId(isOpen ? null : item.id)}
                  className="w-full text-left px-3.5 sm:px-4 py-3.5 rounded-xl hover:bg-surface-hover/60 transition-colors flex items-start justify-between gap-3 min-h-[52px]"
                >
                  <div className="space-y-1.5 min-w-0">
                    {/* Clean unboxed typographic metadata */}
                    <div className="flex flex-wrap items-center gap-1.5 font-kr text-[11px] text-ink-subtle">
                      <span className="font-semibold text-accent-ink">
                        {item.level === "high" ? "고입" : "대입"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.schoolTypeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.categoryLabel}</span>
                    </div>
                    <p className="font-kr text-xs sm:text-[13px] font-semibold text-ink leading-relaxed">
                      “{item.question}”
                    </p>
                  </div>

                  <span className="shrink-0 mt-1 text-ink-subtle">
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2.5 border-t border-border/60 bg-surface-muted/45 rounded-b-xl space-y-2.5 text-xs font-kr">
                    <div className="rounded-lg border border-accent-border bg-accent-soft/70 px-3 py-2 space-y-0.5">
                      <p className="text-[11px] font-semibold text-accent-ink">
                        실제 이어지는 예상 꼬리질문
                      </p>
                      <p className="text-ink leading-relaxed">
                        “{item.followUp}”
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-0.5">
                        <p className="text-[11px] font-semibold text-ink">
                          출제 의도
                        </p>
                        <p className="text-[11px] text-ink-muted leading-relaxed">
                          {item.intent}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-[11px] font-semibold text-ink">
                          답변 핵심 포인트
                        </p>
                        <p className="text-[11px] text-ink-muted leading-relaxed">
                          {item.tip}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer CTA */}
      <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-kr">
        <p className="text-[11px] text-ink-subtle">
          로그인하면 내 지원 학교와 학생부·자소서에 맞춘 실전 질문이 생성됩니다.
        </p>
        <div className="flex items-center gap-3 shrink-0">
          {onTryGuest && (
            <button
              type="button"
              onClick={onTryGuest}
              className="font-semibold text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
            >
              게스트로 체험
            </button>
          )}
          {onFocusLogin && (
            <button
              type="button"
              onClick={onFocusLogin}
              className="inline-flex items-center gap-1 font-semibold text-accent-ink hover:underline whitespace-nowrap"
            >
              무료 1회 면접 시작
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
