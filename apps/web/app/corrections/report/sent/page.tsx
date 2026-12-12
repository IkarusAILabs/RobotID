import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Report sent", robots: { index: false, follow: true } };

export default function ReportSentPage() {
  return (
    <div className="max-w-prose">
      <h1 className="mb-3 text-3xl font-semibold">Thank you: your report has been sent</h1>
      <p className="mb-3 text-lg" role="status">
        Our editors will check it against the sources. If it shows that a published profile was wrong, they publish a
        corrected version and list the correction in the <Link href="/corrections">corrections log</Link>.
      </p>
      <p>
        <Link href="/corrections/report">Report another error</Link> · <Link href="/universe">Back to the Robotics Universe</Link>
      </p>
    </div>
  );
}
