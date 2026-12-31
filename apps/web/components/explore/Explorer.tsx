"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { canDrawWebGL2, useClientValue } from "../../lib/client-value";
import { prefers2d } from "../../lib/preferences";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  FALLBACK_REASSURANCE,
  FALLBACK_TEXT,
  readsReducedMotion,
  VIEW_NAMES,
  type CameraApi,
  type FallbackReason,
  type ModelId,
  type ViewName,
} from "@platform/viewer3d";
import {
  EVIDENCE_KEY_NAME,
  EVIDENCE_KEYS,
  FIDELITY_LABEL,
  FIDELITY_NOTE,
  type ExplorerModel,
} from "../../lib/explore/format";
import { FIGURE_CALLOUTS, FIGURE_VIEWBOX, ModelFigure } from "../art/ModelFigures";

const ExplorerCanvas = dynamic(() => import("@platform/viewer3d/explorer"), {
  ssr: false,
  loading: () => <p className="explorer__loading">Loading the 3D model…</p>,
});

const VIEW_LABEL: Record<ViewName, string> = {
  front: "Front",
  side: "Side",
  back: "Back",
  top: "Top",
};
const STEP = Math.PI / 12; // 15° per rotate press

type Mode = "3d" | "2d";

/**
 * The 3D explorer (design_system.md §5.13). Every drag has a button alternative, every
 * hotspot is a real button mirrored in the list, the 2D view carries the same callouts, and
 * the information panel is plain HTML. No auto-rotate; camera moves cut under reduced motion.
 */
