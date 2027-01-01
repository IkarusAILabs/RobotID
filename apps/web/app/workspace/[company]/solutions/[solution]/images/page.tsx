import type { Metadata } from "next";
import { AddImageForm } from "../../../../../../components/marketplace/AddImageForm";
import { ConfirmAction } from "../../../../../../components/marketplace/ConfirmAction";
import { SolutionFrame, SolutionTarget } from "../../../../../../components/marketplace/SolutionFrame";
import { SolutionPicture } from "../../../../../../components/marketplace/SolutionView";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../../components/studio/StudioForm";
import { CheckboxField, FileField, TextField } from "../../../../../../components/studio/fields";
import { card, secondaryButton } from "../../../../../../components/ui-classes";
import { imageLinks, requireSolution } from "../../../../../../lib/marketplace/session";
import { removeImage, setMainImage } from "../../actions";

export const metadata: Metadata = { title: "Solution images", robots: { index: false, follow: false } };

const MAX_IMAGES = 10;
const DONE: Record<string, string> = {
  added: "The image is added.",
  main: "The main image is changed.",
  removed: "The image is removed.",
};

/** /workspace/[company]/solutions/[solution]/images */
export default async function ImagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "images");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Images" />;
  const { solution: s, company } = ctx;
  const images = s.document.images;
  const links = await imageLinks(ctx.supabase, images.map((i) => i.path));
  const target = <SolutionTarget company={company.id} solution={s.id} revision={s.revision} />;

  return (
    <SolutionFrame ctx={ctx} page="images" title="Images" done={typeof query.done === "string" ? DONE[query.done] : undefined}>
      {images.length === 0 ? <p className="mb-6">None yet.</p> : null}
      <ul className="mb-10 grid gap-6 md:grid-cols-2" data-testid="solution-images">
        {images.map((i, index) => (
          <li key={i.id} className={card}>
            <SolutionPicture image={i} url={links.get(i.path)} />
            <p className="mt-3">Description: {i.alt}</p>
            {i.main ? <p className="font-medium">Main image</p> : null}
            <div className="mt-3 flex flex-wrap gap-3">
              {i.main ? null : (
                <StudioForm action={setMainImage} submitLabel={`Make image ${index + 1} the main image`} submitClassName={secondaryButton}>
                  {target}
                  <input type="hidden" name="image" value={i.id} />
                </StudioForm>
              )}
              <ConfirmAction
                action={removeImage}
                title="Remove this image?"
                body="It is removed from this solution. A version that is published or waiting to be checked keeps it until it is replaced, withdrawn or taken back. Then the file is deleted, unless another solution uses it."
                confirmLabel="Yes, remove it"
                submitLabel={`Remove image ${index + 1}`}
              >
                {target}
                <input type="hidden" name="image" value={i.id} />
              </ConfirmAction>
            </div>
          </li>
        ))}
      </ul>
      <section aria-labelledby="add-title" className="max-w-prose">
        <h2 id="add-title" className="mb-2 text-2xl font-semibold">
          Add an image
        </h2>
        {images.length >= MAX_IMAGES ? (
          <p>A solution can have {MAX_IMAGES} images. Remove one first.</p>
        ) : (
          // The key empties the form after each change: a description and a permission belong to one file.
          <AddImageForm key={images.map((i) => i.id).join()}>
            {target}
            <FileField
              id="file"
              name="file"
              label="Image file"
              hint="PNG, WebP or JPEG, up to 5 MB, not animated. We remove hidden data, such as the place a photo was taken, before we store it."
              accept="image/png,image/webp,image/jpeg"
            />
            <TextField id="alt" name="alt" label="Describe the image" hint="For people who cannot see it. 10 to 300 characters." />
            <CheckboxField
              id="rights"
              name="rights"
              label="We may publish this image, it shows the product as it is, and everyone who can be recognised in it has agreed"
              hint="If it is a drawing or a computer-made picture, say so in the description."
            />
          </AddImageForm>
        )}
      </section>
    </SolutionFrame>
  );
}
