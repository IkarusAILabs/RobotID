import { brand } from "@platform/ui";
import { sendEnquiry } from "../../app/solutions/actions";
import { formatDay } from "../../lib/learning/academy";
import { CURRENCIES } from "../../lib/marketplace/commercial";
import { countryName, countryOptions } from "../../lib/marketplace/countries";
import { budgetText, CONSENT, type Enquiry } from "../../lib/marketplace/enquiries";
import { StudioForm } from "../studio/StudioForm";
import { CheckboxField, SelectField, TextArea, TextField } from "../studio/fields";
import { Fact } from "./Facts";

/** Writes to the company of one listing. The wording of the box has a name, CONSENT: change both together. */
export function EnquiryForm({ slug, company, email }: { slug: string; company: string; email: string | null }) {
  return (
    <StudioForm action={sendEnquiry} submitLabel="Send the enquiry" testId="enquiry-form">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="company" value={company} />
      <TextArea
        id="problem"
        name="problem"
        label="What problem do you want to solve?"
        hint="Say how it is done today and what should change. 20 to 2,000 characters."
        rows={6}
      />
      <TextArea
        id="requirements"
        name="requirements"
        label="Technical requirements (optional)"
        hint="Such as weight, speed, temperature, or what it has to connect to. Up to 2,000 characters."
      />
      <SelectField id="country_code" name="country_code" label="Country where it will be used" options={countryOptions()} placeholder="Choose a country" />
      <TextField id="place" name="place" label="Town or region (optional)" />
      <TextField id="quantity" name="quantity" label="How many you expect to need (optional)" hint="A whole number, such as 3." />
      <TextField id="needed_by" name="needed_by" type="date" label="When you need it (optional)" />
      <TextField id="budget_min" name="budget_min" label="Budget from (optional)" hint="An amount, such as 10000. The company sees it." />
      <TextField id="budget_max" name="budget_max" label="Budget up to (optional)" />
      <SelectField
        id="currency"
        name="currency"
        label="Currency of the budget"
        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        placeholder="Only with a budget"
      />
      <TextField id="contact_name" name="contact_name" label="Your name" autoComplete="name" />
      <TextField id="organisation" name="organisation" label="Your organisation (optional)" autoComplete="organization" />
      <p className="mb-4 max-w-prose">
        The company replies to <strong className="break-all">{email ?? "your sign-in address"}</strong>, the address you sign in with.
      </p>
      <CheckboxField
        id="consent"
        name="consent"
        value={CONSENT}
        label={`I agree that ${brand.productName} gives ${company} what I have written here, with my name and my email address, so that it can reply to me.`}
        hint="Only the owners and admins of this company can read it. If they report it to us, one of our moderators can read it too, without your email address. What they copy, or what you write to each other by email, is between you and them."
      />
    </StudioForm>
  );
}

/** What was written. What the buyer left out is said, never hidden. */
export function EnquiryFacts({ enquiry: e }: { enquiry: Enquiry }) {
  return (
    <dl className="max-w-prose" data-testid="enquiry-facts">
      <Fact label="The problem">{e.problem}</Fact>
      <Fact label="Technical requirements">{e.requirements}</Fact>
      <Fact label="Where it will be used">{[e.place, e.countryCode ? countryName(e.countryCode) : ""].filter(Boolean).join(", ")}</Fact>
      <Fact label="How many">{e.quantity === null ? "" : e.quantity.toLocaleString("en-GB")}</Fact>
      <Fact label="Needed by">{formatDay(e.neededBy || null)}</Fact>
      <Fact label="Budget">{budgetText(e)}</Fact>
      <Fact label="Name">{e.contactName}</Fact>
      <Fact label="Organisation">{e.organisation}</Fact>
    </dl>
  );
}
