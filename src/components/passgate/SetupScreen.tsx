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
  School,
} from "lucide-react";
import {
  LEVELS,
  type InterviewerId,
  type InterviewLevel,
  type InterviewMode,
} from "@/lib/passgate/types";
import { INTERVIEWER_CATALOG } from "@/lib/passgate/cosmetics";
import { extractPdfText } from "@/lib/passgate/pdf";
import { sttSupported, ttsSupported } from "@/lib/passgate/speech";
import { playClick, playConfirm } from "@/lib/passgate/sfx";
import { useEffect } from "react";
import {
  PixelAvatarById,
  PixelCharacter,
  PixelInterviewer,
} from "@/components/passgate/PixelSprites";
import { ApiKeyHeaderButton } from "@/components/passgate/ApiKeySettingsModal";
import { SocialHubHeaderButton } from "@/components/passgate/SocialHubModal";
import {
  PixelBurstLayer,
  usePixelBurst,
} from "@/components/passgate/PixelParticles";
import {
  getCachedSelfState,
  subscribeSocialEvents,
} from "@/lib/passgate/socialClient";

type Props = {
  onStart: (
    level: InterviewLevel,
    resume: string,
    useMic: boolean,
    mode: InterviewMode,
    targetSchool: string,
  ) => void;
  selectedInterviewer: InterviewerId;
  onChangeInterviewer: (id: InterviewerId) => void;
  onBackToLobby: () => void;
  isGuest: boolean;
  userEmail: string | null;
  onSignOut: () => void;
};

const COUNT_OPTIONS = [3, 5, 7, 10] as const;
const MINUTE_OPTIONS = [3, 5, 10] as const;
const SAMPLE_SCHOOLS: Record<InterviewLevel, string[]> = {
  high: [
    "하나고등학교",
    "대원외국어고등학교",
    "민족사관고등학교",
    "서울과학고등학교",
  ],
  univ: ["서울대학교", "연세대학교", "고려대학교", "KAIST"],
};

