import { createLimit } from "./visitor-limit";

/**
 * Error reports, privacy complaints and requests, and reports of listings without an account: at most five from one address in ten minutes. The
 * database adds per-account and site-wide limits behind it.
 */
const reports = createLimit(5, 10 * 60 * 1000);

export const allowReport = (key: string, now?: number): boolean => reports.take(key, now);
export const resetReportLimit = (): void => reports.reset();
export { visitorKey } from "./visitor-limit";
