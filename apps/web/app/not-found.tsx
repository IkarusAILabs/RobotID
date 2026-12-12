import Link from "next/link";

/** S-90 404 (design_system.md §5.25): plain. */
export default function NotFound() {
  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-3">Page not found</h1>
      <p className="mb-3">This page doesn&apos;t exist or has moved.</p>
      <p>
        <Link href="/">Go to the home page</Link>
      </p>
    </div>
  );
}
