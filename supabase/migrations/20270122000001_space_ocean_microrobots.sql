-- Three more Robotics Universe categories ('space', 'ocean' and 'microrobots') and five more body
-- forms: 'underwater_vehicle', 'planetary_rover', 'free_flyer', 'capsule' and
-- 'personal_transporter'. The check constraints on content.entities call these functions. Codes
-- are only added, so existing rows stay valid and no review hash changes.

create or replace function util.robot_category_codes()
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select array['humanoid', 'industrial', 'healthcare', 'domestic',
               'mobility', 'agricultural', 'drones', 'space',
               'ocean', 'microrobots', 'research', 'security']::text[];
$$;

create or replace function util.body_form_codes()
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select array['humanoid', 'quadruped', 'robot_arm', 'mobile_manipulator',
               'wheeled_delivery', 'wheeled_field', 'multirotor', 'floor_cleaner',
               'towed_implement', 'underwater_vehicle', 'planetary_rover', 'free_flyer',
               'capsule', 'personal_transporter', 'other']::text[];
$$;
