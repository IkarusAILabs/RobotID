import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FictionBanner } from "@platform/ui";
import { StudioChrome, StudioNotConfigured } from "../../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../../components/studio/StudioForm";
import { FileField, RadioGroup, SelectField, TextArea, TextField } from "../../../../../components/studio/fields";
import { card, dangerButton, notice, secondaryButton } from "../../../../../components/ui-classes";
import { requireStudio } from "../../../../../lib/auth/studio";
import {
  CHECK_OPTIONS,
  CONCEPT_IMAGE_BUCKET,
  IMAGE_CHECKS,
  IMAGE_STATUS_LABELS,
  MADE_OPTIONS,
  parseConceptImages,
  type ConceptImage,
  type ConceptImages,
} from "../../../../../lib/studio/concept-images";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { addImage, removeImage, reviewImage, setMainImage } from "./actions";

export const metadata: Metadata = { title: "Concept images · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  "image-added": "Image added. An asset reviewer who did not add it checks it next.",
  "image-approved": "Image approved.",
  "image-rejected": "Image rejected. The reasons are shown with it.",
  "main-image": "Main image changed.",
  "image-removed": "Image removed.",
};
/** Preview links stop working after ten minutes. */
const LINK_SECONDS = 600;

/** STU-10: the images of a concept, how each was made, and their review. */
export default async function ImagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const ctx = await requireStudio(`/studio/concepts/${id}/images`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Concept images" />;
  const { done } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_concept_images", { p_concept_id: id });
  const concept = error ? null : parseConceptImages(data);
  if (!error && !concept) notFound();

  const urls = new Map<string, string>();
  if (concept && concept.images.length > 0) {
    const signed = await ctx.supabase.storage
      .from(CONCEPT_IMAGE_BUCKET)
      .createSignedUrls(concept.images.map((i) => i.path), LINK_SECONDS);
    for (const s of signed.data ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/concepts">
      <p className="mb-2">
        <Link href={`/studio/concepts/${id}`}>{concept ? `${concept.code_name}: elements` : "Back to the concept"}</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">{concept ? `${concept.code_name}: images` : "Concept images"}</h1>
      {done && DONE[done] ? (
        <p className={`${notice} mb-6`} role="status">
          {DONE[done]}
        </p>
      ) : null}
      {concept ? (
        <Images concept={concept} urls={urls} />
      ) : (
        <p className={notice}>The images could not be loaded. Reload the page to try again.</p>
      )}
    </StudioChrome>
  );
}

function Images({ concept: c, urls }: { concept: ConceptImages; urls: Map<string, string> }) {
  const editable = c.status === "draft";
  return (
    <>
      <FictionBanner />
      <p className="my-4 max-w-prose">
        A concept needs one approved main image. Every image is invented: no real people, places, products, logos or military
        systems, and nothing that shows harm. The fiction label must be on the image itself, because pictures are shared without
        their captions.
      </p>
      {c.has_main ? null : <p className="mb-4 font-medium">Still missing: an approved main image.</p>}
      {c.images.length === 0 ? <p className="mb-4">No images yet.</p> : null}
      <ul className="mb-8 grid max-w-3xl gap-4" data-testid="concept-images">
        {c.images.map((image) => (
          <li key={image.id} className={card}>
            <ImageItem concept={c} image={image} url={urls.get(image.path)} editable={editable} />
          </li>
        ))}
      </ul>
      {editable ? (
        <section aria-labelledby="add-image-title">
          <h2 id="add-image-title" className="mb-2 text-2xl font-semibold">
            Add an image
          </h2>
          {/* A new key empties the form once the image is in the list. */}
          <AddImage key={c.images[0]?.id ?? "none"} conceptId={c.id} />
        </section>
      ) : (
        <p className={notice}>The images can be changed only while the concept is a draft.</p>
      )}
    </>
  );
}

function ImageItem({
  concept: c,
  image: i,
  url,
  editable,
}: {
  concept: ConceptImages;
  image: ConceptImage;
  url: string | undefined;
  editable: boolean;
}) {
  const waiting = i.status === "draft";
  return (
    <article aria-labelledby={`${i.id}-title`}>
      <h2 id={`${i.id}-title`} className="mb-2 text-xl font-semibold">
        Image {i.version_no}
        {i.main ? " (main image)" : ""}
      </h2>
      <p className="mb-2 font-medium">{IMAGE_STATUS_LABELS[i.status] ?? i.status}</p>
      <figure className="mb-3">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a short-lived link to a private file
          <img src={url} alt={i.alt_text} className="max-h-[32rem] max-w-full rounded" />
        ) : (
          <p className={notice}>The image could not be shown. Reload the page to try again.</p>
        )}
        <figcaption className="mt-1 text-sm">{i.caption}</figcaption>
      </figure>
      {i.review_notes ? (
        <p className="mb-3 max-w-prose">
          <strong>From the review:</strong> {i.review_notes}
        </p>
      ) : null}
      <details className="mb-3" open={waiting && c.can_review && !i.by_me}>
        <summary className="cursor-pointer font-medium">How it was made</summary>
        <dl className="mt-2 max-w-prose text-sm">
          <Fact term="Made" text={MADE_OPTIONS.find((o) => o.value === i.made)?.label ?? i.made} />
          {i.contributions.map((x) => (
            <Fact key={x.who} term={x.who} text={x.contribution} />
          ))}
          {i.prompts ? <Fact term="Prompts" text={i.prompts} /> : null}
          <Fact term="Terms or contract" text={[i.rights_ref, i.rights_checked_on ? `read on ${i.rights_checked_on}` : null].filter(Boolean).join(", ")} />
          {i.rights_note ? <Fact term="Rights" text={i.rights_note} /> : null}
          <Fact term="Description for people who cannot see it" text={i.alt_text} />
        </dl>
      </details>
      {editable && waiting ? <Review concept={c} image={i} /> : null}
      {editable && i.status === "approved" && !i.main ? (
        <StudioForm action={setMainImage} submitLabel="Make it the main image" submitClassName={secondaryButton} className="mb-3">
          <Ids conceptId={c.id} imageId={i.id} />
        </StudioForm>
      ) : null}
      {editable ? (
        <details>
          <summary className="cursor-pointer font-medium">Remove this image</summary>
          <p className="my-2 text-sm">Its record and review are kept.</p>
          <StudioForm action={removeImage} submitLabel="Remove image" submitClassName={dangerButton}>
            <Ids conceptId={c.id} imageId={i.id} />
          </StudioForm>
        </details>
      ) : null}
    </article>
  );
}

