"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { parseSearchIndex, searchRobots, type SearchRobot } from "../../lib/universe/search";

const MAX_SHOWN = 6;

// One download for every search box on the site. A failed one is forgotten, so the next try can succeed.
let index: Promise<SearchRobot[] | null> | null = null;

function loadIndex(): Promise<SearchRobot[] | null> {
  index ??= fetch("/universe/search-index")
    .then((r) => (r.ok ? r.json() : null))
    .then(parseSearchIndex)
    .catch(() => null)
    .then((robots) => {
      if (robots === null) index = null;
      return robots;
    });
  return index;
}

type Loaded = { kind: "idle" | "loading" | "failed" } | { kind: "ready"; robots: SearchRobot[] };

/**
 * CAT-01: find a robot by name, maker or kind and go straight to its profile. A combobox with a
 * list of suggestions (WAI-ARIA APG): arrow keys move, Enter opens, Escape closes. Without
 * JavaScript, or when nothing is chosen, it is a plain form that opens the list on /universe.
 */
export function RobotSearch({
  label = "Find a robot",
  autoFocus = false,
  onDone,
  className,
}: {
  label?: string;
  autoFocus?: boolean;
  /** Called when the reader leaves for a result, or presses Escape with the list closed. */
  onDone?: (reason: "opened" | "escape") => void;
  className?: string;
}) {
  const id = useId();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [data, setData] = useState<Loaded>({ kind: "idle" });

  const found = data.kind === "ready" ? searchRobots(data.robots, query) : [];
  const shown = found.slice(0, MAX_SHOWN);
  const typed = query.trim() !== "";
  const listOpen = open && typed && shown.length > 0;
  const current = listOpen ? shown[active] : undefined;

  function load() {
    if (data.kind === "loading" || data.kind === "ready") return;
    setData({ kind: "loading" });
    void loadIndex().then((robots) => setData(robots ? { kind: "ready", robots } : { kind: "failed" }));
  }

  function go(href: string) {
    setOpen(false);
    setActive(-1);
    router.push(href);
    onDone?.("opened");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const only = found.length === 1 ? found[0] : undefined;
    const target = current ?? only;
    if (target) go(`/universe/${target.slug}`);
    else go(typed ? `/universe?q=${encodeURIComponent(query.trim())}#profiles-title` : "/universe#profiles-title");
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      if (listOpen) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      } else {
        onDone?.("escape");
      }
      return;
    }
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || shown.length === 0) return;
    e.preventDefault();
    setOpen(true);
    const step = e.key === "ArrowDown" ? 1 : -1;
    // From the text box, down goes to the first result and up to the last; past either end is the text box again.
    setActive((a) => (a === -1 && step === -1 ? shown.length - 1 : a + step >= shown.length ? -1 : a + step));
  }

  return (
    <form
      role="search"
      aria-label={label}
      action="/universe"
      method="get"
      onSubmit={submit}
      className={`robot-search${className ? ` ${className}` : ""}`}
      data-testid="robot-search"
    >
      <label className="robot-search__label" htmlFor={`${id}-input`}>
        {label}
      </label>
      <div className="robot-search__row">
        <input
          id={`${id}-input`}
          className="robot-search__input"
          type="search"
          name="q"
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={current ? `${id}-${current.slug}` : undefined}
          aria-describedby={`${id}-hint`}
          autoComplete="off"
          maxLength={80}
          autoFocus={autoFocus}
          value={query}
          onFocus={() => {
            load();
            setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            load();
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className="ds-btn ds-btn--primary">
          Search
        </button>
      </div>
      <p id={`${id}-hint`} className="robot-search__hint">
        By name, maker or kind, for example “NEO”, “Unitree” or “robot dog”.
      </p>
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label="Matching robots"
        className="robot-search__list"
        hidden={!listOpen}
        // Keep the focus in the text box, so the list is still open when the click arrives.
        onMouseDown={(e) => e.preventDefault()}
      >
        {shown.map((r, i) => (
          <li
            key={r.slug}
            id={`${id}-${r.slug}`}
            role="option"
            aria-selected={i === active}
            className="robot-search__option"
            onClick={() => go(`/universe/${r.slug}`)}
          >
            <span className="robot-search__name">{r.name}</span>
            <span className="robot-search__detail">{[r.maker, r.status].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ul>
      <p role="status" className="robot-search__status" data-testid="robot-search-status">
        {statusText(data, typed, found.length)}
      </p>
    </form>
  );
}

function statusText(data: Loaded, typed: boolean, count: number): string {
  if (!typed) return "";
  if (data.kind === "failed") return "The suggestions could not be loaded. Press Search to see the full list.";
  if (data.kind !== "ready") return "Loading robots…";
  if (data.robots.length === 0) return "No robot profiles are published yet.";
  if (count === 0) return "No published robot matches. Check the spelling, or browse the categories.";
  if (count > MAX_SHOWN) return `${count} robots match. The first ${MAX_SHOWN} are shown; press Search to see them all.`;
  return count === 1 ? "1 robot matches." : `${count} robots match.`;
}
