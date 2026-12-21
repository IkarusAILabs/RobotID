/**
 * Where to find support (DS-08, CSE-08). UK services, read on each service's own page on
 * 2026-12-21: samaritans.org, nhs.uk (urgent mental health help). Recheck before changing.
 */
export function SupportNote() {
  return (
    <details className="mt-4 rounded-lg border border-subtle bg-surface p-4" data-testid="support-note">
      <summary className="cursor-pointer font-medium">Support, if something here affects you</summary>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        <li>
          Samaritans, for anyone, day or night: call <a href="tel:116123">116 123</a>, free.
        </li>
        <li>
          NHS urgent mental health help: call <a href="tel:111">111</a> and select the mental health option.
        </li>
        <li>
          If someone&apos;s life is at risk, or you cannot keep yourself or someone else safe: call{" "}
          <a href="tel:999">999</a> or go to A&amp;E.
        </li>
      </ul>
      <p className="mt-2 text-sm text-ink-secondary">These are UK services. Elsewhere, use your local emergency number.</p>
    </details>
  );
}
