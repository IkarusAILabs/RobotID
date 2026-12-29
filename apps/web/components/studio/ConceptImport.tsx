"use client";

import { useState, type ChangeEvent } from "react";
import type { ActionResult } from "../../lib/auth/form-state";
import {
  MAX_IMPORT_BYTES,
  mayCopy,
  parseConceptFile,
  pasteField,
  quotesOf,
  readField,
  type ConceptFile,
} from "../../lib/studio/concept-import";
import { card, notice } from "../ui-classes";
import { CheckboxField, TextArea } from "./fields";
import { StudioForm } from "./StudioForm";

type Chosen = { raw: string; file: ConceptFile } | { problems: string[] } | null;

/** Reads the file in the browser, so the editor sees each source and its quotes before importing. */
export function ConceptImport({
  action,
  conceptId,
  codeName,
}: {
  action: (previous: ActionResult, formData: FormData) => Promise<ActionResult>;
  conceptId: string;
  codeName: string;
}) {
  const [chosen, setChosen] = useState<Chosen>(null);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    if (!picked) return setChosen(null);
    if (picked.size > MAX_IMPORT_BYTES) return setChosen({ problems: ["The file is too large for one concept."] });
    const raw = await picked.text();
    const parsed = parseConceptFile(raw);
    if (!parsed.ok) return setChosen({ problems: parsed.problems });
    if (parsed.file.code_name !== codeName) {
      return setChosen({ problems: [`This file is for ${parsed.file.code_name}, not for ${codeName}.`] });
    }
    setChosen({ raw, file: parsed.file });
  }

  return (
    <>
      <div className="mb-6 flex flex-col">
        <label htmlFor="concept-file" className="mb-1 font-medium">
          Draft file (JSON)
        </label>
        <input id="concept-file" type="file" accept="application/json,.json" onChange={choose} className="max-w-md text-ink" />
      </div>
      <div role="alert">
        {chosen && "problems" in chosen ? (
          <div className={`${notice} max-w-3xl`}>
            <p className="font-medium">This file cannot be imported:</p>
            <ul className="list-disc pl-6">
              {chosen.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      {chosen && "file" in chosen ? (
        // A new form for each file, so that no confirmation is carried over to another one.
        <StudioForm key={chosen.raw} action={action} submitLabel="Import this draft" className="max-w-3xl" testId="concept-import">
          <input type="hidden" name="conceptId" value={conceptId} />
          <input type="hidden" name="json" value={chosen.raw} />
          <p className="mb-4" role="status">
            In this file: sources {chosen.file.sources.length}, elements {chosen.file.elements.length}, safeguards{" "}
            {chosen.file.safeguards.length}, science panels {chosen.file.panels.length}.
          </p>
          <h2 className="mb-2 text-2xl font-semibold">Read each source</h2>
          <p className="mb-4 max-w-prose">
            Open each page, read it and find the quotes. When you import, the Studio keeps a copy of each page and checks every
            quote again.
          </p>
          {chosen.file.sources.map((s) => (
            <section key={s.key} aria-labelledby={`source-${s.key}`} className={`${card} mb-4`}>
              <h3 id={`source-${s.key}`} className="mb-1 font-semibold">
                <a href={s.url} rel="noopener noreferrer" target="_blank">
                  {s.title}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </h3>
              <p className="mb-2 text-sm">
                {s.publisher} <span className="break-all text-ink-secondary">({s.url})</span>
              </p>
              <ul className="mb-3 list-disc pl-6 text-sm">
                {quotesOf(chosen.file, s.key).map((q) => (
                  <li key={q}>
                    <q>{q}</q>
                  </li>
                ))}
              </ul>
              <CheckboxField id={readField(s.key)} name={readField(s.key)} value="yes"
                label={`I read this page and found its quotes: ${s.title}`} />
              {/* Open where the Studio cannot copy the page, because the text is needed there. */}
              <details open={!mayCopy(s.url)}>
                <summary className="cursor-pointer text-sm font-medium">
                  {mayCopy(s.url) ? "Only if the Studio cannot copy this page" : "The Studio does not copy pages from this site"}
                </summary>
                <TextArea id={pasteField(s.key)} name={pasteField(s.key)} rows={4} label={`Text of the page: ${s.title}`}
                  hint="Paste the text you read, with the quotes in it." />
              </details>
            </section>
          ))}
        </StudioForm>
      ) : null}
    </>
  );
}
