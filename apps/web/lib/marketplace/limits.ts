import { createLimit } from "../visitor-limit";

/*
 * Limits for people without an account (ADR-030), for each network address and in this server's memory only
 * (lib/visitor-limit.ts). A search reads every published listing, so nobody gets to run them without end.
 * Far above what a person does, also when an office shares one address.
 */
const searches = createLimit(60, 60 * 1000);
const answers = createLimit(20, 10 * 60 * 1000);

/** A search, a page of an industry or a comparison. */
export const allowSearch = (visitor: string, now?: number): boolean => searches.take(visitor, now);
/** Asking for the answer to a report. */
export const allowAnswer = (visitor: string, now?: number): boolean => answers.take(visitor, now);
