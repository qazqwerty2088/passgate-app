import { useState } from "react";
import { GraduationCap, School, ChevronDown, ChevronUp } from "lucide-react";
import {
  HIGH_SCHOOL_TYPES,
  UNIVERSITY_TYPES,
  type SchoolTypeInfo,
} from "@/lib/passgate/schoolTypesGuide";
import type { InterviewLevel } from "@/lib/passgate/types";

type Props = {
  initialLevel?: InterviewLevel;
  defaultOpen?: boolean;
  compact?: boolean;
  onQuickSearch?: (keyword: string, level: InterviewLevel) => void;
};

export default function SchoolTypesPanel({
  initialLevel = "high",
  defaultOpen = false,
  compact = false,
  onQuickSearch,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState<InterviewLevel>(initialLevel);

  const list: SchoolTypeInfo[] =
    activeTab === "high" ? HIGH_SCHOOL_TYPES : UNIVERSITY_TYPES;

  return (
    <div className="rounded-xl border border-border bg-surface overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 sm:gap-4 text-left hover:bg-surface-hover transition-colors min-h-[52px]"
      >
        <div className="space-y-0.5 min-w-0">
          <p className="font-kr text-sm font-bold text-ink flex items-center gap-2">
            <School className="w-4 h-4 text-accent-ink shrink-0" />
            고등학교 · 대학교 종류와 특징 안내
          </p>
          <p className="font-kr text-xs text-ink-subtle truncate">
            일반고 · 특목고(과고·외고·국제고·마이스터고) · 자사고 · 특성화고 ·
            4년제 · 과기원 · 교대/사관 · 전문대 차이 한눈에 보기
          </p>
        </div>
        <span className="inline-flex items-center gap-1 font-kr text-xs font-medium text-accent-ink shrink-0 whitespace-nowrap">
          {open ? "접기" : "종류별 설명 보기"}
          {open ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {open && (
        <div className="border-t border-border p-4 sm:p-5 space-y-4 bg-canvas/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex sm:inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg w-full sm:w-auto overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setActiveTab("high")}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap min-h-[40px] sm:min-h-0 ${
                  activeTab === "high"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                <School className="w-3.5 h-3.5" />
                고등학교 종류 ({HIGH_SCHOOL_TYPES.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("univ")}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-kr font-medium rounded-md transition-colors whitespace-nowrap min-h-[40px] sm:min-h-0 ${
                  activeTab === "univ"
                    ? "bg-surface text-ink shadow-sm font-semibold"
                    : "text-ink-subtle hover:text-ink"
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                대학교 종류 ({UNIVERSITY_TYPES.length})
              </button>
            </div>
            <p className="font-kr text-xs text-ink-subtle">
              원하는 학교를 검색할 때 줄임말(예: 전남외고, 외대부고, 고대,
              연대)로도 검색할 수 있습니다.
            </p>
          </div>

          <div
            className={`grid grid-cols-1 ${compact ? "" : "md:grid-cols-2"} gap-3.5`}
          >
            {list.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-border bg-surface p-4 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-border">
                    <div>
                      <h3 className="font-kr text-sm font-bold text-ink">
                        {item.title}
                      </h3>
                      <p className="font-kr text-[11px] text-ink-subtle mt-0.5">
                        예: {item.examples.join(" / ")}
                      </p>
                    </div>
                  </div>

                  <p className="font-kr text-xs text-ink-secondary leading-relaxed">
                    {item.summary}
                  </p>

                  <dl className="space-y-1.5 font-kr text-xs leading-relaxed">
                    <div>
                      <dt className="inline font-semibold text-ink">
                        교육과정 · 운영:{" "}
                      </dt>
                      <dd className="inline text-ink-muted">
                        {item.curriculumFocus}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-ink">
                        선발 · 진학 경로:{" "}
                      </dt>
                      <dd className="inline text-ink-muted">
                        {item.admissionRoute}
                      </dd>
                    </div>
                    <div className="rounded-md bg-accent-soft border border-accent-border px-2.5 py-2 text-ink-secondary">
                      <dt className="inline font-semibold text-accent-ink">
                        면접 평가 포인트:{" "}
                      </dt>
                      <dd className="inline">{item.interviewFocus}</dd>
                    </div>
                  </dl>
                </div>

                {onQuickSearch && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onQuickSearch(item.searchHintKeyword, item.level)
                      }
                      className="font-kr text-xs font-semibold text-accent-ink hover:underline"
                    >
                      해당 유형 학교 찾아보기 →
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
