-- Run on an isolated test database. A failed assertion is fatal even if the caller lacks superuser rights.
begin;
create function pg_temp.fail_write() returns trigger language plpgsql as $$
begin raise exception 'SIMULATED_WRITE_FAILURE'; end;
$$;
create trigger simulate_skill_error before insert on public.user_skills
  for each row when (current_setting('unimate.fail', true)='skills') execute function pg_temp.fail_write();
create trigger simulate_alert_error before insert on public.notifications
  for each row when (current_setting('unimate.fail', true)='alert') execute function pg_temp.fail_write();
create trigger simulate_deletion_error before update on public.profile_private
  for each row when (current_setting('unimate.fail', true)='deletion') execute function pg_temp.fail_write();

do $$
declare
  student uuid := gen_random_uuid();
  leader uuid := gen_random_uuid();
  administrator uuid := gen_random_uuid();
  school uuid := '11111111-1111-4111-8111-111111111101';
  major uuid := '33333333-3333-4333-8333-333333333301';
  term uuid := '44444444-4444-4444-8444-444444444401';
  skill uuid := (select id from skills where slug='react');
  other_skill uuid := (select id from skills where slug='typescript');
  facts jsonb := jsonb_build_object('university_id',school,'major_id',major,
    'faculty_id','22222222-2222-4222-8222-222222222201','display_name','Demo Student',
    'preferred_role','Frontend','academic_year',3,'interested_project_type','graduation','student_code','ORIGINAL');
  grp uuid;
  req uuid;
  invite uuid;
  report uuid;
  post uuid;
