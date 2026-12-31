-- Solutions: what a company will list (ADR-019, ADR-021). Reachable only while marketplace_mode is
-- preview or on, and only by members of the company. Nothing here is published: submitting, checking
-- and publishing a locked copy come with the next step.
--
-- * A solution is one working draft. Every member may write it; admins and owners may delete it.
-- * What is missing stays visible: an empty field is "not provided", which is different from "not
--   disclosed" and "not applicable", and a specification says whether it was measured or is a target.
-- * No client role can read or write these tables directly; every access is a function below.

create type marketplace.solution_stage as enum (
  'concept', 'prototype', 'pilot', 'commercially_available', 'production', 'discontinued');
create type marketplace.capability_answer as enum ('stated', 'not_disclosed', 'not_applicable');

-- ---------------------------------------------------------------------------
-- The words listings are sorted by. Codes never change; names and synonyms may.
-- ---------------------------------------------------------------------------
create table marketplace.taxonomy_terms (
  code        text primary key check (code ~ '^[a-z][a-z0-9_]{1,40}$'),
  kind        text not null check (kind in ('industry', 'problem', 'robot_type', 'capability', 'measure')),
  name        text not null check (char_length(name) between 2 and 80),
  hint        text null,
  -- Fixed for each measure, so that two solutions can be compared.
  unit        text null,
  synonyms    text[] not null default '{}',
  sort_order  int not null,
  constraint uq_taxonomy_terms__kind_order unique (kind, sort_order),
  constraint ck_taxonomy_terms__unit check (kind = 'measure' or unit is null)
);
comment on table marketplace.taxonomy_terms is
  'Industries, problems, robot types, capability topics and measures. Written by RobotID, not by companies.';

insert into marketplace.taxonomy_terms (kind, sort_order, code, name, synonyms) values
  ('industry', 1, 'agriculture', 'Agriculture and forestry', '{farming,crops,livestock,horticulture}'),
  ('industry', 2, 'construction', 'Construction', '{building,civil engineering}'),
  ('industry', 3, 'education_research', 'Education and research', '{university,laboratory,teaching}'),
  ('industry', 4, 'energy_utilities', 'Energy and utilities', '{power,wind,solar,nuclear,water,grid}'),
  ('industry', 5, 'food_drink', 'Food and drink', '{food processing,catering}'),
  ('industry', 6, 'healthcare', 'Healthcare and care', '{hospital,care home,rehabilitation}'),
  ('industry', 7, 'hospitality_retail', 'Hospitality and retail', '{shop,hotel,restaurant}'),
  ('industry', 8, 'logistics', 'Logistics and warehousing', '{warehouse,fulfilment,distribution,intralogistics}'),
  ('industry', 9, 'manufacturing', 'Manufacturing', '{factory,industrial,production line}'),
  ('industry', 10, 'marine_offshore', 'Marine and offshore', '{shipping,ports,subsea,underwater}'),
  ('industry', 11, 'mining', 'Mining and quarrying', '{minerals,tunnel}'),
  ('industry', 12, 'public_services', 'Public services and emergency response', '{fire,rescue,council}'),
  ('industry', 13, 'transport', 'Transport and infrastructure', '{rail,roads,airports,bridges}'),
  ('problem', 1, 'assembly', 'Assembly', '{fastening,fitting,screwing}'),
  ('problem', 2, 'care_support', 'Care and rehabilitation support', '{assistive,mobility aid}'),
  ('problem', 3, 'cleaning', 'Cleaning and disinfection', '{floor cleaning,washing}'),
  ('problem', 4, 'crop_monitoring', 'Crop and livestock monitoring', '{agricultural crop monitoring,field scouting,precision farming}'),
  ('problem', 5, 'harvesting', 'Harvesting, planting and weeding', '{picking fruit,seeding}'),
  ('problem', 6, 'hazardous_work', 'Work in dangerous places', '{nuclear,confined space,high voltage}'),
  ('problem', 7, 'lab_automation', 'Laboratory work', '{pipetting,sample handling}'),
  ('problem', 8, 'last_mile_delivery', 'Delivery', '{last mile,parcel,meal delivery}'),
  ('problem', 9, 'machine_tending', 'Machine tending', '{cnc loading,press loading}'),
  ('problem', 10, 'manipulation', 'Handling varied objects', '{robotic manipulation,grasping,bin picking}'),
  ('problem', 11, 'material_transport', 'Moving goods inside a site', '{autonomous mobile robot,amr,agv,intralogistics}'),
  ('problem', 12, 'palletising', 'Palletising and packing', '{palletizing,depalletising,case packing}'),
  ('problem', 13, 'order_picking', 'Picking orders', '{piece picking,fulfilment}'),
  ('problem', 14, 'quality_inspection', 'Checking product quality', '{robotic quality inspection,ai-powered industrial inspection,machine vision,defect detection}'),
  ('problem', 15, 'site_inspection', 'Inspecting sites and equipment', '{autonomous warehouse inspection,asset inspection,stock counting,condition monitoring}'),
  ('problem', 16, 'surveying', 'Surveying and mapping', '{3d scanning,progress monitoring}'),
  ('problem', 17, 'underwater_inspection', 'Underwater inspection and work', '{hull inspection,subsea,rov,auv}'),
  ('problem', 18, 'welding_finishing', 'Welding, painting and finishing', '{grinding,sanding,coating}'),
  ('robot_type', 1, 'mobile_robot', 'Mobile robot on wheels or tracks', '{amr,agv,ugv,autonomous mobile robot}'),
  ('robot_type', 2, 'robot_arm', 'Robot arm', '{industrial robot,manipulator}'),
  ('robot_type', 3, 'collaborative_arm', 'Robot arm for shared workspaces', '{cobot,collaborative robot}'),
  ('robot_type', 4, 'mobile_manipulator', 'Mobile robot with an arm', '{mobile manipulation}'),
  ('robot_type', 5, 'legged_robot', 'Robot on four or more legs', '{quadruped,robot dog}'),
  ('robot_type', 6, 'humanoid_robot', 'Humanoid', '{biped}'),
  ('robot_type', 7, 'aerial_robot', 'Flying robot', '{drone,uav}'),
  ('robot_type', 8, 'underwater_robot', 'Underwater or surface vessel', '{rov,auv,usv}'),
  ('robot_type', 9, 'wearable_robot', 'Wearable robot', '{exoskeleton}'),
  ('robot_type', 10, 'gantry_robot', 'Gantry or fixed special machine', '{cartesian,delta}'),
  ('robot_type', 11, 'end_effector', 'Gripper, tool or component', '{end effector,sensor}'),
  ('robot_type', 12, 'robot_software', 'Software for robots', '{fleet management,simulation,perception}'),
  ('robot_type', 13, 'other_robot', 'Something else', '{}');

