/** The science panels of a concept (STU-09): the form's rules, which the database checks again. */
export interface PanelInput {
  topic: string;
  body: string;
  would_need: string;
  elements: string[];
}

export type PanelErrors = Partial<Record<"topic" | "body" | "would_need" | "elements", string>>;

const MAX_WORDS = 200;

export function checkPanel(input: PanelInput): PanelErrors {
  const errors: PanelErrors = {};
  const words = input.body === "" ? 0 : input.body.split(/\s+/).length;
  if (input.topic.length < 3 || input.topic.length > 120) errors.topic = "Give a topic of 3 to 120 characters.";
  if (input.body.length < 20) errors.body = "Explain it in a sentence or more.";
  else if (words > MAX_WORDS || input.body.length > 2000) {
    errors.body = `Use at most ${MAX_WORDS} words and 2,000 characters. This has ${words} words.`;
  }
  if (input.would_need.length < 5 || input.would_need.length > 500) {
    errors.would_need = "Say what would have to be true, in 5 to 500 characters.";
  }
  if (input.elements.length === 0) errors.elements = "Tick the elements this panel rests on.";
  return errors;
}
