/** The question we most want readers to be able to answer. Kept apart from the guide so pages that only link to it stay small. */
export const HOME_SAFETY_QUESTION = "How can I be sure that a robot is safe when bringing it into my home?";
/** The limits of the guide, shown on it. `name` is the product name. */
export const homeSafetyDisclaimer = (name: string): string =>
  `${name} provides educational information about robot safety standards and product information. ${name} does not test, certify or guarantee the safety or cybersecurity of any product. A reference to a standard or safety mark is not an independent safety assessment. Always consult the manufacturer's instructions and relevant regulatory information.`;
export const HOME_SAFETY_PATH = "/ready/home-robot-safety";

export const HOME_SAFETY_SHORT_ANSWER =
  "Nobody can promise that a robot is completely safe. What you can do is find out what it was made for, which safety standards it was checked against, and who did the checking.";
