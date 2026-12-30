"use client";

import { useEffect } from "react";

/** Opens the folded section an element is in, and every folded section around it. */
function reveal(id: string, scroll: boolean) {
  const element = id ? document.getElementById(id) : null;
  if (!element) return;
  for (let d = element.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
  if (scroll) element.scrollIntoView({ block: "start" });
}

const hashId = () => window.location.hash.slice(1);

/**
 * Lets links lead to folded sections: "#model-…" in the address or in a link on the page opens
 * its section. `target` opens one without moving there, after a save that shows a notice on top.
 */
export function OpenLinkedDetails({ target }: { target: string | null }) {
  useEffect(() => {
    if (target) reveal(target, false);
  }, [target]);

  useEffect(() => {
    const onHash = () => reveal(hashId(), true);
    // Following the same link twice does not change the hash, so listen for the click too.
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (link) reveal(link.hash.slice(1), true);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return null;
}
