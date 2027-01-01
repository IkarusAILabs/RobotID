-- ADR-019: staff capabilities for moderating listings and reviewing suppliers' evidence.
-- On their own because Postgres cannot use a new enum value in the transaction that adds it.
alter type editorial.staff_capability add value if not exists 'marketplace_moderation';
alter type editorial.staff_capability add value if not exists 'evidence_review';
