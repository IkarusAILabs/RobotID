import type { Metadata } from "next";
import { brand } from "@platform/ui";
import Link from "next/link";
import { TrustPage } from "../../components/TrustPage";
import { ComplaintForm } from "./ComplaintForm";
import { RightsRequestForm } from "./RightsRequestForm";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <TrustPage
      policy="privacy"
      title="Privacy notice"
      intro={
        <p>
          A plain-language summary of what {brand.productName} collects and why. It is not complete yet: the legal
          details, how long we keep each kind of data and the companies that process it for us are still being added.
        </p>
      }
      sections={[
        {
          id: "what-we-collect",
          heading: "What we collect",
          body: (
            <>
              <p>
                Reading public pages needs no account and no sign-in. We do not use advertising or
                third-party tracking scripts.
              </p>
              <p>
                For an account we need only an email address, used to send sign-in codes and links. If we invite you to
                open an account, we keep the address we invited until you use the invitation or we withdraw it.
              </p>
              <p>
                When you sign in, use the date-of-birth screen or send a form, our server counts attempts from your
                network address to stop repeated ones. The address is held in memory only, is never saved by the site, and
                is gone when the server restarts at the latest.
              </p>
              <p>
                What is kept in your browser is listed under{" "}
                <Link href="/cookies">cookies and browser storage</Link>.
              </p>
            </>
          ),
        },
        {
          id: "age-screen",
          heading: "The date-of-birth screen",
          body: (
            <>
              <p>
                Before an account is created we ask for your date of birth. It is used once to
                work out an outcome and is not stored. We keep only the outcome, the version of
                the screen and the time.
              </p>
              <p>
                If we cannot create an account, your browser keeps a small cookie for up to 24
                hours so the screen is not immediately repeated. It contains no identifier and no
                date.
              </p>
            </>
          ),
        },
        {
          id: "practice",
          heading: "Your answers, checks and progress",
          body: (
            <>
              <p>
                The questions at the end of a lesson are checked in your browser, and nothing is sent unless you choose
                to save your answers. If you do, we store which questions you were given, the answers you chose, whether
                each was right and when, linked to your account. We use this only to show you your own record on My
                Journey.
              </p>
              <p>
                When you take an assessed check, we store the questions you were given, your answers, your result and,
                once confirmed by the re-check, your level in that skill and any milestone you reach. We use these only
                to show you your own progress.
              </p>
              <p>
                When you ask for a case study to be scored, we store the choices and reasons you picked and the result for
                each part of the rubric. We do not store anything if you only work through the case.
              </p>
              <p>
                If you save a reflection on a case study, we store your text with your account. It is never scored. You
                can change or delete it on the case&apos;s page, and it is included when you export your data.
              </p>
              <p>
                Other readers cannot see it, our editors have no screen that shows it, and it is never used to rank or
                compare people. It is deleted with your account.
              </p>
            </>
          ),
        },
        {
          id: "reports",
          heading: "Error reports",
          body: (
            <p>
              If you report an error, we store what you wrote, the page it is about and the time. If you are signed in, we
              also store which account sent it. Only our editors can read reports. A report is kept after your account is
              deleted, so please leave personal details out of it.
            </p>
          ),
        },
        {
          id: "analytics",
          heading: "Statistics and your opt-out",
          body: (
            <>
              <p>
                We plan to count page views in aggregate, for statistics only, with no user ID and
                no IP address stored. No statistics are collected in this version of the site.
              </p>
              <p>
                When statistics collection starts, a simple, free opt-out will be available here,
                and we will honour the Global Privacy Control signal from your browser.
              </p>
            </>
          ),
        },
        {
          id: "rights",
          heading: "Your rights",
          body: (
            <>
              <p>
                Signed in, you can download everything your account holds, or delete your account, from{" "}
                <Link href="/profile">your profile</Link>. A deleted account is erased 14 days later; signing
                in before then cancels the deletion. You can also make a formal erasure request there: we complete it
                within one month, and signing in does not cancel it.
              </p>
              <p>
                Some things are kept after an account is erased: error reports, and rights requests and complaints with
                what you wrote in them. How long is not decided yet. Copies in our database backups stay until those
                backups expire.
              </p>
              <p>
                For anything else, use the form below. You can also make a complaint if you are unhappy with how we handle
                your data.
              </p>
            </>
          ),
        },
        {
          id: "request",
          heading: "Ask about your data",
          body: (
            <>
              <p>
                You do not need an account. If you have one, sign in first: then we know it is you. Otherwise we may have
                to ask a question to check, before we send, change or erase anything. We aim to answer within one month.
              </p>
              <RightsRequestForm />
            </>
          ),
        },
        {
          id: "complaint",
          heading: "Make a data-protection complaint",
          body: (
            <>
              <p>
                You do not need an account. When you send it you get a reference number, which is our
                acknowledgement of receipt. We reply without undue delay.
              </p>
              <ComplaintForm />
              <p>
                If you are not satisfied with our answer, you can complain to the Information Commission.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