export function Explorer({
  models,
  initialModel = "humanoid",
}: {
  /** The texts come from the server page, so they are not part of the page's JavaScript. */
  models: readonly ExplorerModel[];
  initialModel?: ModelId;
}) {
  // Device capability, reader preferences and a deep link (?model=&part=) decide the start;
  // the reader's own choices (the "picked" state) then take over.
  const hydrated = useClientValue(() => true, false);
  const webgl2 = useClientValue(canDrawWebGL2, true);
  const wants2d = useClientValue(prefers2d, false);
  const reduced = useClientValue(readsReducedMotion, true);
  const canFullscreen = useClientValue(() => Boolean(document.fullscreenEnabled), false);
  const linkModel = useClientValue(
    () => new URLSearchParams(window.location.search).get("model"),
    null,
  );
  const linkPart = useClientValue(
    () => new URLSearchParams(window.location.search).get("part"),
    null,
  );

  const [pickedModel, setPickedModel] = useState<ModelId | null>(null);
  const modelId =
    pickedModel ?? models.find((x) => x.id === linkModel)?.id ?? initialModel;
  const model = models.find((m) => m.id === modelId) as ExplorerModel;
  const [pickedMode, setPickedMode] = useState<Mode | null>(null);
  // PRF-03: the reader asked for 2D views; 3D stays one click away.
  const mode: Mode = pickedMode ?? (!webgl2 || wants2d ? "2d" : "3d");
  const [runtimeFallback, setRuntimeFallback] = useState<FallbackReason | null>(null);
  const fallback: FallbackReason | null = webgl2 ? runtimeFallback : "no-webgl2";
  const [pickedPart, setPickedPart] = useState<string | null | undefined>(undefined);
  const selected =
    pickedPart !== undefined
      ? pickedPart
      : linkPart && model.hotspots.some((h) => h.part === linkPart)
        ? linkPart
        : null;
  const [hovered, setHovered] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const camera = useRef<CameraApi | null>(null);
  const markers = useRef(new Map<string, HTMLElement>());
  const descId = useId();
  const panelId = useId();

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Keep the address shareable without adding history entries.
  useEffect(() => {
    // Not during hydration, before the deep link has been read from the address.
    if (!hydrated) return;
    const url = new URL(window.location.href);
    url.searchParams.set("model", modelId);
    if (selected) url.searchParams.set("part", selected);
    else url.searchParams.delete("part");
    window.history.replaceState(null, "", url);
  }, [hydrated, modelId, selected]);

  const index = selected ? model.hotspots.findIndex((h) => h.part === selected) : -1;
  const hotspot = index >= 0 ? model.hotspots[index] : undefined;

  const select = (part: string | null) => {
    setPickedPart(part);
    if (part) {
      const i = model.hotspots.findIndex((h) => h.part === part);
      const h = model.hotspots[i];
      if (h) setAnnouncement(`Hotspot ${i + 1} of ${model.hotspots.length}: ${h.title}`);
      camera.current?.focusPart(part);
    } else {
      setAnnouncement("Hotspot panel closed");
    }
  };

  const step = (delta: number) => {
    const n = model.hotspots.length;
    const next = model.hotspots[(index + delta + n) % n];
    if (next) select(next.part);
  };

  const switchModel = (id: ModelId) => {
    if (id === modelId) return;
    setPickedModel(id);
    setPickedPart(null);
    setHovered(null);
    markers.current.clear();
    const m = models.find((x) => x.id === id);
    if (m) setAnnouncement(`${m.kind} loaded, ${m.hotspots.length} hotspots`);
  };

  const onFallback = useCallback((reason: FallbackReason) => {
    setRuntimeFallback(reason);
    setPickedMode("2d");
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await rootRef.current?.requestFullscreen();
    } catch {
      // the browser refused; nothing to undo
    }
  };

  const onStageKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const api = camera.current;
    if (e.key === "Escape" && selected) {
      e.preventDefault();
      select(null);
      return;
    }
    if (mode !== "3d" || !api) return;
    const pan = e.shiftKey ? 0.15 : 0;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => (pan ? api.pan(-pan, 0) : api.rotate(-STEP, 0)),
      ArrowRight: () => (pan ? api.pan(pan, 0) : api.rotate(STEP, 0)),
      ArrowUp: () => (pan ? api.pan(0, pan) : api.rotate(0, -STEP / 1.5)),
      ArrowDown: () => (pan ? api.pan(0, -pan) : api.rotate(0, STEP / 1.5)),
      "+": () => api.zoom(0.85),
      "=": () => api.zoom(0.85),
      "-": () => api.zoom(1.18),
      "0": () => api.reset(),
      "1": () => api.setView("front"),
      "2": () => api.setView("side"),
      "3": () => api.setView("back"),
      "4": () => api.setView("top"),
    };
    const run = keys[e.key];
    if (run) {
      e.preventDefault();
      run();
    }
  };

  const vb = FIGURE_VIEWBOX[modelId];
  const callouts = FIGURE_CALLOUTS[modelId];
  const show3d = mode === "3d" && fallback === null;

  return (
    <div ref={rootRef} className="explorer" data-fullscreen={fullscreen ? "true" : "false"}>
      <div className="explorer__toolbar">
        <div role="radiogroup" aria-label="Model" className="explorer__segmented">
          {models.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={m.id === modelId}
              className="ds-btn ds-btn--ghost ds-btn--small"
              onClick={() => switchModel(m.id)}
            >
              {m.name}
            </button>
          ))}
        </div>
        <div className="explorer__toolbar-end">
          <div role="group" aria-label="View type" className="explorer__segmented">
            <button
              type="button"
              className="ds-btn ds-btn--ghost ds-btn--small"
              aria-pressed={show3d}
              disabled={fallback === "no-webgl2"}
              onClick={() => {
                setRuntimeFallback(null);
                setPickedMode("3d");
              }}
            >
              3D
            </button>
            <button
              type="button"
              className="ds-btn ds-btn--ghost ds-btn--small"
              aria-pressed={!show3d}
              onClick={() => setPickedMode("2d")}
            >
              2D
            </button>
          </div>
          {canFullscreen ? (
            <button
              type="button"
              className="ds-btn ds-btn--ghost ds-btn--small"
              aria-pressed={fullscreen}
              onClick={toggleFullscreen}
            >
              {fullscreen ? "Exit full screen" : "Full screen"}
            </button>
          ) : null}
        </div>
      </div>

      <div className="explorer__body">
        <div className="explorer__stage-wrap">
          <div
            className="explorer__stage"
            tabIndex={0}
            role="group"
            aria-roledescription={show3d ? "3D viewer" : "diagram"}
            aria-label={`${model.kind}. ${show3d ? "Arrow keys rotate, Shift and arrows pan, plus and minus zoom, 1 to 4 choose a view, 0 resets." : "2D view."}`}
            aria-describedby={descId}
            onKeyDown={onStageKey}
          >
            {show3d ? (
              <ExplorerCanvas
                key={modelId}
                model={modelId}
                selected={selected}
                hovered={hovered}
                onHover={setHovered}
                onSelect={(p) => select(p)}
                reducedMotion={reduced}
                markers={markers}
                apiRef={camera}
                onFallback={onFallback}
              />
            ) : (
              <div className="explorer__figure">
                <div
                  className="explorer__figure-inner"
                  style={{ aspectRatio: `${vb.w} / ${vb.h}` }}
                >
                  <ModelFigure model={modelId} selected={selected} className="explorer__svg" />
                  {model.hotspots.map((h, i) => {
                    const at = callouts[h.part];
                    if (!at) return null;
                    return (
                      <Marker
                        key={h.part}
                        n={i + 1}
                        title={h.title}
                        selected={selected === h.part}
                        controls={panelId}
                        style={{
                          left: `${(at[0] / vb.w) * 100}%`,
                          top: `${(at[1] / vb.h) * 100}%`,
                          transform: "translate(-50%, -50%)",
                        }}
                        onClick={() => select(selected === h.part ? null : h.part)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {show3d ? (
              <div className="explorer__markers">
                {model.hotspots.map((h, i) => (
                  <Marker
                    key={`${modelId}-${h.part}`}
                    n={i + 1}
                    title={h.title}
                    selected={selected === h.part}
                    hovered={hovered === h.part}
                    controls={panelId}
                    refCb={(el) => {
                      if (el) markers.current.set(h.part, el);
                      else markers.current.delete(h.part);
                    }}
                    onClick={() => select(selected === h.part ? null : h.part)}
                    onHover={(on) => setHovered(on ? h.part : null)}
                  />
                ))}
              </div>
            ) : null}

            <p className="explorer__plate">{FIDELITY_LABEL}</p>
          </div>

          {fallback ? (
            <p className="explorer__fallback" role="status">
              {FALLBACK_TEXT[fallback]} {FALLBACK_REASSURANCE}
            </p>
          ) : null}

          {show3d ? (
            <div className="explorer__controls" role="toolbar" aria-label="Camera controls">
              <div role="group" aria-label="Rotate" className="explorer__group">
                <IconButton label="Rotate left" onClick={() => camera.current?.rotate(-STEP, 0)}>
                  ⟲
                </IconButton>
                <IconButton label="Rotate right" onClick={() => camera.current?.rotate(STEP, 0)}>
                  ⟳
                </IconButton>
                <IconButton label="Tilt up" onClick={() => camera.current?.rotate(0, -STEP / 1.5)}>
                  ⤒
                </IconButton>
                <IconButton label="Tilt down" onClick={() => camera.current?.rotate(0, STEP / 1.5)}>
                  ⤓
                </IconButton>
              </div>
              <div role="group" aria-label="Zoom" className="explorer__group">
                <IconButton label="Zoom in" onClick={() => camera.current?.zoom(0.85)}>
                  +
                </IconButton>
                <IconButton label="Zoom out" onClick={() => camera.current?.zoom(1.18)}>
                  −
                </IconButton>
              </div>
              <div role="group" aria-label="Pan" className="explorer__group">
                <IconButton label="Pan left" onClick={() => camera.current?.pan(-0.15, 0)}>
                  ←
                </IconButton>
                <IconButton label="Pan right" onClick={() => camera.current?.pan(0.15, 0)}>
                  →
                </IconButton>
                <IconButton label="Pan up" onClick={() => camera.current?.pan(0, 0.15)}>
                  ↑
                </IconButton>
                <IconButton label="Pan down" onClick={() => camera.current?.pan(0, -0.15)}>
                  ↓
                </IconButton>
              </div>
              <div role="group" aria-label="Viewpoints" className="explorer__group">
                {VIEW_NAMES.map((v, i) => (
                  <button
                    key={v}
                    type="button"
                    className="ds-btn ds-btn--ghost ds-btn--small"
                    onClick={() => camera.current?.setView(v)}
                    aria-keyshortcuts={String(i + 1)}
                  >
                    {VIEW_LABEL[v]}
                  </button>
                ))}
                <button
                  type="button"
                  className="ds-btn ds-btn--ghost ds-btn--small"
                  onClick={() => camera.current?.reset()}
                  aria-keyshortcuts="0"
                >
                  Reset
                </button>
              </div>
            </div>
          ) : null}

          <details className="explorer__about">
            <summary>About this model and the controls</summary>
            <p id={descId}>{model.description}</p>
            <p>{FIDELITY_NOTE}</p>
            <p>
              Drag to rotate, right-drag or two-finger drag to pan, scroll or pinch to zoom. With
              the viewer focused: arrow keys rotate, Shift with arrows pans, + and − zoom, 1 to 4
              choose a viewpoint, 0 resets, Esc closes the panel. Tab moves through the numbered
              hotspots.
            </p>
          </details>
        </div>

        <aside className="explorer__side" aria-label="Hotspots">
          <h2 className="explorer__side-title">{model.kind}</h2>
          <p className="text-sm text-ink-secondary">{model.intro}</p>
          <ol className="explorer__list">
            {model.hotspots.map((h, i) => (
              <li key={h.part}>
                <button
                  type="button"
                  className="explorer__list-item"
                  aria-pressed={selected === h.part}
                  aria-controls={panelId}
                  onClick={() => select(selected === h.part ? null : h.part)}
                  onMouseEnter={() => setHovered(h.part)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <span className="explorer__num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block font-semibold">{h.title}</span>
                    <span className="block text-sm text-ink-secondary">{h.short}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <section
            id={panelId}
            className="explorer__panel"
            aria-label="Hotspot information"
            data-open={hotspot ? "true" : "false"}
          >
            {hotspot ? (
              <>
                <div className="explorer__panel-head">
                  <p className="ds-card__meta">
                    Hotspot {index + 1} of {model.hotspots.length}
                  </p>
                  <button
                    type="button"
                    className="ds-btn ds-btn--ghost ds-btn--small"
                    onClick={() => select(null)}
                  >
                    Close
                  </button>
                </div>
                <h3 className="text-xl font-semibold">{hotspot.title}</h3>
                <p className="mt-2">{hotspot.whatItDoes}</p>
                <h4 className="mt-4 font-semibold">Typically includes</h4>
                <ul className="mt-1 list-disc pl-5 text-ink-secondary">
                  {hotspot.typically.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <h4 className="mt-4 font-semibold">How to read claims about this part</h4>
                <p className="text-sm text-ink-secondary">
                  General guidance, not a claim about any robot. On real profiles, each claim
                  carries one of these labels.
                </p>
                <dl className="explorer__evidence">
                  {EVIDENCE_KEYS.map((k) => (
                    <div key={k}>
                      <dt>{EVIDENCE_KEY_NAME[k]}</dt>
                      <dd>{hotspot.evidence[k]}</dd>
                    </div>
                  ))}
                </dl>
                <p className="explorer__ask">
                  <span className="font-semibold">Ask this:</span> {hotspot.askThis}
                </p>
                <p className="mt-3">
                  <Link href={hotspot.learn.href}>{hotspot.learn.label}</Link>
                </p>
                <div className="explorer__pager">
                  <button
                    type="button"
                    className="ds-btn ds-btn--ghost ds-btn--small"
                    onClick={() => step(-1)}
                  >
                    <span aria-hidden="true">←</span> Previous hotspot
                  </button>
                  <button
                    type="button"
                    className="ds-btn ds-btn--ghost ds-btn--small"
                    onClick={() => step(1)}
                  >
                    Next hotspot <span aria-hidden="true">→</span>
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-secondary">
                Choose a numbered hotspot on the model or in the list to open its information.
              </p>
            )}
          </section>
        </aside>
      </div>

      <p className="ds-sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

function Marker({
  n,
  title,
  selected,
  hovered = false,
  controls,
  style,
  refCb,
  onClick,
  onHover,
}: {
  n: number;
  title: string;
  selected: boolean;
  hovered?: boolean;
  controls: string;
  style?: CSSProperties;
  refCb?: (el: HTMLButtonElement | null) => void;
  onClick: () => void;
  onHover?: (on: boolean) => void;
}) {
  return (
    <button
      ref={refCb}
      type="button"
      className="explorer__marker"
      data-selected={selected ? "true" : "false"}
      data-hovered={hovered ? "true" : "false"}
      aria-label={`${n}. ${title}`}
      aria-pressed={selected}
      aria-controls={controls}
      style={style}
      onClick={onClick}
      onMouseEnter={onHover ? () => onHover(true) : undefined}
      onMouseLeave={onHover ? () => onHover(false) : undefined}
      onFocus={onHover ? () => onHover(true) : undefined}
      onBlur={onHover ? () => onHover(false) : undefined}
    >
      {n}
    </button>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="explorer__icon"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}
