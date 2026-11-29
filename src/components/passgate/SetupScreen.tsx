import type React from "react";
import { useCallback, useRef, useState } from "react";
import {
  FileText,
  Mic,
  MicOff,
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  LogOut,
  Lock,
  ListChecks,
  Clock,
  Infinity as InfinityIcon,
} from "lucide-react";
import {
  LEVELS,
  type InterviewLevel,
  type InterviewMode,
} from "@/lib/passgate/types";
import { extractPdfText } from "@/lib/passgate/pdf";
import { sttSupported, ttsSupported } from "@/lib/passgate/speech";
import { playClick, playConfirm } from "@/lib/passgate/sfx";

type Props = {
  onStart: (
    level: InterviewLevel,
    resume: string,
    useMic: boolean,
    mode: InterviewMode,
  ) => void;
  isGuest: boolean;
  userEmail: string | null;
  onSignOut: () => void;
};

const COUNT_OPTIONS = [3, 5, 7, 10] as const;
const MINUTE_OPTIONS = [3, 5, 10] as const;

export default function SetupScreen({
  onStart,
  isGuest,
  userEmail,
  onSignOut,
}: Props) {
  const [level, setLevel] = useState<InterviewLevel>("univ");
  const [resume, setResume] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useMic, setUseMic] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const [modeKind, setModeKind] = useState<InterviewMode["kind"]>("count");
  const [questionCount, setQuestionCount] = useState<number>(7);
  const [durationMinutes, setDurationMinutes] = useState<number>(5);
  const [guestModeNotice, setGuestModeNotice] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const micOk = sttSupported();
  const ttsOk = ttsSupported();

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("PDF 파일만 지원됩니다.");
      return;
    }
    setParsing(true);
    setFileName(file.name);
    try {
      const text = await extractPdfText(file);
      if (!text.trim()) {
        setError(
          "PDF에서 텍스트를 추출하지 못했습니다. 이미지 전용 PDF는 지원되지 않습니다.",
        );
        setResume("");
      } else {
        setResume(text);
      }
    } catch {
      setError("PDF 파일을 읽는 중 오류가 발생했습니다.");
      setResume("");
    } finally {
      setParsing(false);
    }
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const f = e.dataTransfer.files?.[0];
      if (f) handleFile(f);
    },
    [handleFile],
  );

  const canStart = resume.trim().length >= 20 && !parsing && agreed;

  const start = () => {
    if (!canStart) return;
    playConfirm();
    const resolvedMode: InterviewMode =
      modeKind === "unlimited" && !isGuest
        ? { kind: "unlimited" }
        : modeKind === "timed"
          ? { kind: "timed", minutes: durationMinutes }
          : { kind: "count", count: questionCount };
    onStart(level, resume.trim(), useMic && micOk, resolvedMode);
    setResume("");
    setFileName(null);
    setAgreed(false);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b-2 border-[#333] bg-[#1a1a2e]/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="font-pixel text-lg text-[#ffd700] tracking-tight">
              pass<span className="text-[#e0e0e0]">gate</span>
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`pixel-tag ${
                isGuest
                  ? "border-[#707070] text-[#909090]"
                  : "border-[#ffd700] text-[#ffd700]"
              }`}
            >
              {isGuest ? "GUEST" : (userEmail ?? "USER")}
            </span>
            <button
              onClick={() => {
                playClick();
                onSignOut();
              }}
              className="pixel-btn px-3 py-1.5 text-xs flex items-center gap-1"
              title={isGuest ? "게스트 종료" : "로그아웃"}
            >
              <LogOut className="w-3.5 h-3.5" />
              {isGuest ? "나가기" : "로그아웃"}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 space-y-8">
        <section className="space-y-3">
          <h2 className="font-pixel text-2xl md:text-3xl text-[#e0e0e0] leading-tight">
            면접<span className="text-[#ffd700]"> SIMULATOR</span>
          </h2>
          <p className="font-kr text-sm text-[#a0a0a0] max-w-2xl leading-relaxed">
            자기소개서를 올리거나 직접 적어주세요. 면접관 AI가 한국어로 맞춤
            질문을 읽어주고, 실전처럼 압박 면접과 꼬리질문이 진행됩니다.
          </p>
        </section>

        {isGuest && (
          <div className="border-2 border-[#707070] bg-[#16213e]/60 px-4 py-3 flex items-start gap-2">
            <Lock className="w-4 h-4 text-[#909090] mt-0.5 shrink-0" />
            <div>
              <p className="font-pixel text-xs text-[#a0a0a0]">GUEST MODE</p>
              <p className="font-kr text-xs text-[#808080] mt-1">
                게스트 모드에서는 기본 평가 요약이 제공되며 무제한 면접은
                제한됩니다. 계정을 만들면 AI 상세 피드백과 무제한 면접을 이용할
                수 있습니다.
              </p>
            </div>
          </div>
        )}

        <section className="space-y-3">
          <StepLabel n={1} title="면접 단계 선택" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {LEVELS.map((l) => {
              const active = level === l.id;
              return (
                <button
                  key={l.id}
                  onClick={() => {
                    playClick();
                    setLevel(l.id);
                  }}
                  className={`text-left p-5 transition-all ${
                    active ? "pixel-box-accent" : "pixel-box hover:bg-[#1a1a4e]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-kr text-xl font-bold">{l.label}</span>
                    {active && (
                      <CheckCircle2 className="w-5 h-5 text-[#ffd700]" />
                    )}
                  </div>
                  <p className="font-kr text-xs text-[#ffd700]/80 mt-0.5">
                    {l.subtitle}
                  </p>
                  <p className="font-kr text-sm text-[#909090] mt-2 leading-relaxed">
                    {l.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <StepLabel
            n={2}
            title="자기소개서 입력"
            hint="PDF 업로드 또는 직접 작성"
          />
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={`pixel-box p-6 flex flex-col sm:flex-row items-center gap-4 ${
              dragOver ? "!border-[#ffd700]" : ""
            }`}
          >
            <div className="w-12 h-12 border-2 border-[#e0e0e0] bg-[#0f3460] flex items-center justify-center shrink-0">
              <Upload className="w-6 h-6 text-[#e0e0e0]" />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="font-kr font-medium">PDF 자기소개서 업로드</p>
              <p className="font-kr text-sm text-[#808080]">
                파일을 끌어다 놓거나 아래 버튼을 누르세요.
              </p>
            </div>
            <button
              onClick={() => {
                playClick();
                inputRef.current?.click();
              }}
              className="pixel-btn px-4 py-2 text-xs"
            >
              파일 선택
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
          </div>

          {fileName && (
            <div className="flex items-center gap-2 font-kr text-sm text-[#c0c0c0]">
              <FileText className="w-4 h-4 text-[#ffd700]" />
              <span className="truncate max-w-xs">{fileName}</span>
              {parsing ? (
                <Loader2 className="w-4 h-4 animate-pixel-blink text-[#a0a0a0]" />
              ) : (
                <button
                  onClick={() => {
                    playClick();
                    setFileName(null);
                    setResume("");
                  }}
                  className="ml-auto text-[#707070] hover:text-[#c0c0c0]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          <div className="relative">
            <textarea
              value={resume}
              onChange={(e) => {
                setResume(e.target.value);
                if (fileName) setFileName(null);
              }}
              placeholder="또는 여기에 자기소개서를 직접 적어주세요… (최소 20자)"
              rows={8}
              className="pixel-input w-full p-4 font-kr text-sm leading-relaxed resize-y scrollbar-thin"
            />
            <span className="absolute bottom-3 right-4 text-xs text-[#606060] font-kr">
              {resume.length}자
            </span>
          </div>
        </section>

        <section className="space-y-3">
          <StepLabel n={3} title="답변 방식" />
          <div className="pixel-box p-4 space-y-3">
            <button
              onClick={() => {
                playClick();
                setUseMic(true);
              }}
              className={`w-full flex items-center gap-3 p-3 border-2 transition-colors ${
                useMic
                  ? "border-[#ffd700] bg-[#ffd700]/10"
                  : "border-[#333] hover:border-[#555]"
              }`}
            >
              <Mic
                className={`w-5 h-5 ${useMic ? "text-[#ffd700]" : "text-[#707070]"}`}
              />
              <div className="text-left">
                <p className="font-kr text-sm font-medium">마이크 음성 답변</p>
                <p className="font-kr text-xs text-[#808080]">
                  말하는 것이 텍스트로 변환되어 표시됩니다. (생각 2초 · 무응답
                  5초 자동 넘김)
                </p>
              </div>
              {!micOk && (
                <span className="ml-auto text-xs text-[#ff4757] flex items-center gap-1 font-kr">
                  <AlertTriangle className="w-3.5 h-3.5" /> 지원 안 됨
                </span>
              )}
            </button>
            <button
              onClick={() => {
                playClick();
                setUseMic(false);
              }}
              className={`w-full flex items-center gap-3 p-3 border-2 transition-colors ${
                !useMic
                  ? "border-[#ffd700] bg-[#ffd700]/10"
                  : "border-[#333] hover:border-[#555]"
              }`}
            >
              <MicOff
                className={`w-5 h-5 ${!useMic ? "text-[#ffd700]" : "text-[#707070]"}`}
              />
              <div className="text-left">
                <p className="font-kr text-sm font-medium">
                  키보드 직접 입력 (픽셀 타건 이펙트)
                </p>
                <p className="font-kr text-xs text-[#808080]">
                  마이크 없이 타자로 작성하며, 답변 완료 시 바로 다음 질문으로
                  넘어갈 수 있습니다.
                </p>
              </div>
            </button>
            {!ttsOk && (
              <p className="text-xs text-[#ffd700]/70 flex items-center gap-1.5 pt-1 font-kr">
                <AlertTriangle className="w-3.5 h-3.5" />이 브라우저는 음성
                출력을 지원하지 않아 질문이 화면으로만 표시됩니다.
              </p>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <StepLabel
            n={4}
            title="면접 방식 설정"
            hint="문항 수 · 시간 제한 · 무제한"
          />
          <div className="pixel-box p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setGuestModeNotice(false);
                  setModeKind("count");
                }}
                className={`p-3.5 border-2 text-left transition-colors ${
                  modeKind === "count"
                    ? "border-[#ffd700] bg-[#ffd700]/10"
                    : "border-[#333] hover:border-[#555]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <ListChecks
                    className={`w-4 h-4 ${modeKind === "count" ? "text-[#ffd700]" : "text-[#808080]"}`}
                  />
                  {modeKind === "count" && (
                    <CheckCircle2 className="w-4 h-4 text-[#ffd700]" />
                  )}
                </div>
                <p className="font-kr text-sm font-bold mt-2">문항 수 지정</p>
                <p className="font-kr text-xs text-[#808080] mt-0.5">
                  정해진 질문 개수만큼 진행
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  setGuestModeNotice(false);
                  setModeKind("timed");
                }}
                className={`p-3.5 border-2 text-left transition-colors ${
                  modeKind === "timed"
                    ? "border-[#ffd700] bg-[#ffd700]/10"
                    : "border-[#333] hover:border-[#555]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Clock
                    className={`w-4 h-4 ${modeKind === "timed" ? "text-[#ffd700]" : "text-[#808080]"}`}
                  />
                  {modeKind === "timed" && (
                    <CheckCircle2 className="w-4 h-4 text-[#ffd700]" />
                  )}
                </div>
                <p className="font-kr text-sm font-bold mt-2">시간 제한 면접</p>
                <p className="font-kr text-xs text-[#808080] mt-0.5">
                  설정한 분(min) 동안 연속 진행
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  if (isGuest) {
                    setGuestModeNotice(true);
                    return;
                  }
                  setGuestModeNotice(false);
                  setModeKind("unlimited");
                }}
                className={`p-3.5 border-2 text-left transition-colors ${
                  isGuest
                    ? "border-[#333] bg-[#0d1b3e]/60 opacity-60 cursor-not-allowed"
                    : modeKind === "unlimited"
                      ? "border-[#ffd700] bg-[#ffd700]/10"
                      : "border-[#333] hover:border-[#555]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <InfinityIcon
                    className={`w-4 h-4 ${
                      isGuest
                        ? "text-[#606060]"
                        : modeKind === "unlimited"
                          ? "text-[#ffd700]"
                          : "text-[#808080]"
                    }`}
                  />
                  {isGuest ? (
                    <span className="pixel-tag border-[#555] text-[#808080] text-[9px] gap-1">
                      <Lock className="w-2.5 h-2.5" /> 게스트 불가
                    </span>
                  ) : (
                    modeKind === "unlimited" && (
                      <CheckCircle2 className="w-4 h-4 text-[#ffd700]" />
                    )
                  )}
                </div>
                <p className="font-kr text-sm font-bold mt-2">무제한 면접</p>
                <p className="font-kr text-xs text-[#808080] mt-0.5">
                  끝내기 전까지 질문이 계속 출제
                </p>
              </button>
            </div>

            {modeKind === "count" && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-kr text-xs text-[#a0a0a0] mr-1">
                  질문 개수:
                </span>
                {COUNT_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      playClick();
                      setQuestionCount(c);
                    }}
                    className={`px-3 py-1.5 text-xs font-kr border-2 transition-colors ${
                      questionCount === c
                        ? "border-[#ffd700] bg-[#ffd700] text-[#0d1b3e] font-bold"
                        : "border-[#333a56] bg-[#0d1b3e] text-[#c0c0c0] hover:border-[#ffd700]/60"
                    }`}
                  >
                    {c}문항
                  </button>
                ))}
              </div>
            )}

            {modeKind === "timed" && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-kr text-xs text-[#a0a0a0] mr-1">
                  면접 시간:
                </span>
                {MINUTE_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      playClick();
                      setDurationMinutes(m);
                    }}
                    className={`px-3 py-1.5 text-xs font-kr border-2 transition-colors ${
                      durationMinutes === m
                        ? "border-[#ffd700] bg-[#ffd700] text-[#0d1b3e] font-bold"
                        : "border-[#333a56] bg-[#0d1b3e] text-[#c0c0c0] hover:border-[#ffd700]/60"
                    }`}
                  >
                    {m}분
                  </button>
                ))}
              </div>
            )}

            {modeKind === "unlimited" && !isGuest && (
              <p className="font-kr text-xs text-[#34d399]">
                ✓ 무제한 모드: 면접 중 상단의 [면접 종료 · 결과 보기] 버튼을
                누를 때까지 AI가 새로운 질문을 계속 생성합니다.
              </p>
            )}

            {guestModeNotice && isGuest && (
              <p className="font-kr text-xs text-[#ff8a93] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                무제한 면접 기능은 게스트로 이용할 수 없습니다. 계정으로
                로그인해 주세요.
              </p>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <StepLabel n={5} title="개인정보 이용 동의" />
          <div className="pixel-box p-4 space-y-3 font-kr text-xs text-[#b0b0b0] leading-relaxed">
            <ul className="list-disc pl-5 space-y-1">
              <li>수집 항목: 자기소개서 내용, 면접 중 음성·텍스트 답변</li>
              <li>이용 목적: 맞춤 면접 질문 생성, 꼬리질문, 답변 피드백</li>
              <li>
                보관 기간: 면접 세션이 종료되면 자기소개서와 답변 기록은 별도
                저장 없이 즉시 파기됩니다.
              </li>
              <li>
                동의하지 않을 수 있지만, 동의하지 않으면 면접을 시작할 수
                없습니다.
              </li>
            </ul>
            <label className="flex items-center gap-2 text-sm text-[#e0e0e0] cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => {
                  playClick();
                  setAgreed(e.target.checked);
                }}
                className="w-4 h-4 accent-[#ffd700]"
              />
              위 내용을 확인했고 개인정보 이용에 동의합니다.
            </label>
          </div>
        </section>

        {error && (
          <div className="border-2 border-[#ff4757] bg-[#ff4757]/10 text-[#ff8a93] px-4 py-3 text-sm flex items-center gap-2 font-kr">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-3 pb-12">
          <button
            onClick={start}
            disabled={!canStart}
            className="pixel-btn-primary w-full sm:w-auto px-8 py-3.5 text-sm"
          >
            ▶ 면접 시작
          </button>
          <p className="font-kr text-xs text-[#707070]">
            자기소개서를 20자 이상 입력하고 개인정보 이용에 동의해야 시작할 수
            있습니다.
          </p>
        </div>
      </main>
    </div>
  );
}

function StepLabel({
  n,
  title,
  hint,
}: {
  n: number;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-7 h-7 border-2 border-[#ffd700] bg-[#0f3460] text-[#ffd700] font-pixel text-xs flex items-center justify-center">
        {n}
      </span>
      <h3 className="font-kr text-lg font-bold">{title}</h3>
      {hint && <span className="font-kr text-sm text-[#707070]">· {hint}</span>}
    </div>
  );
}