insert into marketplace.taxonomy_terms (kind, sort_order, code, name, hint) values
  ('capability', 1, 'autonomy', 'Autonomy', 'What it does alone, and when a person has to act or watch.'),
  ('capability', 2, 'navigation', 'Navigation', 'How it finds its way, and what it needs on site.'),
  ('capability', 3, 'sensors', 'Sensors', 'What it senses, and with what.'),
  ('capability', 4, 'actuators', 'Actuators and tools', 'Motors, drives, grippers and tools.'),
  ('capability', 5, 'ai', 'Use of AI', 'What AI decides, where it runs, and what happens when it is wrong.'),
  ('capability', 6, 'connectivity', 'Connectivity', 'Networks and protocols, and what works offline.'),
  ('capability', 7, 'environment', 'Operating environment', 'Indoors or outdoors, floors, light, weather, dust and water protection.'),
  ('capability', 8, 'hardware', 'Hardware architecture', 'Main components and computers.'),
  ('capability', 9, 'software', 'Software architecture', 'Operating system, frameworks and main parts.'),
  ('capability', 10, 'integration', 'Integration', 'What a customer has to connect, provide or change.');

insert into marketplace.taxonomy_terms (kind, sort_order, code, name, unit) values
  ('measure', 1, 'payload', 'Payload', 'kg'),
  ('measure', 2, 'mass', 'Weight without payload', 'kg'),
  ('measure', 3, 'reach', 'Reach', 'mm'),
  ('measure', 4, 'repeatability', 'Repeatability', 'mm'),
  ('measure', 5, 'max_speed', 'Highest speed', 'm/s'),
  ('measure', 6, 'runtime', 'Running time on one charge', 'h'),
  ('measure', 7, 'charging_time', 'Charging time', 'h'),
  ('measure', 8, 'axes', 'Axes', null),
  ('measure', 9, 'max_slope', 'Steepest slope', '°'),
  ('measure', 10, 'depth_rating', 'Greatest depth', 'm'),
  ('measure', 11, 'temperature_min', 'Lowest operating temperature', '°C'),
  ('measure', 12, 'temperature_max', 'Highest operating temperature', '°C');

