-- Assurance (ADR-020, ADR-025): what a company states about standards, laws and cybersecurity, the
-- documents it gives for it, and how far our reviewers checked them. Reachable only while
-- marketplace_mode is preview or on.
--
-- * Three facts are kept apart: what the company answered, how far a document was checked, and whether
--   it is still current. marketplace.assurance() is the only place that turns them into one label.
--   There is no total, score or badge, here or on a page.
-- * A company can reach "document supplied" and no further. The other two levels are written by
--   studio_review_evidence() only; "independently assessed" needs two reviewers who agree.
-- * A review belongs to a hash of the statement, the product and its version, and the document. When
--   one of them changes, the review no longer counts. Nothing has to be reset.
-- * A submitted copy of a listing holds the statements as they were. Whether the evidence is still
--   current is worked out when somebody reads it, so an expired document never looks current.
-- * The files are private: members of the company, and reviewers while a copy that is waiting or
--   published names them. Buyers see what the document is, never the file.
--
-- As elsewhere in this schema: no client role reaches a table, every access is a function below.

-- ---------------------------------------------------------------------------
-- What companies choose from
-- ---------------------------------------------------------------------------
alter table marketplace.taxonomy_terms drop constraint taxonomy_terms_kind_check;
alter table marketplace.taxonomy_terms add constraint taxonomy_terms_kind_check
  check (kind in ('industry', 'problem', 'robot_type', 'capability', 'measure', 'security'));

insert into marketplace.taxonomy_terms (kind, sort_order, code, name, hint) values
  ('security', 1, 'secure_boot', 'Secure start-up (secure boot)', 'Whether it checks, each time it starts, that only approved software runs.'),
  ('security', 2, 'firmware_updates', 'Firmware updates', 'How firmware is updated, and how the product checks that an update is genuine.'),
  ('security', 3, 'software_updates', 'Software update management', 'Who installs updates, how customers hear of them, and for how long they are provided.'),
  ('security', 4, 'authentication', 'Authentication', 'How people and other systems prove who they are. Say whether there are default passwords.'),
  ('security', 5, 'encryption', 'Encryption', 'What is encrypted, when it is sent and when it is stored.'),
  ('security', 6, 'access_control', 'Access control', 'Which roles there are, and what each can do.'),
  ('security', 7, 'remote_management', 'Remote management', 'Who can reach the product from a distance, and whether the customer can switch that off.'),
  ('security', 8, 'network_security', 'Network security', 'Which connections it needs, and how it is protected on the network.'),
  ('security', 9, 'vulnerability_disclosure', 'Vulnerability disclosure', 'How somebody can report a weakness to you, and where you publish that.'),
  ('security', 10, 'vulnerability_handling', 'Vulnerability handling', 'What you do with a report, and how customers are told.'),
  ('security', 11, 'security_testing', 'Security testing', 'What was tested, by whom and when.'),
  ('security', 12, 'sbom', 'Software bill of materials (SBOM)', 'Whether customers can have a list of the software parts inside, and in which format.'),
  ('security', 13, 'dependency_management', 'Software dependency management', 'How you keep track of software by others, and replace parts with known weaknesses.'),
  ('security', 14, 'data_storage', 'Data processing and storage', 'Which data it collects, where it is stored, for how long, and who can read it.'),
  ('security', 15, 'cloud_infrastructure', 'Cloud infrastructure', 'Whether it needs a cloud service, whose it is, and in which countries it runs.'),
  ('security', 16, 'incident_response', 'Incident response', 'What happens, and who is told, after a security incident.');

create table marketplace.frameworks (
  code         text primary key check (code ~ '^[a-z][a-z0-9_]{1,40}$'),
  kind         text not null check (kind in ('standard', 'law', 'marking')),
  name         text not null check (char_length(name) between 2 and 120),
  title        text not null check (char_length(title) between 2 and 400),
  -- Our own words: what it is about, and what it does not cover.
  about        text not null check (char_length(about) between 10 and 600),
  -- A management system belongs to an organisation and is never shown as a property of a robot.
  applies_to   text not null check (applies_to in ('product', 'organisation', 'either')),
  edition      text null check (char_length(edition) between 1 and 160),
  url          text not null check (url ~ '^https://' and char_length(url) <= 300),
  -- When the entry was last compared with the page of the publisher.
  checked_on   date not null,
  -- From this day a statement about it needs another look, because something else took its place.
  replaced_on  date null,
  replaced_by  text null check (char_length(replaced_by) between 2 and 160),
  sort_order   int not null constraint uq_frameworks__order unique,
  constraint ck_frameworks__replaced check ((replaced_on is null) = (replaced_by is null))
);
comment on table marketplace.frameworks is
  'Standards, laws and markings a company can make a statement about. Written by RobotID. That one is listed does not mean that it applies to a product.';

-- Compared with the pages of the publishers on 1 January 2027. How each entry was checked, and what a
-- person still has to confirm, is in docs/compliance/marketplace-frameworks.md.
insert into marketplace.frameworks
  (sort_order, code, kind, name, title, about, applies_to, edition, url, checked_on, replaced_on, replaced_by) values
  (1, 'iso_12100', 'standard', 'ISO 12100', 'Safety of machinery. General principles for design. Risk assessment and risk reduction',
   'The basic method for finding the hazards of a machine and reducing them. It is general and has nothing specific to robots.',
   'product', '2010. A revision is in preparation', 'https://www.iso.org/standard/51528.html', '2027-01-01', null, null),
  (2, 'iso_10218_1', 'standard', 'ISO 10218-1', 'Robotics. Safety requirements. Part 1: Industrial robots',
   'Safety of an industrial robot itself, before it is built into an application. Not for medical, military, consumer, underwater or space robots, nor for service robots that the public can reach.',
   'product', '2025. It replaced the edition of 2011', 'https://www.iso.org/standard/73933.html', '2027-01-01', null, null),
  (3, 'iso_10218_2', 'standard', 'ISO 10218-2', 'Robotics. Safety requirements. Part 2: Industrial robot applications and robot cells',
   'Safety of an installed industrial robot application or cell, including people and robots working together. It is about the installation, so a robot alone cannot meet it. Not for consumer, medical or service use.',
   'product', '2025. It replaced the edition of 2011', 'https://www.iso.org/standard/73934.html', '2027-01-01', null, null),
  (4, 'iso_ts_15066', 'standard', 'ISO/TS 15066', 'Robots and robotic devices. Collaborative robots',
   'A technical specification for people working beside industrial robots, including limits for contact. Most of its requirements are now in ISO 10218-2:2025, so say which of the two you used.',
   'product', '2016. Being replaced', 'https://www.iso.org/standard/62996.html', '2027-01-01', null, null),
  (5, 'iso_13482', 'standard', 'ISO 13482', 'Robots and robotic devices. Safety requirements for personal care robots',
   'Safety of robots that help people directly, such as servant, assistant and person carrier robots. Not for industrial, medical, military or flying robots. A wider edition for service robots is being published, so say which edition you used.',
   'product', '2014. A new edition is being published', 'https://www.iso.org/standard/53820.html', '2027-01-01', null, null),
  (6, 'iso_13849_1', 'standard', 'ISO 13849-1', 'Safety of machinery. Safety-related parts of control systems. Part 1: General principles for design',
   'How to design the parts of a control system that keep people safe, with performance levels from a to e. It does not say which level a machine needs.',
   'product', '2023', 'https://www.iso.org/standard/73481.html', '2027-01-01', null, null),
  (7, 'iso_3691_4', 'standard', 'ISO 3691-4', 'Industrial trucks. Safety requirements and verification. Part 4: Driverless industrial trucks and their systems',
   'Safety of driverless trucks and autonomous mobile robots in industry, and of the place where they work. Not for trucks on rails or under remote control.',
   'product', '2023. A revision is in preparation', 'https://www.iso.org/standard/83545.html', '2027-01-01', null, null),
  (8, 'iec_61508', 'standard', 'IEC 61508', 'Functional safety of electrical/electronic/programmable electronic safety-related systems',
   'A series about electronic systems that carry out safety functions, with safety integrity levels (SIL). It covers the product and the way it is developed. Name the part and the level.',
   'either', '2010, edition 2. A new edition is in preparation', 'https://webstore.iec.ch/en/publication/5515', '2027-01-01', null, null),
  (9, 'iec_62443', 'standard', 'IEC 62443', 'Security for industrial automation and control systems',
   'A series about the cybersecurity of industrial control systems. Some parts are about an organisation or its development process (2-1, 2-4, 4-1), others about a system (3-3) or a component (4-2). Name the part: one says nothing about another.',
   'either', 'Each part has its own edition', 'https://webstore.iec.ch/en/publication/34421', '2027-01-01', null, null),
  (10, 'iso_27001', 'standard', 'ISO/IEC 27001', 'Information security, cybersecurity and privacy protection. Information security management systems. Requirements',
   'How an organisation manages information security. It is about the organisation and its stated scope, and says nothing about the security of a product.',
   'organisation', '2022, with an amendment of 2024', 'https://www.iso.org/standard/27001', '2027-01-01', null, null),
  (11, 'iso_9001', 'standard', 'ISO 9001', 'Quality management systems. Requirements',
   'How an organisation manages quality. It is not an approval of a product.',
   'organisation', '2026. Certificates to the edition of 2015 are still in use', 'https://www.iso.org/standard/9001', '2027-01-01', null, null),
  (12, 'ce_marking', 'marking', 'CE marking', 'CE marking',
   'The mark with which a manufacturer declares that a product meets the EU rules that require it. It is not an approval by an authority, and only products under such rules may carry it. Say which rules.',
   'product', null, 'https://single-market-economy.ec.europa.eu/single-market/ce-marking_en', '2027-01-01', null, null),
  (13, 'ukca_marking', 'marking', 'UKCA marking', 'UK Conformity Assessed marking',
   'The mark with which a manufacturer declares that a product meets the rules of Great Britain that require it. Most of these rules also accept CE marking. Not for Northern Ireland. Say which rules.',
   'product', null, 'https://www.gov.uk/guidance/using-the-ukca-marking', '2027-01-01', null, null),
  (14, 'eu_machinery_regulation', 'law', 'EU Machinery Regulation', 'Regulation (EU) 2023/1230 on machinery',
   'Safety rules for machinery in the EU, including its software. They apply from 20 January 2027 in place of Directive 2006/42/EC.',
   'product', 'Applies from 20 January 2027', 'https://eur-lex.europa.eu/eli/reg/2023/1230/oj', '2027-01-01', null, null),
  (15, 'eu_machinery_directive', 'law', 'EU Machinery Directive', 'Directive 2006/42/EC on machinery',
   'Safety rules for machinery placed on the EU market before 20 January 2027. Such machinery may still be sold after that day.',
   'product', 'Until 19 January 2027', 'https://single-market-economy.ec.europa.eu/sectors/mechanical-engineering/machinery_en', '2027-01-01', '2027-01-20', 'Regulation (EU) 2023/1230'),
  (16, 'uk_machinery', 'law', 'UK machinery regulations', 'The Supply of Machinery (Safety) Regulations 2008',
   'Safety rules for machinery in Great Britain. In Northern Ireland the EU rules apply from 20 January 2027.',
   'product', 'SI 2008/1597, as amended', 'https://www.legislation.gov.uk/uksi/2008/1597', '2027-01-01', null, null),
  (17, 'eu_radio', 'law', 'EU Radio Equipment Directive', 'Directive 2014/53/EU on radio equipment',
   'EU rules for products with Wi-Fi, Bluetooth, mobile data or other radio. They include cybersecurity rules until the Cyber Resilience Act takes over on 11 December 2027.',
   'product', null, 'https://eur-lex.europa.eu/eli/dir/2014/53/oj', '2027-01-01', null, null),
  (18, 'eu_cyber_resilience', 'law', 'EU Cyber Resilience Act', 'Regulation (EU) 2024/2847 on horizontal cybersecurity requirements for products with digital elements',
   'EU rules for the cybersecurity of connected products and software. Makers have had to report certain weaknesses and incidents since 11 September 2026. The other main duties apply from 11 December 2027.',
   'product', 'Applies fully from 11 December 2027', 'https://digital-strategy.ec.europa.eu/en/policies/cra-summary', '2027-01-01', null, null),
  (19, 'eu_ai_act', 'law', 'EU AI Act', 'Regulation (EU) 2024/1689 laying down harmonised rules on artificial intelligence',
   'EU rules for AI systems, according to their risk. Many robots do not fall under the strictest part, whose dates were moved to December 2027 and August 2028. Say which part you mean.',
   'product', 'Applies in stages until 2 August 2028', 'https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-113', '2027-01-01', null, null),
  (20, 'uk_connectable_products', 'law', 'UK product security regime', 'Product Security and Telecommunications Infrastructure Act 2022, Part 1, and the Regulations of 2023',
   'UK rules for consumer products that can connect to a network: passwords, reporting a weakness, and how long updates are provided. Usually not for products sold only to businesses.',
   'product', null, 'https://www.gov.uk/government/publications/the-uk-product-security-and-telecommunications-infrastructure-product-security-regime', '2027-01-01', null, null),
  (21, 'eu_medical', 'law', 'EU Medical Device Regulation', 'Regulation (EU) 2017/745 on medical devices',
   'EU rules for products that the maker intends for a medical purpose. Most robots have none.',
   'product', null, 'https://eur-lex.europa.eu/eli/reg/2017/745', '2027-01-01', null, null),
  (22, 'uk_medical', 'law', 'UK medical device regulations', 'The Medical Devices Regulations 2002',
   'Rules in Great Britain for products that the maker intends for a medical purpose. Most robots have none.',
   'product', 'SI 2002/618, as amended', 'https://www.gov.uk/guidance/regulating-medical-devices-in-the-uk', '2027-01-01', null, null);

