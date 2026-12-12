export { brand } from "./tokens/brand";
export type { Brand, ProductNameStatus } from "./tokens/brand";
export { motion, prefersReducedMotion } from "./tokens/motion";
export {
  MATURITY_LEVELS,
  EVIDENCE_CLASSES,
  CLASSIFICATION_TIERS,
  maturityText,
  evidenceClassText,
  tierText,
} from "./tokens/vocabularies";
export type { Maturity, EvidenceClass, ClassificationTier } from "./tokens/vocabularies";

export { AppShell } from "./shell/AppShell";
export type { AppShellProps } from "./shell/AppShell";
export { Anchor } from "./shell/Anchor";
export { SkipLink } from "./shell/SkipLink";
export { Wordmark } from "./shell/Wordmark";
export { EndorsementLockup } from "./shell/EndorsementLockup";
export { trustLinks } from "./shell/trustLinks";
export type { LinkComponent, NavItem, ShellLinkProps } from "./shell/types";

export { MaturityLabel } from "./labels/MaturityLabel";
export type { MaturityLabelProps } from "./labels/MaturityLabel";
export { EvidenceClassChip } from "./labels/EvidenceClassChip";
export type { EvidenceClassChipProps } from "./labels/EvidenceClassChip";
export { ClassificationTierChip } from "./labels/ClassificationTierChip";
export type { ClassificationTierChipProps } from "./labels/ClassificationTierChip";

export { FictionBanner, FICTION_LABEL } from "./notices/FictionBanner";
export type { FictionBannerProps } from "./notices/FictionBanner";
export { ContentNote } from "./notices/ContentNote";
export type { ContentNoteProps } from "./notices/ContentNote";
export { LastVerified, formatLongDate } from "./notices/LastVerified";
export type { LastVerifiedProps } from "./notices/LastVerified";

export { ErrorSummary } from "./forms/ErrorSummary";
export type { ErrorSummaryItem, ErrorSummaryProps } from "./forms/ErrorSummary";
