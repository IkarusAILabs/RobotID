"use client";

import dynamic from "next/dynamic";
import { prefers2d } from "../../lib/preferences";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  hasWebGL2,
  readsReducedMotion,
  readsSaveData,
  type FallbackReason,
} from "@platform/viewer3d";
import { HumanoidFigure } from "../art/ModelFigures";

const HeroCanvas = dynamic(() => import("@platform/viewer3d/hero"), { ssr: false });

const INTRO_KEY = "hero-intro-seen";
const WIDE = "(min-width: 64rem)";

function subscribeWide(cb: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const noSubscription = () => () => undefined;

type Phase = "poster" | "loading" | "live";

/**
 * The hero's visual: the illustrative humanoid in 3D when the device can draw it, otherwise a
 * drawn poster of the same robot. The intro plays at most once per session, lasts under three
 * seconds and has Skip; it never plays under reduced motion. Ambient motion (dust, the head
 * following the pointer) runs longer than five seconds, so it has a Pause control
 * (design_system.md §3.8, WCAG 2.2.2).
 */
export function HeroStage() {
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const wide = useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
  const [phase, setPhase] = useState<Phase>("poster");
  const [reduced, setReduced] = useState(true);
  const [intro, setIntro] = useState(false);
  const [paused, setPaused] = useState(false);
  const [fallback, setFallback] = useState<FallbackReason | null>(null);

  useEffect(() => {
    const reduce = readsReducedMotion();
    // Decided once on the client: device capability and reader preferences.
    /* eslint-disable react-hooks/set-state-in-effect */
    setReduced(reduce);
    // PRF-03 "prefer 2D" keeps the drawn poster, like Save-Data does.
    if (!hasWebGL2() || readsSaveData() || prefers2d()) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(INTRO_KEY) === "1";
    } catch {
      seen = false;
    }
    setIntro(!reduce && !seen);
    setPhase("loading");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const endIntro = useCallback(() => {
    setIntro(false);
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {
      // private mode: the intro may play again next visit
    }
  }, []);
  const onFallback = useCallback((reason: FallbackReason) => {
    setFallback(reason);
    setPhase("poster");
    setIntro(false);
  }, []);
  const onReady = useCallback(() => setPhase("live"), []);

  const showCanvas = hydrated && fallback === null && phase !== "poster";
  const ambient = !reduced && !paused && !intro;

  return (
    <div className="hero-stage" data-phase={phase}>
      <div
        className="hero-stage__poster"
        aria-hidden="true"
        data-hidden={phase === "live" ? "true" : "false"}
      >
        <HumanoidFigure className="hero-stage__figure" />
      </div>
      {showCanvas ? (
        <div className="hero-stage__canvas">
          <HeroCanvas
            intro={intro}
            ambient={ambient}
            layout={wide ? "wide" : "narrow"}
            onIntroDone={endIntro}
            onFallback={onFallback}
            onReady={onReady}
          />
        </div>
      ) : null}
      <div className="hero-stage__controls">
        {intro && phase === "live" ? (
          <button type="button" className="ds-btn ds-btn--ghost ds-btn--small" onClick={endIntro}>
            Skip intro
          </button>
        ) : null}
        {!reduced && phase === "live" && !intro ? (
          <button
            type="button"
            className="ds-btn ds-btn--ghost ds-btn--small"
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? "Play background motion" : "Pause background motion"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