-- ---------------------------------------------------------------------------
-- Statements. Working drafts, like marketplace.solutions: what is published is a copy.
-- ---------------------------------------------------------------------------
create table marketplace.claims (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references marketplace.companies(id) on delete cascade,
  -- Null when the statement is about the company itself, such as its quality management.
  solution_id     uuid null references marketplace.solutions(id) on delete cascade,
  -- What it is about: one of our list, something the company names, or a cybersecurity topic.
  framework_code  text null references marketplace.frameworks(code) on delete restrict,
  framework_name  text null check (char_length(framework_name) between 2 and 120),
  topic_code      text null references marketplace.taxonomy_terms(code) on delete restrict,
  answer          text not null check (answer in ('declared', 'not_disclosed', 'not_applicable')),
  -- For a framework: what the company says it has done.
  basis           text null check (basis in ('followed', 'self_declared', 'third_party')),
  -- For a cybersecurity topic.
  control         text null check (control in ('implemented', 'partially_implemented', 'not_implemented')),
  edition         text null check (char_length(edition) between 1 and 60),
  -- Why it matters for this product and what is covered, how it is done, or why it does not apply.
  detail          text null check (char_length(detail) between 1 and 1000),
  created_at      timestamptz not null default now(),
  constraint ck_claims__subject check (num_nonnulls(framework_code, framework_name, topic_code) = 1),
  constraint ck_claims__topic check (topic_code is null or solution_id is not null),
  constraint ck_claims__basis check ((basis is not null) = (answer = 'declared' and topic_code is null)),
  constraint ck_claims__control check ((control is not null) = (answer = 'declared' and topic_code is not null)),
  constraint ck_claims__edition check (edition is null or basis is not null),
  constraint ck_claims__detail check (
    case when answer = 'not_disclosed' then detail is null
         else detail is not null or coalesce(control, '') = 'not_implemented' end)
);
comment on table marketplace.claims is
  'What a company states. RobotID has not checked it: how far a document for it was checked is in evidence_reviews.';
create index ix_claims__company on marketplace.claims (company_id);
create index ix_claims__framework on marketplace.claims (framework_code);
create index ix_claims__topic on marketplace.claims (topic_code);
-- One statement about one thing.
create unique index uq_claims__framework on marketplace.claims ((coalesce(solution_id, company_id)), framework_code)
  where framework_code is not null;
create unique index uq_claims__name on marketplace.claims ((coalesce(solution_id, company_id)), (lower(framework_name)))
  where framework_name is not null;
create unique index uq_claims__topic on marketplace.claims (solution_id, topic_code);

-- ---------------------------------------------------------------------------
-- Evidence. What is known about a document never changes: a correction is a new document.
-- ---------------------------------------------------------------------------
create table marketplace.evidence_documents (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid not null references marketplace.companies(id) on delete cascade,
  -- The file is in the private bucket marketplace-evidence: company ID, then this hash of the content.
  file_hash      text not null check (file_hash ~ '^[0-9a-f]{64}$'),
  file_type      text not null check (file_type in ('pdf', 'png', 'jpg')),
  file_size      int not null check (file_size between 1 and 8388608),
  document_type  text not null check (document_type in (
    'declaration', 'certificate', 'test_report', 'assessment', 'procedure', 'sbom', 'other')),
  title          text not null check (char_length(title) between 3 and 160),
  issuer         text not null check (char_length(issuer) between 2 and 160),
  reference      text null check (char_length(reference) between 1 and 120),
  -- Which products, versions or sites it is about.
  scope          text not null check (char_length(scope) between 10 and 600),
  issued_on      date not null,
  expires_on     date null,
  uploaded_by    uuid null references account.users(id) on delete set null,
  uploaded_at    timestamptz not null default now(),
  withdrawn_by   uuid null references account.users(id) on delete set null,
  withdrawn_at   timestamptz null,
  constraint ck_evidence_documents__dates check (expires_on is null or expires_on >= issued_on),
  constraint ck_evidence_documents__withdrawn check (withdrawn_by is null or withdrawn_at is not null)
);
comment on table marketplace.evidence_documents is
  'What a company says about a document it supplied. Never public as a file. Kept after it is withdrawn when a submitted copy named it.';
create index ix_evidence_documents__company on marketplace.evidence_documents (company_id, uploaded_at);
create index ix_evidence_documents__uploaded_by on marketplace.evidence_documents (uploaded_by);
create index ix_evidence_documents__withdrawn_by on marketplace.evidence_documents (withdrawn_by);
create unique index uq_evidence_documents__file on marketplace.evidence_documents (company_id, file_hash)
  where withdrawn_at is null;

create table marketplace.claim_evidence (
  claim_id     uuid not null references marketplace.claims(id) on delete cascade,
  document_id  uuid not null references marketplace.evidence_documents(id) on delete cascade,
  constraint pk_claim_evidence primary key (claim_id, document_id)
);
create index ix_claim_evidence__document on marketplace.claim_evidence (document_id);

-- Only added to. The last row for a hash counts. There is no reference to marketplace.claims, because
-- a published copy keeps a statement that the company has since removed from its draft.
create table marketplace.evidence_reviews (
  id           bigint generated always as identity primary key,
  company_id   uuid not null references marketplace.companies(id) on delete cascade,
  solution_id  uuid null references marketplace.solutions(id) on delete cascade,
  document_id  uuid not null references marketplace.evidence_documents(id) on delete cascade,
  review_hash  text not null check (review_hash ~ '^[0-9a-f]{64}$'),
  -- Exactly what was hashed: the statement, the product and its version, and the file.
  subject      jsonb not null,
  opinion      text not null check (opinion in ('document_verified', 'independently_assessed', 'not_accepted')),
  -- What it came to. A first opinion "independently assessed" comes to "document verified".
  level        text not null check (level in ('document_supplied', 'document_verified', 'independently_assessed')),
  checks       text[] not null,
  -- The company reads it.
  note         text null check (char_length(note) between 10 and 1000),
  reviewer_id  uuid null references account.users(id) on delete set null,
  reviewed_at  timestamptz not null default now(),
  constraint ck_evidence_reviews__level check (
    (opinion = 'not_accepted') = (level = 'document_supplied')
    and (level <> 'independently_assessed' or opinion = 'independently_assessed')),
  constraint ck_evidence_reviews__note check (opinion <> 'not_accepted' or note is not null)
);
comment on table marketplace.evidence_reviews is
  'What reviewers found about a document for one statement. It says nothing about the product itself: nobody tested it.';
