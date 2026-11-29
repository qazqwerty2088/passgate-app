import type React from "react";
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Lightbulb,
  TrendingUp,
} from "lucide-react";
import type { FeedbackSummary, FeedbackItem } from "@/lib/passgate/types";
import { playClick, playConfirm } from "@/lib/passgate/sfx";

type Props = {
  feedback: FeedbackSummary;
  source: "ai" | "local";
  onRestart: () => void;
  onHome: () => void;
};

export default function FeedbackScreen({
  feedback,
  source,
  onRestart,
  onHome,
}: Props) {
  const { overall, strengths, improvements, advice, items } = feedback;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-800/60 bg-stone-950/90 backdrop-blur">
        <div className="max-w-5xl mx-auto px-6 py-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Award className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold">면접 결과</h1>
            <p className="text-xs text-stone-400 -mt-0.5">AI 면접관의 피드백</p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 space-y-8">
        {/* Overall score */}
        <section className="rounded-3xl border border-stone-800 bg-gradient-to-br from-stone-900/80 to-stone-950 p-8">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <ScoreRing score={overall} />
            <div className="flex-1 text-center md:text-left">
              <p className="text-sm text-stone-400 mb-1">종합 평가</p>
              <h2 className="text-2xl font-serif-kr font-bold mb-3">
                {overall >= 80
                  ? "우수한 면접 태도입니다"
                  : overall >= 60
                    ? "무난한 흐름, 보완이 필요합니다"
                    : overall >= 40
                      ? "기본은 갖췄으나 연습이 더 필요합니다"
                      : "실전 대비가 시급합니다"}
              </h2>
              <p className="text-stone-400 leading-relaxed">{advice}</p>
              {source === "local" && (
                <p className="text-xs text-amber-400/70 mt-2 flex items-center gap-1 justify-center md:justify-start">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  AI 서버가 연결되지 않아 기본 평가로 표시됩니다.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Strengths & Improvements */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card
            title="잘한 점"
            icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            accent="emerald"
          >
            {strengths.length ? (
              <ul className="space-y-2 text-sm text-stone-300">
                {strengths.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-emerald-400 mt-0.5">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">
                분석된 장점이 없습니다. 답변을 더 많이 시도해 보세요.
              </p>
            )}
          </Card>

          <Card
            title="보완할 점"
            icon={<TrendingUp className="w-4 h-4 text-sky-400" />}
            accent="sky"
          >
            {improvements.length ? (
              <ul className="space-y-2 text-sm text-stone-300">
                {improvements.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-sky-400 mt-0.5">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">
                특별한 보완점이 감지되지 않았습니다.
              </p>
            )}
          </Card>
        </section>

        {/* Per-question */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-400" />
            <h3 className="text-lg font-bold">질문별 피드백</h3>
          </div>
          <div className="space-y-4">
            {items.map((it, i) => (
              <ItemCard key={i} n={i + 1} item={it} />
            ))}
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pb-12 pt-2">
          <button
            onClick={() => {
              playConfirm();
              onRestart();
            }}
            className="px-6 py-3 rounded-xl bg-amber-500 text-stone-950 font-bold hover:bg-amber-400 transition-colors flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            다시 연습하기
          </button>
          <button
            onClick={() => {
              playClick();
              onHome();
            }}
            className="px-6 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 font-medium transition-colors"
          >
            처음으로
          </button>
        </div>
      </main>
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  const color = score >= 70 ? "#34d399" : score >= 50 ? "#fbbf24" : "#fb7185";
  return (
    <div className="relative w-36 h-36 shrink-0">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120">
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="rgb(28 25 23)"
          strokeWidth="10"
        />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold" style={{ color }}>
          {score}
        </span>
        <span className="text-xs text-stone-500">/ 100</span>
      </div>
    </div>
  );
}

function Card({
  title,
  icon,
  accent,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  accent: "emerald" | "sky";
  children: React.ReactNode;
}) {
  const border =
    accent === "emerald" ? "border-emerald-500/20" : "border-sky-500/20";
  return (
    <div className={`rounded-2xl border ${border} bg-stone-900/40 p-5`}>
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <h4 className="font-bold">{title}</h4>
      </div>
      {children}
    </div>
  );
}

function ItemCard({ n, item }: { n: number; item: FeedbackItem }) {
  const diffLabel: Record<string, string> = {
    warmup: "준비",
    core: "핵심",
    pressure: "압박",
    followup: "꼬리",
  };
  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <p className="text-xs text-stone-500 mb-1">
            Q{n} · {diffLabel[item.difficulty]}
            {item.skipped && (
              <span className="text-rose-400 ml-2">· 넘어감</span>
            )}
          </p>
          <p className="font-medium text-stone-200">{item.question}</p>
        </div>
        <div className="text-right shrink-0">
          <span
            className={`text-2xl font-bold ${
              item.scores.total >= 70
                ? "text-emerald-400"
                : item.scores.total >= 50
                  ? "text-amber-400"
                  : "text-rose-400"
            }`}
          >
            {item.scores.total}
          </span>
          <span className="text-xs text-stone-500">/100</span>
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-stone-950/60 border border-stone-800 p-3 text-sm text-stone-300 leading-relaxed">
        {item.answer ? (
          <span className="line-clamp-3">“{item.answer}”</span>
        ) : (
          <span className="text-stone-500">(답변 없음)</span>
        )}
      </div>

      {!item.skipped && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <MiniScore label="내용" v={item.scores.content} />
          <MiniScore label="구성" v={item.scores.clarity} />
          <MiniScore label="태도" v={item.scores.attitude} />
        </div>
      )}

      <p className="mt-3 text-sm text-stone-300 leading-relaxed">
        {item.comment}
      </p>

      {item.exampleAnswer && (
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
          <p className="text-xs font-bold text-amber-300 mb-1 flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5" />
            아쉬운 점 보완 · 이렇게 답해보세요 (예시)
          </p>
          <p className="text-sm text-stone-200 leading-relaxed">
            “{item.exampleAnswer}”
          </p>
        </div>
      )}

      {item.keywords.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.keywords.map((k, i) => (
            <span
              key={i}
              className="text-xs px-2 py-0.5 rounded-full bg-stone-800 border border-stone-700 text-stone-400"
            >
              #{k}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function MiniScore({ label, v }: { label: string; v: number }) {
  return (
    <div className="rounded-lg bg-stone-950/60 border border-stone-800 px-2 py-1.5 text-center">
      <p className="text-[10px] text-stone-500">{label}</p>
      <p className="text-sm font-bold text-stone-200">{v}</p>
    </div>
  );
}
