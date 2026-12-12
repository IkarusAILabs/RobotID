-- RobotID Stage 2, slice 1 — part of migration 0009 (database_design.md §7.3, §7.4, §8, Appendix A.5)
-- content.entities, content.claims, content.claim_references.
-- entity_aliases, entity_relations, entity_categories, conflict_sets and
-- conflict_set_members arrive in a later slice.

-- ===========================================================================
-- content.entities (§7.3) — deliberately no threat / danger / score / ranking column (I3)
-- ===========================================================================
create table content.entities (
  id                              uuid primary key default gen_random_uuid(),
  kind                            content.entity_kind not null,
  canonical_name                  text not null check (char_length(canonical_name) between 1 and 200),
  slug                            text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  manufacturer_id                 uuid null references content.entities(id) on delete restrict,
  manufacturer_slug               text null,  -- denormalised by tg_entities__derive
  model                           text null,
  generation                      text null,
  variant                         text null,
  resolution_key                  text generated always as (
                                    lower(coalesce(manufacturer_slug, '') || '|' || coalesce(model, '') || '|' ||
                                          coalesce(generation, '') || '|' || coalesce(variant, ''))) stored,
  wikidata_qid                    text null check (wikidata_qid ~ '^Q[0-9]+$'),
  external_ids_json               jsonb not null default '{}'::jsonb check (jsonb_typeof(external_ids_json) = 'object'),
  deployment_status_code          text null references content.deployment_statuses(code) on delete restrict,
  deployment_status_evidenced_on  date null,
  maturity_label_derived_code     text null references content.maturity_labels(code) on delete restrict,
  maturity_label_code             text null references content.maturity_labels(code) on delete restrict,
  maturity_override_rationale     text null,
  trl_band                        content.trl_band null,
  trl_is_editorial_inference      boolean not null default true,
  use_contexts                    content.use_context[] not null default '{}',
  summary                         text null,
  non_affiliation_name            text null,
  last_verified_at                timestamptz null,
  search_tsv                      tsvector generated always as (
                                    to_tsvector('english'::regconfig,
                                      coalesce(canonical_name, '') || ' ' || coalesce(model, '') || ' ' ||
                                      coalesce(variant, ''))) stored,
  -- + workflow
  status                          content.workflow_status not null default 'draft',
  published_version_id            uuid null references editorial.profile_versions(id) on delete restrict,
  last_reviewed_at                timestamptz null,
  archived_at                     timestamptz null,
  -- + audit
  created_at                      timestamptz not null default now(),
  updated_at                      timestamptz not null default now(),
  created_by                      uuid null references account.users(id) on delete set null,
  updated_by                      uuid null references account.users(id) on delete set null,
  constraint uq_entities__slug unique (slug),
  constraint uq_entities__wikidata_qid unique (wikidata_qid),
  constraint ck_entities__not_own_manufacturer check (manufacturer_id is null or manufacturer_id <> id),
  constraint ck_entities__maturity_override_has_rationale check (
    maturity_label_code is not distinct from maturity_label_derived_code
    or maturity_override_rationale is not null),
  constraint ck_entities__published_robot_has_maturity check (
    kind not in ('robot', 'model') or status <> 'published' or maturity_label_code is not null),
  constraint ck_entities__published_has_version check (
    status <> 'published' or published_version_id is not null)
);
create unique index uq_entities__resolution_key on content.entities (resolution_key)
  where kind in ('robot', 'model') and archived_at is null;
create index ix_entities__search_tsv on content.entities using gin (search_tsv);
create index ix_entities__published on content.entities (kind, slug) where status = 'published' and archived_at is null;
create index ix_entities__manufacturer on content.entities (manufacturer_id);
create index ix_entities__published_version on content.entities (published_version_id);

