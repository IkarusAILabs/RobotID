-- More kinds of data-protection request. On its own because Postgres cannot use a new enum value in
-- the transaction that adds it; 20270128000004 uses them.
-- 'export' stays the self-service download; 'access' is a request for a copy that a person answers.
alter type account.dsr_kind add value if not exists 'access';
alter type account.dsr_kind add value if not exists 'portability';
alter type account.dsr_kind add value if not exists 'restriction';
alter type account.dsr_kind add value if not exists 'objection';
