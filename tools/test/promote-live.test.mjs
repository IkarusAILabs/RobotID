import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../promote-live.sh", import.meta.url));
let root;
let work;

const git = (...args) =>
  execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args], {
    cwd: work,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
const commit = (message) => {
  git("commit", "--quiet", "--allow-empty", "-m", message);
  return git("rev-parse", "HEAD");
};
const promote = (sha) => spawnSync("bash", [SCRIPT, sha], { cwd: work, encoding: "utf8" });
const live = () => git("ls-remote", "origin", "refs/heads/live").split("\t")[0];

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "promote-live-"));
  work = path.join(root, "work");
  execFileSync("git", ["init", "--quiet", "--bare", path.join(root, "origin.git")]);
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", work]);
  git("remote", "add", "origin", path.join(root, "origin.git"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

test("creates live, moves it forward and never back", () => {
  const first = commit("first");
  const second = commit("second");
  git("push", "--quiet", "origin", "main");

  assert.equal(promote(first).status, 0);
  assert.equal(live(), first);
  assert.equal(promote(second).status, 0);
  assert.equal(live(), second);

  const late = promote(first);
  assert.equal(late.status, 0);
  assert.match(late.stdout, /already contains/);
  assert.equal(live(), second);
});

test("refuses a commit that is not on main", () => {
  const base = commit("base");
  git("push", "--quiet", "origin", "main");
  assert.equal(promote(base).status, 0);
  assert.equal(promote(commit("not pushed")).status, 1);
  assert.equal(promote("no-such-commit").status, 2);
  assert.equal(live(), base);
});

test("stops when live has commits of its own", () => {
  commit("base");
  git("push", "--quiet", "origin", "main");
  git("switch", "--quiet", "-c", "stray");
  const stray = commit("stray");
  git("push", "--quiet", "origin", "stray:refs/heads/live");
  git("switch", "--quiet", "main");
  const next = commit("next");
  git("push", "--quiet", "origin", "main");
  const result = promote(next);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /not on main/);
  assert.equal(live(), stray);
});
