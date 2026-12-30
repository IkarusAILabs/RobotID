import Link from "next/link";
import type { StudioModels } from "../../lib/models/records";
import { LICENCES_PATH, MODELS_PATH, modelQueue, type QueueItem } from "../../lib/studio/model-queue";
import { card, notice } from "../ui-classes";
import { OpenLinkedDetails } from "./OpenLinkedDetails";

const DONE: Record<string, string> = {
  "licence-saved": "Licence record saved. Another asset reviewer must review it.",
  "licence-complete": "Licence record marked complete.",
  "licence-rejected": "Licence record rejected. Editing it sends it back for review.",
  "model-added": "Model uploaded and measured. Add its 2D image next.",
  "fallback-saved": "2D image saved.",
  "checks-saved": "Checks recorded.",
  "model-published": "Model published. It shows on the profile and the licences page within a few minutes.",
  "model-archived": "Model taken off. The profile shows the illustration again.",
};

const ITEM = /^(model|licence)-[0-9a-f-]{36}$/;

/** The shared top of the two pages: title, tabs, the result of the last action, and what is waiting. */
export function ModelsHeader({
  title,
  view,
  state,
  failed,
  done,
  item,
}: {
  title: string;
  view: "model" | "licence";
  state: StudioModels;
  failed: boolean;
  done: string | undefined;
  item: string | undefined;
}) {
  const target = item && ITEM.test(item) ? item : null;
  // The models page shows everything that waits; the licences page only what concerns licences.
  const queue = modelQueue(state).filter((i) => view === "model" || i.kind === "licence");
  const mine = queue.filter((i) => i.mine);
  const others = queue.filter((i) => !i.mine);
  const tabs = [
    { view: "model", href: MODELS_PATH, label: "Models", count: state.models.filter((m) => !m.archived).length },
    { view: "licence", href: LICENCES_PATH, label: "Licence records", count: state.licences.length },
  ] as const;
  return (
    <>
      <OpenLinkedDetails target={target} />
      <h1 className="mb-4 text-3xl font-semibold">{title}</h1>
      <nav aria-label="3D models and licences" className="mb-6 border-b border-subtle">
        <ul className="flex flex-wrap gap-6">
          {tabs.map((t) => (
            <li key={t.view}>
              <Link
                href={t.href}
                aria-current={t.view === view ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-4 font-semibold ${t.view === view ? "border-control" : "border-transparent"}`}
              >
                {t.label} ({t.count})
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {done && DONE[done] ? (
        <p className={notice} role="status">
          {DONE[done]}{" "}
          {target ? <a href={`#${target}`}>{view === "model" ? "Go to the model" : "Go to the record"}</a> : null}
        </p>
      ) : null}
      {failed ? <p className={notice}>The models could not be loaded. Reload the page to try again.</p> : null}

      <section aria-labelledby="queue-title" className={`${card} mb-8 max-w-4xl`} data-testid="models-queue">
        <h2 id="queue-title" className="mb-2 text-2xl font-semibold">
          Waiting for you{mine.length > 0 ? ` (${mine.length})` : ""}
        </h2>
        {mine.length > 0 ? (
          <QueueList items={mine} view={view} />
        ) : (
          <p className="text-ink-secondary">Nothing here needs you right now.</p>
        )}
        {others.length > 0 ? (
          <details className="mt-4" data-testid="models-queue-others">
            <summary className="cursor-pointer font-medium">Waiting for someone or something else ({others.length})</summary>
            <div className="mt-2">
              <QueueList items={others} view={view} />
            </div>
          </details>
        ) : null}
        {!state.canReview ? (
          <p className="mt-4 text-sm text-ink-secondary">
            You can record licences and upload files. Reviews, checks and publishing need the asset review capability,
            which an admin grants.
          </p>
        ) : null}
      </section>
    </>
  );
}

function QueueList({ items, view }: { items: QueueItem[]; view: QueueItem["kind"] }) {
  return (
    <ul className="grid gap-3">
      {items.map((i) => (
        <li key={`${i.kind}-${i.id}`}>
          {i.kind === view ? (
            <a href={`#${i.kind}-${i.id}`} className="font-medium">
              {i.title}: {i.subject}
            </a>
          ) : (
            <Link href={i.href} className="font-medium">
              {i.title}: {i.subject}
            </Link>
          )}
          <span className="block text-sm text-ink-secondary">{i.detail}</span>
        </li>
      ))}
    </ul>
  );
}
