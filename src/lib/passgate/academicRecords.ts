import type {
  AcademicGradeRow,
  AcademicRecords,
  InterviewLevel,
} from "./types.ts";

export const HIGH_GRADE_OPTIONS = ["A", "B", "C", "D", "E", "P(이수)"] as const;
export const UNIV_GRADE_OPTIONS = [
  "1등급",
  "2등급",
  "3등급",
  "4등급",
  "5등급",
  "6등급",
  "7등급",
  "8등급",
  "9등급",
  "A(진로선택)",
  "B(진로선택)",
  "C(진로선택)",
] as const;

export const GRADE_YEARS = ["1", "2", "3"] as const;
export const SEMESTERS = ["1", "2"] as const;
export const TERM_CODES = ["1-1", "1-2", "2-1", "2-2", "3-1", "3-2"] as const;

export type GradeYear = (typeof GRADE_YEARS)[number];
export type SemesterNum = (typeof SEMESTERS)[number];
export type TermCode = (typeof TERM_CODES)[number];

export const HIGH_SUBJECT_OPTIONS = [
  "국어",
  "수학",
  "영어",
  "사회·역사",
  "과학",
  "정보·기술가정",
  "제2외국어",
  "한문",
] as const;

export const UNIV_SUBJECT_OPTIONS = [
  "국어",
  "수학",
  "영어",
  "한국사",
  "통합사회·사탐",
  "통합과학·과탐",
  "정보·프로그래밍",
  "진로·전공선택",
  "제2외국어",
] as const;

export function getSubjectPresets(level: InterviewLevel): readonly string[] {
  return level === "high" ? HIGH_SUBJECT_OPTIONS : UNIV_SUBJECT_OPTIONS;
}

export function parseTermParts(term: string): {
  year: GradeYear;
  semester: SemesterNum;
  termCode: TermCode;
} {
  const m = term.match(/([123])\s*[-학년.\s]\s*([12])/);
  const year: GradeYear =
    m && (m[1] === "1" || m[1] === "2" || m[1] === "3") ? m[1] : "2";
  const semester: SemesterNum =
    m && (m[2] === "1" || m[2] === "2") ? m[2] : "1";
  const termCode = `${year}-${semester}` as TermCode;
  return { year, semester, termCode };
}

export function formatTermCode(
  year: GradeYear,
  semester: SemesterNum,
): TermCode {
  return `${year}-${semester}` as TermCode;
}

export function formatTermLabel(termCode: string): string {
  const { year, semester } = parseTermParts(termCode);
  return `${year}학년 ${semester}학기`;
}

export function gradeToNumericScore(
  grade: string,
  level: InterviewLevel,
): number | null {
  const clean = grade.trim();
  if (!clean) return null;

  if (level === "high") {
    if (clean === "A") return 5;
    if (clean === "B") return 4;
    if (clean === "C") return 3;
    if (clean === "D") return 2;
    if (clean === "E") return 1;
    if (clean.startsWith("P")) return 4.5;
    const rankMatch = clean.match(/^([1-9])등급$/);
    if (rankMatch) {
      const rank = Number.parseInt(rankMatch[1]!, 10);
      return Math.max(1, Math.min(5, Math.round((10 - rank) * 0.55 * 10) / 10));
    }
    return null;
  }

  const rankMatch = clean.match(/^([1-9])등급$/);
  if (rankMatch) {
    const rank = Number.parseInt(rankMatch[1]!, 10);
    return 10 - rank; // 1등급 -> 9, 9등급 -> 1
  }
  if (clean.startsWith("A")) return 8.5;
  if (clean.startsWith("B")) return 6.5;
  if (clean.startsWith("C")) return 4.5;
  if (clean === "D") return 3;
  if (clean === "E") return 1.5;
  if (clean.startsWith("P")) return 8;
  return null;
}

export function formatNumericScoreLabel(
  score: number,
  level: InterviewLevel,
): string {
  if (level === "high") {
    if (score >= 4.75) return "A";
    if (score >= 3.75) return "B";
    if (score >= 2.75) return "C";
    if (score >= 1.75) return "D";
    return "E";
  }
  const rank = Math.max(1, Math.min(9, Math.round(10 - score)));
  return `${rank}등급`;
}

export type SubjectMatrixConfig = {
  subject: string;
  defaultIncluded: boolean;
};

export function getDefaultSubjectConfigs(
  level: InterviewLevel,
): SubjectMatrixConfig[] {
  if (level === "high") {
    return [
      { subject: "국어", defaultIncluded: true },
      { subject: "수학", defaultIncluded: true },
      { subject: "영어", defaultIncluded: true },
      { subject: "사회·역사", defaultIncluded: true },
      { subject: "과학", defaultIncluded: true },
      { subject: "도덕", defaultIncluded: false },
      { subject: "정보·기술가정", defaultIncluded: false },
      { subject: "제2외국어·한문", defaultIncluded: false },
    ];
  }
  return [
    { subject: "국어", defaultIncluded: true },
    { subject: "수학", defaultIncluded: true },
    { subject: "영어", defaultIncluded: true },
    { subject: "한국사", defaultIncluded: true },
    { subject: "통합사회·사탐", defaultIncluded: true },
    { subject: "통합과학·과탐", defaultIncluded: true },
    { subject: "정보·프로그래밍", defaultIncluded: false },
    { subject: "진로·전공선택", defaultIncluded: false },
    { subject: "제2외국어·한문", defaultIncluded: false },
  ];
}