-- ---------------------------------------------------------------------------
-- Solutions
-- ---------------------------------------------------------------------------
create table marketplace.solutions (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null references marketplace.companies(id) on delete cascade,
  name               text not null check (char_length(name) between 2 and 120),
  summary            text null check (char_length(summary) between 1 and 300),
  description        text null check (char_length(description) between 1 and 4000),
  -- Only when another company makes it.
  made_by            text null check (char_length(made_by) between 1 and 200),
  product_version    text null check (char_length(product_version) between 1 and 60),
  stage              marketplace.solution_stage null,
  website_url        text null check (website_url ~ '^https://' and char_length(website_url) <= 300),
  documentation_url  text null check (documentation_url ~ '^https://' and char_length(documentation_url) <= 300),
  video_url          text null check (video_url ~ '^https://' and char_length(video_url) <= 300),
  problem            text null check (char_length(problem) between 1 and 2000),
  current_process    text null check (char_length(current_process) between 1 and 2000),
  how_it_solves      text null check (char_length(how_it_solves) between 1 and 2000),
  applications       text null check (char_length(applications) between 1 and 1000),
  business_value     text null check (char_length(business_value) between 1 and 2000),
  limitations        text null check (char_length(limitations) between 1 and 2000),
  -- Counts saves of the text, so that two people editing at once cannot overwrite each other unseen.
  revision           int not null default 1 check (revision >= 1),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
comment on table marketplace.solutions is
  'Working drafts, as companies describe them. RobotID has not checked any of it. Never public.';
create index ix_solutions__company on marketplace.solutions (company_id);

create table marketplace.solution_terms (
  solution_id  uuid not null references marketplace.solutions(id) on delete cascade,
  term_code    text not null references marketplace.taxonomy_terms(code) on delete restrict,
  constraint pk_solution_terms primary key (solution_id, term_code)
);
create index ix_solution_terms__term on marketplace.solution_terms (term_code);

-- No row means that the company has not answered yet.
create table marketplace.solution_capabilities (
  solution_id  uuid not null references marketplace.solutions(id) on delete cascade,
  topic_code   text not null references marketplace.taxonomy_terms(code) on delete restrict,
  answer       marketplace.capability_answer not null,
  -- What it can do, or why the topic does not apply.
  detail       text null check (char_length(detail) between 1 and 1000),
  constraint pk_solution_capabilities primary key (solution_id, topic_code),
  constraint ck_solution_capabilities__detail check ((answer = 'not_disclosed') = (detail is null))
);
create index ix_solution_capabilities__topic on marketplace.solution_capabilities (topic_code);

create table marketplace.solution_specifications (
  solution_id   uuid not null references marketplace.solutions(id) on delete cascade,
  row_no        int not null check (row_no between 1 and 40),
  measure_code  text null references marketplace.taxonomy_terms(code) on delete restrict,
  -- Name and unit only for something the list of measures does not have.
  name          text null check (char_length(name) between 1 and 80),
  unit          text null check (char_length(unit) between 1 and 20),
  value         numeric not null check (abs(value) < 1000000000),
  conditions    text null check (char_length(conditions) between 1 and 200),
  basis         text not null check (basis in ('measured', 'target')),
  constraint pk_solution_specifications primary key (solution_id, row_no),
  constraint ck_solution_specifications__name check (
    (measure_code is null and name is not null) or (measure_code is not null and name is null and unit is null))
);
create index ix_solution_specifications__measure on marketplace.solution_specifications (measure_code);

-- The files are in the private bucket marketplace-media: company ID, then the hash of the content.
create table marketplace.solution_media (
  id            uuid primary key default gen_random_uuid(),
  solution_id   uuid not null references marketplace.solutions(id) on delete cascade,
  storage_path  text not null check (
    storage_path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{64}[.](png|webp|jpg)$'),
  alt_text      text not null check (char_length(alt_text) between 10 and 300),
  is_main       boolean not null default false,
  created_at    timestamptz not null default now(),
  constraint uq_solution_media__path unique (solution_id, storage_path)
);
create index ix_solution_media__path on marketplace.solution_media (storage_path);
create unique index uq_solution_media__main on marketplace.solution_media (solution_id) where is_main;

-- Default deny: no policy and no grant. Only the functions below reach these tables.
alter table marketplace.taxonomy_terms enable row level security;
alter table marketplace.solutions enable row level security;
alter table marketplace.solution_terms enable row level security;
alter table marketplace.solution_capabilities enable row level security;
alter table marketplace.solution_specifications enable row level security;
alter table marketplace.solution_media enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.taxonomy_terms force row level security;
    alter table marketplace.solutions force row level security;
    alter table marketplace.solution_terms force row level security;
    alter table marketplace.solution_capabilities force row level security;
    alter table marketplace.solution_specifications force row level security;
    alter table marketplace.solution_media force row level security;
  end if;
end
$$;
revoke all on table marketplace.taxonomy_terms, marketplace.solutions, marketplace.solution_terms,
  marketplace.solution_capabilities, marketplace.solution_specifications, marketplace.solution_media
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The log: which solution an event is about. No foreign key, like company_id: the log outlives it.
-- ---------------------------------------------------------------------------
alter table marketplace.audit_events add column solution_id uuid null;
alter table marketplace.audit_events drop constraint ck_audit_events__event;
alter table marketplace.audit_events add constraint ck_audit_events__event check (event in (
  'mode_changed',
  'founder_invited', 'founder_invite_withdrawn', 'founder_invite_declined',
  'company_created', 'company_updated', 'company_deleted', 'company_lost_owner',
  'member_invited', 'invite_withdrawn', 'invite_declined', 'member_joined',
  'role_changed', 'member_removed', 'member_left',
  'solution_created', 'solution_updated', 'solution_deleted',
  'solution_image_added', 'solution_image_removed'));

create or replace function marketplace.record_solution_event(
  p_event text, p_company_id uuid, p_solution_id uuid, p_part text default null)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into marketplace.audit_events (event, company_id, actor_id, solution_id, to_code)
  values (p_event, p_company_id,
          (select u.id from account.users u where u.id = util.actor_id()), p_solution_id, p_part);
$$;

-- ---------------------------------------------------------------------------
-- Checking what people type (see clean_line in 20270130000001_companies.sql)
-- ---------------------------------------------------------------------------
create or replace function marketplace.clean_text(p_value text, p_field text, p_max int)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := nullif(pg_catalog.btrim(pg_catalog.replace(coalesce(p_value, ''), E'\r\n', E'\n'), E' \t\n'), '');
begin
  if pg_catalog.char_length(v) > p_max or pg_catalog.translate(v, E'\n\t', '') ~ '[[:cntrl:]]' then
    raise exception 'invalid_%: too long, or not plain text', p_field using errcode = '22023';
  end if;
  return v;
end;
$$;

-- https only, a host with a dot, and no sign-in name or quote marks in the address.
create or replace function marketplace.clean_url(p_value text, p_field text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := marketplace.clean_line(p_value, p_field, 300);
begin
  if v !~ '^https://[^[:space:]/?#@<>"]+[.][^[:space:]/?#@<>".]+([/?#][^[:space:]<>"]*)?$' then
    raise exception 'invalid_%: enter an address that starts with https://', p_field using errcode = '22023';
  end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rights. The company decides them (util.has_company_role); a solution that does not exist and one of
-- another company give the same answer.
-- ---------------------------------------------------------------------------
create or replace function marketplace.solution_company(p_solution_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.company_id from marketplace.solutions s where s.id = p_solution_id;
$$;

create or replace function marketplace.lock_solution(p_solution_id uuid, p_min marketplace.company_role)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.solution_company(p_solution_id);
begin
  perform marketplace.lock_company(v_company, p_min, false);
  -- Somebody may have deleted it while we waited.
  if marketplace.solution_company(p_solution_id) is null then
    raise exception 'not_authorised: you cannot do this for that company' using errcode = '42501';
  end if;
  return v_company;
end;
$$;

create or replace function marketplace.touch_solution(p_solution_id uuid, p_revision int)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_revision int;
begin
  update marketplace.solutions s
     set revision = s.revision + 1, updated_at = pg_catalog.now()
   where s.id = p_solution_id and s.revision = p_revision
  returning s.revision into v_revision;
  if not found then
    raise exception 'stale: somebody else has changed this since you opened it' using errcode = 'P0001';
  end if;
  return v_revision;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reading. solution_document is the one description of a listing: format 1. The next step locks a
-- copy of it when a listing is submitted, so a change to its shape needs a new format number.
-- ---------------------------------------------------------------------------
create or replace function marketplace.solution_document(p_solution_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'format', 1,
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
        from marketplace.solution_media m where m.solution_id = s.id), '[]'::jsonb))
    from marketplace.solutions s
   where s.id = p_solution_id;
$$;

-- What a listing still needs before it can be submitted.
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
        select 1 from marketplace.solution_media m where m.solution_id = s.id))
    ) as g(n, code, missing)
   where s.id = p_solution_id and g.missing;
