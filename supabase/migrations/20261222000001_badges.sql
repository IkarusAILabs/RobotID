-- RobotID Phase 4, increment 5: core badges and the Academy framework (ACA-06, ACA-12; DL34;
-- CPF; ADR-010).
--
-- * The eight core badges certify confirmed competence, never activity. A badge is awarded only
--   when every competency it names has a confirmed level at or above its minimum, and the award
--   records the confirmed evidence rows it rests on. Nothing is awarded for reading, streaks or
--   practice (CPF rules 3 and 7). A badge is never revoked or downgraded.
-- * Awarding runs inside the score-attempt Edge Function, as scoring_service, after levels are
--   applied: learning.award_badges is the only write path. Clients cannot insert, update or read
--   other readers' rows.
-- * A core badge may unlock a learning lens (user_unlocks). Special achievements are a separate
--   category: they unlock no lens and have no rank effect (I12), and they are not awarded until
--   the DREAMS & NIGHTMARES challenge engine exists, so this increment stores their catalogue in
--   @platform/content-schema only.
-- * Criteria are placeholders pending calibration by the learning-design lead: every badge needs
--   Apply (level 2) in the competencies named in database_design.md §15. Thresholds live in
--   content.badges / content.badge_competencies and the badge rule version, so calibration is a
--   data change.
-- Deviations: no OB 3.0 columns yet (nothing is issued; DL36); one award per badge rather than one
-- per stage, because a badge's stage comes from its criteria; no Studio badge editing in this
-- increment.

-- ---------------------------------------------------------------------------
-- Lookups (§7.10)
-- ---------------------------------------------------------------------------
create table content.achievement_types (
  code                     text primary key check (code ~ '^[a-z][a-z_]{2,40}$'),
  name                     text not null,
  unlocks_lenses_allowed   boolean not null,
  counts_toward_rank       boolean not null
);
alter table content.achievement_types enable row level security;
alter table content.achievement_types force row level security;
-- Neither category counts towards a rank: ranks are gated by competency levels, not badges (CPF).
insert into content.achievement_types (code, name, unlocks_lenses_allowed, counts_toward_rank) values
  ('core_badge',          'Core badge',          true,  false),
  ('special_achievement', 'Special achievement', false, false);

create table content.learning_lenses (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (code ~ '^[a-z][a-z_]{2,40}$'),
  name           text not null unique,
  display_order  smallint not null unique
);
alter table content.learning_lenses enable row level security;
alter table content.learning_lenses force row level security;
insert into content.learning_lenses (code, name, display_order) values
  ('evidence',   'Evidence lens',   1),
  ('sensor',     'Sensor lens',     2),
  ('autonomy',   'Autonomy lens',   3),
  ('governance', 'Governance lens', 4),
  ('dual_use',   'Dual-use lens',   5),
  ('futures',    'Futures lens',    6),
  ('safety',     'Safety lens',     7);

insert into content.scoring_rule_versions (rule_family, version, package_version, rules_json) values
  ('badge', 'badge-confirmed-evidence-v1', '0.2.0',
   '{"award_source": "confirmed_competency_levels", "min_confirmed_evidence_per_competency": 1,
     "revocable": false, "calibration": "pending"}'::jsonb);

-- ---------------------------------------------------------------------------
-- content.badges, content.badge_competencies (§7.10; eight rows, §15)
-- ---------------------------------------------------------------------------
create table content.badges (
  id                      uuid primary key default gen_random_uuid(),
  code                    text not null unique check (code ~ '^[a-z][a-z_]{2,40}$'),
  name                    text not null unique,
  -- The client's original name, kept so a rename is visible rather than silent (DL34).
  client_original_name    text not null,
  achievement_type_code   text not null default 'core_badge'
                            references content.achievement_types(code)
                            check (achievement_type_code = 'core_badge'),
  criteria_json           jsonb not null check (pg_catalog.jsonb_typeof(criteria_json) = 'object'),
  criteria_narrative      text not null check (pg_catalog.char_length(pg_catalog.btrim(criteria_narrative)) between 3 and 500),
  required_evidence_json  jsonb not null check (pg_catalog.jsonb_typeof(required_evidence_json) = 'object'),
  unlocks_lens_id         uuid null references content.learning_lenses(id),
  rule_version_id         uuid not null references content.scoring_rule_versions(id),
  display_order           smallint not null unique,
  created_at              timestamptz not null default now()
);
alter table content.badges enable row level security;
alter table content.badges force row level security;