export default function SetupScreen({
  onStart,
  selectedInterviewer,
  onChangeInterviewer,
  onBackToLobby,
  isGuest,
  userEmail,
  onSignOut,
}: Props) {
  const [level, setLevel] = useState<InterviewLevel>("univ");
  const [targetSchool, setTargetSchool] = useState("");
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
  const { particles, spawnFromEvent } = usePixelBurst();
  const [avatarId, setAvatarId] = useState(
    () => getCachedSelfState()?.profile.avatarId ?? "student",
  );
  const [playerLevel, setPlayerLevel] = useState(
    () => getCachedSelfState()?.profile.level ?? 1,
  );

  useEffect(() => {
    return subscribeSocialEvents((ev) => {
      if (ev.type === "self:update" && ev.state) {
        setAvatarId(ev.state.profile.avatarId);
        setPlayerLevel(ev.state.profile.level);
      }
    });
  }, []);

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
    onStart(
      level,
      resume.trim(),
      useMic && micOk,
      resolvedMode,
      targetSchool.trim(),
    );
    setResume("");
    setTargetSchool("");
    setFileName(null);
    setAgreed(false);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PixelBurstLayer particles={particles} />
      <header className="border-b-2 border-[#7d98e0] bg-[#293d78]/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playClick();
                onBackToLobby();
              }}
              className="pixel-btn px-2.5 py-1 text-xs"
            >
              ◀ 로비로
            </button>
            {isGuest ? (
              <PixelCharacter mood="normal" className="w-7 h-7" />
            ) : (
              <PixelAvatarById avatarId={avatarId} className="w-7 h-7" />
            )}
            <h1 className="font-pixel text-lg text-[#ffd700] tracking-tight">
              pass<span className="text-[#f3f1ff]">gate</span>
            </h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SocialHubHeaderButton isGuest={isGuest} compact />
            <ApiKeyHeaderButton compact />
            <span
              className={`pixel-tag ${
                isGuest
                  ? "border-[#8d88b8] text-[#b8b2d8]"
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
          <h2 className="font-pixel text-2xl md:text-3xl text-[#f3f1ff] leading-tight">
            면접<span className="text-[#ffd700]"> SIMULATOR</span>
          </h2>
          <p className="font-kr text-sm text-[#dce7ff] max-w-2xl leading-relaxed">
            자기소개서를 올리거나 직접 적어주세요. 선택한 1:1 픽셀 면접관이
            자소서와 실제 답변을 바탕으로 압박·꼬리질문을 이어갑니다.
          </p>
        </section>

        {/* Active Interviewer Selection Bar */}
        <section className="pixel-box p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-pixel text-[10px] text-[#ffd700]">
              1:1 INTERVIEWER DESK MATCH
            </span>
            <span className="font-kr text-xs text-[#dce7ff]">
              현재 레벨: LV.{isGuest ? 1 : playerLevel}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {INTERVIEWER_CATALOG.map((iv) => {
              const effectiveLv = isGuest ? 1 : playerLevel;
              const unlocked = effectiveLv >= iv.minLevel;
              const active = selectedInterviewer === iv.id;
              return (
                <button
                  key={iv.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={(e) => {
                    if (!unlocked) return;
                    playClick();
                    spawnFromEvent(e, 10);
                    onChangeInterviewer(iv.id);
                  }}
                  className={`p-3 border-2 text-left flex items-center gap-3 transition-colors ${
                    active
                      ? "border-[#ffd700] bg-[#ffd700]/15"
                      : unlocked
                        ? "border-[#7d98e0] bg-[#24366b] hover:border-[#56d7ff]"
                        : "border-[#637ec9]/60 bg-[#24366b]/55 opacity-60 cursor-not-allowed"
                  }`}
                >
                  <div className="border border-[#7d98e0] bg-[#2d4382] p-1 shrink-0">
                    <PixelInterviewer
                      interviewerId={iv.id}
                      expression={
                        iv.id === "warm_mentor"
                          ? "warm"
                          : iv.id === "strict_officer"
                            ? "skeptical"
                            : "strict"
                      }
                      className="w-10 h-10"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-kr text-xs font-bold text-[#ffffff]">
                        {iv.roleTitle}
                      </span>
                      <span
                        className="pixel-tag text-[8px]"
                        style={{
                          borderColor: iv.accentColor,
                          color: iv.accentColor,
                        }}
                      >
                        {iv.badge}
                      </span>
                    </div>
                    <p className="font-kr text-[11px] text-[#dce7ff] mt-0.5 truncate">
                      {unlocked ? iv.styleTag : `🔒 LV.${iv.minLevel} 해금`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {isGuest && (
          <div className="border-2 border-[#7d98e0] bg-[#24366b]/85 px-4 py-3 flex items-start gap-2">
            <Lock className="w-4 h-4 text-[#ffd700] mt-0.5 shrink-0" />
            <div>
              <p className="font-pixel text-xs text-[#ffffff]">GUEST MODE</p>
              <p className="font-kr text-xs text-[#dce7ff] mt-1">
                게스트 모드에서는 기본 평가 요약이 제공되며 무제한 면접은
                제한됩니다. 계정을 만들면 AI 상세 피드백과 무제한 면접을 이용할
                수 있습니다.
              </p>
            </div>
          </div>
        )}

        <section className="space-y-3">
          <StepLabel
            n={1}
            title="면접 단계 및 지원 학교"
            hint="지원 학교 사전 브리핑 & 팩트체크"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {LEVELS.map((l) => {
              const active = level === l.id;
              return (
                <button
                  key={l.id}
                  onClick={(e) => {
                    playClick();
                    spawnFromEvent(e, 14);
                    setLevel(l.id);
                  }}
                  className={`text-left p-5 transition-all ${
                    active ? "pixel-box-accent" : "pixel-box hover:bg-[#425fb0]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-kr text-xl font-bold">{l.label}</span>
                    {active && (
                      <CheckCircle2 className="w-5 h-5 text-[#ffd700]" />
                    )}
                  </div>
                  <p className="font-kr text-xs text-[#ffd700] mt-0.5">
                    {l.subtitle}
                  </p>
                  <p className="font-kr text-sm text-[#dce7ff] mt-2 leading-relaxed">
                    {l.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="pixel-box p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label
                htmlFor="target-school-input"
                className="font-kr text-sm font-bold text-[#ffffff] flex items-center gap-2"
              >
                <School className="w-4 h-4 text-[#ffd700]" />
                지원 학교 입력
                <span className="pixel-tag border-[#7de2ff] text-[#7de2ff] text-[9px]">
                  FACT CHECK
                </span>
              </label>
              {targetSchool.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setTargetSchool("");
                  }}
                  className="font-kr text-xs text-[#b8ccff] hover:text-[#ffffff]"
                >
                  지우기 ✕
                </button>
              )}
            </div>
            <input
              id="target-school-input"
              type="text"
              value={targetSchool}
              onChange={(e) => setTargetSchool(e.target.value)}
              maxLength={80}
              placeholder={
                level === "high"
                  ? "예: 하나고등학교, 대원외국어고등학교, 민족사관고등학교"
                  : "예: 서울대학교 컴퓨터공학부, 연세대학교, KAIST"
              }
              className="pixel-input w-full px-3.5 py-2.5 font-kr text-sm"
            />
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-kr text-[11px] text-[#b8ccff] mr-1">
                예시 선택:
              </span>
              {SAMPLE_SCHOOLS[level].map((school) => (
                <button
                  key={school}
                  type="button"
                  onClick={(e) => {
                    playClick();
                    spawnFromEvent(e, 8);
                    setTargetSchool(school);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-kr border transition-colors ${
                    targetSchool.trim() === school
                      ? "border-[#ffd700] bg-[#ffd700] text-[#18234a] font-bold"
                      : "border-[#7d98e0] bg-[#24366b] text-[#dce7ff] hover:border-[#ffd700]"
                  }`}
                >
                  {school}
                </button>
              ))}
            </div>
            <p className="font-kr text-[11px] text-[#dce7ff] leading-relaxed">
              면접 시작 전 면접관이 지원 학교의 기초 정보(위치·유형·교훈·대표
              프로그램)를 먼저 조사하며, 면접 중 학교에 대해 틀린 설명을 하면
              즉시 팩트체크 질문을 던집니다.
            </p>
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
            <div className="w-12 h-12 border-2 border-[#56d7ff] bg-[#24366b] flex items-center justify-center shrink-0">
              <Upload className="w-6 h-6 text-[#56d7ff]" />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="font-kr font-medium">PDF 자기소개서 업로드</p>
              <p className="font-kr text-sm text-[#dce7ff]">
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
            <div className="flex items-center gap-2 font-kr text-sm text-[#ffffff]">
              <FileText className="w-4 h-4 text-[#ffd700]" />
              <span className="truncate max-w-xs">{fileName}</span>
              {parsing ? (
                <Loader2 className="w-4 h-4 animate-pixel-blink text-[#dce7ff]" />
              ) : (
                <button
                  onClick={() => {
                    playClick();
                    setFileName(null);
                    setResume("");
                  }}
                  className="ml-auto text-[#b8ccff] hover:text-[#ffffff]"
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
            <span className="absolute bottom-3 right-4 text-xs text-[#b8ccff] font-kr">
              {resume.length}자
            </span>
          </div>
        </section>

        <section className="space-y-3">
          <StepLabel n={3} title="답변 방식" />
          <div className="pixel-box p-4 space-y-3">
            <button
              onClick={(e) => {
                playClick();
                spawnFromEvent(e, 12);
                setUseMic(true);
              }}
              className={`w-full flex items-center gap-3 p-3 border-2 transition-colors ${
                useMic
                  ? "border-[#ffd700] bg-[#ffd700]/15"
                  : "border-[#7d98e0] bg-[#24366b] hover:border-[#56d7ff]"
              }`}
            >
              <Mic
                className={`w-5 h-5 ${useMic ? "text-[#ffd700]" : "text-[#b8ccff]"}`}
              />
              <div className="text-left">
                <p className="font-kr text-sm font-medium">마이크 음성 답변</p>
                <p className="font-kr text-xs text-[#dce7ff]">
                  말하는 것이 흰색 픽셀 자막으로 화면에 표시됩니다. (생각 2초 ·
                  무응답 5초 자동 넘김)
                </p>
              </div>
              {!micOk && (
                <span className="ml-auto text-xs text-[#ff9eb3] flex items-center gap-1 font-kr">
                  <AlertTriangle className="w-3.5 h-3.5" /> 지원 안 됨
                </span>
              )}
            </button>
            <button
              onClick={(e) => {
                playClick();
                spawnFromEvent(e, 12);
                setUseMic(false);
              }}
              className={`w-full flex items-center gap-3 p-3 border-2 transition-colors ${
                !useMic
                  ? "border-[#ffd700] bg-[#ffd700]/15"
                  : "border-[#7d98e0] bg-[#24366b] hover:border-[#56d7ff]"
              }`}
            >
              <MicOff
                className={`w-5 h-5 ${!useMic ? "text-[#ffd700]" : "text-[#b8ccff]"}`}
              />
              <div className="text-left">
                <p className="font-kr text-sm font-medium">
                  키보드 직접 입력 (픽셀 타건 이펙트)
                </p>
                <p className="font-kr text-xs text-[#dce7ff]">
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
                onClick={(e) => {
                  playClick();
                  spawnFromEvent(e, 12);
                  setGuestModeNotice(false);
                  setModeKind("count");
                }}
                className={`p-3.5 border-2 text-left transition-colors ${
                  modeKind === "count"
                    ? "border-[#ffd700] bg-[#ffd700]/15"
                    : "border-[#7d98e0] bg-[#24366b] hover:border-[#56d7ff]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <ListChecks
                    className={`w-4 h-4 ${modeKind === "count" ? "text-[#ffd700]" : "text-[#b8ccff]"}`}
                  />
                  {modeKind === "count" && (
                    <CheckCircle2 className="w-4 h-4 text-[#ffd700]" />
                  )}
                </div>
                <p className="font-kr text-sm font-bold mt-2">문항 수 지정</p>
                <p className="font-kr text-xs text-[#dce7ff] mt-0.5">
                  정해진 질문 개수만큼 진행
                </p>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  playClick();
                  spawnFromEvent(e, 12);
                  setGuestModeNotice(false);
                  setModeKind("timed");
                }}
                className={`p-3.5 border-2 text-left transition-colors ${
                  modeKind === "timed"
                    ? "border-[#ffd700] bg-[#ffd700]/15"
                    : "border-[#7d98e0] bg-[#24366b] hover:border-[#56d7ff]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Clock
                    className={`w-4 h-4 ${modeKind === "timed" ? "text-[#ffd700]" : "text-[#b8ccff]"}`}
                  />
                  {modeKind === "timed" && (
                    <CheckCircle2 className="w-4 h-4 text-[#ffd700]" />
                  )}
                </div>
                <p className="font-kr text-sm font-bold mt-2">시간 제한 면접</p>
                <p className="font-kr text-xs text-[#dce7ff] mt-0.5">
                  설정한 분(min) 동안 연속 진행
                </p>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  playClick();
                  spawnFromEvent(e, 12);
                  if (isGuest) {
                    setGuestModeNotice(true);
                    return;
                  }
                  setGuestModeNotice(false);
                  setModeKind("unlimited");
                }}
                className={`p-3.5 border-2 text-left transition-colors ${
                  isGuest
                    ? "border-[#7d98e0]/60 bg-[#24366b]/60 opacity-65 cursor-not-allowed"
                    : modeKind === "unlimited"
                      ? "border-[#ffd700] bg-[#ffd700]/15"
                      : "border-[#7d98e0] bg-[#24366b] hover:border-[#56d7ff]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <InfinityIcon
                    className={`w-4 h-4 ${
                      isGuest
                        ? "text-[#b8ccff]"
                        : modeKind === "unlimited"
                          ? "text-[#ffd700]"
                          : "text-[#b8ccff]"
                    }`}
                  />
                  {isGuest ? (
                    <span className="pixel-tag border-[#8ea8eb] text-[#dce7ff] text-[9px] gap-1">
                      <Lock className="w-2.5 h-2.5" /> 게스트 불가
                    </span>
                  ) : (
                    modeKind === "unlimited" && (
                      <CheckCircle2 className="w-4 h-4 text-[#ffd700]" />
                    )
                  )}
                </div>
                <p className="font-kr text-sm font-bold mt-2">무제한 면접</p>
                <p className="font-kr text-xs text-[#dce7ff] mt-0.5">
                  끝내기 전까지 질문이 계속 출제
                </p>
              </button>
            </div>

            {modeKind === "count" && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-kr text-xs text-[#dce7ff] mr-1">
                  질문 개수:
                </span>
                {COUNT_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={(e) => {
                      playClick();
                      spawnFromEvent(e, 10);
                      setQuestionCount(c);
                    }}
                    className={`px-3 py-1.5 text-xs font-kr border-2 transition-colors ${
                      questionCount === c
                        ? "border-[#ffd700] bg-[#ffd700] text-[#18234a] font-bold"
                        : "border-[#7d98e0] bg-[#24366b] text-[#ffffff] hover:border-[#ffd700]/80"
                    }`}
                  >
                    {c}문항
                  </button>
                ))}
              </div>
            )}

            {modeKind === "timed" && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-kr text-xs text-[#dce7ff] mr-1">
                  면접 시간:
                </span>
                {MINUTE_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={(e) => {
                      playClick();
                      spawnFromEvent(e, 10);
                      setDurationMinutes(m);
                    }}
                    className={`px-3 py-1.5 text-xs font-kr border-2 transition-colors ${
                      durationMinutes === m
                        ? "border-[#ffd700] bg-[#ffd700] text-[#18234a] font-bold"
                        : "border-[#7d98e0] bg-[#24366b] text-[#ffffff] hover:border-[#ffd700]/80"
                    }`}
                  >
                    {m}분
                  </button>
                ))}
              </div>
            )}

            {modeKind === "unlimited" && !isGuest && (
              <p className="font-kr text-xs text-[#6ee7b7]">
                ✓ 무제한 모드: 면접 중 상단의 [면접 종료 · 결과 보기] 버튼을
                누를 때까지 AI가 새로운 질문을 계속 생성합니다.
              </p>
            )}

            {guestModeNotice && isGuest && (
              <p className="font-kr text-xs text-[#ff9eb3] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                무제한 면접 기능은 게스트로 이용할 수 없습니다. 계정으로
                로그인해 주세요.
              </p>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <StepLabel n={5} title="개인정보 이용 동의" />
          <div className="pixel-box p-4 space-y-3 font-kr text-xs text-[#dce7ff] leading-relaxed">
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
            <label className="flex items-center gap-2 text-sm text-[#ffffff] cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => {
                  playClick();
                  spawnFromEvent(e, 10);
                  setAgreed(e.target.checked);
                }}
                className="w-4 h-4 accent-[#ffd700]"
              />
              위 내용을 확인했고 개인정보 이용에 동의합니다.
            </label>
          </div>
        </section>

        {error && (
          <div className="border-2 border-[#ff6b8b] bg-[#5c2749]/85 text-[#ff9eb3] px-4 py-3 text-sm flex items-center gap-2 font-kr">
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
          <p className="font-kr text-xs text-[#dce7ff]">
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
      <span className="w-7 h-7 border-2 border-[#ffd700] bg-[#4663b0] text-[#ffd700] font-pixel text-xs flex items-center justify-center shadow-[2px_2px_0px_#162047]">
        {n}
      </span>
      <h3 className="font-kr text-lg font-bold">{title}</h3>
      {hint && <span className="font-kr text-sm text-[#dce7ff]">· {hint}</span>}
    </div>
  );
}
