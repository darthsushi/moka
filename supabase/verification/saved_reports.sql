-- Privileged verification; generated fixtures are rolled back.

begin;
set local statement_timeout='15s';
select set_config('moka_test.a',gen_random_uuid()::text,true),set_config('moka_test.b',gen_random_uuid()::text,true),set_config('moka_test.ad',gen_random_uuid()::text,true),set_config('moka_test.admin',gen_random_uuid()::text,true),set_config('moka_test.inactive',gen_random_uuid()::text,true);
select set_config('moka_test.config','{"version":1,"sort":{"field":"created_at","direction":"desc"},"filters":{"search":"","faceCount":null,"country":null,"state":null,"city":null,"type":null,"visibility":null,"owner_status":null,"review_status":["pending","in_review"]}}',true);
insert into auth.users(id,raw_user_meta_data) select current_setting('moka_test.'||label)::uuid,'{"name":"Report verification","roles":["owner"]}'::jsonb from unnest(array['a','b','ad','admin','inactive']) label;
update public.profiles set roles=array['advertiser','owner']::public.app_role[] where id in(current_setting('moka_test.a')::uuid,current_setting('moka_test.b')::uuid,current_setting('moka_test.inactive')::uuid);
update public.profiles set roles=array['admin','moderator']::public.app_role[] where id=current_setting('moka_test.admin')::uuid;
update public.profiles set status='inactive' where id=current_setting('moka_test.inactive')::uuid;
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('moka_test.b'),'role','authenticated')::text,true);
insert into public.saved_reports(name,configuration) values('Owner B',current_setting('moka_test.config')::jsonb);
select set_config('request.jwt.claims',json_build_object('sub',current_setting('moka_test.a'),'role','authenticated')::text,true);
do $test$
declare rid uuid; stamp timestamptz; affected integer;
begin
if exists(select 1 from public.saved_reports) then raise exception 'Cross-owner read'; end if;
insert into public.saved_reports(name,configuration) values('Owner A',current_setting('moka_test.config')::jsonb) returning id,updated_at into rid,stamp;
update public.saved_reports set name='Renamed' where id=rid;
if not exists(select 1 from public.saved_reports where id=rid and name='Renamed' and updated_at>stamp) then raise exception 'Update or timestamp failed'; end if;
update public.saved_reports set name='Stale' where id=rid and updated_at=stamp;
get diagnostics affected=row_count;
if affected<>0 then raise exception 'Stale write'; end if;
update public.saved_reports set name='Other' where user_id=current_setting('moka_test.b')::uuid;
get diagnostics affected=row_count;
if affected<>0 then raise exception 'Cross-owner update'; end if;
delete from public.saved_reports where user_id=current_setting('moka_test.b')::uuid;
get diagnostics affected=row_count;
if affected<>0 then raise exception 'Cross-owner delete'; end if;
begin
update public.saved_reports set user_id=current_setting('moka_test.b')::uuid where id=rid;
raise exception 'Ownership reassigned';
exception when insufficient_privilege then null; end;
begin
insert into public.saved_reports(user_id,name,configuration) values(current_setting('moka_test.b')::uuid,'Spoof',current_setting('moka_test.config')::jsonb);
raise exception 'Spoof insert';
exception when insufficient_privilege then null; end;
begin
insert into public.saved_reports(name,configuration) values('Bad',jsonb_set(current_setting('moka_test.config')::jsonb,'{version}','2'));
raise exception 'Invalid config accepted';
exception when check_violation then null; end;
delete from public.saved_reports where id=rid;
get diagnostics affected=row_count;
if affected<>1 then raise exception 'Own delete failed'; end if;
end;
$test$;
do $test$
declare label text;
begin
foreach label in array array['ad','admin','inactive'] loop
perform set_config('request.jwt.claims',json_build_object('sub',current_setting('moka_test.'||label),'role','authenticated')::text,true);
if exists(select 1 from public.saved_reports) then raise exception 'Ineligible account read'; end if;
begin
insert into public.saved_reports(name,configuration) values('Denied',current_setting('moka_test.config')::jsonb);
raise exception 'Ineligible account or metadata escalation';
exception when insufficient_privilege then null; end;
end loop;
end;
$test$;
set local role anon;
do $test$
begin
begin
perform 1 from public.saved_reports;
raise exception 'Anonymous access';
exception when insufficient_privilege then null; end;
end;
$test$;
reset role;
rollback;
select 'PASS: owner CRUD, cross-owner isolation, immutable ownership, stale-write protection, config validation, advertiser/admin/inactive/metadata and anonymous denial. Fixtures rolled back.' as verification;