create table content.badge_competencies (
  badge_id        uuid not null references content.badges(id) on delete cascade,
  competency_code text not null references content.competencies(code),
  min_level_no    smallint not null check (min_level_no between 1 and 4),
  primary key (badge_id, competency_code)
);
alter table content.badge_competencies enable row level security;
alter table content.badge_competencies force row level security;

with rule as (select id from content.scoring_rule_versions where version = 'badge-confirmed-evidence-v1')
insert into content.badges
  (code, name, client_original_name, criteria_json, criteria_narrative, required_evidence_json,
   unlocks_lens_id, rule_version_id, display_order)
select b.code, b.name, b.name,
       pg_catalog.jsonb_build_object(
         'competencies', b.competencies,
         'min_confirmed_evidence_per_competency', 1,
         'calibration', 'pending'),
       b.narrative,
       '{"source": "confirmed_competency_evidence", "held_out_or_reviewed": true}'::jsonb,
       (select l.id from content.learning_lenses l where l.code = b.lens_code),
       rule.id, b.display_order
  from rule,
       (values
         ('evidence_claims', 'Evidence & Claims', 'evidence', 1,
          'Apply level in evidence assessment, confirmed by a re-check.',
          '{"evidence_assessment": 2}'::jsonb),
         ('sensing_perception', 'Sensing & Perception', 'sensor', 2,
          'Apply level in scientific understanding, confirmed by a re-check.',
          '{"scientific_understanding": 2}'::jsonb),
         ('autonomy_human_control', 'Autonomy & Human Control', 'autonomy', 3,
          'Apply level in evidence assessment and scientific understanding, confirmed by re-checks.',
          '{"evidence_assessment": 2, "scientific_understanding": 2}'::jsonb),
         ('human_oversight', 'Human Oversight', null, 4,
          'Apply level in safety awareness and responsible decision-making, confirmed by re-checks.',
          '{"safety_awareness": 2, "responsible_decision_making": 2}'::jsonb),
         ('responsible_innovation', 'Responsible Innovation', 'governance', 5,
          'Apply level in responsible decision-making, confirmed by a re-check.',
          '{"responsible_decision_making": 2}'::jsonb),
         ('dual_use_awareness', 'Dual-Use Awareness', 'dual_use', 6,
          'Apply level in critical thinking and responsible decision-making, confirmed by re-checks.',
          '{"critical_thinking": 2, "responsible_decision_making": 2}'::jsonb),
         ('futures_thinking', 'Futures Thinking', 'futures', 7,
          'Apply level in critical thinking, confirmed by a re-check.',
          '{"critical_thinking": 2}'::jsonb),
         ('safety_resilience', 'Safety & Resilience', 'safety', 8,
          'Apply level in safety awareness, confirmed by a re-check.',
          '{"safety_awareness": 2}'::jsonb)
       ) as b(code, name, lens_code, display_order, narrative, competencies);