function Ids({ conceptId, imageId }: { conceptId: string; imageId: string }) {
  return (
    <>
      <input type="hidden" name="conceptId" value={conceptId} />
      <input type="hidden" name="imageId" value={imageId} />
    </>
  );
}

function Fact({ term, text }: { term: string; text: string }) {
  return (
    <div className="mb-2">
      <dt className="font-medium">{term}</dt>
      <dd className="whitespace-pre-line break-words">{text}</dd>
    </div>
  );
}

function Review({ concept: c, image: i }: { concept: ConceptImages; image: ConceptImage }) {
  if (i.by_me) return <p className="mb-3">You added it, so another asset reviewer must check it.</p>;
  if (!c.can_review) return <p className="mb-3">It waits for someone with the asset review capability.</p>;
  return (
    <StudioForm action={reviewImage} submitLabel="Record review" className="mb-4 max-w-2xl" testId="review-image">
      <Ids conceptId={c.id} imageId={i.id} />
      <h3 className="mb-2 font-semibold">Checks</h3>
      <p className="mb-3 text-sm">One “No” rejects the image.</p>
      {IMAGE_CHECKS.map((check) => (
        <RadioGroup key={check.key} id={`${i.id}-${check.key}`} name={check.key} legend={check.text} options={CHECK_OPTIONS} />
      ))}
      <TextArea id={`${i.id}-notes`} name="notes" rows={2} label="What is wrong" hint="Required if you answer “No”." />
    </StudioForm>
  );
}

function AddImage({ conceptId }: { conceptId: string }) {
  return (
    <StudioForm action={addImage} submitLabel="Add image" className="max-w-2xl" testId="add-image">
      <input type="hidden" name="conceptId" value={conceptId} />
      <FileField id="image-file" name="file" label="Image file" accept="image/png,image/webp,image/jpeg"
        hint="PNG, WebP or JPEG, at most 5 MB. “SPECULATIVE CONCEPT — FICTIONAL” must be readable on it." />
      <TextArea id="image-alt_text" name="alt_text" rows={2} label="Description"
        hint="For people who cannot see the image: what it shows." />
      <SelectField id="image-made" name="made" label="How it was made" options={MADE_OPTIONS} placeholder="Choose" />
      <TextField id="image-maker" name="maker" label="Who made it" hint="The caption credits an artist by this name." />
      <TextArea id="image-contribution" name="contribution" rows={2} label="What that person did"
        hint="For example the prompts, the choice between versions, the drawing or the editing." />
      <TextField id="image-made_on" name="made_on" type="date" label="Made on" />
      <TextField id="image-rights_ref" name="rights_ref" label="Terms or contract"
        hint="For AI, the address of the tool's terms of use. For a person, the contract's reference." />
      <fieldset className="mb-4 border-l-4 border-control pl-4">
        <legend className="mb-2 font-semibold">Only for images made with AI</legend>
        <TextField id="image-tool" name="tool" label="Tool and version" />
        <TextArea id="image-prompts" name="prompts" rows={3} label="Prompts"
          hint="Never name living artists, brands or real products in a prompt." />
        <TextField id="image-rights_checked_on" name="rights_checked_on" type="date" label="Date you read the tool's terms" />
      </fieldset>
      <fieldset className="mb-4 border-l-4 border-control pl-4">
        <legend className="mb-2 font-semibold">Only for images made by a person</legend>
        <TextArea id="image-rights_note" name="rights_note" rows={2} label="Rights we have"
          hint="For example “All rights assigned to us in clause 4”." />
      </fieldset>
    </StudioForm>
  );
}