create index ix_evidence_reviews__hash on marketplace.evidence_reviews (review_hash, document_id, id desc);
create index ix_evidence_reviews__company on marketplace.evidence_reviews (company_id);
create index ix_evidence_reviews__solution on marketplace.evidence_reviews (solution_id);
create index ix_evidence_reviews__document on marketplace.evidence_reviews (document_id);
create index ix_evidence_reviews__reviewer on marketplace.evidence_reviews (reviewer_id);

-- For anyone, also a later function of ours. The arguments name the columns that may change: erasing
-- an account unlinks it, and a document is withdrawn once.
create or replace function marketplace.guard_fixed_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_catalog.to_jsonb(new) - tg_argv is distinct from pg_catalog.to_jsonb(old) - tg_argv then
    raise exception 'locked_row: % cannot be changed', tg_table_name using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_evidence_documents__locked
  before update on marketplace.evidence_documents
  for each row when (old.withdrawn_at is null)
  execute function marketplace.guard_fixed_row('uploaded_by', 'withdrawn_by', 'withdrawn_at');
create trigger tg_evidence_documents__withdrawn
  before update on marketplace.evidence_documents
  for each row when (old.withdrawn_at is not null)
  execute function marketplace.guard_fixed_row('uploaded_by', 'withdrawn_by');
create trigger tg_evidence_reviews__locked
  before update on marketplace.evidence_reviews
  for each row execute function marketplace.guard_fixed_row('reviewer_id');

-- Default deny: no policy and no grant. Only the functions below reach these tables.
alter table marketplace.frameworks enable row level security;
alter table marketplace.claims enable row level security;
alter table marketplace.evidence_documents enable row level security;
alter table marketplace.claim_evidence enable row level security;
alter table marketplace.evidence_reviews enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.frameworks force row level security;
    alter table marketplace.claims force row level security;
    alter table marketplace.evidence_documents force row level security;
    alter table marketplace.claim_evidence force row level security;
    alter table marketplace.evidence_reviews force row level security;
  end if;
end
$$;
revoke all on table marketplace.frameworks, marketplace.claims, marketplace.evidence_documents,
  marketplace.claim_evidence, marketplace.evidence_reviews from public, anon, authenticated;

alter table marketplace.audit_events drop constraint ck_audit_events__event;
alter table marketplace.audit_events add constraint ck_audit_events__event check (event in (
  'mode_changed',
  'founder_invited', 'founder_invite_withdrawn', 'founder_invite_declined',
  'company_created', 'company_updated', 'company_deleted', 'company_lost_owner',
  'member_invited', 'invite_withdrawn', 'invite_declined', 'member_joined',
  'role_changed', 'member_removed', 'member_left',
  'solution_created', 'solution_updated', 'solution_deleted',
  'solution_image_added', 'solution_image_removed',
  'solution_submitted', 'submission_cancelled', 'changes_requested',
  'solution_published', 'solution_withdrawn', 'solution_removed',
  'company_checked', 'company_check_removed',
  'company_suspended', 'company_restored',
  'objection_raised', 'objection_answered',
  'evidence_added', 'evidence_withdrawn', 'evidence_reviewed'));

create or replace function marketplace.is_staff_event(p_event text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_event in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed',
                      'company_suspended', 'company_restored', 'objection_answered', 'evidence_reviewed');
$$;
-- Who supplied or reviewed a document is not for moderators.
drop policy audit_events_select_marketplace_staff on marketplace.audit_events;
create policy audit_events_select_marketplace_staff on marketplace.audit_events
  for select to authenticated
  using ((event not in ('evidence_added', 'evidence_withdrawn', 'evidence_reviewed')
          and util.can_review_company(company_id, 'marketplace_moderation'))
      or util.can_review_company(company_id, 'evidence_review'));
drop policy audit_events_select_company_admins on marketplace.audit_events;
create policy audit_events_select_company_admins on marketplace.audit_events
  for select to authenticated using (
    company_id is not null
    and event not in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed',
                      'company_suspended', 'company_restored', 'objection_answered', 'evidence_reviewed')
    and util.has_company_role(company_id, 'admin'));

-- ---------------------------------------------------------------------------
-- Reading. The statements are part of the one description of a solution, and of its company.
-- ---------------------------------------------------------------------------
create or replace function marketplace.claims_document(p_company_id uuid, p_solution_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id', c.id,
           'subject', case when c.topic_code is null then 'framework' else 'security' end,
           'code', coalesce(c.framework_code, c.topic_code),
           'name', coalesce(f.name, t.name, c.framework_name),
           'title', f.title, 'answer', c.answer, 'basis', c.basis, 'control', c.control,
           'edition', c.edition, 'detail', c.detail,
           'documents', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', d.id, 'type', d.document_type, 'title', d.title, 'issuer', d.issuer,
                      'reference', d.reference, 'scope', d.scope, 'issued_on', d.issued_on,
                      'expires_on', d.expires_on) order by d.uploaded_at, d.id)
               from marketplace.claim_evidence x
               join marketplace.evidence_documents d on d.id = x.document_id and d.withdrawn_at is null
              where x.claim_id = c.id), '[]'::jsonb))
         order by c.topic_code is not null, coalesce(f.sort_order, t.sort_order, 1000),
                  pg_catalog.lower(c.framework_name), c.id), '[]'::jsonb)
    from marketplace.claims c
    left join marketplace.frameworks f on f.code = c.framework_code
    left join marketplace.taxonomy_terms t on t.code = c.topic_code
   where c.company_id = p_company_id and c.solution_id is not distinct from p_solution_id;
$$;

-- As in 20270131000001_solutions.sql, with the statements: format 2.
create or replace function marketplace.solution_document(p_solution_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'format', 2,
    'name', s.name, 'summary', s.summary, 'description', s.description, 'made_by', s.made_by,
    'product_version', s.product_version, 'stage', s.stage, 'website_url', s.website_url,
    'documentation_url', s.documentation_url, 'video_url', s.video_url, 'problem', s.problem,
    'current_process', s.current_process, 'how_it_solves', s.how_it_solves,
    'applications', s.applications, 'business_value', s.business_value, 'limitations', s.limitations,
    'terms', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('code', t.code, 'kind', t.kind, 'name', t.name)
                                  order by t.kind, t.sort_order)
        from marketplace.solution_terms x join marketplace.taxonomy_terms t on t.code = x.term_code
       where x.solution_id = s.id), '[]'::jsonb),
    'capabilities', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'topic', t.code, 'name', t.name, 'answer', c.answer, 'detail', c.detail) order by t.sort_order)
        from marketplace.solution_capabilities c join marketplace.taxonomy_terms t on t.code = c.topic_code
       where c.solution_id = s.id), '[]'::jsonb),
    'specifications', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'measure', p.measure_code, 'name', coalesce(t.name, p.name), 'value', pg_catalog.trim_scale(p.value),
               'unit', coalesce(t.unit, p.unit), 'conditions', p.conditions, 'basis', p.basis) order by p.row_no)
        from marketplace.solution_specifications p
        left join marketplace.taxonomy_terms t on t.code = p.measure_code
       where p.solution_id = s.id), '[]'::jsonb),
    'images', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', m.id, 'path', m.storage_path, 'alt', m.alt_text, 'main', m.is_main)
             order by m.is_main desc, m.created_at, m.id)
        from marketplace.solution_media m where m.solution_id = s.id), '[]'::jsonb),
    'claims', marketplace.claims_document(s.company_id, s.id))
    from marketplace.solutions s
   where s.id = p_solution_id;
$$;

-- As in 20270201000001_submissions.sql, with the statements about the company itself: format 2.
create or replace function marketplace.company_document(p_company_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'format', 2, 'name', c.name, 'summary', c.summary, 'description', c.description,
    'website_url', c.website_url, 'country_code', c.country_code, 'town', c.town,
    'claims', marketplace.claims_document(c.id, null))
    from marketplace.companies c where c.id = p_company_id;
$$;

-- As in 20270131000001_solutions.sql, and the product version once something is stated about it.
create or replace function marketplace.solution_gaps(p_solution_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.array_agg(g.code order by g.n), '{}'::text[])
    from marketplace.solutions s
   cross join lateral (values
      (1, 'summary', s.summary is null),
      (2, 'description', s.description is null),
      (3, 'stage', s.stage is null),
      (4, 'problem', s.problem is null),
      (5, 'how_it_solves', s.how_it_solves is null),
      (6, 'limitations', s.limitations is null),
      (7, 'industry', not exists (
        select 1 from marketplace.solution_terms x join marketplace.taxonomy_terms t on t.code = x.term_code
         where x.solution_id = s.id and t.kind = 'industry')),
      (8, 'problem_type', not exists (
        select 1 from marketplace.solution_terms x join marketplace.taxonomy_terms t on t.code = x.term_code
         where x.solution_id = s.id and t.kind = 'problem')),
      (9, 'robot_type', not exists (
        select 1 from marketplace.solution_terms x join marketplace.taxonomy_terms t on t.code = x.term_code
         where x.solution_id = s.id and t.kind = 'robot_type')),
      (10, 'capabilities', exists (
        select 1 from marketplace.taxonomy_terms t
         where t.kind = 'capability' and not exists (
           select 1 from marketplace.solution_capabilities c
            where c.solution_id = s.id and c.topic_code = t.code))),
      (11, 'image', not exists (
        select 1 from marketplace.solution_media m where m.solution_id = s.id)),
      -- A statement about a standard or a safeguard is about one version of the product.
      (12, 'product_version', s.product_version is null and exists (
        select 1 from marketplace.claims c where c.solution_id = s.id))
    ) as g(n, code, missing)
   where s.id = p_solution_id and g.missing;
$$;

create or replace function marketplace.security_topics()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('code', t.code, 'kind', t.kind, 'name', t.name) order by t.sort_order)
    from marketplace.taxonomy_terms t where t.kind = 'security';