begin
  insert into auth.users(id,email,raw_user_meta_data)
    values(student,student||'@example.test','{}'),(leader,leader||'@example.test','{}'),(administrator,administrator||'@example.test','{}');
  update user_roles set role='admin' where user_id=administrator;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',student::text,true);
  perform save_student_profile(facts,array[skill],false);
  perform set_config('unimate.fail','skills',true);
  begin
    perform save_student_profile(facts||'{"display_name":"Should rollback","student_code":"CHANGED"}',array[other_skill],true);
    raise exception 'skill failure not propagated';
  exception when raise_exception then if sqlerrm <> 'SIMULATED_WRITE_FAILURE' then raise; end if; end;
  if not exists(select from profiles where id=student and display_name='Demo Student' and not onboarding_completed)
    or not exists(select from profile_private where user_id=student and student_code='ORIGINAL')
    or not exists(select from user_skills where user_id=student and skill_id=skill)
    then raise exception 'Partial profile write'; end if;
  perform set_config('unimate.fail','',true);
  perform save_student_profile(facts,array[skill],true);
  perform save_student_profile(facts,array[skill],false);
  if not exists(select from profiles where id=student and onboarding_completed) then raise exception 'Onboarding lost'; end if;
  perform set_config('request.jwt.claim.sub',leader::text,true);
  grp := create_project_group_with_leader(school,major,term,null,'Test project','graduation','Local test project group',
    array['Frontend'],3,current_date+10,array[skill],array[other_skill]);
  insert into recruitment_posts(author_id,title,content,post_type) values(leader,'Demo post','Test an invitation','seeking_group') returning id into post;
  perform set_config('request.jwt.claim.sub',administrator::text,true);
  perform moderate_entity('project_group',grp,'approve');
  perform moderate_entity('recruitment_post',post,'approve');
  perform set_student_status(student,'suspended','temporary hold');
  perform set_student_status(student,'active','restore test');
  if (select count(*) from moderation_logs where target_id=student) <> 2 then raise exception 'Missing account audit'; end if;
  perform set_config('request.jwt.claim.sub',student::text,true);
  if not exists (select from get_recommended_project_groups() where project_group_id=grp and match_score=67)
    then raise exception 'Wrong weighted recommendation'; end if;
  perform set_config('unimate.fail','alert',true);
  begin
    insert into join_requests(project_group_id,applicant_id,desired_role,message) values(grp,student,'Frontend','Happy to join');
    raise exception 'notification failure not propagated';
  exception when raise_exception then if sqlerrm <> 'SIMULATED_WRITE_FAILURE' then raise; end if; end;
  if exists(select from join_requests where project_group_id=grp) then raise exception 'Orphan request'; end if;
  perform set_config('unimate.fail','',true);
  insert into join_requests(project_group_id,applicant_id,desired_role,message) values(grp,student,'Frontend','Happy to join') returning id into req;
  begin
    insert into join_requests(project_group_id,applicant_id,desired_role,message) values(grp,student,'Frontend','Happy to join');
    raise exception 'Duplicate allowed';
  exception when unique_violation then null; end;
  if exists(select from notifications where metadata->>'join_request_id'=req::text) then raise exception 'Wrong recipient'; end if;
  perform set_config('request.jwt.claim.sub',leader::text,true);
  if (select count(*) from notifications where metadata->>'join_request_id'=req::text and type='join_request_received'
      and link_path='/projects/'||grp) <> 1 then raise exception 'Missing or duplicated leader alert'; end if;
  perform reject_join_request(req,'Other position');
  perform set_config('request.jwt.claim.sub',student::text,true);
  if not exists(select from notifications where type='join_request_rejected' and recipient_id=student) then raise exception 'Missing rejection'; end if;
  insert into join_requests(project_group_id,applicant_id,desired_role,message) values(grp,student,'Backend','Try again') returning id into req;
  update join_requests set status='withdrawn' where id=req;
  perform set_config('request.jwt.claim.sub',leader::text,true);
  begin
    perform accept_join_request(req); raise exception 'Withdrawn request accepted';
  exception when raise_exception then if sqlerrm <> 'REQUEST_NOT_PENDING' then raise; end if; end;
  perform set_config('request.jwt.claim.sub',student::text,true);
  insert into join_requests(project_group_id,applicant_id,desired_role,message) values(grp,student,'Frontend','One final try') returning id into req;
  insert into contact_requests(requester_id,recipient_id,intro_message,recruitment_post_id)
    values(student,leader,'Hello there',post) returning id into invite;
  perform set_config('request.jwt.claim.sub',leader::text,true);
  if not exists(select from notifications where type='contact_request_received' and metadata->>'contact_request_id'=invite::text)
    then raise exception 'Missing contact notification'; end if;
  update contact_requests set status='rejected' where id=invite;
  update recruitment_posts set is_open=false where id=post;
  perform accept_join_request(req);
  perform transfer_project_leadership(grp,student);
  perform set_config('request.jwt.claim.sub',student::text,true);
  begin
    insert into contact_requests(requester_id,recipient_id,intro_message,recruitment_post_id)
      values(student,leader,'Again please',post);
    raise exception 'Closed post allowed';
  exception when raise_exception then if sqlerrm <> 'POST_CLOSED' then raise; end if; end;
  if (select count(*) from project_group_members where project_group_id=grp and member_role='leader')<>1
     or not exists(select from project_groups where id=grp and leader_id=student) then raise exception 'Wrong leader'; end if;
  perform remove_project_member(grp,leader);
  insert into reports(reporter_id,target_type,target_id,reason) values(student,'profile',leader,'Test report') returning id into report;
  perform set_config('request.jwt.claim.sub',administrator::text,true);
  update reports set status='resolved',resolution_note='Internal note',handled_by=administrator,handled_at=now() where id=report;
  if not exists(select from moderation_logs where target_id=report) then raise exception 'Missing report audit'; end if;
  perform set_config('request.jwt.claim.sub',student::text,true);
  if not exists(select from notifications where type='report_resolved' and body not like '%Internal note%') then raise exception 'Report notice'; end if;
  perform set_config('unimate.fail','deletion',true);
  begin
    perform request_account_deletion(); raise exception 'deletion failure not propagated';
  exception when raise_exception then if sqlerrm <> 'SIMULATED_WRITE_FAILURE' then raise; end if; end;
  if not is_active_user() then raise exception 'Partial deletion'; end if;
  perform set_config('unimate.fail','',true);
  perform request_account_deletion();
  if is_active_user() or not exists(select from profile_private where user_id=student and deletion_requested_at is not null)
    then raise exception 'Missing deletion request'; end if;
end $$;
rollback;