insert into content.badge_competencies (badge_id, competency_code, min_level_no)
select b.id, x.key, (x.value #>> '{}')::smallint
  from content.badges b
  cross join lateral pg_catalog.jsonb_each(b.criteria_json -> 'competencies') x;

-- ---------------------------------------------------------------------------
-- learning.user_badges, learning.user_unlocks (§7.11)
-- ---------------------------------------------------------------------------
create table learning.user_badges (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references account.users(id) on delete cascade,
  badge_id             uuid not null references content.badges(id),
  -- The stage the badge was earned at ("Sensing & Perception · Apply").
  competency_level_no  smallint not null check (competency_level_no between 1 and 4),
  evidence_ids         uuid[] not null check (pg_catalog.cardinality(evidence_ids) >= 1),
  rule_version_id      uuid not null references content.scoring_rule_versions(id),
  awarded_at           timestamptz not null default now(),
  constraint uq_user_badges__user_badge unique (user_id, badge_id)
);
alter table learning.user_badges enable row level security;
alter table learning.user_badges force row level security;
-- Awards persist (CPF rule 7). DELETE stays possible for the erasure cascade.
create trigger tg_user_badges__append_only
  before update on learning.user_badges
  for each row execute function util.append_only();

-- The award rests on evidence: every id must be the same reader's confirmed evidence.
create or replace function learning.user_badges_check_evidence()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_bad  integer;
  v_distinct integer;
begin
  select pg_catalog.count(*) into v_bad
    from pg_catalog.unnest(new.evidence_ids) as x(id)
   where not exists (select 1 from learning.competency_evidence e
                      where e.id = x.id and e.user_id = new.user_id and e.status = 'confirmed');
  if v_bad > 0 then
    raise exception 'invalid_award: every evidence id must be confirmed evidence for the same reader'
      using errcode = '23514';
  end if;
  select pg_catalog.count(distinct x.id) into v_distinct
    from pg_catalog.unnest(new.evidence_ids) as x(id);
  if v_distinct <> pg_catalog.cardinality(new.evidence_ids) then
    raise exception 'invalid_award: evidence ids must be distinct' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger tg_user_badges__evidence
  before insert or update on learning.user_badges
  for each row execute function learning.user_badges_check_evidence();

create table learning.user_unlocks (
  user_id                    uuid not null references account.users(id) on delete cascade,
  learning_lens_id           uuid not null references content.learning_lenses(id),
  unlocked_by_badge_award_id uuid not null references learning.user_badges(id) on delete cascade,
  unlocked_at                timestamptz not null default now(),
  primary key (user_id, learning_lens_id)
);
alter table learning.user_unlocks enable row level security;
alter table learning.user_unlocks force row level security;
-- The FK means an unlock always comes from a core badge, never from a special achievement (I12).
create trigger tg_user_unlocks__append_only
  before update on learning.user_unlocks
  for each row execute function util.append_only();

create policy user_badges_select_own on learning.user_badges
  for select to authenticated using (user_id = (select auth.uid()));
create policy user_unlocks_select_own on learning.user_unlocks
  for select to authenticated using (user_id = (select auth.uid()));
grant select on learning.user_badges, learning.user_unlocks to authenticated;

-- ---------------------------------------------------------------------------
-- Awarding (scoring_service only)
-- ---------------------------------------------------------------------------
-- Awards every core badge whose competencies all have a confirmed level at or above the minimum,
-- and the lens the badge unlocks. p_user_id's levels are written by learning.apply_progression in
-- the same transaction. Re-running is a no-op; returns the new awards.
create or replace function learning.award_badges(p_user_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_badge  record;
  v_ev     uuid[];
  v_award  uuid;
  v_rule   uuid;
  v_out    jsonb := '[]'::jsonb;
begin
  if not exists (select 1 from account.users u where u.id = p_user_id) then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  select r.id into v_rule
    from content.scoring_rule_versions r
   where r.rule_family = 'badge' and r.retired_at is null
   order by r.effective_from desc, r.created_at desc
   limit 1;
  if v_rule is null then
    raise exception 'badge_rule_missing: no badge rule version is active' using errcode = 'P0002';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('badges:' || p_user_id::text, 0));

  for v_badge in
    select b.id, b.code, b.name, b.unlocks_lens_id, l.name as lens_name,
           (select pg_catalog.max(bc.min_level_no) from content.badge_competencies bc
             where bc.badge_id = b.id) as stage
      from content.badges b
      left join content.learning_lenses l on l.id = b.unlocks_lens_id
     where not exists (select 1 from learning.user_badges ub
                        where ub.user_id = p_user_id and ub.badge_id = b.id)
     order by b.display_order
  loop
    if not exists (select 1 from content.badge_competencies bc where bc.badge_id = v_badge.id) then
      continue;
    end if;
    if exists (
      select 1
        from content.badge_competencies bc
        left join learning.user_progress p
          on p.user_id = p_user_id and p.competency_code = bc.competency_code
       where bc.badge_id = v_badge.id
         and coalesce(p.confirmed_level_no, 0) < bc.min_level_no
    ) then
      continue;
    end if;

    select pg_catalog.array_agg(distinct e.id) into v_ev
      from content.badge_competencies bc
      join learning.competency_evidence e on e.competency_code = bc.competency_code
     where bc.badge_id = v_badge.id
       and e.user_id = p_user_id and e.status = 'confirmed'
       and e.level_no >= bc.min_level_no;
    if coalesce(pg_catalog.cardinality(v_ev), 0) = 0 then
      continue;
    end if;

    insert into learning.user_badges
      (user_id, badge_id, competency_level_no, evidence_ids, rule_version_id)
    values (p_user_id, v_badge.id, v_badge.stage, v_ev, v_rule)
    returning id into v_award;

    if v_badge.unlocks_lens_id is not null then
      insert into learning.user_unlocks (user_id, learning_lens_id, unlocked_by_badge_award_id)
      values (p_user_id, v_badge.unlocks_lens_id, v_award)
      on conflict (user_id, learning_lens_id) do nothing;
    end if;

    v_out := v_out || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'code', v_badge.code, 'name', v_badge.name, 'level_no', v_badge.stage, 'lens', v_badge.lens_name));
  end loop;

  return v_out;