$$;

create or replace function public.company_solutions(p_company_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_company_role(p_company_id, 'contributor', false);
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'id', s.id, 'name', s.name, 'stage', s.stage, 'updated_at', s.updated_at,
             'gaps', pg_catalog.cardinality(marketplace.solution_gaps(s.id)))
           order by pg_catalog.lower(s.name), s.id)
      from marketplace.solutions s where s.company_id = p_company_id), '[]'::jsonb);
end;
$$;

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
    'document', marketplace.solution_document(p_solution_id),
    'gaps', pg_catalog.to_jsonb(marketplace.solution_gaps(p_solution_id)),
    'options', (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', t.code, 'kind', t.kind, 'name', t.name, 'hint', t.hint, 'unit', t.unit)
             order by t.kind, t.sort_order)
        from marketplace.taxonomy_terms t));
end;
$$;

-- ---------------------------------------------------------------------------
-- Writing
-- ---------------------------------------------------------------------------
create or replace function public.create_solution(p_company_id uuid, p_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_id   uuid;
begin
  perform marketplace.lock_company(p_company_id, 'contributor', false);
  v_name := marketplace.clean_name(p_name);
  if (select count(*) from marketplace.solutions s where s.company_id = p_company_id) >= 50 then
    raise exception 'too_many_solutions: a company can have fifty' using errcode = 'P0001';
  end if;
  insert into marketplace.solutions (company_id, name) values (p_company_id, v_name) returning id into v_id;
  perform marketplace.record_solution_event('solution_created', p_company_id, v_id);
  return v_id;
end;
$$;

-- p_fields: the text fields by their column names, and stage; an empty text clears a field.
-- p_terms: codes of industries, problems and robot types.
create or replace function public.update_solution(
  p_solution_id uuid, p_revision int, p_fields jsonb, p_terms text[])
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company  uuid := marketplace.lock_solution(p_solution_id, 'contributor');
  v          marketplace.solutions%rowtype;
  v_stage    text := nullif(p_fields ->> 'stage', '');
  v_terms    text[];
  v_revision int;
begin
  if pg_catalog.jsonb_typeof(p_fields) is distinct from 'object' then
    raise exception 'invalid_fields: expected an object' using errcode = '22023';
  end if;
  v.name := marketplace.clean_name(p_fields ->> 'name');
  v.summary := marketplace.clean_line(p_fields ->> 'summary', 'summary', 300);
  v.description := marketplace.clean_text(p_fields ->> 'description', 'description', 4000);
  v.made_by := marketplace.clean_line(p_fields ->> 'made_by', 'made_by', 200);
  v.product_version := marketplace.clean_line(p_fields ->> 'product_version', 'product_version', 60);
  v.website_url := marketplace.clean_url(p_fields ->> 'website_url', 'website_url');
  v.documentation_url := marketplace.clean_url(p_fields ->> 'documentation_url', 'documentation_url');
  v.video_url := marketplace.clean_url(p_fields ->> 'video_url', 'video_url');
  v.problem := marketplace.clean_text(p_fields ->> 'problem', 'problem', 2000);
  v.current_process := marketplace.clean_text(p_fields ->> 'current_process', 'current_process', 2000);
  v.how_it_solves := marketplace.clean_text(p_fields ->> 'how_it_solves', 'how_it_solves', 2000);
  v.applications := marketplace.clean_text(p_fields ->> 'applications', 'applications', 1000);
  v.business_value := marketplace.clean_text(p_fields ->> 'business_value', 'business_value', 2000);
  v.limitations := marketplace.clean_text(p_fields ->> 'limitations', 'limitations', 2000);
  if v_stage is not null
     and v_stage <> all (pg_catalog.enum_range(null::marketplace.solution_stage)::text[]) then
    raise exception 'invalid_stage: choose a stage from the list' using errcode = '22023';
  end if;
  select coalesce(pg_catalog.array_agg(distinct x.code), '{}'::text[]) into v_terms
    from pg_catalog.unnest(p_terms) as x(code);
  if pg_catalog.cardinality(v_terms) > 25
     or (select count(*) from marketplace.taxonomy_terms t
          where t.code = any (v_terms) and t.kind in ('industry', 'problem', 'robot_type'))
        <> pg_catalog.cardinality(v_terms) then
    raise exception 'invalid_terms: choose from the lists' using errcode = '22023';
  end if;

  v_revision := marketplace.touch_solution(p_solution_id, p_revision);
  update marketplace.solutions s
     set name = v.name, summary = v.summary, description = v.description, made_by = v.made_by,
         product_version = v.product_version, stage = v_stage::marketplace.solution_stage,
         website_url = v.website_url, documentation_url = v.documentation_url, video_url = v.video_url,
         problem = v.problem, current_process = v.current_process, how_it_solves = v.how_it_solves,
         applications = v.applications, business_value = v.business_value, limitations = v.limitations
   where s.id = p_solution_id;
  delete from marketplace.solution_terms x where x.solution_id = p_solution_id;
  insert into marketplace.solution_terms (solution_id, term_code)
  select p_solution_id, x.code from pg_catalog.unnest(v_terms) as x(code);
  perform marketplace.record_solution_event('solution_updated', v_company, p_solution_id, 'details');
  return v_revision;
end;
$$;

-- p_answers: {"<topic>": {"answer": "...", "detail": "..."}}. A topic left out has no answer yet.
create or replace function public.update_solution_capabilities(
  p_solution_id uuid, p_revision int, p_answers jsonb)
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
  r          record;
begin
  if pg_catalog.jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'invalid_answers: expected an object' using errcode = '22023';
  end if;
  v_revision := marketplace.touch_solution(p_solution_id, p_revision);
  delete from marketplace.solution_capabilities c where c.solution_id = p_solution_id;
  for r in select e.key, e.value from pg_catalog.jsonb_each(p_answers) e loop
    v_answer := r.value ->> 'answer';
    if not exists (select 1 from marketplace.taxonomy_terms t where t.code = r.key and t.kind = 'capability')
       or v_answer is null or v_answer not in ('stated', 'not_disclosed', 'not_applicable') then
      raise exception 'invalid_answers: unknown topic or answer' using errcode = '22023';
    end if;
    v_detail := case when v_answer <> 'not_disclosed'
                     then marketplace.clean_text(r.value ->> 'detail', 'detail', 1000) end;
    if v_detail is null and v_answer <> 'not_disclosed' then
      raise exception 'detail_required: say what it can do, or why the topic does not apply' using errcode = '22023';
    end if;
    insert into marketplace.solution_capabilities (solution_id, topic_code, answer, detail)
    values (p_solution_id, r.key, v_answer::marketplace.capability_answer, v_detail);
  end loop;
  perform marketplace.record_solution_event('solution_updated', v_company, p_solution_id, 'capabilities');
  return v_revision;
end;
$$;

-- p_rows: [{"measure" or "name" and "unit", "value": "12.5", "conditions", "basis": measured | target}]
create or replace function public.update_solution_specifications(
  p_solution_id uuid, p_revision int, p_rows jsonb)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company  uuid := marketplace.lock_solution(p_solution_id, 'contributor');
  v_revision int;
  v_measure  text;
  v_name     text;
  v_value    text;
  v_basis    text;
  r          record;
begin
  if pg_catalog.jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'invalid_specifications: expected a list' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_rows) > 40 then
    raise exception 'too_many_specifications: forty at most' using errcode = 'P0001';
  end if;
  v_revision := marketplace.touch_solution(p_solution_id, p_revision);
  delete from marketplace.solution_specifications p where p.solution_id = p_solution_id;
  for r in select e.item, e.n from pg_catalog.jsonb_array_elements(p_rows) with ordinality as e(item, n) loop
    v_measure := nullif(r.item ->> 'measure', '');
    v_name := case when v_measure is null then marketplace.clean_line(r.item ->> 'name', 'specification_name', 80) end;
    v_value := pg_catalog.btrim(coalesce(r.item ->> 'value', ''));
    v_basis := coalesce(r.item ->> 'basis', '');
    if v_basis not in ('measured', 'target')
       or v_value !~ '^-?[0-9]{1,9}([.][0-9]{1,6})?$'
       or (v_measure is null and v_name is null)
       or (v_measure is not null and not exists (
             select 1 from marketplace.taxonomy_terms t where t.code = v_measure and t.kind = 'measure')) then
      raise exception 'invalid_specifications: each one needs a measure or name, a number, and how it is known'
        using errcode = '22023';
    end if;
    insert into marketplace.solution_specifications
      (solution_id, row_no, measure_code, name, unit, value, conditions, basis)
    values (p_solution_id, r.n::int, v_measure, v_name,
            case when v_measure is null then marketplace.clean_line(r.item ->> 'unit', 'unit', 20) end,
            v_value::numeric, marketplace.clean_line(r.item ->> 'conditions', 'conditions', 200), v_basis);
  end loop;
  perform marketplace.record_solution_event('solution_updated', v_company, p_solution_id, 'specifications');
  return v_revision;