$$;

-- What a review is about. p_claim and p_solution come from a draft or from a copy; both give the same
-- answer when nothing has changed. p_solution_id is null for a statement about the company, which
-- holds as long as its name, legal name, number and country do.
create or replace function marketplace.review_subject(
  p_company_id uuid, p_solution_id uuid, p_solution jsonb, p_company jsonb, p_claim jsonb, p_document_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'about', case when p_solution_id is null
      then pg_catalog.jsonb_build_object('company', p_company_id, 'identity', marketplace.company_identity_hash(p_company_id),
             -- As the page shows them: a check of a new name says nothing about a copy with the old one.
             'name', p_company -> 'name', 'country', p_company -> 'country_code')
      else pg_catalog.jsonb_build_object('solution', p_solution_id, 'name', p_solution -> 'name',
             'made_by', p_solution -> 'made_by', 'version', p_solution -> 'product_version') end,
    -- Our own wording of a name on our list may change without touching a review.
    'claim', p_claim - array['id', 'title', 'documents']
             - case when p_claim ->> 'code' is null then 'title' else 'name' end,
    'document', p_document_id,
    'file', (select d.file_hash from marketplace.evidence_documents d where d.id = p_document_id));
$$;

-- The review that counts. "since": from when it holds for a year. Two opinions make an independent
-- assessment, so that one holds from the older of the two.
create or replace function marketplace.last_review(p_document_id uuid, p_review_hash text)
returns table (opinion text, level text, reviewer_id uuid, reviewed_at timestamptz, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select v.opinion, v.level, v.reviewer_id, v.reviewed_at,
         case when v.level = 'independently_assessed' then coalesce((
           select e.reviewed_at from marketplace.evidence_reviews e
            where e.review_hash = p_review_hash and e.document_id = p_document_id and e.id < v.id
            order by e.id desc limit 1), v.reviewed_at)
         else v.reviewed_at end
    from marketplace.evidence_reviews v
   where v.review_hash = p_review_hash and v.document_id = p_document_id
   order by v.id desc limit 1;
$$;

-- How far one document was checked for one statement, and whether that still holds today. A check
-- holds for a year, or until the document expires.
create or replace function marketplace.evidence_status(p_document_id uuid, p_review_hash text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id', p_document_id,
    'label', case
      when d.id is null or d.withdrawn_at is not null then 'withdrawn'
      when d.expires_on < current_date then 'expired'
      when r.level <> 'document_supplied' and r.since < pg_catalog.now() - interval '1 year' then 'review_required'
      else coalesce(r.level, 'document_supplied') end,
    'reviewed_at', case when r.level <> 'document_supplied' then r.reviewed_at end,
    'withdrawn_at', d.withdrawn_at)
    from (select 1) one
    left join marketplace.evidence_documents d on d.id = p_document_id
    left join lateral marketplace.last_review(p_document_id, p_review_hash) r on true;
$$;

-- The label of every statement in a draft or a copy. In this order: what the company answered, whether
-- anything is still current, and only then the best check of a document that is.
create or replace function marketplace.assurance(
  p_company_id uuid, p_solution_id uuid, p_solution jsonb, p_company jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with stated as (
    select p_solution_id as solution_id, e.claim, e.n
      from pg_catalog.jsonb_array_elements(coalesce(p_solution -> 'claims', '[]'::jsonb)) with ordinality as e(claim, n)
    union all
    select null, e.claim, 1000 + e.n
      from pg_catalog.jsonb_array_elements(coalesce(p_company -> 'claims', '[]'::jsonb)) with ordinality as e(claim, n)
  )
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'claim', s.claim -> 'id',
           'label', case
             when s.claim ->> 'answer' <> 'declared' then s.claim ->> 'answer'
             when d.live = 0 and f.replaced_by is not null then 'review_required'
             when d.live = 0 then 'supplier_declared'
             when d.best is null and d.expired then 'expired'
             when d.best is null or f.replaced_by is not null then 'review_required'
             else d.best end,
           'replaced_by', f.replaced_by,
           'documents', d.items) order by s.n), '[]'::jsonb)
    from stated s
    left join marketplace.frameworks f
      on f.code = s.claim ->> 'code' and s.claim ->> 'subject' = 'framework' and f.replaced_on <= current_date
   cross join lateral (
      select coalesce(pg_catalog.jsonb_agg(x.status order by x.n), '[]'::jsonb) as items,
             count(*) filter (where x.status ->> 'label' <> 'withdrawn') as live,
             coalesce(pg_catalog.bool_or(x.status ->> 'label' = 'expired'), false) as expired,
             (array['document_supplied', 'document_verified', 'independently_assessed'])[
               max(pg_catalog.array_position(
                 array['document_supplied', 'document_verified', 'independently_assessed'], x.status ->> 'label'))] as best
        from (select e.n, marketplace.evidence_status((e.doc ->> 'id')::uuid, marketplace.hash_of(
                       marketplace.review_subject(p_company_id, s.solution_id, p_solution, p_company, s.claim, (e.doc ->> 'id')::uuid))) as status
                from pg_catalog.jsonb_array_elements(coalesce(s.claim -> 'documents', '[]'::jsonb)) with ordinality as e(doc, n)) x
    ) d;
$$;

-- As in 20270201000001_submissions.sql, with the labels.
create or replace function public.solution_workspace(p_solution_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.solution_company(p_solution_id);
begin
  perform marketplace.assert_company_role(v_company, 'contributor', false);
  return pg_catalog.jsonb_build_object(
    'id', p_solution_id,
    'company_id', v_company,
    'revision', (select s.revision from marketplace.solutions s where s.id = p_solution_id),
    'can_delete', util.has_company_role(v_company, 'admin'),
    'can_submit', util.has_company_role(v_company, 'admin'),
    'document', marketplace.solution_document(p_solution_id),
    'gaps', pg_catalog.to_jsonb(marketplace.solution_gaps(p_solution_id)),
    'listing', marketplace.solution_listing(p_solution_id),
    'assurance', marketplace.assurance(v_company, p_solution_id, marketplace.solution_document(p_solution_id), marketplace.company_document(v_company)),
    'options', (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', t.code, 'kind', t.kind, 'name', t.name, 'hint', t.hint, 'unit', t.unit)
             order by t.kind, t.sort_order)
        from marketplace.taxonomy_terms t));
end;
$$;

-- Whether a copy in one of these states names the document. Null: in any state.
create or replace function marketplace.document_in_copies(p_document_id uuid, p_states text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from marketplace.evidence_documents d
      join marketplace.solutions s on s.company_id = d.company_id
      join marketplace.solution_versions v on v.solution_id = s.id and (p_states is null or v.state = any (p_states))
     cross join lateral (select pg_catalog.jsonb_build_object('claims', pg_catalog.jsonb_build_array(
                pg_catalog.jsonb_build_object('documents', pg_catalog.jsonb_build_array(
                  pg_catalog.jsonb_build_object('id', d.id))))) as named) x
     where d.id = p_document_id and (v.solution @> x.named or v.company @> x.named));
$$;

-- Once a copy named it or somebody reviewed it, a document is part of a history.
create or replace function marketplace.document_has_history(p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select marketplace.document_in_copies(p_document_id, null)
      or exists (select 1 from marketplace.evidence_reviews r where r.document_id = p_document_id);
$$;

create or replace function marketplace.evidence_path(p_company_id uuid, p_hash text, p_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select p_company_id::text || '/' || p_hash || '.' || p_type;
$$;

create or replace function marketplace.frameworks_document()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'code', f.code, 'kind', f.kind, 'name', f.name, 'title', f.title, 'about', f.about,
           'applies_to', f.applies_to, 'edition', f.edition, 'url', f.url, 'checked_on', f.checked_on,
           'replaced_on', f.replaced_on, 'replaced_by', f.replaced_by) order by f.sort_order), '[]'::jsonb)
    from marketplace.frameworks f;
$$;

-- For the page that explains the labels.
create or replace function public.marketplace_frameworks()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_can_browse();
  return marketplace.frameworks_document();
end;
$$;

