import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lintDirectory, lintMigrations, lintSql, main, normaliseIdent, splitStatements } from "../src/index.mjs";

/** @param {string} sql */
const rules = (sql) => lintMigrations([{ file: "m.sql", sql }]).map((v) => v.rule);

const GOOD_TABLE = `
create table content.maturity_labels (
  code text primary key check (code in ('existing','emerging','speculative'))
);
alter table content.maturity_labels enable row level security;
alter table content.maturity_labels force row level security;
`;

const GOOD_FUNCTION = `
create or replace function util.has_staff_role(p_min editorial.staff_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select true
$$;
`;

describe("splitStatements", () => {
  it("splits on semicolons outside strings, comments and dollar quotes", () => {
    const stmts = splitStatements(`select 'a;b'; -- c;d
/* e; /* nested; */ f; */ select $$ g; h $$; select $tag$ i; $tag$`);
    expect(stmts).toHaveLength(3);
    expect(stmts.map((s) => s.text.includes("g;"))).toEqual([false, false, false]);
  });

  it("reports the line of each statement's first character", () => {
    const stmts = splitStatements("\n\n-- header\ncreate table a.b ();\n\n  alter table a.b enable row level security;");
    expect(stmts.map((s) => s.line)).toEqual([4, 6]);
  });

  it("masks string contents so keywords inside literals are ignored", () => {
    const [stmt] = splitStatements("comment on schema x is 'create table public.evil (id int)';");
    expect(stmt?.text).not.toMatch(/create table/);
  });
});

describe("normaliseIdent", () => {
  it("folds unquoted identifiers and keeps quoted ones", () => {
    expect(normaliseIdent("Content")).toBe("content");
    expect(normaliseIdent('"Content"')).toBe("Content");
    expect(normaliseIdent('"a""b"')).toBe('a"b');
  });
});

describe("rls-missing", () => {
  it("passes when RLS is enabled for the table", () => {
    expect(rules(GOOD_TABLE)).toEqual([]);
  });

  it("fails when a table has no enable row level security", () => {
    expect(rules("create table content.claims (id uuid primary key);")).toEqual(["rls-missing"]);
  });

  it("does not accept FORCE without ENABLE, or RLS on a different table", () => {
    expect(rules("create table content.a (id int); alter table content.a force row level security;")).toEqual(["rls-missing"]);
    expect(rules("create table content.a (id int); alter table content.b enable row level security;")).toEqual(["rls-missing"]);
  });

  it("matches across files, quoting styles, IF NOT EXISTS, ONLY and mixed case", () => {
    const v = lintMigrations([
      { file: "0001.sql", sql: 'CREATE TABLE IF NOT EXISTS "learning"."Quiz_Attempts" (id uuid);\nCreate Table learning.rubric_scores (id uuid);' },
      {
        file: "0020.sql",
        sql: 'ALTER TABLE IF EXISTS ONLY learning."Quiz_Attempts" ENABLE ROW LEVEL SECURITY;\nalter table LEARNING.RUBRIC_SCORES enable row level security;',
      },
    ]);
    expect(v).toEqual([]);
  });

  it("ignores temporary tables and tables created inside dollar-quoted bodies", () => {
    expect(rules("create temp table scratch (id int);")).toEqual([]);
    expect(rules("create temporary table scratch (id int);")).toEqual([]);
    expect(rules("do $$ begin create table content.inner_t (id int); end $$;")).toEqual([]);
  });

  it("still checks unlogged and partition tables", () => {
    expect(rules("create unlogged table ops.job_runs (id int);")).toEqual(["rls-missing"]);
    expect(rules("create table editorial.change_events_2026 partition of editorial.change_events for values in (2026);")).toEqual([
      "rls-missing",
    ]);
  });

  it("ignores create table text inside comments", () => {
    expect(rules("-- create table content.x (id int);\n/* create table content.y (id int); */")).toEqual([]);
  });
});

describe("public-schema-table", () => {
  it("rejects explicit public tables", () => {
    expect(rules("create table public.robots (id int); alter table public.robots enable row level security;")).toEqual([
      "public-schema-table",
    ]);
  });

  it("rejects unqualified tables (default search_path is public)", () => {
    expect(rules("create table robots (id int); alter table robots enable row level security;")).toEqual(["public-schema-table"]);
  });

  it("allows views in public", () => {
    expect(rules("create view public.robots as select 1;")).toEqual([]);
  });
});

