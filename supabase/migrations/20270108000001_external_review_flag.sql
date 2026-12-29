-- STU-14: the policy flag that makes a signed external review a condition for approval.
-- On its own because Postgres cannot use a new enum value in the transaction that adds it.
alter type content.policy_flag add value if not exists 'external_review_required';
