// @platform/schema-lint: static checks over supabase/migrations/*.sql (database_design.md §2, §3, §10).
//
// Rules
//   rls-missing          every `create table` needs a matching `alter table … enable row level security`
//                        somewhere in the migration set (FORCE alone does not count).
//   public-schema-table  no table may be created in schema `public` (explicitly, or by leaving the
//                        name unqualified, which lands in `public` under the default search_path).
//   definer-search-path  every SECURITY DEFINER function/procedure must `set search_path` in the
//                        same CREATE (or ALTER) statement.
//   no-threat-score      no threat, danger, lethality, risk-score or leaderboard column anywhere, and no
//                        numeric "score" column outside the `learning` schema (brief §7; SEC-12).
//                        Exceptions must be listed in SCORE_COLUMN_EXCEPTIONS with a reason.
//
// Limits (by design, keep migrations simple): statements inside dollar-quoted bodies (DO blocks,
// function bodies, EXECUTE strings) are not inspected; temporary tables are ignored.
//
// Usage: node src/index.mjs [migrations-dir]   (default: supabase/migrations)
// Exit codes: 0 clean · 1 violations found · 2 usage or I/O error.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

/**
 * @typedef {{ file: string, line: number, rule: "rls-missing" | "public-schema-table" | "definer-search-path" | "no-threat-score", message: string }} Violation
 * @typedef {{ text: string, line: number }} Statement
 * @typedef {{ schema: string, name: string, qualified: boolean, file: string, line: number }} TableRef
 */

/**
 * Splits SQL into statements. Comments are blanked, string-literal contents and dollar-quoted bodies
 * are replaced by spaces (quotes kept), so keywords inside them are never matched. Newlines are
 * preserved, so `line` is the 1-based line of the statement's first non-blank character.
 * @param {string} sql
 * @returns {Statement[]}
 */
export function splitStatements(sql) {
  /** @type {Statement[]} */
  const out = [];
  let buf = "";
  let line = 1;
  /** @type {number | null} */
  let startLine = null;
  let i = 0;
  const n = sql.length;

  /** @param {string} ch */
  const emit = (ch) => {
    if (startLine === null && !/\s/.test(ch)) startLine = line;
    buf += ch;
  };
  /** @param {string} ch masked character (newlines kept) */
  const mask = (ch) => {
    buf += ch === "\n" ? "\n" : " ";
  };
  const flush = () => {
    if (buf.trim() !== "") out.push({ text: buf, line: startLine ?? line });
    buf = "";
    startLine = null;
  };

  while (i < n) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === "-" && next === "-") {
      while (i < n && sql[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      let depth = 0;
      while (i < n) {
        if (sql[i] === "/" && sql[i + 1] === "*") {
          depth += 1;
          i += 2;
          continue;
        }
        if (sql[i] === "*" && sql[i + 1] === "/") {
          depth -= 1;
          i += 2;
          if (depth === 0) break;
          continue;
        }
        if (sql[i] === "\n") {
          line += 1;
          buf += "\n";
        }
        i += 1;
      }
      buf += " ";
      continue;
    }
    if (ch === "'") {
      const escapes = /[eE]$/.test(buf) && !/[A-Za-z0-9_][eE]$/.test(buf);
      emit("'");
      i += 1;
      while (i < n) {
        const c = sql[i];
        if (escapes && c === "\\") {
          mask(" ");
          mask(" ");
          i += 2;
          continue;
        }
        if (c === "'" && sql[i + 1] === "'") {
          mask(" ");
          mask(" ");
          i += 2;
          continue;
        }
        if (c === "'") break;
        if (c === "\n") line += 1;
        mask(c ?? " ");
        i += 1;
      }
      emit("'");
      i += 1;
      continue;
    }
    if (ch === '"') {
      emit('"');
      i += 1;
      while (i < n) {
        const c = sql[i];
        if (c === '"' && sql[i + 1] === '"') {
          buf += '""';
          i += 2;
          continue;
        }
        if (c === '"') break;
        if (c === "\n") line += 1;
        buf += c;
        i += 1;
      }
      emit('"');
      i += 1;
      continue;
    }
    if (ch === "$") {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i));
      if (m !== null && !/[A-Za-z0-9_]$/.test(buf)) {
        const tag = m[0];
        const end = sql.indexOf(tag, i + tag.length);
        const bodyEnd = end === -1 ? n : end;
        for (const c of tag) emit(c);
        for (let j = i + tag.length; j < bodyEnd; j += 1) {
          if (sql[j] === "\n") line += 1;
          mask(sql[j] ?? " ");
        }
        if (end !== -1) for (const c of tag) emit(c);
        i = end === -1 ? n : end + tag.length;
        continue;
      }
    }
    if (ch === ";") {
      flush();
      i += 1;
      continue;
    }
    if (ch === "\n") line += 1;
    emit(ch ?? " ");
    i += 1;
  }
  flush();
  return out;
}