-- Everything about evidence that the members of a company work with: what it says about itself, its
-- documents, and what our reviewers answered. Not who uploaded, withdrew or reviewed.
create or replace function public.company_assurance(p_company_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_company_role(p_company_id, 'contributor', false);
  return pg_catalog.jsonb_build_object(
    'revision', (select c.revision from marketplace.companies c where c.id = p_company_id),
    'can_edit', util.has_company_role(p_company_id, 'admin'),
    'claims', marketplace.claims_document(p_company_id, null),
    'assurance', marketplace.assurance(p_company_id, null, null, marketplace.company_document(p_company_id)),
    'frameworks', marketplace.frameworks_document(),
    'documents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', d.id, 'type', d.document_type, 'title', d.title, 'issuer', d.issuer, 'reference', d.reference,
               'scope', d.scope, 'issued_on', d.issued_on, 'expires_on', d.expires_on,
               'expired', coalesce(d.expires_on < current_date, false),
               'uploaded_at', d.uploaded_at, 'withdrawn_at', d.withdrawn_at, 'file_type', d.file_type, 'file_size', d.file_size,
               'used', (select count(*) from marketplace.claim_evidence x where x.document_id = d.id),
               'published', marketplace.document_in_copies(d.id, '{submitted,published}'),
               'can_withdraw', d.withdrawn_at is null and (
                 util.has_company_role(p_company_id, 'admin') or not marketplace.document_has_history(d.id)))
             order by d.withdrawn_at is not null, d.uploaded_at desc, d.id)
        from marketplace.evidence_documents d where d.company_id = p_company_id), '[]'::jsonb),
    'answers', coalesce((
      select pg_catalog.jsonb_agg(a.item order by a.id desc)
        from (select r.id, pg_catalog.jsonb_build_object(
                       'solution_id', r.solution_id, 'solution', s.name, 'document', d.title,
                       'about', coalesce(f.name, t.name, r.subject #>> '{claim,name}'),
                       'opinion', r.opinion, 'level', r.level, 'note', r.note, 'at', r.reviewed_at) as item
                from marketplace.evidence_reviews r
                join marketplace.evidence_documents d on d.id = r.document_id
                left join marketplace.solutions s on s.id = r.solution_id
                left join marketplace.frameworks f
                  on f.code = r.subject #>> '{claim,code}' and r.subject #>> '{claim,subject}' = 'framework'
                left join marketplace.taxonomy_terms t
                  on t.code = r.subject #>> '{claim,code}' and r.subject #>> '{claim,subject}' = 'security'
               where r.company_id = p_company_id
               order by r.id desc limit 50) a), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Writing statements. About a solution every member may; about the company its admins and owners.
-- ---------------------------------------------------------------------------
-- Exactly one of the two. Returns the company.
create or replace function marketplace.lock_claims(p_company_id uuid, p_solution_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if (p_company_id is null) = (p_solution_id is null) then
    raise exception 'invalid_subject: name a solution or a company' using errcode = '22023';
  end if;
  if p_solution_id is not null then
    return marketplace.lock_solution(p_solution_id, 'contributor');
  end if;
  perform marketplace.lock_company(p_company_id, 'admin', false);
  return p_company_id;
end;
$$;

create or replace function marketplace.touch_claims(p_company_id uuid, p_solution_id uuid, p_revision int)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_solution_id is not null then
    perform marketplace.touch_solution(p_solution_id, p_revision);
    return;
  end if;
  update marketplace.companies c set revision = c.revision + 1, updated_at = pg_catalog.now()
   where c.id = p_company_id and c.revision = p_revision;
  if not found then
    raise exception 'stale: somebody else has changed this since you opened it' using errcode = 'P0001';
  end if;
end;
$$;

-- The entry of our list that a typed name means, so that nobody gets past what the list says about it:
-- that one is not about a product, or that it was replaced. By name, title or number. It cannot know
-- every spelling, which is why reviewers look too.
create or replace function marketplace.listed_framework(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with said as (
    select '-' || pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.lower(p_name), '[^a-z0-9]+', '-', 'g'), '-') || '-' as words
  ), listed as (
    select f.name, f.kind, f.sort_order,
           pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.lower(f.name), '[^a-z0-9]+', '-', 'g'), '-') as short,
           pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.lower(f.title), '[^a-z0-9]+', '-', 'g'), '-') as long,
           case when f.kind = 'standard' then substring(f.name from '[0-9]+(?:-[0-9]+)?')
                else pg_catalog.replace(substring(f.title from '[0-9]{4}/[0-9]+'), '/', '-') end as number
      from marketplace.frameworks f
  )
  select l.name from listed l, said s
   where pg_catalog.strpos(s.words, '-' || l.short || '-') > 0
      or pg_catalog.strpos(s.words, '-' || l.long || '-') > 0
      or s.words ~ ('[^0-9]' || l.number || '[^0-9]')
      -- "CE" and "UKCA", with or without the word marking.
      or (l.kind = 'marking' and pg_catalog.strpos(s.words, '-' || pg_catalog.split_part(l.short, '-', 1) || '-') > 0)
   order by l.sort_order limit 1;
$$;

