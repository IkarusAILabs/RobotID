-- RobotID: the evidence behind each badge (PRF-02).
--
-- my_achievements() now lists, for every badge the reader holds, the confirmed evidence the award
-- recorded: the competency, the level, the check it came from and the two dates. It never says
-- which questions were asked or how they were answered, because assessed checks are reused.
-- A withdrawn check keeps its title but loses its link. Signature and grants are unchanged.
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
               'evidence', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'competency_name', ec.name,
                          'level_no', e.level_no,
                          'source_kind', e.source_kind,
                          'check_title', q.title,
                          'check_slug', case when q.status = 'published' then q.slug end,
                          'passed_at', e.created_at,
                          'confirmed_at', e.confirmed_at)
                        order by ec.display_order, e.level_no, e.created_at)
                   from learning.competency_evidence e
                   join content.competencies ec on ec.code = e.competency_code
                   left join learning.quiz_attempts a
                     on e.source_kind = 'quiz_answer' and a.id = e.source_id and a.user_id = v_uid
                   left join content.quizzes q on q.id = a.quiz_id
                  where e.id = any (ub.evidence_ids) and e.user_id = v_uid), '[]'::jsonb),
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

