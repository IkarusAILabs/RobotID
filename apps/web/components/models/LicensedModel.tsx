"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useState } from "react";
import { FALLBACK_REASSURANCE, FALLBACK_TEXT, readsReducedMotion, type FallbackReason } from "@platform/viewer3d";
import { canDrawWebGL2, useClientValue } from "../../lib/client-value";

const ModelCanvas = dynamic(() => import("@platform/viewer3d/model"), {
  ssr: false,
  loading: () => <p className="text-sm text-ink-secondary">Loading the 3D model…</p>,
});

/**
 * A reviewed, licensed model of the robot itself. The 2D view shows first and the 3D file
 * loads only when the reader asks for it; any failure returns to 2D. The attribution the
 * licence requires is always visible, with the full notice on the licences page.
 */
export function LicensedModel({
  name,
  modelUrl,
  fallbackUrl,
  altText,
  fidelity,
  fidelityNote,
  attribution,
  spdxId,
  licenceHref,
}: {
  name: string;
  modelUrl: string;
  fallbackUrl: string;
  altText: string;
  fidelity: string;
  fidelityNote: string | null;
  attribution: string;
  spdxId: string;
  licenceHref: string;
}) {
  const webgl2 = useClientValue(canDrawWebGL2, false);
  const reduced = useClientValue(readsReducedMotion, true);
  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const [fallback, setFallback] = useState<FallbackReason | null>(null);
  const onFallback = useCallback((reason: FallbackReason) => {
    setFallback(reason);
    setMode("2d");
  }, []);

  return (
    <figure data-testid="profile-licensed-model">
      <p className="mb-2 font-semibold">{name} in 3D</p>
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg">
        {mode === "3d" ? (
          <ModelCanvas url={modelUrl} reducedMotion={reduced} onFallback={onFallback} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a reviewed still from our own storage, already sized
          <img src={fallbackUrl} alt={altText} className="h-full w-full object-contain" loading="lazy" decoding="async" />
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {mode === "2d" && webgl2 ? (
          <button type="button" className="ds-btn ds-btn--primary" onClick={() => { setFallback(null); setMode("3d"); }}>
            Turn it in 3D
          </button>
        ) : null}
        {mode === "3d" ? (
          <button type="button" className="ds-btn" onClick={() => setMode("2d")}>
            Show the still image
          </button>
        ) : null}
      </div>
      {mode === "3d" ? (
        <p className="mt-2 text-sm text-ink-secondary">Drag to turn, scroll or pinch to zoom.</p>
      ) : null}
      {fallback ? (
        <p className="mt-2 text-sm" role="status">
          {FALLBACK_TEXT[fallback]} {FALLBACK_REASSURANCE}
        </p>
      ) : null}
      <figcaption className="mt-2 text-sm text-ink-secondary">
        {fidelity}
        {fidelityNote ? `: ${fidelityNote}` : ""}. Shape only: it shows no measurement or capability. Model by{" "}
        {attribution}, {spdxId}. <Link href={licenceHref}>Licence and changes</Link>
      </figcaption>
    </figure>
  );
}