-- p_claim_id null adds one. p_fields: {"framework" or "name", "answer", "basis", "edition", "detail"};
-- what a statement is about cannot change afterwards, so the first two are then ignored.
create or replace function public.save_framework_claim(
  p_company_id uuid, p_solution_id uuid, p_claim_id uuid, p_revision int, p_fields jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company   uuid := marketplace.lock_claims(p_company_id, p_solution_id);
  v_framework text := nullif(p_fields ->> 'framework', '');
  v_name      text;
  v_answer    text := p_fields ->> 'answer';
  v_basis     text;
  v_edition   text;
  v_detail    text;
  v_id        uuid := p_claim_id;
begin
  if pg_catalog.jsonb_typeof(p_fields) is distinct from 'object' then
    raise exception 'invalid_fields: expected an object' using errcode = '22023';
  end if;
  if v_answer is null or v_answer not in ('declared', 'not_disclosed', 'not_applicable') then
    raise exception 'invalid_answer: choose an answer' using errcode = '22023';
  end if;
  if v_answer = 'declared' then
    v_basis := p_fields ->> 'basis';
    if v_basis is null or v_basis not in ('followed', 'self_declared', 'third_party') then
      raise exception 'invalid_basis: say what you have done' using errcode = '22023';
    end if;
    v_edition := marketplace.clean_line(p_fields ->> 'edition', 'edition', 60);
  end if;
  if v_answer <> 'not_disclosed' then
    v_detail := marketplace.clean_text(p_fields ->> 'detail', 'detail', 1000);
    if v_detail is null then
      raise exception 'reason_required: say why it matters for this, or why it does not apply' using errcode = '22023';
    end if;
  end if;

  if p_claim_id is not null then
    update marketplace.claims c set answer = v_answer, basis = v_basis, edition = v_edition, detail = v_detail
     where c.id = p_claim_id and c.company_id = v_company and c.solution_id is not distinct from p_solution_id
       and c.topic_code is null;
    if not found then
      raise exception 'claim_not_found: that statement is gone' using errcode = 'P0002';
    end if;
    if v_answer <> 'declared' then
      delete from marketplace.claim_evidence x where x.claim_id = p_claim_id;
    end if;
  else
    if v_framework is null then
      v_name := marketplace.clean_line(p_fields ->> 'name', 'framework_name', 120);
      if v_name is null or pg_catalog.char_length(v_name) < 2 then
        raise exception 'invalid_framework: choose one, or name it' using errcode = '22023';
      end if;
      if marketplace.listed_framework(v_name) is not null then
        raise exception 'framework_listed: choose % from the list', marketplace.listed_framework(v_name) using errcode = '22023';
      end if;
    elsif not exists (select 1 from marketplace.frameworks f where f.code = v_framework) then
      raise exception 'invalid_framework: choose one, or name it' using errcode = '22023';
    elsif exists (select 1 from marketplace.frameworks f
                   where f.code = v_framework
                     and f.applies_to = case when p_solution_id is null then 'product' else 'organisation' end) then
      raise exception 'framework_scope: this one is not about %',
        case when p_solution_id is null then 'an organisation' else 'a product' end using errcode = '22023';
    end if;
    if exists (select 1 from marketplace.claims c
                where c.company_id = v_company and c.solution_id is not distinct from p_solution_id
                  and (c.framework_code = v_framework or pg_catalog.lower(c.framework_name) = pg_catalog.lower(v_name))) then
      raise exception 'claim_exists: there is a statement about this already' using errcode = 'P0001';
    end if;
    if (select count(*) from marketplace.claims c
         where c.company_id = v_company and c.solution_id is not distinct from p_solution_id and c.topic_code is null) >= 30 then
      raise exception 'too_many_claims: thirty at most' using errcode = 'P0001';
    end if;
    insert into marketplace.claims (company_id, solution_id, framework_code, framework_name, answer, basis, edition, detail)
    values (v_company, p_solution_id, v_framework, v_name, v_answer, v_basis, v_edition, v_detail)
    returning id into v_id;
  end if;
  perform marketplace.touch_claims(v_company, p_solution_id, p_revision);
  perform marketplace.record_solution_event(
    case when p_solution_id is null then 'company_updated' else 'solution_updated' end, v_company, p_solution_id, 'standards');
  return v_id;
end;
$$;

create or replace function public.remove_framework_claim(p_claim_id uuid, p_revision int)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c         marketplace.claims%rowtype;
  v_company uuid;
begin
  select x.* into c from marketplace.claims x where x.id = p_claim_id and x.topic_code is null;
  v_company := marketplace.lock_claims(case when c.solution_id is null then coalesce(c.company_id, pg_catalog.gen_random_uuid()) end, c.solution_id);
  delete from marketplace.claims x where x.id = p_claim_id;
  if not found then
    raise exception 'claim_not_found: that statement is gone' using errcode = 'P0002';
  end if;
  perform marketplace.touch_claims(v_company, c.solution_id, p_revision);
  perform marketplace.record_solution_event(
    case when c.solution_id is null then 'company_updated' else 'solution_updated' end, v_company, c.solution_id, 'standards');
  return true;
end;
$$;

-- p_answers: {"<topic>": {"answer": implemented | partially_implemented | not_implemented |
-- not_applicable | not_disclosed, "detail": "..."}}. A topic left out has no answer yet.
create or replace function public.update_solution_security(p_solution_id uuid, p_revision int, p_answers jsonb)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company  uuid := marketplace.lock_solution(p_solution_id, 'contributor');
  v_revision int;
  v_answer   text;
  v_detail   text;
  v_declared boolean;
  r          record;
begin
  if pg_catalog.jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'invalid_answers: expected an object' using errcode = '22023';
  end if;
  v_revision := marketplace.touch_solution(p_solution_id, p_revision);
  delete from marketplace.claims c
   where c.solution_id = p_solution_id and c.topic_code is not null and not (p_answers ? c.topic_code);
  for r in select e.key, e.value from pg_catalog.jsonb_each(p_answers) e loop
    v_answer := r.value ->> 'answer';
    if not exists (select 1 from marketplace.taxonomy_terms t where t.code = r.key and t.kind = 'security')
       or v_answer is null or v_answer not in (
         'implemented', 'partially_implemented', 'not_implemented', 'not_applicable', 'not_disclosed') then
      raise exception 'invalid_answers: unknown topic or answer' using errcode = '22023';
    end if;
    v_declared := v_answer in ('implemented', 'partially_implemented', 'not_implemented');
    v_detail := case when v_answer <> 'not_disclosed'
                     then marketplace.clean_text(r.value ->> 'detail', 'detail', 1000) end;
    if v_detail is null and v_answer not in ('not_disclosed', 'not_implemented') then
      raise exception 'detail_required: say how it is done, what is missing, or why the topic does not apply' using errcode = '22023';
    end if;
    -- The row stays the same one, so that its documents stay with it.
    insert into marketplace.claims (company_id, solution_id, topic_code, answer, control, detail)
    values (v_company, p_solution_id, r.key, case when v_declared then 'declared' else v_answer end,
            case when v_declared then v_answer end, v_detail)
    on conflict (solution_id, topic_code) do update
      set answer = excluded.answer, control = excluded.control, detail = excluded.detail;
  end loop;
  delete from marketplace.claim_evidence x using marketplace.claims c
   where c.id = x.claim_id and c.solution_id = p_solution_id and c.answer <> 'declared';
  perform marketplace.record_solution_event('solution_updated', v_company, p_solution_id, 'security');
  return v_revision;
end;
$$;

-- ---------------------------------------------------------------------------
-- Writing evidence
-- ---------------------------------------------------------------------------
-- p_fields: type, title, issuer, reference, scope, issued_on, expires_on (dates as YYYY-MM-DD).
create or replace function public.add_evidence(
  p_company_id uuid, p_path text, p_size int, p_fields jsonb, p_confirmed boolean)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  d         marketplace.evidence_documents%rowtype;
  v_stored  boolean := true;
  v_issued  text := nullif(p_fields ->> 'issued_on', '');
  v_expires text := nullif(p_fields ->> 'expires_on', '');
begin
  perform marketplace.lock_company(p_company_id, 'contributor', false);
  if p_path is null or p_path !~ '^[0-9a-f-]{36}/[0-9a-f]{64}[.](pdf|png|jpg)$'
     or pg_catalog.left(p_path, 36) <> p_company_id::text then
    raise exception 'invalid_path: not a file of this company' using errcode = '22023';
  end if;
  if p_size is null or p_size not between 1 and 8388608 then
    raise exception 'invalid_size: 8 MB at most' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_typeof(p_fields) is distinct from 'object' then
    raise exception 'invalid_fields: expected an object' using errcode = '22023';
  end if;
  d.document_type := p_fields ->> 'type';
  if d.document_type is null or d.document_type not in (
       'declaration', 'certificate', 'test_report', 'assessment', 'procedure', 'sbom', 'other') then
    raise exception 'invalid_document_type: choose a kind from the list' using errcode = '22023';
  end if;
  d.title := marketplace.clean_line(p_fields ->> 'title', 'title', 160);
  d.issuer := marketplace.clean_line(p_fields ->> 'issuer', 'issuer', 160);
  d.reference := marketplace.clean_line(p_fields ->> 'reference', 'reference', 120);
  d.scope := marketplace.clean_text(p_fields ->> 'scope', 'scope', 600);
  if coalesce(pg_catalog.char_length(d.title), 0) < 3 or coalesce(pg_catalog.char_length(d.issuer), 0) < 2
     or coalesce(pg_catalog.char_length(d.scope), 0) < 10 then
    raise exception 'incomplete_document: say what it is, who issued it and what it covers' using errcode = '22023';
  end if;
  begin
    if v_issued !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or v_expires !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise invalid_datetime_format;
    end if;
    d.issued_on := v_issued::date;
    d.expires_on := v_expires::date;
  exception when invalid_datetime_format or datetime_field_overflow then
    raise exception 'invalid_dates: enter real dates' using errcode = '22023';
  end;
  if d.issued_on is null or d.issued_on > current_date + 1 or d.issued_on < date '1950-01-01' or d.expires_on < d.issued_on then
    raise exception 'invalid_dates: the day it was issued, not in the future, and expiry after that' using errcode = '22023';
  end if;
  if p_confirmed is distinct from true then
    raise exception 'rights_required: confirm that you may give us the document' using errcode = '22023';
  end if;
  if pg_catalog.to_regclass('storage.objects') is not null then
    execute 'select exists (select 1 from storage.objects o where o.bucket_id = $1 and o.name = $2)'
      into v_stored using 'marketplace-evidence', p_path;
  end if;
  if not v_stored then
    raise exception 'file_not_stored: the file is not there' using errcode = 'P0002';
  end if;
  d.file_hash := pg_catalog.substr(p_path, 38, 64);
  d.file_type := pg_catalog.right(p_path, 3);
  if exists (select 1 from marketplace.evidence_documents e
              where e.company_id = p_company_id and e.file_hash = d.file_hash and e.withdrawn_at is null) then
    raise exception 'document_exists: you have added this file before' using errcode = 'P0001';
  end if;
  if (select count(*) from marketplace.evidence_documents e
       where e.company_id = p_company_id and e.withdrawn_at is null) >= 100 then
    raise exception 'too_many_documents: a hundred at most' using errcode = 'P0001';
  end if;
  insert into marketplace.evidence_documents
    (company_id, file_hash, file_type, file_size, document_type, title, issuer, reference, scope, issued_on, expires_on, uploaded_by)
  values (p_company_id, d.file_hash, d.file_type, p_size, d.document_type, d.title, d.issuer, d.reference, d.scope,
          d.issued_on, d.expires_on, auth.uid())
  returning id into d.id;
  perform marketplace.record_event('evidence_added', p_company_id, null, null, null);
  return d.id;
end;
$$;

-- Which documents support a statement. An empty list takes all away.
create or replace function public.set_claim_evidence(p_claim_id uuid, p_document_ids uuid[])
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c         marketplace.claims%rowtype;
  v_company uuid;
  v_ids     uuid[] := array(select distinct x.id from pg_catalog.unnest(p_document_ids) as x(id) where x.id is not null);
begin
  select x.* into c from marketplace.claims x where x.id = p_claim_id;
  v_company := marketplace.lock_claims(case when c.solution_id is null then coalesce(c.company_id, pg_catalog.gen_random_uuid()) end, c.solution_id);
  if not exists (select 1 from marketplace.claims x where x.id = p_claim_id and x.answer = 'declared') then
    raise exception 'claim_not_found: documents belong to something you state' using errcode = 'P0002';
  end if;
  if pg_catalog.cardinality(v_ids) > 5 then
    raise exception 'too_many_documents_for_claim: five at most' using errcode = 'P0001';
  end if;
  -- The same answer for a document of another company and one that does not exist.
  if (select count(*) from marketplace.evidence_documents d
       where d.id = any (v_ids) and d.company_id = v_company and d.withdrawn_at is null) <> pg_catalog.cardinality(v_ids) then
    raise exception 'document_not_found: that document is gone' using errcode = 'P0002';
  end if;
  delete from marketplace.claim_evidence x where x.claim_id = p_claim_id;
  insert into marketplace.claim_evidence (claim_id, document_id) select p_claim_id, x.id from pg_catalog.unnest(v_ids) as x(id);
  update marketplace.solutions s set updated_at = pg_catalog.now() where s.id = c.solution_id;
  perform marketplace.record_solution_event(
    case when c.solution_id is null then 'company_updated' else 'solution_updated' end, v_company, c.solution_id, 'evidence');
  return true;
end;
$$;

-- Takes effect at once, also on a published page, which then says that the document was withdrawn. Its
-- description stays when a copy named it. Returns the file, for the caller to delete from the store.
create or replace function public.withdraw_evidence(p_document_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  d marketplace.evidence_documents%rowtype;
begin
  select x.* into d from marketplace.evidence_documents x where x.id = p_document_id;
  perform marketplace.lock_company(d.company_id, 'contributor', false);
  if marketplace.document_has_history(p_document_id) then
    perform marketplace.assert_company_role(d.company_id, 'admin', false);
    update marketplace.evidence_documents x set withdrawn_at = pg_catalog.now(), withdrawn_by = auth.uid()
     where x.id = p_document_id and x.withdrawn_at is null;
  else
    delete from marketplace.evidence_documents x where x.id = p_document_id;
  end if;
  if not found then
    raise exception 'document_not_found: that document is gone' using errcode = 'P0002';
  end if;
  delete from marketplace.claim_evidence x where x.document_id = p_document_id;
  perform marketplace.record_event('evidence_withdrawn', d.company_id, null, null, null);
  return marketplace.evidence_path(d.company_id, d.file_hash, d.file_type);
end;
$$;

-- ---------------------------------------------------------------------------
-- Our side: the evidence_review capability at aal2, never for one's own company
-- ---------------------------------------------------------------------------
create or replace function marketplace.assert_reviewer(p_company_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not (util.is_active_learner() and util.can_review_company(p_company_id, 'evidence_review')) then
    raise exception 'not_authorised: you cannot review this' using errcode = '42501';
  end if;
end;
$$;

-- Every document that a waiting or published copy names for a statement, with what a review would be
-- about. The newest copy when two are the same.
create or replace function marketplace.review_items()
returns table (
  version_id uuid, version_no int, own boolean, submitted_at timestamptz, solution_id uuid, company_id uuid,
  solution_name text, company_name text, product_version text, about_company boolean,
  claim jsonb, document_id uuid, review_hash text, subject jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (h.review_hash)
         v.id, v.version_no,
         -- Whether the caller submitted any of the copies that a review would count for.
         coalesce(pg_catalog.bool_or(v.submitted_by = auth.uid()) over (partition by h.review_hash), false), v.submitted_at, s.id, s.company_id,
         v.solution ->> 'name', v.company ->> 'name', v.solution ->> 'product_version', c.about_company,
         c.claim, j.document_id, h.review_hash, j.subject
    from marketplace.solution_versions v
    join marketplace.solutions s on s.id = v.solution_id
    join marketplace.companies o on o.id = s.company_id and o.status = 'active'
   cross join lateral (
      select false as about_company, e.claim
        from pg_catalog.jsonb_array_elements(coalesce(v.solution -> 'claims', '[]'::jsonb)) as e(claim)
      union all
      select true, e.claim
        from pg_catalog.jsonb_array_elements(coalesce(v.company -> 'claims', '[]'::jsonb)) as e(claim)) c
   cross join lateral pg_catalog.jsonb_array_elements(coalesce(c.claim -> 'documents', '[]'::jsonb)) as x(doc)
   cross join lateral (
      select (x.doc ->> 'id')::uuid as document_id, marketplace.review_subject(
               s.company_id, case when not c.about_company then s.id end, v.solution, v.company, c.claim, (x.doc ->> 'id')::uuid) as subject) j
   cross join lateral (select marketplace.hash_of(j.subject) as review_hash) h
   where v.state in ('submitted', 'published')
   order by h.review_hash, v.submitted_at desc, v.id;
$$;

-- What to look at: documents nobody has reviewed, those where a second person has to agree, and those
-- that have expired, expire within 30 days, or were checked a year ago. The others follow, as "done" or
-- "refused", so that a mistake can be put right. Withdrawn ones are left out.
create or replace function public.studio_evidence()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_reviewer(null);
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'version_id', q.version_id, 'claim_id', q.claim -> 'id', 'document_id', q.document_id,
             'solution', q.solution_name, 'company', q.company_name, 'about_company', q.about_company,
             'about', q.claim -> 'name', 'document', q.title, 'at', q.submitted_at, 'state', q.state,
             'expires_on', q.expires_on, 'mine', q.mine) order by q.submitted_at, q.review_hash)
      from (
        select i.*, d.title, d.expires_on,
               (i.own or d.uploaded_by = auth.uid()
                or (r.opinion = 'independently_assessed' and r.level = 'document_verified' and r.reviewer_id = auth.uid())) is true as mine,
               case when r.opinion = 'not_accepted' then 'refused'
                    when d.expires_on < current_date then 'expired'
                    when r.opinion is null then 'new'
                    when r.since < pg_catalog.now() - interval '1 year' then 'again'
                    when r.opinion = 'independently_assessed' and r.level = 'document_verified' then 'second'
                    when d.expires_on <= current_date + 30 then 'expiring'
                    else 'done' end as state
          from marketplace.review_items() i
          join marketplace.evidence_documents d on d.id = i.document_id and d.withdrawn_at is null
          left join lateral marketplace.last_review(i.document_id, i.review_hash) r on true
         where util.can_review_company(i.company_id, 'evidence_review')) q), '[]'::jsonb);