end;
$$;

-- One-time backfill for readers who already hold confirmed levels when this ships.
select learning.award_badges(u.id)
  from account.users u
 where exists (select 1 from learning.user_progress p
                where p.user_id = u.id and p.confirmed_level_no >= 2);

-- ---------------------------------------------------------------------------
-- Reader functions: the Academy catalogue and the reader's own awards
-- ---------------------------------------------------------------------------
-- The competency framework, ranks and the eight core badges. No reader data; safe for visitors.
create or replace function learning.academy_catalogue()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return pg_catalog.jsonb_build_object(
    'competencies', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', c.code, 'name', c.name, 'short_code', c.short_code,
               'weight_percent', c.weight_percent, 'display_order', c.display_order)
             order by c.display_order)
        from content.competencies c), '[]'::jsonb),
    'levels', pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('level_no', 1, 'name', 'Recognise'),
      pg_catalog.jsonb_build_object('level_no', 2, 'name', 'Apply'),
      pg_catalog.jsonb_build_object('level_no', 3, 'name', 'Decide'),
      pg_catalog.jsonb_build_object('level_no', 4, 'name', 'Contribute')),
    'ranks', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', l.code, 'level_no', l.level_no, 'name', l.name)
             order by l.level_no)
        from content.progression_levels l), '[]'::jsonb),
    'lenses', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', l.code, 'name', l.name) order by l.display_order)
        from content.learning_lenses l), '[]'::jsonb),
    'badges', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', b.code, 'name', b.name,
               'level_no', (select pg_catalog.max(bc.min_level_no)
                              from content.badge_competencies bc where bc.badge_id = b.id),
               'criteria_narrative', b.criteria_narrative,
               'lens', case when l.id is null then null
                            else pg_catalog.jsonb_build_object('code', l.code, 'name', l.name) end,
               'competencies', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'code', bc.competency_code, 'name', c.name, 'min_level_no', bc.min_level_no)
                        order by c.display_order)
                   from content.badge_competencies bc
                   join content.competencies c on c.code = bc.competency_code
                  where bc.badge_id = b.id), '[]'::jsonb))
             order by b.display_order)
        from content.badges b
        left join content.learning_lenses l on l.id = b.unlocks_lens_id), '[]'::jsonb));