end;
$$;

-- Returns the files that nothing uses any more, for the caller to delete from the store.
create or replace function public.delete_solution(p_solution_id uuid, p_name text)
returns text[]
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.lock_solution(p_solution_id, 'admin');
  v_paths   text[];
begin
  if not exists (select 1 from marketplace.solutions s
                  where s.id = p_solution_id and s.name = pg_catalog.btrim(coalesce(p_name, ''))) then
    raise exception 'name_mismatch: type the name exactly' using errcode = '22023';
  end if;
  select coalesce(pg_catalog.array_agg(m.storage_path), '{}'::text[]) into v_paths
    from marketplace.solution_media m
   where m.solution_id = p_solution_id
     and not exists (select 1 from marketplace.solution_media o
                      where o.storage_path = m.storage_path and o.solution_id <> p_solution_id);
  delete from marketplace.solutions s where s.id = p_solution_id;
  perform marketplace.record_solution_event('solution_deleted', v_company, p_solution_id);
  return v_paths;
end;
$$;

-- ---------------------------------------------------------------------------
-- Images. The website removes hidden data such as positions from a file before it stores it.
-- ---------------------------------------------------------------------------
-- The first part of a path is the company it belongs to.
create or replace function util.can_use_company_media(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{64}[.](png|webp|jpg)$'
              then util.has_company_role(pg_catalog.left(p_path, 36)::uuid, 'contributor')
              else false end;
$$;

create or replace function util.company_media_in_use(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from marketplace.solution_media m where m.storage_path = p_path);
$$;

-- storage.objects does not exist where only the database runs, so it is named in dynamic SQL.
-- Fifty solutions with ten images each is the most a company can use; the rest is room for swaps.
create or replace function util.can_add_company_media(p_path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_count bigint := 0;
begin
  if not util.can_use_company_media(p_path) then
    return false;
  end if;
  if pg_catalog.to_regclass('storage.objects') is not null then
    execute 'select count(*) from storage.objects o where o.bucket_id = $1 and pg_catalog.left(o.name, 37) = $2'
      into v_count using 'marketplace-media', pg_catalog.left(p_path, 37);
  end if;
  return v_count < 600;
end;
$$;

do $$
begin
  if pg_catalog.to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('marketplace-media', 'marketplace-media', false, 5242880, array['image/png', 'image/webp', 'image/jpeg'])
    on conflict (id) do update
      set public = excluded.public,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;
    execute 'drop policy if exists marketplace_media_read on storage.objects';
    execute 'drop policy if exists marketplace_media_upload on storage.objects';
    execute 'drop policy if exists marketplace_media_delete on storage.objects';
    -- Members of the company. Admins reach only files that no solution uses, to delete them.
    execute $p$create policy marketplace_media_read on storage.objects for select to authenticated
      using (bucket_id = 'marketplace-media' and (util.can_use_company_media(name)
             or ((select util.has_staff_role('admin')) and not util.company_media_in_use(name))))$p$;
    execute $p$create policy marketplace_media_upload on storage.objects for insert to authenticated
      with check (bucket_id = 'marketplace-media' and util.can_add_company_media(name))$p$;
    -- Nobody replaces a file: its name is the hash of its content.
    execute $p$create policy marketplace_media_delete on storage.objects for delete to authenticated
      using (bucket_id = 'marketplace-media' and not util.company_media_in_use(name)
             and (util.can_use_company_media(name) or (select util.has_staff_role('admin'))))$p$;
  end if;
end
$$;

create or replace function public.add_solution_image(
  p_solution_id uuid, p_path text, p_alt_text text, p_rights_confirmed boolean)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.lock_solution(p_solution_id, 'contributor');
  v_alt     text := marketplace.clean_line(p_alt_text, 'alt_text', 300);
  v_stored  boolean := true;
  v_id      uuid;
begin
  if p_path is null or p_path !~ '^[0-9a-f-]{36}/[0-9a-f]{64}[.](png|webp|jpg)$'
     or pg_catalog.left(p_path, 36) <> v_company::text then
    raise exception 'invalid_path: not a file of this company' using errcode = '22023';
  end if;
  if v_alt is null or pg_catalog.char_length(v_alt) < 10 then
    raise exception 'invalid_alt_text: describe the image in 10 to 300 characters' using errcode = '22023';
  end if;
  if p_rights_confirmed is distinct from true then
    raise exception 'rights_required: confirm that you may publish the image' using errcode = '22023';
  end if;
  if pg_catalog.to_regclass('storage.objects') is not null then
    execute 'select exists (select 1 from storage.objects o where o.bucket_id = $1 and o.name = $2)'
      into v_stored using 'marketplace-media', p_path;
  end if;
  if not v_stored then
    raise exception 'image_not_stored: the file is not there' using errcode = 'P0002';
  end if;
  if exists (select 1 from marketplace.solution_media m
              where m.solution_id = p_solution_id and m.storage_path = p_path) then
    raise exception 'image_exists: the solution already has this image' using errcode = 'P0001';
  end if;
  if (select count(*) from marketplace.solution_media m where m.solution_id = p_solution_id) >= 10 then
    raise exception 'too_many_images: ten at most' using errcode = 'P0001';
  end if;
  insert into marketplace.solution_media (solution_id, storage_path, alt_text, is_main)
  values (p_solution_id, p_path, v_alt,
          not exists (select 1 from marketplace.solution_media m where m.solution_id = p_solution_id and m.is_main))
  returning id into v_id;
  update marketplace.solutions s set updated_at = pg_catalog.now() where s.id = p_solution_id;
  perform marketplace.record_solution_event('solution_image_added', v_company, p_solution_id);
  return v_id;
end;
$$;

create or replace function public.set_main_solution_image(p_image_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_solution uuid;
  v_company  uuid;
begin
  select m.solution_id into v_solution from marketplace.solution_media m where m.id = p_image_id;
  v_company := marketplace.lock_solution(v_solution, 'contributor');
  if not exists (select 1 from marketplace.solution_media m where m.id = p_image_id) then
    raise exception 'image_not_found: that image is gone' using errcode = 'P0002';
  end if;
  -- One statement after the other: the unique index allows one main image at a time.
  update marketplace.solution_media m set is_main = false where m.solution_id = v_solution and m.is_main;
  update marketplace.solution_media m set is_main = true where m.id = p_image_id;
  perform marketplace.record_solution_event('solution_updated', v_company, v_solution, 'main_image');
  return true;
end;
$$;

-- Returns the file's path when nothing uses it any more, for the caller to delete it from the store.
create or replace function public.remove_solution_image(p_image_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_solution uuid;
  v_company  uuid;
  v_path     text;
  v_main     boolean;
begin
  select m.solution_id into v_solution from marketplace.solution_media m where m.id = p_image_id;
  v_company := marketplace.lock_solution(v_solution, 'contributor');
  delete from marketplace.solution_media m where m.id = p_image_id
  returning m.storage_path, m.is_main into v_path, v_main;
  if not found then
    raise exception 'image_not_found: that image is gone' using errcode = 'P0002';
  end if;
  if v_main then
    update marketplace.solution_media m set is_main = true
     where m.id = (select o.id from marketplace.solution_media o
                    where o.solution_id = v_solution order by o.created_at, o.id limit 1);
  end if;
  update marketplace.solutions s set updated_at = pg_catalog.now() where s.id = v_solution;
  perform marketplace.record_solution_event('solution_image_removed', v_company, v_solution);
  return case when util.company_media_in_use(v_path) then null else v_path end;
end;
$$;

-- Files left behind when a company is deleted or its last member's account is erased. The database
-- cannot delete them from the store and no program holds a key that can, so an admin does it in the
-- Studio. A day's grace, because a file is stored before it is added to a solution. Works in every mode.
create or replace function public.admin_unused_media()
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
                  and not util.company_media_in_use(o.name)
                order by o.created_at limit 100) x'
      into v_paths using 'marketplace-media';
  end if;
  return v_paths;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  marketplace.record_solution_event(text, uuid, uuid, text),
  marketplace.clean_text(text, text, int), marketplace.clean_url(text, text),
  marketplace.solution_company(uuid), marketplace.lock_solution(uuid, marketplace.company_role),
  marketplace.touch_solution(uuid, int), marketplace.solution_document(uuid), marketplace.solution_gaps(uuid),
  util.can_use_company_media(text), util.company_media_in_use(text), util.can_add_company_media(text),
  public.company_solutions(uuid), public.solution_workspace(uuid), public.create_solution(uuid, text),
  public.update_solution(uuid, int, jsonb, text[]), public.update_solution_capabilities(uuid, int, jsonb),
  public.update_solution_specifications(uuid, int, jsonb), public.delete_solution(uuid, text),
  public.add_solution_image(uuid, text, text, boolean), public.set_main_solution_image(uuid),
  public.remove_solution_image(uuid), public.admin_unused_media()
  from public, anon, authenticated;
-- Called by the store's row-level security as the signed-in user.
grant execute on function
  util.can_use_company_media(text), util.company_media_in_use(text), util.can_add_company_media(text)
  to authenticated;
grant execute on function
  public.company_solutions(uuid), public.solution_workspace(uuid), public.create_solution(uuid, text),
  public.update_solution(uuid, int, jsonb, text[]), public.update_solution_capabilities(uuid, int, jsonb),
  public.update_solution_specifications(uuid, int, jsonb), public.delete_solution(uuid, text),
  public.add_solution_image(uuid, text, text, boolean), public.set_main_solution_image(uuid),
  public.remove_solution_image(uuid), public.admin_unused_media()
  to authenticated;
