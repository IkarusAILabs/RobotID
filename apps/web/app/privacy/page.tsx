import type { Metadata } from "next";
import { brand } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <TrustPage
      title="Privacy notice"
      intro={
        <p>
          A plain-language summary of what {brand.productName} will collect and why. The full
          notice will be completed and reviewed before launch.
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
                For an account we will need only an email address, used to send sign-in links.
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
          heading: "Answers you choose to save",
          body: (
            <>
              <p>
                The questions at the end of a lesson are checked in your browser, and nothing is sent unless you choose
                to save your answers. If you do, we store which questions you were given, the answers you chose, whether
                each was right and when, linked to your account. We use this only to show you your own record on My
                Journey.
              </p>
              <p>
                Other readers cannot see it, our editors have no screen that shows it, and it is never used to rank or
                compare people. It is deleted with your account.
              </p>
            </>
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
                and we will honour the Global Privacy Control signal from your browser. This
                section will then also list what is stored in your browser and the processors we
                use.
              </p>
            </>
          ),
        },
        {
          id: "rights",
          heading: "Your rights",
          body: (
            <p>
              You will be able to export or delete your data from your profile, and to ask us to
              erase it. The details will be added before accounts open.
            </p>
          ),
        },
        {
          id: "complaint",
          heading: "Make a data-protection complaint",
          body: (
            <>
              <p>
                A complaint form will be available here. You will not need an account to use it,
                and you will get a reference number when you submit it.
              </p>
              <p>
                The form is not available yet. If you are unhappy with how your data is handled,
                you can also contact the Information Commission.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
