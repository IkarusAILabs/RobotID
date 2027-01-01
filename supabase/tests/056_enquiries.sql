-- Enquiries (ADR-028): who may send one, to whom and with what; that only the owners and admins of that company
-- read it; limits; taking back; what a moderator reads once it is reported, and that this is logged; erasure,
-- export, the switch and the clean-up.
-- Buyers ...5601 and ...5602 (members of company C); company A ...5651: owner ...5603, admin ...5604,
-- contributor ...5605; company B ...5652: owner ...5606; moderator ...5607; moderator ...5608, who sends one too;
-- no company ...5609; staff admin ...5610
begin;
create extension if not exists pgtap with schema extensions;

select plan(119);

create or replace function pg_temp.sign_up(p_id uuid, p_email text)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values (p_id, p_email, now(),
          jsonb_build_object('age_screen_id', v_screen, 'consents', jsonb_build_object('terms_and_privacy', true)));
end;
$$;

create or replace function pg_temp.act_as(p_id uuid, p_aal text default 'aal2')
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', p_aal)::text end,
    true);
end;
$$;

select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"public"' where key = 'registration_mode';
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000005601', 'buyer@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005602', 'buyer2@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005603', 'owner@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005604', 'admin@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005605', 'contrib@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005606', 'rival@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005607', 'moderator@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005608', 'modbuyer@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005609', 'out@enquiry.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005610', 'staff@enquiry.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000005610', 'admin', '{}', '00000000-0000-4000-8000-000000005610'),
  ('00000000-0000-4000-8000-000000005607', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005610'), ('00000000-0000-4000-8000-000000005608', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005610');
insert into marketplace.companies (id, name, country_code) values ('00000000-0000-4000-8000-000000005651', 'Arms Ltd', 'GB'), ('00000000-0000-4000-8000-000000005652', 'Rival Ltd', 'DE'), ('00000000-0000-4000-8000-000000005653', 'Buyer Ltd', 'GB');
insert into marketplace.company_members (company_id, user_id, role) values
  ('00000000-0000-4000-8000-000000005651', '00000000-0000-4000-8000-000000005603', 'owner'), ('00000000-0000-4000-8000-000000005651', '00000000-0000-4000-8000-000000005604', 'admin'), ('00000000-0000-4000-8000-000000005651', '00000000-0000-4000-8000-000000005605', 'contributor'), ('00000000-0000-4000-8000-000000005652', '00000000-0000-4000-8000-000000005606', 'owner'),
  ('00000000-0000-4000-8000-000000005653', '00000000-0000-4000-8000-000000005601', 'owner'), ('00000000-0000-4000-8000-000000005653', '00000000-0000-4000-8000-000000005602', 'contributor');
insert into marketplace.solutions (id, company_id, name, slug) values
  ('00000000-0000-4000-8000-000000005661', '00000000-0000-4000-8000-000000005651', 'Draft name', 'enq-one'), ('00000000-0000-4000-8000-000000005662', '00000000-0000-4000-8000-000000005651', 'Arm Two', 'enq-two'), ('00000000-0000-4000-8000-000000005663', '00000000-0000-4000-8000-000000005652', 'Cart', 'enq-cart');
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at) values
  ('00000000-0000-4000-8000-000000005661', 1, '{"format": 3, "name": "Arm One"}', '{"format": 2, "name": "Arms Ltd"}', repeat('a', 64), '{}', 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005662', 1, '{"format": 3, "name": "Arm Two"}', '{"format": 2, "name": "Arms Ltd"}', repeat('b', 64), '{}', 'submitted', 'submission-1', null),
  ('00000000-0000-4000-8000-000000005663', 1, '{"format": 3, "name": "Cart"}', '{"format": 2, "name": "Rival Ltd"}', repeat('c', 64), '{}', 'published', 'submission-1', now());
create temp table t (k text primary key, v uuid) on commit drop;
grant select, insert on t to authenticated;

-- Who can reach what
select is((select c.relrowsecurity and c.relforcerowsecurity
              and not pg_catalog.has_any_column_privilege('anon', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_any_column_privilege('authenticated', c.oid, 'select, insert, update, references')
             from pg_catalog.pg_class c where c.oid = 'marketplace.enquiries'::regclass), true, 'nobody reaches the table itself');
reset role;
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, '42501', null, 'a visitor cannot send');
select throws_ok($$select public.my_enquiries()$$, '42501', null, 'or read');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005609', 'aal1');
set local role authenticated;
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'not_authorised%', 'nor can a reader without a company, in the preview');

