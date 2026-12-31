import { test } from "node:test";
import assert from "node:assert/strict";
import { isTracker, lockedPackages, pageProblems, unknownHosts } from "../origin-check.mjs";

const none = new Set();

test("a page may load its own files, not another site's", () => {
  assert.deepEqual(pageProblems(`<script src="/a.js"></script><img src="data:image/png;base64,x"><a href="https://maker.example/">x</a>`, none), []);
  assert.deepEqual(pageProblems(`<script src="//cdn.example/t.js"></script>`, none), ["<script> loads //cdn.example/t.js"]);
  assert.deepEqual(pageProblems(`<link rel="preconnect" href="https://fonts.example">`, none), ["<link> loads https://fonts.example"]);
  assert.deepEqual(pageProblems(`<img src="https://db.example/x.png">`, new Set(["https://db.example"])), []);
});

test("scripts may not name an unknown host, however it is written", () => {
  assert.deepEqual(unknownHosts(`fetch("https://collect.tracker.example/v1")`, none), ["collect.tracker.example"]);
  assert.deepEqual(unknownHosts(`new WebSocket('wss://live.tracker.example')`, none), ["live.tracker.example"]);
  assert.deepEqual(unknownHosts(String.raw`{"u":"https:\/\/pixel.example\/p"}`, none), ["pixel.example"]);
  assert.deepEqual(unknownHosts(`s.src="//cdn.example/t.js"`, none), ["cdn.example"]);
  assert.deepEqual(unknownHosts(`@import url(//fonts.example/a.css)`, none), ["fonts.example"]);
});

test("known text, allowed origins and test names are fine", () => {
  assert.deepEqual(unknownHosts(`"http://www.w3.org/2000/svg";"https://react.dev/errors/";new URL("http://a")`, none), []);
  assert.deepEqual(unknownHosts(`"https://db.example/rest"`, new Set(["https://db.example"])), []);
  assert.deepEqual(unknownHosts(`"https://react.dev.evil.example/"`, none), ["react.dev.evil.example"]);
  assert.deepEqual(unknownHosts(`a=1;// a comment.with dots`, none), []);
});

test("packages brought in by other packages are found", () => {
  const lock = "lockfileVersion: '9.0'\n\npackages:\n\n  '@sentry/browser@9.0.0':\n    resolution: {}\n\n  zod@4.6.7:\n    resolution: {}\n\nsnapshots:\n\n  mixpanel@1.0.0: {}\n";
  assert.deepEqual(lockedPackages(lock), ["@sentry/browser", "zod"]);
  assert.deepEqual(lockedPackages(lock).filter(isTracker), ["@sentry/browser"]);
  assert.deepEqual(lockedPackages("something else"), []);
});
