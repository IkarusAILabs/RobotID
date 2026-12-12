import { notice } from "../ui-classes";

/** Banner on every /ready/members page: signed-in early access, review not finished. */
export function EarlyAccessNotice() {
  return (
    <p className={notice} data-testid="early-access">
      <strong>Early access for signed-in readers.</strong> This content is still being reviewed, including a legal
      review, and may change. It is general information, not legal advice. Please don&apos;t copy it elsewhere yet.
    </p>
  );
}

export function MembersNotConfigured({ title }: { title: string }) {
  return (
    <div className="max-w-prose">
      <h1 className="mb-4 text-3xl font-semibold">{title}</h1>
      <p className={notice} data-testid="service-not-configured">
        <strong>Service not configured.</strong> This environment has no account service, so early-access pages are
        not available here.
      </p>
    </div>
  );
}
