/** DNM-13: beside a statement whose source changed, until an editor has checked it. */
export function SourceUnderReview() {
  return (
    <p className="text-sm" data-testid="source-under-review">
      <strong>Source under review.</strong> An editor is checking whether this statement still holds.
    </p>
  );
}