const IDENT = String.raw`(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)`;
const QNAME = String.raw`(${IDENT})(?:\s*\.\s*(${IDENT}))?`;

const CREATE_TABLE = new RegExp(
  String.raw`^\s*create\s+(?:(?:global|local)\s+)?(?:(temp|temporary|unlogged)\s+)?table\s+(?:if\s+not\s+exists\s+)?${QNAME}`,
  "i",
);
const ALTER_TABLE = new RegExp(String.raw`^\s*alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${QNAME}`, "i");
const ENABLE_RLS = /\benable\s+row\s+level\s+security\b/i;
const CREATE_ROUTINE = /^\s*create\s+(?:or\s+replace\s+)?(function|procedure)\s+([^\s(]+)/i;
const ALTER_ROUTINE = /^\s*alter\s+(function|procedure)\s+([^\s(]+)/i;
const SECURITY_DEFINER = /\bsecurity\s+definer\b/i;
const SET_SEARCH_PATH = /\bset\s+search_path\b/i;
const DENIED_COLUMN =
  /\b(\w*(?:threat|danger|lethal)\w*|\w*(?:risk|rank)_(?:score|rating|level|index)\w*|leaderboard\w*)\b/i;
const NUMERIC_SCORE_COLUMN =
  /\b(\w*score\w*)\s+(?:numeric|decimal|integer|int|int2|int4|int8|smallint|bigint|real|float4|float8|double\s+precision)\b/i;
/** Schema-qualified columns allowed to hold a numeric score outside `learning`, with the reason. */
export const SCORE_COLUMN_EXCEPTIONS = /** @type {Record<string, string>} */ ({});
const SCORE_SCHEMAS = new Set(["learning"]);

/**
 * Normalises an identifier the way Postgres does: unquoted → lower case; quoted → as written.
 * @param {string} ident
 */
export function normaliseIdent(ident) {
  if (ident.startsWith('"') && ident.endsWith('"')) return ident.slice(1, -1).replace(/""/g, '"');
  return ident.toLowerCase();
}

/**
 * @param {string | undefined} first
 * @param {string | undefined} second
 * @returns {{ schema: string, name: string, qualified: boolean }}
 */
function qualify(first, second) {
  if (second === undefined) return { schema: "public", name: normaliseIdent(first ?? ""), qualified: false };
  return { schema: normaliseIdent(first ?? ""), name: normaliseIdent(second), qualified: true };
}

/**
 * Lints one SQL file. RLS matching is returned as data so it can be resolved across files.
 * @param {string} sql
 * @param {string} [file]
 * @returns {{ tables: TableRef[], rlsEnabled: string[], violations: Violation[] }}
 */
export function lintSql(sql, file = "<input>") {
  /** @type {TableRef[]} */
  const tables = [];
  /** @type {string[]} */
  const rlsEnabled = [];
  /** @type {Violation[]} */
  const violations = [];

  for (const stmt of splitStatements(sql)) {
    const text = stmt.text;

    const ct = CREATE_TABLE.exec(text);
    if (ct !== null) {
      const temp = ct[1] !== undefined && /^temp/i.test(ct[1]);
      if (!temp) {
        const q = qualify(ct[2], ct[3]);
        tables.push({ ...q, file, line: stmt.line });
        if (q.schema === "public") {
          violations.push({
            file,
            line: stmt.line,
            rule: "public-schema-table",
            message: q.qualified
              ? `table public.${q.name} is created in schema public (public holds views and RPC wrappers only)`
              : `table ${q.name} is not schema-qualified and would be created in schema public`,
          });
        }
      }
    }

    const at = ALTER_TABLE.exec(text);
    const tableRef = ct !== null ? qualify(ct[2], ct[3]) : at !== null ? qualify(at[1], at[2]) : null;
    if (tableRef !== null) {
      // Skip the statement head so the table's own name is not checked as a column.
      const body = text.slice((ct ?? at)?.[0].length ?? 0);
      const denied = DENIED_COLUMN.exec(body);
      if (denied !== null) {
        violations.push({
          file,
          line: stmt.line,
          rule: "no-threat-score",
          message: `${tableRef.schema}.${tableRef.name}: identifier "${denied[1]}" looks like a threat, danger or risk score (not allowed)`,
        });
      }
      const score = NUMERIC_SCORE_COLUMN.exec(body);
      if (score !== null && !SCORE_SCHEMAS.has(tableRef.schema)) {
        const key = `${tableRef.schema}.${tableRef.name}.${normaliseIdent(String(score[1]))}`;
        if (!(key in SCORE_COLUMN_EXCEPTIONS)) {
          violations.push({
            file,
            line: stmt.line,
            rule: "no-threat-score",
            message: `${key}: numeric score column outside the learning schema (add a documented exception if intended)`,
          });
        }
      }
    }
    if (at !== null && ENABLE_RLS.test(text)) {
      const q = qualify(at[1], at[2]);
      rlsEnabled.push(`${q.schema}.${q.name}`);
    }

    const routine = CREATE_ROUTINE.exec(text) ?? ALTER_ROUTINE.exec(text);
    if (routine !== null && SECURITY_DEFINER.test(text) && !SET_SEARCH_PATH.test(text)) {
      violations.push({
        file,
        line: stmt.line,
        rule: "definer-search-path",
        message: `security definer ${String(routine[1]).toLowerCase()} ${String(routine[2])} does not set search_path`,
      });
    }
  }
  return { tables, rlsEnabled, violations };
}

/**
 * Lints a migration set. RLS may be enabled in a later migration than the one creating the table.
 * Violations are sorted by file, then line.
 * @param {{ file: string, sql: string }[]} files
 * @returns {Violation[]}
 */
export function lintMigrations(files) {
  /** @type {Violation[]} */
  const violations = [];
  /** @type {TableRef[]} */
  const tables = [];
  const rls = new Set();
  for (const f of files) {
    const r = lintSql(f.sql, f.file);
    violations.push(...r.violations);
    tables.push(...r.tables);
    for (const t of r.rlsEnabled) rls.add(t);
  }
  for (const t of tables) {
    if (!rls.has(`${t.schema}.${t.name}`)) {
      violations.push({
        file: t.file,
        line: t.line,
        rule: "rls-missing",
        message: `table ${t.schema}.${t.name} has no matching "alter table ${t.schema}.${t.name} enable row level security"`,
      });
    }
  }
  return violations.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
}

/**
 * Reads every *.sql file in `dir` (sorted by name, as the Supabase CLI applies them) and lints the set.
 * @param {string} dir
 * @returns {Promise<{ files: string[], violations: Violation[] }>}
 */
export async function lintDirectory(dir) {
  const names = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const files = await Promise.all(
    names.map(async (name) => ({ file: path.join(dir, name), sql: await readFile(path.join(dir, name), "utf8") })),
  );
  return { files: names, violations: lintMigrations(files) };
}

/**
 * @param {Violation[]} violations
 * @returns {string}
 */
export function formatViolations(violations) {
  return violations.map((v) => `${v.file}:${v.line}  [${v.rule}]  ${v.message}`).join("\n");
}

/**
 * CLI entry point.
 * @param {string[]} argv
 * @returns {Promise<number>} exit code
 */
export async function main(argv) {
  const dir = argv[0] ?? "supabase/migrations";
  let result;
  try {
    result = await lintDirectory(dir);
  } catch (err) {
    process.stderr.write(`schema-lint: cannot read ${dir}: ${err instanceof Error ? err.message : String(err)}\n`);
    return 2;
  }
  if (result.violations.length > 0) {
    process.stderr.write(`${formatViolations(result.violations)}\n`);
    process.stderr.write(`schema-lint: ${result.violations.length} violation(s) in ${result.files.length} file(s)\n`);
    return 1;
  }
  process.stdout.write(`schema-lint: ${result.files.length} migration file(s) clean\n`);
  return 0;
}

const invokedPath = process.argv[1];
if (invokedPath !== undefined && import.meta.url === pathToFileURL(path.resolve(invokedPath)).href) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stderr.write(`schema-lint: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
      process.exitCode = 2;
    },
  );
}
