import { createLimit } from "../visitor-limit";

/*
 * Limits for people without an account (ADR-030), for each network address and in this server's memory only
 * (lib/visitor-limit.ts). A search reads every published listing, so nobody gets to run them without end.
 * Far above what a person does, also when an office shares one address.
 */
const searches = createLimit(60, 60 * 1000);
const answers = createLimit(20, 10 * 60 * 1000);

/** An address inside a network is the hosting's own, when it does not pass on the visitor's. Everybody would share the limit. */
const INSIDE = /^(::ffff:)?(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)|^f[cd][0-9a-f]{2}:|^fe80:/i;

/** A search, a page of an industry or a comparison. */
export const allowSearch = (visitor: string, now?: number): boolean => INSIDE.test(visitor) || searches.take(visitor, now);
/** Asking for the answer to a report. */
export const allowAnswer = (visitor: string, now?: number): boolean => answers.take(visitor, now);