export function getDefaultExcludedTerms(level: InterviewLevel): Set<TermCode> {
  return level === "high" ? new Set(["1-1", "3-2"]) : new Set(["3-2"]);
}

export function createMatrixSubjectRows(
  subject: string,
  excludedTerms: ReadonlySet<TermCode>,
  included = true,
  prefix = "row",
): AcademicGradeRow[] {
  const safeSlug = subject.replace(/\s+/g, "_");
  return TERM_CODES.map((term) => {
    const isExcluded = !included || excludedTerms.has(term);
    return {
      id: `${prefix}-${safeSlug}-${term}`,
      term,
      subject,
      grade: "",
      note: "",
      ...(isExcluded ? { excluded: true } : {}),
    };
  });
}

export function createDefaultGradeRows(
  level: InterviewLevel,
): AcademicGradeRow[] {
  const configs = getDefaultSubjectConfigs(level);
  const excludedTerms = getDefaultExcludedTerms(level);
  const rows: AcademicGradeRow[] = [];
  for (const cfg of configs) {
    rows.push(
      ...createMatrixSubjectRows(
        cfg.subject,
        excludedTerms,
        cfg.defaultIncluded,
        `row-${level}`,
      ),
    );
  }
  return rows;
}

export function createSampleGradeRows(
  level: InterviewLevel,
): AcademicGradeRow[] {
  const sampleGrades: Record<string, Record<string, string>> = level === "high"
    ? {
        국어: { "1-2": "B", "2-1": "A", "2-2": "A", "3-1": "A" },
        수학: { "1-2": "B", "2-1": "B", "2-2": "A", "3-1": "A" },
        영어: { "1-2": "A", "2-1": "A", "2-2": "A", "3-1": "A" },
        "사회·역사": { "1-2": "B", "2-1": "A", "2-2": "A", "3-1": "B" },
        과학: { "1-2": "B", "2-1": "B", "2-2": "A", "3-1": "A" },
      }
    : {
        국어: {
          "1-1": "3등급",
          "1-2": "2등급",
          "2-1": "2등급",
          "2-2": "2등급",
          "3-1": "1등급",
        },
        수학: {
          "1-1": "3등급",
          "1-2": "3등급",
          "2-1": "2등급",
          "2-2": "1등급",
          "3-1": "1등급",
        },
        영어: {
          "1-1": "2등급",
          "1-2": "2등급",
          "2-1": "1등급",
          "2-2": "1등급",
          "3-1": "1등급",
        },
        한국사: {
          "1-1": "2등급",
          "1-2": "2등급",
          "2-1": "1등급",
          "2-2": "2등급",
          "3-1": "1등급",
        },
        "통합사회·사탐": {
          "1-1": "2등급",
          "1-2": "2등급",
          "2-1": "2등급",
          "2-2": "1등급",
          "3-1": "2등급",
        },
        "통합과학·과탐": {
          "1-1": "3등급",
          "1-2": "2등급",
          "2-1": "2등급",
          "2-2": "1등급",
          "3-1": "1등급",
        },
      };

  return createDefaultGradeRows(level).map((row) => {
    if (row.excluded) return row;
    const presetGrade = sampleGrades[row.subject]?.[row.term] ?? "";
    return {
      ...row,
      grade: presetGrade,
    };
  });
}

export function getFilledGradeRows(
  records?: AcademicRecords | null,
): AcademicGradeRow[] {
  if (!records || !Array.isArray(records.gradeRows)) return [];
  return records.gradeRows.filter(
    (r) =>
      !r.excluded &&
      r.grade.trim() !== "✕" &&
      r.subject.trim().length > 0 &&
      (r.grade.trim().length > 0 || r.note.trim().length > 0),
  );
}

export function getCombinedRecordText(
  records?: AcademicRecords | null,
): string {
  if (!records) return "";
  return [
    records.subjectNotes,
    records.creativeActivities,
    records.behaviorReading,
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n");
}

export function hasAcademicRecordsContent(
  records?: AcademicRecords | null,
): boolean {
  if (!records) return false;
  if (getFilledGradeRows(records).length > 0) return true;
  return getCombinedRecordText(records).length > 0;
}

export function formatAcademicRecordsForPrompt(
  records?: AcademicRecords | null,
): string {
  if (!records) return "";
  const sections: string[] = [];

  const filledRows = getFilledGradeRows(records);
  if (filledRows.length > 0) {
    const lines = filledRows.map((r) => {
      const termPart = r.term.trim()
        ? `[${formatTermLabel(r.term.trim())}] `
        : "";
      const gradePart = r.grade.trim() || "성취도 미기재";
      const notePart = r.note.trim() ? ` (${r.note.trim()})` : "";
      return `- ${termPart}${r.subject.trim()}: ${gradePart}${notePart}`;
    });
    sections.push(`[지원자 학업 성취도]\n${lines.join("\n")}`);
  }

  if (records.subjectNotes.trim()) {
    sections.push(
      `[학교생활기록부 - 세부능력 및 특기사항(세특)]\n${records.subjectNotes.trim()}`,
    );
  }
  if (records.creativeActivities.trim()) {
    sections.push(
      `[학교생활기록부 - 창의적 체험활동(자율·동아리·진로·봉사)]\n${records.creativeActivities.trim()}`,
    );
  }
  if (records.behaviorReading.trim()) {
    sections.push(
      `[학교생활기록부 - 행동특성·종합의견 및 독서활동]\n${records.behaviorReading.trim()}`,
    );
  }

  return sections.join("\n\n");
}
