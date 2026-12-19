import { describe, expect, it } from "vitest";
import { htmlToText, missingQuotes, pageTitle } from "./page-text";

describe("page text for source copies", () => {
  it("keeps visible text, drops scripts and styles, and decodes entities", () => {
    const html = `<html><head><title>Spot &#124; Maker</title><style>p{}</style></head><body>
      <script>var x = "20.43 kg";</script><nav>Menu</nav>
      <div class="spec"><span>Max Weight</span><p>20.43&nbsp;kg (45&#160;lbs)</p></div>
      <p>Robot&rsquo;s control &amp; learning <b>capabilities</b></p><!-- hidden 99 kg --></body></html>`;
    const text = htmlToText(html);
    expect(text).toContain("20.43 kg (45 lbs)");
    expect(text).toContain("Robot’s control & learning capabilities");
    expect(text).not.toContain("var x");
    expect(text).not.toContain("99 kg");
    expect(text).not.toContain("p{}");
    expect(pageTitle(html)).toBe("Spot | Maker");
  });

  it("finds quotes whatever the spacing, and lists the missing ones", () => {
    const text = htmlToText("<td>Battery Life:</td>\n<td>2 hours of   continuous walking</td>");
    expect(
      missingQuotes(text, ["Battery Life: 2 hours of continuous walking", "Weight: ~42 kg"]),
    ).toEqual(["Weight: ~42 kg"]);
  });
});