end;
$$;

create or replace function public.studio_evidence_item(p_version_id uuid, p_claim_id uuid, p_document_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  i record;
  d marketplace.evidence_documents%rowtype;
begin
  select x.* into i from marketplace.review_items() x
   where x.document_id = p_document_id and x.claim ->> 'id' = p_claim_id::text
     -- The same pair can be in two copies; the newest of identical ones stands for both.
   order by x.version_id = p_version_id desc, x.submitted_at desc limit 1;
  perform marketplace.assert_reviewer(i.company_id);
  select x.* into d from marketplace.evidence_documents x where x.id = p_document_id and x.withdrawn_at is null;
  if i.version_id is null or d.id is null then
    raise exception 'evidence_not_found: it is no longer waiting or published' using errcode = 'P0002';
  end if;
  return pg_catalog.jsonb_build_object(
    'version_id', i.version_id, 'claim', i.claim, 'about_company', i.about_company, 'review_hash', i.review_hash,
    'solution', i.solution_name, 'product_version', i.product_version, 'company', i.company_name,
    'identity', (select pg_catalog.jsonb_build_object('legal_name', c.legal_name, 'registration_number', c.registration_number,
                                                      'country_code', c.country_code)
                   from marketplace.companies c where c.id = i.company_id),
    'document', pg_catalog.jsonb_build_object(
      'id', d.id, 'type', d.document_type, 'title', d.title, 'issuer', d.issuer, 'reference', d.reference, 'scope', d.scope,
      'issued_on', d.issued_on, 'expires_on', d.expires_on, 'file_type', d.file_type, 'file_size', d.file_size,
      'file_hash', d.file_hash, 'uploaded_at', d.uploaded_at),
    'status', marketplace.evidence_status(d.id, i.review_hash),
    -- Those of this exact statement, version and document, and, as "exact": false, those of the same file
    -- for another statement, wording or upload. A refusal does not disappear with an edit. The last first.
    'reviews', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'opinion', r.opinion, 'level', r.level, 'note', r.note, 'at', r.reviewed_at,
               'mine', r.reviewer_id is not distinct from auth.uid(), 'exact', r.exact, 'detail', r.detail) order by r.id desc)
        from (select x.*, x.review_hash = i.review_hash and x.document_id = d.id as exact, x.subject #>> '{claim,detail}' as detail
                from marketplace.evidence_reviews x
               where x.company_id = i.company_id and (x.document_id = d.id or x.subject ->> 'file' = d.file_hash)
               order by x.id desc limit 30) r), '[]'::jsonb),
    'own', (i.own or d.uploaded_by = auth.uid()) is true);
end;
$$;

-- p_checks: what the reviewer looked at. All four for "document verified", and two more for
-- "independently assessed". Returns the level that now counts.
create or replace function public.studio_review_evidence(
  p_version_id uuid, p_claim_id uuid, p_document_id uuid, p_review_hash text, p_opinion text, p_checks text[], p_note text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  i          record;
  d          marketplace.evidence_documents%rowtype;
  r          marketplace.evidence_reviews%rowtype;
  v_company  uuid;
  v_needed   text[] := '{identity,complete,dates,scope}';
  v_checks   text[] := array(select distinct x.code from pg_catalog.unnest(p_checks) as x(code) where x.code is not null order by 1);
  v_note     text := marketplace.clean_text(p_note, 'note', 1000);
  v_level    text;
begin
  select x.company_id into v_company from marketplace.evidence_documents x where x.id = p_document_id;
  perform marketplace.assert_reviewer(v_company);
  perform marketplace.lock_rows(v_company, null);
  perform marketplace.assert_reviewer(v_company);
  select x.* into i from marketplace.review_items() x
   where x.document_id = p_document_id and x.claim ->> 'id' = p_claim_id::text
   order by x.version_id = p_version_id desc, x.submitted_at desc limit 1;
  select x.* into d from marketplace.evidence_documents x where x.id = p_document_id and x.withdrawn_at is null;
  if i.version_id is null or d.id is null then
    raise exception 'evidence_not_found: it is no longer waiting or published' using errcode = 'P0002';
  end if;
  if (i.own or d.uploaded_by = auth.uid()) is true then
    raise exception 'not_authorised: you supplied this yourself' using errcode = '42501';
  end if;
  if p_review_hash is distinct from i.review_hash then
    raise exception 'changed_since: this is not what you read' using errcode = 'P0001';
  end if;
  if p_opinion is null or p_opinion not in ('document_verified', 'independently_assessed', 'not_accepted') then
    raise exception 'invalid_opinion: choose what you found' using errcode = '22023';
  end if;
  if not v_checks <@ array['identity', 'complete', 'dates', 'scope', 'independent', 'names_product'] then
    raise exception 'invalid_checks: choose from the list' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_note) < 10 or (v_note is null and p_opinion = 'not_accepted') then
    raise exception 'note_required: tell the company what is wrong, in 10 to 1,000 characters' using errcode = '22023';
  end if;
  select x.* into r from marketplace.evidence_reviews x
   where x.review_hash = i.review_hash and x.document_id = d.id order by x.id desc limit 1;

  if p_opinion = 'not_accepted' then
    v_level := 'document_supplied';
  else
    if d.expires_on < current_date then
      raise exception 'document_expired: an expired document cannot be verified' using errcode = 'P0001';
    end if;
    if not i.about_company and i.product_version is null then
      raise exception 'product_version_missing: the listing does not say which version this is about' using errcode = 'P0001';
    end if;
    if p_opinion = 'independently_assessed' then
      if d.document_type not in ('certificate', 'test_report', 'assessment') then
        raise exception 'not_independent: a document of this kind is not an independent assessment' using errcode = '22023';
      end if;
      v_needed := v_needed || '{independent,names_product}'::text[];
    end if;
    if not v_checks @> v_needed then
      raise exception 'checks_required: confirm each thing you checked' using errcode = '22023';
    end if;
    v_level := 'document_verified';
    -- Once a reviewer's account is erased, nobody can tell whether the next one is somebody else.
    if p_opinion = 'independently_assessed' and r.opinion = 'independently_assessed' and r.reviewer_id is not null
       and r.reviewed_at > pg_catalog.now() - interval '1 year' then
      if r.reviewer_id = auth.uid() then
        raise exception 'second_reviewer: you have said so; another reviewer has to agree' using errcode = 'P0001';
      end if;
      v_level := 'independently_assessed';
    end if;
  end if;
  insert into marketplace.evidence_reviews
    (company_id, solution_id, document_id, review_hash, subject, opinion, level, checks, note, reviewer_id)
  values (i.company_id, case when not i.about_company then i.solution_id end, d.id, i.review_hash, i.subject,
          p_opinion, v_level, v_checks, v_note, auth.uid());
  perform marketplace.record_solution_event('evidence_reviewed', i.company_id, case when not i.about_company then i.solution_id end, p_opinion);
  return v_level;
end;
$$;

-- As in 20270202000001_marketplace_objections.sql, with the statements and their labels.
create or replace function public.studio_listing(p_version_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v          marketplace.solution_versions%rowtype;
  v_company  uuid;
  v_previous jsonb;
begin
  select x.* into v from marketplace.solution_versions x
   where x.id = p_version_id and (x.state in ('submitted', 'published') or marketplace.has_open_objection(x.id));
  v_company := marketplace.solution_company(v.solution_id);
  perform marketplace.assert_moderator(v_company);
  if v.id is null then
    raise exception 'submission_not_found: it is no longer waiting' using errcode = 'P0002';
  end if;
  select x.solution || pg_catalog.jsonb_build_object('company', x.company) into v_previous
    from marketplace.solution_versions x
   where x.solution_id = v.solution_id and x.state = 'published' and x.id <> v.id;
  return pg_catalog.jsonb_build_object(
    'id', v.id, 'state', v.state, 'version', v.version_no, 'at', v.submitted_at, 'content_hash', v.content_hash,
    'solution', v.solution, 'company', v.company,
    -- Names of the parts that differ from the published version, or null when there is none.
    'changed', case when v_previous is not null then coalesce((
      select pg_catalog.jsonb_agg(n.key order by n.key)
        from pg_catalog.jsonb_each(v.solution || pg_catalog.jsonb_build_object('company', v.company)) n
       where n.value is distinct from v_previous -> n.key), '[]'::jsonb) end,
    'identity', (
      select pg_catalog.jsonb_build_object(
               'company_id', c.id, 'revision', c.revision, 'active', c.status = 'active', 'name', c.name,
               'legal_name', c.legal_name, 'registration_number', c.registration_number,
               'country_code', c.country_code, 'website_url', c.website_url)
        from marketplace.companies c where c.id = v_company),
    'check', marketplace.current_company_check(v_company),
    'earlier', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'version', e.version_no, 'state', e.state, 'at', coalesce(e.ended_at, e.decided_at),
               'reasons', pg_catalog.to_jsonb(e.reasons), 'note', e.note) order by e.version_no desc)
        from marketplace.solution_versions e where e.solution_id = v.solution_id and e.version_no < v.version_no), '[]'::jsonb),
    'reasons', pg_catalog.to_jsonb(v.reasons), 'note', v.note,
    'topics', marketplace.capability_topics(), 'security_topics', marketplace.security_topics(),
    'assurance', marketplace.assurance(v_company, v.solution_id, v.solution, v.company));