describe("definer-search-path", () => {
  it("passes a definer function with set search_path", () => {
    expect(rules(GOOD_FUNCTION)).toEqual([]);
  });

  it("fails a definer function without set search_path", () => {
    const sql = `create function learning.apply_score_result(p jsonb) returns void
language plpgsql security definer as $$ begin perform 1; end $$;`;
    expect(rules(sql)).toEqual(["definer-search-path"]);
  });

  it("is not fooled by search_path mentioned only inside the body", () => {
    const sql = `create function util.x() returns void language plpgsql security definer as $$
begin perform set_config('search_path', '', true); -- set search_path
end $$;`;
    expect(rules(sql)).toEqual(["definer-search-path"]);
  });

  it("accepts options after the body and ignores invoker functions", () => {
    expect(rules("create function util.y() returns int as $f$ select 1 $f$ language sql security definer set search_path = '';")).toEqual(
      [],
    );
    expect(rules("create function util.z() returns int language sql as $$ select 1 $$;")).toEqual([]);
    expect(rules("create function util.w() returns int language sql security invoker as $$ select 1 $$;")).toEqual([]);
  });

  it("checks procedures and ALTER FUNCTION … SECURITY DEFINER", () => {
    expect(rules("create procedure ops.p() language sql security definer as $$ select 1 $$;")).toEqual(["definer-search-path"]);
    expect(rules("alter function util.z() security definer;")).toEqual(["definer-search-path"]);
    expect(rules("alter function util.z() security definer set search_path = '';")).toEqual([]);
  });
});

describe("lintSql and reporting", () => {
  it("reports file and line for each violation, sorted", () => {
    const v = lintMigrations([
      { file: "b.sql", sql: "\ncreate table robots (id int);" },
      { file: "a.sql", sql: "create function f() returns int language sql security definer as $$ select 1 $$;" },
    ]);
    expect(v.map((x) => [x.file, x.line, x.rule])).toEqual([
      ["a.sql", 1, "definer-search-path"],
      ["b.sql", 2, "public-schema-table"],
      ["b.sql", 2, "rls-missing"],
    ]);
  });

  it("returns tables and RLS targets as data", () => {
    const r = lintSql(GOOD_TABLE, "x.sql");
    expect(r.tables.map((t) => `${t.schema}.${t.name}`)).toEqual(["content.maturity_labels"]);
    expect(r.rlsEnabled).toContain("content.maturity_labels");
  });
});

describe("directory scan and CLI", () => {
  /** @type {string} */
  let dir = "";
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "schema-lint-"));
    await writeFile(path.join(dir, "0001_tables.sql"), "create table content.a (id int);");
    await writeFile(path.join(dir, "0002_rls.sql"), "alter table content.a enable row level security;");
    await writeFile(path.join(dir, "README.md"), "create table nope (id int);");
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("lints only .sql files, in name order, across files", async () => {
    const r = await lintDirectory(dir);
    expect(r.files).toEqual(["0001_tables.sql", "0002_rls.sql"]);
    expect(r.violations).toEqual([]);
    expect(await main([dir])).toBe(0);
  });

  it("exits 1 on violations and 2 for a missing directory", async () => {
    await writeFile(path.join(dir, "0003_bad.sql"), "create table public.bad (id int);");
    expect(await main([dir])).toBe(1);
    expect(await main([path.join(dir, "does-not-exist")])).toBe(2);
  });
});

describe("no-threat-score (SEC-12)", () => {
  const withRls = (ddl, table) => `${ddl}\nalter table ${table} enable row level security;`;

  it("rejects threat, danger and risk-score columns in any schema", () => {
    for (const col of ["threat_level", "danger_rating", "lethality", "risk_score", "rank_score", "leaderboard_pos"]) {
      const sql = withRls(`create table content.x (id uuid primary key, ${col} int);`, "content.x");
      expect(rules(sql)).toContain("no-threat-score");
    }
  });

  it("rejects such a column added later with alter table", () => {
    const sql = withRls("create table content.x (id uuid primary key);", "content.x") +
      "\nalter table content.x add column threat_index numeric;";
    expect(rules(sql)).toContain("no-threat-score");
  });

  it("rejects a numeric score column outside the learning schema", () => {
    const sql = withRls("create table content.x (id uuid primary key, quality_score numeric(5,2));", "content.x");
    expect(rules(sql)).toContain("no-threat-score");
  });

  it("allows numeric scores in the learning schema", () => {
    const sql = withRls("create table learning.quiz_attempts (id uuid primary key, raw_score numeric);", "learning.quiz_attempts");
    expect(rules(sql)).not.toContain("no-threat-score");
  });

  it("ignores comments, string literals and the table's own name", () => {
    const sql = withRls(
      "-- no threat_score here\ncreate table content.risk_register_notes (id uuid primary key, note text default 'danger_level');",
      "content.risk_register_notes",
    );
    expect(rules(sql)).not.toContain("no-threat-score");
  });

  it("allows non-score columns that mention risk", () => {
    const sql = withRls("create table content.x (id uuid primary key, who_bears_risk text, risk_awareness text);", "content.x");
    expect(rules(sql)).not.toContain("no-threat-score");
  });
});
