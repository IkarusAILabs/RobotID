import { describe, expect, it } from "vitest";
import {
  createFrameBudget,
  FALLBACK_TEXT,
  hasWebGL2,
  readsReducedMotion,
  readsSaveData,
} from "../src/capability";
import { ARM_PARTS, HUMANOID_PARTS, MODEL_SCENES } from "../src/index";

const docWith = (ctx: unknown) => ({ createElement: () => ({ getContext: () => ctx }) });

describe("hasWebGL2", () => {
  it("is true only when a WebGL 2 context can be created", () => {
    expect(hasWebGL2(docWith({}))).toBe(true);
    expect(hasWebGL2(docWith(null))).toBe(false);
    expect(hasWebGL2(undefined)).toBe(false);
  });

  it("never throws when the browser refuses a context", () => {
    const throwing = {
      createElement: () => ({
        getContext: () => {
          throw new Error("blocked");
        },
      }),
    };
    expect(hasWebGL2(throwing)).toBe(false);
  });
});

describe("readsReducedMotion", () => {
  const media = (matches: boolean) => () => ({ matches });

  it("follows the OS preference when the reader has no setting", () => {
    expect(readsReducedMotion({ matchMedia: media(true), documentElement: { dataset: {} } })).toBe(
      true,
    );
    expect(readsReducedMotion({ matchMedia: media(false), documentElement: { dataset: {} } })).toBe(
      false,
    );
  });

  it("lets the in-app setting win in both directions", () => {
    expect(
      readsReducedMotion({
        matchMedia: media(false),
        documentElement: { dataset: { motion: "reduced" } },
      }),
    ).toBe(true);
    expect(
      readsReducedMotion({
        matchMedia: media(true),
        documentElement: { dataset: { motion: "full" } },
      }),
    ).toBe(false);
  });

  it("assumes reduced motion when there is no window (server render)", () => {
    expect(readsReducedMotion(null)).toBe(true);
  });
});

describe("readsSaveData", () => {
  it("reads navigator.connection.saveData", () => {
    expect(readsSaveData({ connection: { saveData: true } })).toBe(true);
    expect(readsSaveData({})).toBe(false);
  });
});

describe("createFrameBudget", () => {
  const feed = (fps: number, n = 90) => {
    const b = createFrameBudget();
    let verdict = "pending";
    for (let i = 0; i < n; i++) verdict = b.push(1 / fps);
    return verdict;
  };

  it("waits for a full window before judging", () => {
    expect(feed(60, 89)).toBe("pending");
  });

  it("answers ok, degrade or fallback by average frame rate", () => {
    expect(feed(60)).toBe("ok");
    expect(feed(22)).toBe("degrade");
    expect(feed(10)).toBe("fallback");
  });

  it("ignores impossible deltas such as a tab returning from the background", () => {
    const b = createFrameBudget({ window: 2 });
    expect(b.push(5)).toBe("pending");
    expect(b.push(0)).toBe("pending");
  });
});

describe("fallback copy and scenes", () => {
  it("has a reason text for every fallback", () => {
    for (const text of Object.values(FALLBACK_TEXT)) expect(text).toMatch(/2D view/);
  });

  it("lists the same parts the models draw", () => {
    expect(MODEL_SCENES.humanoid.parts).toEqual(HUMANOID_PARTS);
    expect(MODEL_SCENES["industrial-arm"].parts).toEqual(ARM_PARTS);
  });
});
