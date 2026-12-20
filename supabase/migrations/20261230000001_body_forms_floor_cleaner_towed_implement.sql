-- Two more body forms, so every published profile can link to an illustrative 3D model of its
-- kind of body: 'floor_cleaner' (home floor-cleaning robots) and 'towed_implement' (machines a
-- tractor pulls, which are not vehicles themselves). The check constraint on
-- content.entities.body_form calls this function, so existing rows stay valid.

create or replace function util.body_form_codes()
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select array['humanoid', 'quadruped', 'robot_arm', 'mobile_manipulator', 'wheeled_delivery',
               'wheeled_field', 'multirotor', 'floor_cleaner', 'towed_implement', 'other']::text[];
$$;
