import { createLimit } from "../visitor-limit";

/*
 * SEC-11: sign-in and sign-up. Every request reaches Supabase Auth from this server's address,
 * so its limits per address are shared by all visitors. These come first, per visitor, so that
 * one of them cannot lock everyone else out. `visitor` is null when we cannot tell visitors
 * apart (see knownVisitor); then only Supabase's own limits apply.
 */
const TEN_MINUTES = 10 * 60 * 1000;

const codeRequests = createLimit(20, TEN_MINUTES);
// A little over Supabase's own minute, so that its refusal is not what the visitor sees.
const sameAddress = createLimit(1, 61_000);
const codeEntries = createLimit(20, TEN_MINUTES);
const authenticatorCodes = createLimit(10, TEN_MINUTES);
const ageScreens = createLimit(20, TEN_MINUTES);

export type CodeRequest = "ok" | "too_many" | "same_address";

/**
 * Asking for an email code. The one-minute wait per address is ours and applies whether or not
 * the address has an account; Supabase's applies only when it has one, which gave that away.
 */
export function takeCodeRequest(visitor: string | null, email: string, now?: number): CodeRequest {
  if (visitor !== null && !codeRequests.take(visitor, now)) return "too_many";
  return sameAddress.take(`${visitor ?? ""}|${email}`, now) ? "ok" : "same_address";
}

/** No code was sent (the sign-up has to start again), so asking again must not have to wait. */
export function giveBackCodeRequest(visitor: string | null, email: string): void {
  sameAddress.giveBack(`${visitor ?? ""}|${email}`);
}

/** Entering an email code. Give it back when the code was right: only wrong ones count. */
export const takeCodeEntry = (visitor: string | null, now?: number): boolean =>
  visitor === null || codeEntries.take(visitor, now);
export function giveBackCodeEntry(visitor: string | null): void {
  if (visitor !== null) codeEntries.giveBack(visitor);
}

/** Staff authenticator codes, per account. Only wrong ones count. */
export const takeAuthenticatorCode = (userId: string, now?: number): boolean => authenticatorCodes.take(userId, now);
export const giveBackAuthenticatorCode = (userId: string): void => authenticatorCodes.giveBack(userId);

export const takeAgeScreen = (visitor: string | null, now?: number): boolean =>
  visitor === null || ageScreens.take(visitor, now);

export function resetAuthLimits(): void {
  for (const l of [codeRequests, sameAddress, codeEntries, authenticatorCodes, ageScreens]) l.reset();
}
