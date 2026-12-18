import { useSyncExternalStore } from "react";
import { hasWebGL2 } from "@platform/viewer3d";

const noSubscription = () => () => undefined;

/**
 * A browser-only fact read once per render (device capability, reader preference, a URL
 * parameter), with `serverValue` during server rendering and hydration. React then re-renders
 * with the browser's value, the same as a mount effect would, but without setting state in an
 * effect. `read` must be cheap and return a primitive.
 */
export function useClientValue<T extends string | number | boolean | null>(
  read: () => T,
  serverValue: T,
): T {
  return useSyncExternalStore(noSubscription, read, () => serverValue);
}

let webgl2: boolean | undefined;
/** hasWebGL2 creates a canvas and a context, so it is asked once per page load. */
export function canDrawWebGL2(): boolean {
  webgl2 ??= hasWebGL2();
  return webgl2;
}
