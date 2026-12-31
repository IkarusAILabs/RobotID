"use client";

import dynamic from "next/dynamic";
import { prefers2d } from "../../lib/preferences";
import { useCallback, useState, useSyncExternalStore } from "react";
import { canDrawWebGL2, useClientValue } from "../../lib/client-value";
import { readsReducedMotion, readsSaveData, type FallbackReason } from "@platform/viewer3d";
import { HumanoidFigure } from "../art/ModelFigures";

const HeroCanvas = dynamic(() => import("@platform/viewer3d/hero"), { ssr: false });

/** Listed in lib/storage-inventory.ts, for /cookies. */
const INTRO_KEY = "hero-intro-seen";
const WIDE = "(min-width: 64rem)";

function subscribeWide(cb: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const noSubscription = () => () => undefined;

type Phase = "poster" | "loading" | "live";

function readIntroSeen(): boolean {
  try {
    return sessionStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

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
  // Decided on the client: device capability and reader preferences (PRF-03 "prefer 2D" and
  // Save-Data keep the drawn poster).
  const reduced = useClientValue(readsReducedMotion, true);
  const can3d = useClientValue(() => canDrawWebGL2() && !readsSaveData() && !prefers2d(), false);
  const seenIntro = useClientValue(readIntroSeen, true);
  const [live, setLive] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [paused, setPaused] = useState(false);
  const [fallback, setFallback] = useState<FallbackReason | null>(null);
  const phase: Phase = !can3d || fallback ? "poster" : live ? "live" : "loading";
  const intro = phase !== "poster" && !reduced && !seenIntro && !introDone;

  const endIntro = useCallback(() => {
    setIntroDone(true);
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {
      // private mode: the intro may play again next visit
    }
  }, []);
  const onFallback = useCallback((reason: FallbackReason) => setFallback(reason), []);
  const onReady = useCallback(() => setLive(true), []);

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