end;
$$;

-- As in 20270201000001_submissions.sql, with the statements and their labels.
create or replace function public.marketplace_listing(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_solution uuid;
  v_company  uuid;
  v_out      jsonb;
begin
  perform marketplace.assert_can_browse();
  select s.id, s.company_id into v_solution, v_company from marketplace.solutions s where s.slug = p_slug;
  if not found then
    return null;
  end if;
  select pg_catalog.jsonb_build_object(
           'state', 'published', 'version', v.version_no, 'published_at', v.decided_at,
           'solution', v.solution, 'company', v.company,
           -- A check of a new name says nothing about a page that still shows the old one.
           'check', case when (c.name, c.country_code) is not distinct from (v.company ->> 'name', v.company ->> 'country_code')
                         then marketplace.current_company_check(v_company) end,
           'topics', marketplace.capability_topics(), 'security_topics', marketplace.security_topics(),
           -- The copy says what was stated; this says how far it is checked today.
           'assurance', marketplace.assurance(v_company, v_solution, v.solution, v.company)) into v_out
    from marketplace.solution_versions v
    join marketplace.companies c on c.id = v_company and c.status = 'active'
   where v.solution_id = v_solution and v.state = 'published';
  return coalesce(v_out, pg_catalog.jsonb_build_object('state', 'withdrawn'));
end;
$$;

-- ---------------------------------------------------------------------------
-- The store
-- ---------------------------------------------------------------------------
create or replace function util.can_use_company_evidence(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{64}[.](pdf|png|jpg)$'
              then util.has_company_role(pg_catalog.left(p_path, 36)::uuid, 'contributor')
              else false end;
$$;

create or replace function util.company_evidence_in_use(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from marketplace.evidence_documents d
                  where marketplace.evidence_path(d.company_id, d.file_hash, d.file_type) = p_path and d.withdrawn_at is null);
$$;

-- A reviewer, while a copy that is waiting or published names the document.
create or replace function util.can_review_evidence_file(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from marketplace.evidence_documents d
      join marketplace.companies c on c.id = d.company_id and c.status = 'active'
     where marketplace.evidence_path(d.company_id, d.file_hash, d.file_type) = p_path and d.withdrawn_at is null
       and util.is_active_learner() and util.can_review_company(d.company_id, 'evidence_review')
       and marketplace.document_in_copies(d.id, '{submitted,published}'));
$$;

create or replace function util.can_add_company_evidence(p_path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_count bigint := 0;
begin
  if not util.can_use_company_evidence(p_path) then
    return false;
  end if;
  if pg_catalog.to_regclass('storage.objects') is not null then
    execute 'select count(*) from storage.objects o where o.bucket_id = $1 and pg_catalog.left(o.name, 37) = $2'
      into v_count using 'marketplace-evidence', pg_catalog.left(p_path, 37);
  end if;
  return v_count < 120;
end;
$$;

do $$
begin
  if pg_catalog.to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('marketplace-evidence', 'marketplace-evidence', false, 8388608, array['application/pdf', 'image/png', 'image/jpeg'])
    on conflict (id) do update
      set public = excluded.public,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;
    execute 'drop policy if exists marketplace_evidence_read on storage.objects';
    execute 'drop policy if exists marketplace_evidence_upload on storage.objects';
    execute 'drop policy if exists marketplace_evidence_delete on storage.objects';
    -- Admins reach only files that no document uses, to delete them.
    execute $p$create policy marketplace_evidence_read on storage.objects for select to authenticated
      using (bucket_id = 'marketplace-evidence' and (util.can_use_company_evidence(name) or util.can_review_evidence_file(name)
             or ((select util.has_staff_role('admin')) and not util.company_evidence_in_use(name))))$p$;
    execute $p$create policy marketplace_evidence_upload on storage.objects for insert to authenticated
      with check (bucket_id = 'marketplace-evidence' and util.can_add_company_evidence(name))$p$;
    -- Nobody replaces a file: its name is the hash of its content.
    execute $p$create policy marketplace_evidence_delete on storage.objects for delete to authenticated
      using (bucket_id = 'marketplace-evidence' and not util.company_evidence_in_use(name)
             and (util.can_use_company_evidence(name) or (select util.has_staff_role('admin'))))$p$;
  end if;
end
$$;

-- Where the file is and what to call it, for whoever may open it.
create or replace function public.evidence_file(p_document_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d      marketplace.evidence_documents%rowtype;
  v_path text;
begin
  select x.* into d from marketplace.evidence_documents x where x.id = p_document_id and x.withdrawn_at is null;
  v_path := marketplace.evidence_path(d.company_id, d.file_hash, d.file_type);
  if v_path is null or not (util.can_use_company_evidence(v_path) or util.can_review_evidence_file(v_path)) then
    raise exception 'not_authorised: you cannot open this' using errcode = '42501';
  end if;
  return pg_catalog.jsonb_build_object('path', v_path, 'name', marketplace.slug_of(d.title) || '.' || d.file_type);
end;
$$;

-- As admin_unused_media(), for evidence. Works in every mode.
create or replace function public.admin_unused_evidence()
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_paths text[] := '{}';
begin
  perform editorial.assert_admin_mfa();
  if pg_catalog.to_regclass('storage.objects') is not null then
    execute 'select coalesce(pg_catalog.array_agg(x.name), ''{}''::text[]) from (
               select o.name from storage.objects o
                where o.bucket_id = $1 and o.created_at < pg_catalog.now() - interval ''1 day''
                  and not util.company_evidence_in_use(o.name)
                order by o.created_at limit 100) x'
      into v_paths using 'marketplace-evidence';
  end if;
  return v_paths;
end;
$$;

-- ---------------------------------------------------------------------------
-- The data export
-- ---------------------------------------------------------------------------
alter function account.export_my_data() rename to export_my_data_with_objections;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_with_objections();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'marketplace_evidence', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'at', d.uploaded_at, 'company', c.name, 'title', d.title, 'withdrawn_at', d.withdrawn_at,
               'you_added_it', d.uploaded_by is not distinct from auth.uid(),
               'you_withdrew_it', d.withdrawn_by is not distinct from auth.uid())
             order by d.uploaded_at, d.id)
        from marketplace.evidence_documents d join marketplace.companies c on c.id = d.company_id
       where auth.uid() in (d.uploaded_by, d.withdrawn_by)), '[]'::jsonb),
    'marketplace_evidence_reviews', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'at', r.reviewed_at, 'opinion', r.opinion, 'note', r.note) order by r.id)
        from marketplace.evidence_reviews r where r.reviewer_id = auth.uid()), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  marketplace.guard_fixed_row(), marketplace.claims_document(uuid, uuid), marketplace.security_topics(),
  marketplace.review_subject(uuid, uuid, jsonb, jsonb, jsonb, uuid), marketplace.last_review(uuid, text),
  marketplace.listed_framework(text), marketplace.evidence_status(uuid, text),
  marketplace.assurance(uuid, uuid, jsonb, jsonb), marketplace.document_in_copies(uuid, text[]),
  marketplace.document_has_history(uuid), marketplace.evidence_path(uuid, text, text), marketplace.frameworks_document(),
  marketplace.lock_claims(uuid, uuid), marketplace.touch_claims(uuid, uuid, int), marketplace.assert_reviewer(uuid),
  marketplace.review_items(), account.export_my_data(), account.export_my_data_with_objections(),
  util.can_use_company_evidence(text), util.company_evidence_in_use(text), util.can_review_evidence_file(text),
  util.can_add_company_evidence(text),
  public.marketplace_frameworks(), public.company_assurance(uuid),
  public.save_framework_claim(uuid, uuid, uuid, int, jsonb), public.remove_framework_claim(uuid, int),
  public.update_solution_security(uuid, int, jsonb), public.add_evidence(uuid, text, int, jsonb, boolean),
  public.set_claim_evidence(uuid, uuid[]), public.withdraw_evidence(uuid), public.studio_evidence(),
  public.studio_evidence_item(uuid, uuid, uuid),
  public.studio_review_evidence(uuid, uuid, uuid, text, text, text[], text),
  public.evidence_file(uuid), public.admin_unused_evidence()
  from public, anon, authenticated;
-- Called by the store's row-level security as the signed-in user.
grant execute on function
  util.can_use_company_evidence(text), util.company_evidence_in_use(text), util.can_review_evidence_file(text),
  util.can_add_company_evidence(text)
  to authenticated;
grant execute on function
  public.marketplace_frameworks(), public.company_assurance(uuid),
  public.save_framework_claim(uuid, uuid, uuid, int, jsonb), public.remove_framework_claim(uuid, int),
  public.update_solution_security(uuid, int, jsonb), public.add_evidence(uuid, text, int, jsonb, boolean),
  public.set_claim_evidence(uuid, uuid[]), public.withdraw_evidence(uuid), public.studio_evidence(),
  public.studio_evidence_item(uuid, uuid, uuid),
  public.studio_review_evidence(uuid, uuid, uuid, text, text, text[], text),
  public.evidence_file(uuid), public.admin_unused_evidence()
  to authenticated;