-- Manufacturer slug and derived maturity are set from their sources, never by the client.
create or replace function content.entities_derive()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_manufacturer_kind content.entity_kind;
begin
  if new.manufacturer_id is null then
    new.manufacturer_slug := null;
  else
    select e.slug, e.kind into new.manufacturer_slug, v_manufacturer_kind
      from content.entities e where e.id = new.manufacturer_id;
    if v_manufacturer_kind is distinct from 'organisation' then
      raise exception 'manufacturer_must_be_organisation' using errcode = 'P0001';
    end if;
  end if;
  if new.deployment_status_code is null then
    new.maturity_label_derived_code := null;
  else
    select d.maps_to_maturity_code into new.maturity_label_derived_code
      from content.deployment_statuses d where d.code = new.deployment_status_code;
  end if;
  return new;
end;
$$;

create trigger tg_entities__audit
  before insert or update on content.entities
  for each row execute function util.set_audit_columns();
create trigger tg_entities__derive
  before insert or update on content.entities
  for each row execute function content.entities_derive();
create trigger tg_entities__status_guard
  before insert or update on content.entities
  for each row execute function util.workflow_guard();
create trigger tg_entities__change_event
  after insert or update or delete on content.entities
  for each row execute function util.record_change_event();

-- ===========================================================================
-- content.claims (§7.4; Appendix A.5)
-- ===========================================================================
create table content.claims (
  id                         uuid primary key default gen_random_uuid(),
  entity_id                  uuid not null references content.entities(id) on delete restrict,
  property                   text not null check (property ~ '^[a-z][a-z0-9_]*$'),
  value_json                 jsonb not null,
  unit                       text null,
  value_raw_text             text not null,
  qualifiers_json            jsonb not null default '{}'::jsonb check (jsonb_typeof(qualifiers_json) = 'object'),
  rank                       content.claim_rank not null default 'normal',
  deprecation_reason         text null,
  valid_from                 date null,
  valid_to                   date null,
  evidence_class             content.evidence_class not null,
  confidence                 numeric(4,3) not null check (confidence between 0 and 1),
  confidence_capped          boolean not null default false,
  confidence_band            content.confidence_band generated always as (
                               case
                                 when confidence >= 0.75 and not confidence_capped then 'high'::content.confidence_band
                                 when confidence >= 0.50 then 'medium'::content.confidence_band
                                 else 'low'::content.confidence_band
                               end) stored,
  show_unverified_label      boolean not null default false,
  capability_status          content.capability_status null,
  term_type                  content.term_type not null default 'technical',
  maturity_label_code        text null references content.maturity_labels(code) on delete restrict,
  inference                  boolean not null default false,
  inference_rationale        text null,
  inference_reviewer_id      uuid null references account.users(id) on delete set null,
  is_allegation_disputed     boolean not null default false,
  status                     content.claim_status not null default 'proposed',
  last_verified_at           timestamptz null,
  reverify_due_at            timestamptz null,
  promoted_from_proposal_id  uuid null,  -- → staging.claim_proposals (later slice)
  prov_was_generated_by      uuid null references staging.activities(id) on delete restrict,
  prov_was_attributed_to     uuid null references staging.agents(id) on delete restrict,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  created_by                 uuid null references account.users(id) on delete set null,
  updated_by                 uuid null references account.users(id) on delete set null,
  constraint ck_claims__deprecated_has_reason check (rank <> 'deprecated' or deprecation_reason is not null),
  constraint ck_claims__validity_order check (valid_to is null or valid_from is null or valid_to >= valid_from),
  constraint ck_claims__inference_rationale check (not inference or inference_rationale is not null),
  constraint ck_claims__inference_reviewer check (
    not inference or status not in ('approved', 'published') or inference_reviewer_id is not null),
  constraint ck_claims__capability_has_status check (property <> 'capability' or capability_status is not null),
  constraint ck_claims__published_verified_date check (status <> 'published' or last_verified_at is not null),
  constraint ck_claims__low_needs_label check (
    status <> 'published' or confidence_band <> 'low' or show_unverified_label)
);
create index ix_claims__entity_property_status on content.claims (entity_id, property, status);
create index ix_claims__public on content.claims (entity_id) where status = 'published' and rank = 'preferred';
create index ix_claims__reverify on content.claims (reverify_due_at) where status = 'published';
create index ix_claims__maturity on content.claims (maturity_label_code);
create index ix_claims__inference_reviewer on content.claims (inference_reviewer_id);
create index ix_claims__prov_generated on content.claims (prov_was_generated_by);
create index ix_claims__prov_attributed on content.claims (prov_was_attributed_to);

