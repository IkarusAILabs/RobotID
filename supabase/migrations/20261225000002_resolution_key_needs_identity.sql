-- RobotID — the duplicate-robot check needs something to compare (EP-19)
--
-- uq_entities__resolution_key compared maker|model|generation|variant. A robot with none of
-- them (the Studio form has no maker field, and the entry guides leave model and variant empty)
-- has the key '|||', so after the first such robot no other could be created. Apply the check
-- only when at least one part is given. Profiles stay unique by web address (slug).

drop index if exists content.uq_entities__resolution_key;
create unique index uq_entities__resolution_key on content.entities (resolution_key)
  where kind in ('robot', 'model') and archived_at is null and resolution_key <> '|||';
