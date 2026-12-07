import { useCallback, useEffect, useState } from "react";
import type { TutorialStepId } from "@/components/passgate/ScrollTutorialDock";

export function useScrollTutorial(
  enabled: boolean,
  sectionIds: readonly TutorialStepId[],
) {
  const [activeStep, setActiveStep] = useState<TutorialStepId>(
    sectionIds[0] ?? "criteria",
  );
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Set<TutorialStepId>>(
    () => new Set(),
  );

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      setIsScrolled(false);
      setScrollProgress(0);
      return;
    }

    let rafId = 0;
    const measureScroll = () => {
      rafId = 0;
      const y = window.scrollY || window.pageYOffset || 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      setScrollProgress(Math.min(1, Math.max(0, y / maxScroll)));
      setIsScrolled(y > 60);

      const viewportH = window.innerHeight || 800;
      const readingAnchor = viewportH * 0.42;
      let nextActive: TutorialStepId | null = null;
      const newlyVisible: TutorialStepId[] = [];

      for (const sid of sectionIds) {
        const el = document.getElementById(`tut-section-${sid}`);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= viewportH * 0.92 && rect.bottom >= 0) {
          newlyVisible.push(sid);
        }
        if (rect.top <= readingAnchor && rect.bottom > 80) {
          nextActive = sid;
        }
      }

      if (newlyVisible.length > 0) {
        setRevealedIds((prev) => {
          let changed = false;
          for (const sid of newlyVisible) {
            if (!prev.has(sid)) {
              changed = true;
              break;
            }
          }
          if (!changed) return prev;
          const next = new Set(prev);
          for (const sid of newlyVisible) next.add(sid);
          return next;
        });
      }

      if (nextActive) {
        setActiveStep(nextActive);
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(measureScroll);
    };

    measureScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [enabled, sectionIds]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    if (typeof IntersectionObserver === "undefined") {
      setRevealedIds(new Set(sectionIds));
      return;
    }

    const elements = sectionIds
      .map((id) => ({
        id,
        el: document.getElementById(`tut-section-${id}`),
      }))
      .filter((entry): entry is { id: TutorialStepId; el: HTMLElement } =>
        Boolean(entry.el),
      );

    if (elements.length === 0) return;

    const revealObserver = new IntersectionObserver(
      (entries) => {
        setRevealedIds((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const sid = entry.target.getAttribute(
                "data-tutorial-step",
              ) as TutorialStepId | null;
              if (sid && !next.has(sid)) {
                next.add(sid);
                changed = true;
              }
            }
          }
          return changed ? next : prev;
        });
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" },
    );

    for (const { el } of elements) {
      revealObserver.observe(el);
    }

    return () => {
      revealObserver.disconnect();
    };
  }, [enabled, sectionIds]);

  const scrollToStep = useCallback((step: TutorialStepId) => {
    setActiveStep(step);
    setRevealedIds((prev) => {
      if (prev.has(step)) return prev;
      const next = new Set(prev);
      next.add(step);
      return next;
    });
    if (typeof document !== "undefined") {
      const target = document.getElementById(`tut-section-${step}`);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const getRevealState = useCallback(
    (step: TutorialStepId): "visible" | "pending" => {
      if (typeof IntersectionObserver === "undefined") return "visible";
      return revealedIds.has(step) ? "visible" : "pending";
    },
    [revealedIds],
  );

  return {
    activeStep,
    scrollProgress,
    isScrolled,
    dismissed,
    setDismissed,
    scrollToStep,
    getRevealState,
  };
}
