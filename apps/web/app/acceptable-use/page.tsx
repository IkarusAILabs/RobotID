import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "Acceptable use" };

export default function AcceptableUsePage() {
  return (
    <TrustPage
      policy="acceptableUse"
      title="Acceptable use"
      intro={<p>What we ask of everyone who uses {brand.productName}, with or without an account.</p>}
      sections={[
        {
          heading: "Your account",
          body: (
            <ul className="list-disc space-y-1 pl-6">
              <li>Accounts are for adults aged 18 and over. Give your real date of birth.</li>
              <li>Use your own email address, and do not share your sign-in codes or let others use your account.</li>
            </ul>
          ),
        },
        {
          heading: "What you send us",
          body: (
            <>
              <p>
                You can save reflections on case studies, report an error or make a complaint. None of these is ever
                published. Please do not:
              </p>
              <ul className="list-disc space-y-1 pl-6">
                <li>include other people&apos;s personal details, or anything you have no right to share;</li>
                <li>send threats, abuse or anything unlawful;</li>
                <li>send false reports on purpose, or the same report again and again;</li>
                <li>ask for, or send, ways to disable, hack or attack a robot, drone or device.</li>
              </ul>
            </>
          ),
        },
        {
          heading: "The site itself",
          body: (
            <ul className="list-disc space-y-1 pl-6">
              <li>Do not try to reach other people&apos;s data, get round limits or disrupt the service.</li>
              <li>Do not share the questions or answers of assessed checks.</li>
              <li>
                Do not present our fictional concepts as real robots, or our pages as proof that a product is safe.
              </li>
            </ul>
          ),
        },
        {
          heading: "If something goes wrong",
          body: (
            <p>
              We limit repeated requests automatically. To tell us about misuse, or if you think we made a mistake, use{" "}
              <Link href="/corrections/report">the report form</Link> and choose &ldquo;Something else on the
              site&rdquo;. How we suspend an account, and how to challenge that, is still being decided and will be added
              here.
            </p>
          ),
        },
      ]}
    />
  );
}