end;
$$;

-- The reader's own badges, unlocked lenses and progress towards each badge. Private.
create or replace function learning.my_achievements()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := learning.assert_learner();
begin
  return pg_catalog.jsonb_build_object(
    'badges', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', b.code, 'name', b.name,
               'level_no', (select pg_catalog.max(bc.min_level_no)
                              from content.badge_competencies bc where bc.badge_id = b.id),
               'met', ub.id is not null,
               'earned_at', ub.awarded_at,
               'evidence_count', coalesce(pg_catalog.cardinality(ub.evidence_ids), 0),
               'lens', case when l.id is null then null
                            else pg_catalog.jsonb_build_object('code', l.code, 'name', l.name) end,
               'competencies', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'code', bc.competency_code, 'name', c.name,
                          'min_level_no', bc.min_level_no,
                          'confirmed_level_no', coalesce(p.confirmed_level_no, 0),
                          'met', coalesce(p.confirmed_level_no, 0) >= bc.min_level_no)
                        order by c.display_order)
                   from content.badge_competencies bc
                   join content.competencies c on c.code = bc.competency_code
                   left join learning.user_progress p
                     on p.user_id = v_uid and p.competency_code = bc.competency_code
                  where bc.badge_id = b.id), '[]'::jsonb))
             order by b.display_order)
        from content.badges b
        left join content.learning_lenses l on l.id = b.unlocks_lens_id
        left join learning.user_badges ub on ub.user_id = v_uid and ub.badge_id = b.id), '[]'::jsonb),
    'lenses', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', l.code, 'name', l.name, 'unlocked_at', u.unlocked_at)
             order by l.display_order)
        from learning.user_unlocks u
        join content.learning_lenses l on l.id = u.learning_lens_id
       where u.user_id = v_uid), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Export: add badges and unlocked lenses (PRF-04)
-- ---------------------------------------------------------------------------
alter function account.export_my_data() rename to export_my_data_with_progress;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_with_progress();
  v_uid uuid := auth.uid();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'badges', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'badge', b.code, 'level_no', ub.competency_level_no, 'awarded_at', ub.awarded_at,
               'evidence_count', pg_catalog.cardinality(ub.evidence_ids)) order by ub.awarded_at)
        from learning.user_badges ub
        join content.badges b on b.id = ub.badge_id
       where ub.user_id = v_uid), '[]'::jsonb),
    'unlocked_lenses', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'lens', l.code, 'unlocked_at', u.unlocked_at) order by u.unlocked_at)
        from learning.user_unlocks u
        join content.learning_lenses l on l.id = u.learning_lens_id
       where u.user_id = v_uid), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Public wrappers and grants
-- ---------------------------------------------------------------------------
create or replace function public.academy_catalogue()
returns jsonb language sql stable security definer set search_path = ''
as $$ select learning.academy_catalogue(); $$;

create or replace function public.my_achievements()
returns jsonb language sql stable security definer set search_path = ''
as $$ select learning.my_achievements(); $$;

revoke all on function learning.user_badges_check_evidence() from public, anon, authenticated;
revoke all on function learning.award_badges(uuid) from public, anon, authenticated;
revoke all on function learning.academy_catalogue() from public, anon, authenticated;
revoke all on function learning.my_achievements() from public, anon, authenticated;
revoke all on function account.export_my_data_with_progress() from public, anon, authenticated;
revoke all on function account.export_my_data() from public, anon, authenticated;
revoke all on function public.academy_catalogue() from public, anon, authenticated;
revoke all on function public.my_achievements() from public, anon, authenticated;

grant execute on function public.academy_catalogue() to anon, authenticated;
grant execute on function public.my_achievements() to authenticated;

grant execute on function learning.award_badges(uuid) to scoring_service;
