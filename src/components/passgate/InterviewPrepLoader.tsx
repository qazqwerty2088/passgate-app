import { useEffect, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

const DEFAULT_STEPS = [
  "지원 학교 교육과정 및 인재상 분석",
  "자기소개서 핵심 경험 및 역량 추출",
  "맞춤형 면접 질문 및 꼬리질문 설계",
];

export default function InterviewPrepLoader({
  headline = "면접을 준비하고 있습니다",
  subtitle = "지원 학교 정보와 자기소개서를 바탕으로 질문을 구성하고 있습니다.",
  steps = DEFAULT_STEPS,
}: {
  headline?: string;
  subtitle?: string;
  steps?: string[];
}) {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1 < steps.length ? prev + 1 : prev));
    }, 1400);
    return () => window.clearInterval(id);
  }, [steps.length]);

  return (
    <div className="w-full max-w-lg mx-auto pg-card p-6 sm:p-8 space-y-6 animate-pg-fade-up">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-lg bg-accent-soft border border-accent-border flex items-center justify-center shrink-0">
          <Loader2 className="w-5 h-5 text-accent-ink animate-spin" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-ink">
            {headline}
          </h2>
          <p className="font-kr text-sm text-ink-muted leading-relaxed">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="border-t border-border pt-4 space-y-3">
        {steps.map((label, index) => {
          const done = index < activeStep;
          const current = index === activeStep;
          return (
            <div
              key={label}
              className="flex items-center gap-3 text-sm font-kr"
            >
              {done ? (
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
              ) : current ? (
                <Loader2 className="w-4 h-4 text-accent-ink animate-spin shrink-0" />
              ) : (
                <span className="w-4 h-4 rounded-full border border-border-strong shrink-0" />
              )}
              <span
                className={
                  done
                    ? "text-ink font-medium"
                    : current
                      ? "text-accent-ink font-semibold"
                      : "text-ink-placeholder"
                }
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