-- Claims reach `published` only inside editorial.publish_entity (I1).
create or replace function content.claims_status_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') = 'on' then
    return new;
  end if;
  if new.status = 'published' then
    if tg_op = 'INSERT' then
      raise exception 'status_guard: claims are published only by editorial.publish_entity' using errcode = 'P0001';
    elsif old.status is distinct from new.status then
      raise exception 'status_guard: claims are published only by editorial.publish_entity' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger tg_claims__audit
  before insert or update on content.claims
  for each row execute function util.set_audit_columns();
create trigger tg_claims__status_guard
  before insert or update on content.claims
  for each row execute function content.claims_status_guard();
create trigger tg_claims__change_event
  after insert or update or delete on content.claims
  for each row execute function util.record_change_event();

-- ===========================================================================
-- content.claim_references (§7.4)
-- quote_char_start/quote_char_end are 0-based character offsets into
-- source_snapshots.normalised_text, end exclusive.
-- ===========================================================================
create table content.claim_references (
  id                uuid primary key default gen_random_uuid(),
  claim_id          uuid not null references content.claims(id) on delete cascade,
  snapshot_id       uuid not null references staging.source_snapshots(id) on delete restrict,
  quote_verbatim    text not null check (char_length(quote_verbatim) between 1 and 2000),
  quote_char_start  int not null check (quote_char_start >= 0),
  quote_char_end    int not null,
  quote_verified    boolean not null default false,  -- set only by tg_claim_references__verify_quote
  verified_at       timestamptz null,
  locator           text null,
  created_at        timestamptz not null default now(),
  created_by        uuid null references account.users(id) on delete set null,
  constraint ck_claim_references__span check (quote_char_end > quote_char_start)
);
create index ix_claim_references__claim on content.claim_references (claim_id);
create index ix_claim_references__snapshot on content.claim_references (snapshot_id);

-- tg_claim_references__verify_quote (RED guardrail 1): exact or whitespace-normalised match
-- of the span against the snapshot text. Client-supplied quote_verified is ignored.
create or replace function content.verify_claim_reference_quote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_text text;
  v_span text;
begin
  new.quote_verified := false;
  new.verified_at := null;
  select s.normalised_text into v_text from staging.source_snapshots s where s.id = new.snapshot_id;
  if v_text is not null and new.quote_char_end <= pg_catalog.char_length(v_text) then
    v_span := pg_catalog.substr(v_text, new.quote_char_start + 1, new.quote_char_end - new.quote_char_start);
    if v_span = new.quote_verbatim
       or pg_catalog.regexp_replace(pg_catalog.btrim(v_span), '\s+', ' ', 'g')
          = pg_catalog.regexp_replace(pg_catalog.btrim(new.quote_verbatim), '\s+', ' ', 'g') then
      new.quote_verified := true;
      new.verified_at := pg_catalog.now();
    end if;
  end if;
  return new;
end;
$$;

create trigger tg_claim_references__created
  before insert on content.claim_references
  for each row execute function util.set_created_columns();
create trigger tg_claim_references__verify_quote
  before insert or update on content.claim_references
  for each row execute function content.verify_claim_reference_quote();

-- tg_claims__publish_requires_verified_quote (I2): deferred, checked at commit.
create or replace function content.claims_require_verified_quote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('approved', 'published') and not exists (
       select 1 from content.claim_references r where r.claim_id = new.id and r.quote_verified) then
    raise exception 'claim % cannot be % without a verified verbatim quote', new.id, new.status
      using errcode = 'P0001';
  end if;
  return null;
end;
$$;
create constraint trigger tg_claims__publish_requires_verified_quote
  after insert or update of status on content.claims
  deferrable initially deferred
  for each row execute function content.claims_require_verified_quote();