-- What an enquiry needs
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', null, ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'consent_required%', 'without agreeing, nothing is sent');
select throws_like($$select public.send_enquiry('enq-one', 'Rival Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'consent_company%', 'agreeing to one company is not agreeing to another');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": " ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'contact_name_required%', 'a name is needed');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'invalid_country_code%', 'and a country');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "Too short", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'problem_required%', 'and a description');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'invalid_problem%', 'that is not too long');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "2.5", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'invalid_quantity%', 'a quantity is a whole number');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "0", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'invalid_quantity%', 'above zero');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "2030-02-30", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'invalid_needed_by%', 'a date exists');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "2020-01-01", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'invalid_needed_by%', 'and is not over');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "30000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'invalid_budget%', 'a budget starts with the lower amount');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50"}')::jsonb)$$, 'invalid_budget%', 'and has a currency');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBX"}')::jsonb)$$, 'invalid_budget%', 'that we know');
select throws_ok($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', '[]')$$, '22023', null, 'the fields are an object');
select throws_like($$select public.send_enquiry('enq-two', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'listing_gone%', 'a listing that is only waiting gets none');
select throws_like($$select public.send_enquiry('nothing', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'listing_gone%', 'nor does one that does not exist');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005605', 'aal1');
set local role authenticated;
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'own_company%', 'nobody writes to their own company');
reset role;
select set_config('request.jwt.claims', '', true);
update auth.users set email_confirmed_at = null where id = '00000000-0000-4000-8000-000000005602';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005602', 'aal1');
set local role authenticated;
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'email_unconfirmed%', 'the address has to be confirmed');
reset role;
select set_config('request.jwt.claims', '', true);
update auth.users set email_confirmed_at = now() where id = '00000000-0000-4000-8000-000000005602';

-- Sending, and what the buyer and the company read
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select lives_ok($$insert into t select 'e1', public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP", "contact_email": "victim@enquiry.test"}')::jsonb)$$, 'a buyer sends one');
select is(public.my_enquiries() #>> '{0,contact_email}', 'buyer@enquiry.test', 'with their own confirmed address, whatever the form says');
select is(public.my_enquiries() #>> '{0,contact_name}', 'Sam Example', 'the name is tidied');
select is((select string_agg(x ->> k, '|' order by n) from jsonb_array_elements(public.my_enquiries()) x, unnest(array['company', 'solution', 'slug', 'country_code', 'quantity', 'budget_max', 'currency', 'status']) with ordinality u(k, n)), 'Arms Ltd|Arm One|enq-one|GB|3|25000.50|GBP|new', 'and the buyer reads it back, under the published name');
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'already_sent%', 'a second one waits until the company has answered');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select is(public.my_workspace() #>> '{companies,0,new_enquiries}', '1', 'the owner sees that there is a new one');
select is(public.company_enquiries('00000000-0000-4000-8000-000000005651', 1) #>> '{items,0,contact_name}', 'Sam Example', 'and who sent it');
select is(public.company_enquiries('00000000-0000-4000-8000-000000005651', 2) -> 'items', '[]'::jsonb, 'the second page is empty');
select is(public.company_enquiry((select v from t where k = 'e1')) ->> 'contact_email', 'buyer@enquiry.test', 'and the address to reply to');
select is(public.company_enquiry((select v from t where k = 'e1')) ->> 'problem', E'We sort parts by hand\nat night and lose hours.', 'and what it is about');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005604', 'aal1');
set local role authenticated;
select lives_ok($$select public.company_enquiry((select v from t where k = 'e1'))$$, 'an admin reads it as well');

-- Nobody else does
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005605', 'aal1');
set local role authenticated;
select throws_like($$select public.company_enquiry((select v from t where k = 'e1'))$$, 'not_authorised%', 'a contributor cannot read it');
select throws_like($$select public.company_enquiries('00000000-0000-4000-8000-000000005651', 1)$$, 'not_authorised%', '  or the list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005606', 'aal1');
set local role authenticated;
select throws_like($$select public.company_enquiry((select v from t where k = 'e1'))$$, 'not_authorised%', 'another company cannot read it');
select throws_like($$select public.company_enquiries('00000000-0000-4000-8000-000000005651', 1)$$, 'not_authorised%', '  or the list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005602', 'aal1');
set local role authenticated;
select throws_like($$select public.company_enquiry((select v from t where k = 'e1'))$$, 'not_authorised%', 'a colleague of the buyer cannot read it');
select throws_like($$select public.company_enquiries('00000000-0000-4000-8000-000000005651', 1)$$, 'not_authorised%', '  or the list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005607', 'aal2');
set local role authenticated;
select throws_like($$select public.company_enquiry((select v from t where k = 'e1'))$$, 'not_authorised%', 'a moderator cannot read it');
select throws_like($$select public.company_enquiries('00000000-0000-4000-8000-000000005651', 1)$$, 'not_authorised%', '  or the list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005610', 'aal2');
set local role authenticated;
select throws_like($$select public.company_enquiry((select v from t where k = 'e1'))$$, 'not_authorised%', 'a staff admin cannot read it');
select throws_like($$select public.company_enquiries('00000000-0000-4000-8000-000000005651', 1)$$, 'not_authorised%', '  or the list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005605', 'aal1');
set local role authenticated;
select is(public.my_workspace() #>> '{companies,0,new_enquiries}', null, 'a contributor is not told how many there are');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005606', 'aal1');
set local role authenticated;
select throws_like($$select public.set_enquiry_status((select v from t where k = 'e1'), 'new', 'ended')$$, 'not_authorised%', 'another company cannot change it');
select throws_like($$select public.report_enquiry((select v from t where k = 'e1'), 'other', 'It is not for us.')$$, 'not_authorised%', 'or report it');
select throws_like($$select public.withdraw_enquiry((select v from t where k = 'e1'))$$, 'enquiry_not_found%', 'and only the buyer takes it back');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select throws_like($$select public.withdraw_enquiry((select v from t where k = 'e1'))$$, 'enquiry_not_found%', 'not the company');
select is(public.my_enquiries(), '[]'::jsonb, 'what a company received is not among what its owner sent');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005607', 'aal2');
set local role authenticated;
select throws_like($$select public.studio_enquiry('00000000-0000-4000-8000-000000005699')$$, 'report_not_found%', 'a moderator reads nothing that was not reported');

-- What became of it
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005604', 'aal1');
set local role authenticated;
select throws_like($$select public.set_enquiry_status((select v from t where k = 'e1'), 'new', 'won')$$, 'invalid_enquiry_status%', 'a state is one of ours');
select lives_ok($$select public.set_enquiry_status((select v from t where k = 'e1'), 'new', 'replied')$$, 'an admin says that they replied');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select throws_like($$select public.set_enquiry_status((select v from t where k = 'e1'), 'new', 'ended')$$, 'enquiry_changed%', 'an old page does not overwrite it');
select lives_ok($$select public.set_enquiry_status((select v from t where k = 'e1'), 'replied', 'progressed')$$, 'and the owner that it goes further');
select is(public.my_workspace() #>> '{companies,0,new_enquiries}', '0', 'so it is not new any more');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select is(public.my_enquiries() #>> '{0,status}', 'progressed', 'the buyer sees it');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select string_agg(e.from_code || '>' || e.to_code, ',' order by e.id) from marketplace.audit_events e where e.company_id = '00000000-0000-4000-8000-000000005651' and e.event = 'enquiry_updated'), 'new>replied,replied>progressed', 'the log has the steps');
select is((select count(*) from marketplace.audit_events e where e.actor_id = '00000000-0000-4000-8000-000000005601' or e.subject_user_id = '00000000-0000-4000-8000-000000005601'), 0::bigint, 'and never says who sent something');
select is((select count(*) from editorial.change_events c where to_jsonb(c)::text ~* 'lose hours|buyer@enquiry'), 0::bigint, 'nor does the permanent log');

-- Reporting one: a moderator reads that one only, without the address, and it is logged
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select throws_like($$select public.report_enquiry((select v from t where k = 'e1'), 'rude', 'It is abusive.')$$, 'report_reason_required%', 'a report has a reason');
select throws_like($$select public.report_enquiry((select v from t where k = 'e1'), 'harmful', 'Bad')$$, 'details_required%', 'and an explanation');
select lives_ok($$insert into t select 'r1', public.report_enquiry((select v from t where k = 'e1'), 'harmful', 'It is abusive.')$$, 'the company reports it');
select throws_like($$select public.report_enquiry((select v from t where k = 'e1'), 'harmful', 'It is abusive.')$$, 'enquiry_reported%', 'once');
select is(public.company_enquiry((select v from t where k = 'e1')) -> 'reported', 'true'::jsonb, 'and sees that it did');
select is(public.my_marketplace_reports() #> '{0,enquiry}', 'true'::jsonb, 'also among its reports');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005607', 'aal2');
set local role authenticated;
select is(public.studio_reports() #>> '{open,0,enquiry}', 'true', 'a moderator sees that it is about an enquiry');
select is(public.studio_reports()::text ~ 'lose hours', false, 'without its text');
select is(public.studio_enquiry((select v from t where k = 'r1')) ->> 'requirements', 'Under 2 kg. Works at 5 degrees.', 'and opens it');
select is(public.studio_enquiry((select v from t where k = 'r1'))::text ~ 'buyer@enquiry', false, 'without the address');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005607', 'aal1');
set local role authenticated;
select throws_like($$select public.studio_enquiry((select v from t where k = 'r1'))$$, 'not_authorised%', 'never without the authenticator app');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005610', 'aal2');
set local role authenticated;
select throws_like($$select public.studio_enquiry((select v from t where k = 'r1'))$$, 'not_authorised%', 'an admin who is not a moderator cannot');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select count(*) from marketplace.audit_events e where e.event = 'enquiry_opened' and e.actor_id = '00000000-0000-4000-8000-000000005607' and e.company_id = '00000000-0000-4000-8000-000000005651'), 2::bigint, 'each reading is logged');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005607', 'aal2');
set local role authenticated;
select is((select count(*) from marketplace.audit_events e where e.event = 'enquiry_opened'), 0::bigint, 'moderators cannot look up what was read: one of them could be the sender');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select is((select count(*) from marketplace.audit_events e where e.event = 'enquiry_opened'), 0::bigint, 'nor can the company');
select is((select count(*) from jsonb_array_elements(public.company_workspace('00000000-0000-4000-8000-000000005651') -> 'history') h where h ->> 'event' = 'enquiry_opened' and h ->> 'actor' is null), 2::bigint, 'its history says only that we did');

-- Taking back
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select lives_ok($$select public.withdraw_enquiry((select v from t where k = 'e1'))$$, 'the buyer takes it back');
select is(public.my_enquiries(), '[]'::jsonb, 'it is gone for them');
select throws_like($$select public.withdraw_enquiry((select v from t where k = 'e1'))$$, 'enquiry_not_found%', 'once');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select throws_like($$select public.company_enquiry((select v from t where k = 'e1'))$$, 'not_authorised%', 'and for the company');
select is(public.company_enquiries('00000000-0000-4000-8000-000000005651', 1) ->> 'total', '0', 'also in its list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005607', 'aal2');
set local role authenticated;
select is(public.studio_enquiry((select v from t where k = 'r1')) ->> 'contact_name', 'Sam Example', 'a moderator can still judge it, because the report is open');
select lives_ok($$select public.studio_answer_report((select v from t where k = 'r1'), true, 'Thank you. We have dealt with it.')$$, 'and answers');
select throws_like($$select public.studio_enquiry((select v from t where k = 'r1'))$$, 'report_not_found%', 'after that nobody can read it');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select concat(contact_name, contact_email, organisation, country_code, place, problem, requirements, quantity, needed_by, budget_min, budget_max, currency) from marketplace.enquiries where id = (select v from t where k = 'e1')), '', 'and nothing of the text is left');

-- Limits
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select lives_ok($$insert into t select 'e2', public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'after taking one back, another can be sent');
select lives_ok($$select public.withdraw_enquiry((select v from t where k = 'e2'))$$, 'and taken back');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select problem from marketplace.enquiries where id = (select v from t where k = 'e2')), null, 'without a report the text goes at once');
insert into marketplace.enquiries (buyer_id, company_id, company_name, solution_name, consent, withdrawn_at) select '00000000-0000-4000-8000-000000005601', '00000000-0000-4000-8000-000000005652', 'Rival Ltd', 'Cart', 'enquiry-1', now() from generate_series(1, 3);
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'enquiry_limit%', 'five a day, and taking back does not help');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.enquiries set created_at = now() - interval '25 hours' where buyer_id = '00000000-0000-4000-8000-000000005601';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select lives_ok($$insert into t select 'e3', public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "country_code": "gb", "problem": "We sort parts by hand\r\nat night and lose hours."}')::jsonb)$$, 'the next day it works again, with only what is required');
select is((select count(*) from jsonb_each(public.my_enquiries() -> 0) x(k, v) where k in ('organisation', 'place', 'requirements', 'quantity', 'needed_by', 'budget_min', 'budget_max', 'currency') and jsonb_typeof(v) = 'null'), 8::bigint, 'what was left out stays empty');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.enquiries (buyer_id, company_id, company_name, solution_name, consent, withdrawn_at) select '00000000-0000-4000-8000-000000005609', '00000000-0000-4000-8000-000000005652', 'Rival Ltd', 'Cart', 'enquiry-1', now() from generate_series(1, 30);
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005602', 'aal1');
set local role authenticated;
select throws_like($$select public.send_enquiry('enq-cart', 'Rival Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'enquiry_busy%', 'thirty a day for one company');
select lives_ok($$insert into t select 'e4', public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'others are not affected');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.enquiries (buyer_id, company_id, company_name, solution_name, consent, withdrawn_at) select '00000000-0000-4000-8000-000000005609', null, 'Gone Ltd', 'Gone', 'enquiry-1', now() from generate_series(1, 300);
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005608', 'aal2');
set local role authenticated;
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'enquiry_busy%', 'three hundred a day for the site');
reset role;
select set_config('request.jwt.claims', '', true);
delete from marketplace.enquiries where buyer_id = '00000000-0000-4000-8000-000000005609';

-- A moderator who sent one
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005608', 'aal2');
set local role authenticated;
select lives_ok($$insert into t select 'e5', public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'a moderator can be a buyer');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select lives_ok($$insert into t select 'r5', public.report_enquiry((select v from t where k = 'e5'), 'other', 'This is not for us.')$$, 'and be reported');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005608', 'aal2');
set local role authenticated;
select is(public.studio_reports() -> 'open', '[]'::jsonb, 'they are not shown that');
select throws_like($$select public.studio_enquiry((select v from t where k = 'r5'))$$, 'report_not_found%', 'cannot open it');
select throws_like($$select public.studio_answer_report((select v from t where k = 'r5'), false, 'Nothing is wrong with it.')$$, 'report_not_found%', 'and cannot answer it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005607', 'aal2');
set local role authenticated;
select is(jsonb_array_length(public.studio_reports() -> 'open'), 1, 'another one can');

-- Export and erasure
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select is((select string_agg(x ->> 'consent', ',') from jsonb_array_elements(public.export_my_data() -> 'marketplace_enquiries') x), 'enquiry-1,enquiry-1,enquiry-1,enquiry-1,enquiry-1,enquiry-1', 'an export has each of them, with the wording agreed to');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select is(public.export_my_data() -> 'marketplace_enquiries', '[]'::jsonb, 'and nothing of other people');
select lives_ok($$insert into t select 'r4', public.report_enquiry((select v from t where k = 'e4'), 'other', 'Neither is this.')$$, 'another one is reported');
reset role;
select set_config('request.jwt.claims', '', true);
select ok(account.erase_account('00000000-0000-4000-8000-000000005602'), 'its buyer is erased');
select is((select count(*) from marketplace.enquiries where id = (select v from t where k = 'e4')), 0::bigint, 'their enquiry goes with them');
select is((select enquiry_id is null and status = 'open' from marketplace.content_reports where id = (select v from t where k = 'r4')), true, 'the report stays, and points to nothing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005607', 'aal2');
set local role authenticated;
select is((select string_agg(concat(x ->> 'enquiry', '/', x ->> 'readable'), ',' order by x ->> 'readable') from jsonb_array_elements(public.studio_reports() -> 'open') x), 'true/false,true/true', 'and says so');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select lives_ok($$select public.report_marketplace(null, '00000000-0000-4000-8000-000000005651', 'other', 'There is a person in a draft image.')$$, 'a report about an enquiry does not block another report');
select throws_like($$select public.report_marketplace(null, '00000000-0000-4000-8000-000000005651', 'other', 'There is a person in a draft image.')$$, 'already_reported%', 'which is still possible only once');

-- A company that is suspended or gone, and the switch
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.companies set status = 'suspended' where id = '00000000-0000-4000-8000-000000005651';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005603', 'aal1');
set local role authenticated;
select throws_like($$select public.company_enquiries('00000000-0000-4000-8000-000000005651', 1)$$, 'not_authorised%', 'a suspended company reads nothing');
select is(public.my_workspace() #>> '{companies,0,new_enquiries}', null, 'and is not told how many');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005610', 'aal2');
set local role authenticated;
select throws_like($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, 'listing_gone%', 'and gets nothing');
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005601', 'aal1');
set local role authenticated;
select is(jsonb_array_length(public.my_enquiries()), 1, 'switched off, a buyer still reads what they sent');
select throws_ok($$select public.send_enquiry('enq-one', 'Arms Ltd', 'enquiry-1', ('{"contact_name": "  Sam   Example ", "organisation": "Example Foods Ltd", "country_code": "gb", "place": "Leeds", "problem": "We sort parts by hand\r\nat night and lose hours.", "requirements": "Under 2 kg. Works at 5 degrees.", "quantity": "3", "needed_by": "' || (current_date + 90) || '", "budget_min": "10000", "budget_max": "25000.50", "currency": "GBP"}')::jsonb)$$, '42501', null, 'and nothing is sent');
select lives_ok($$select public.withdraw_enquiry((select v from t where k = 'e3'))$$, 'and it can be taken back');
select throws_ok($$select public.my_enquiries()$$, '42501', null, 'with nothing left, the page is closed');
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
delete from marketplace.companies where id = '00000000-0000-4000-8000-000000005651';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005608', 'aal2');
set local role authenticated;
select is(public.my_enquiries() #>> '{0,company}', 'Arms Ltd', 'a buyer keeps what they wrote when the company is deleted');

-- The clean-up
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.enquiries (id, created_at, buyer_id, company_name, solution_name, consent, withdrawn_at) values
  ('00000000-0000-4000-8000-000000005671', now() - interval '13 months', '00000000-0000-4000-8000-000000005609', 'Arms Ltd', 'Arm One', 'enquiry-1', now()),
  ('00000000-0000-4000-8000-000000005672', now() - interval '11 months', '00000000-0000-4000-8000-000000005609', 'Arms Ltd', 'Arm One', 'enquiry-1', now()),
  ('00000000-0000-4000-8000-000000005673', now() - interval '13 months', '00000000-0000-4000-8000-000000005609', 'Arms Ltd', 'Arm One', 'enquiry-1', now());
insert into marketplace.content_reports (company_name, enquiry_id, about_enquiry, reason, details) values ('Arms Ltd', '00000000-0000-4000-8000-000000005673', true, 'other', 'Nobody has answered yet.');
select is(ops.purge_expired(), 0, 'it is off until somebody approves the periods');
update editorial.policy_parameters set value_json = value_json || '{"enabled": true, "approved_by": "Test", "approved_on": "2027-01-01"}' where key = 'retention';
select ops.purge_expired();
select is((select string_agg(right(id::text, 2), ',' order by id) from marketplace.enquiries where buyer_id = '00000000-0000-4000-8000-000000005609'), '72,73', 'switched on, it takes what is past its period, never one with an open report');
select is((select error_text from ops.job_runs where job_name = 'purge_expired' order by started_at desc limit 1), null, 'and nothing failed');

select * from finish();
rollback;
