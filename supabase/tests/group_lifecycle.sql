-- Normal, authenticated application calls. Exercise both sides and roll everything back.
begin;
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  course uuid := (select id from courses where code='CMP175');
  term uuid := '44444444-4444-4444-8444-444444444401';
  study uuid;
  kind study_demand_reason;
  project uuid;
  tech uuid := (select id from skills where slug='react');
  ad uuid;
  invitation uuid;
  request_id uuid;
  chat uuid;
begin
  insert into auth.users(id,email,raw_user_meta_data)
    values (a,a||'@example.test','{}'), (b,b||'@example.test','{}'), (admin_id,admin_id||'@example.test','{}');
  update user_roles set role='admin' where user_id=admin_id;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  update courses set allow_study_group=false where id=course;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin
    insert into study_groups(creator_id,course_id,term_id,title,target_size,max_size)
      values(a,course,term,'Disabled course',5,8);
    raise exception 'Created a group for a disabled course';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  update courses set allow_study_group=true where id=course;
  if (select count(*) from moderation_logs where target_id=course and actor_id=admin_id) <> 2
    then raise exception 'Course policy changes missing from the audit log'; end if;
  foreach kind in array enum_range(null::study_demand_reason) loop
    perform set_config('request.jwt.claim.sub',a::text,true);
    insert into study_groups(creator_id,course_id,term_id,title,demand_reason,target_size,max_size)
      values(a,course,term,'Study '||kind,kind,5,8) returning id into study;
    if (select count(*) from study_group_members where study_group_id=study and demand_reason=kind)<>1
      then raise exception 'Incorrect creator for %',kind; end if;
    perform set_config('request.jwt.claim.sub',b::text,true);
    if exists(select from study_groups where id=study) then raise exception 'Pending study group visible'; end if;
    perform set_config('request.jwt.claim.sub',admin_id::text,true);
    perform moderate_entity('study_group',study,'approve');
    perform set_config('request.jwt.claim.sub',b::text,true);
    perform join_study_group(study,kind);
    select id into strict chat from conversations where study_group_id=study;
    perform send_message_idempotent(chat,gen_random_uuid(),'Joining this class');
    perform leave_study_group(study);
    if exists(select from messages where conversation_id=chat) then raise exception 'Former member can still read'; end if;
  end loop;

  perform set_config('request.jwt.claim.sub',a::text,true);
  project := create_project_group_with_leader('11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',term,(select id from courses where code='CMP436'),
    'Mobile class project','specialized','Build a class scheduling tool',array['Frontend'],4,current_date+7,array[tech],'{}');
  if not exists(select from project_groups where id=project and term_id=term and project_type='specialized'
    and recruiting_roles=array['Frontend'] and recruitment_deadline=current_date+7)
    or (select count(*) from project_group_members where project_group_id=project and member_role='leader')<>1
    then raise exception 'Project setup mismatch'; end if;
  insert into recruitment_posts(author_id,post_type,project_group_id,title,content)
    values(a,'recruiting_members',project,'Recruit frontend','Need a React developer') returning id into ad;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform moderate_entity('project_group',project,'approve');
  perform moderate_entity('recruitment_post',ad,'reject','Please mention the course');
  perform moderate_entity('recruitment_post',ad,'approve');
  begin
    perform moderate_entity('recruitment_post',ad,'hide','  ');
    raise exception 'Hide without reason';
  exception when raise_exception then if sqlerrm <> 'REASON_REQUIRED' then raise; end if; end;
  perform moderate_entity('recruitment_post',ad,'hide','Under review');
  perform set_config('request.jwt.claim.sub',b::text,true);
  begin
    insert into contact_requests(requester_id,recipient_id,intro_message,recruitment_post_id) values(b,a,'Hello team',ad);
    raise exception 'Hidden post accepted contact';
  exception when raise_exception then if sqlerrm <> 'POST_CLOSED' then raise; end if; end;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform moderate_entity('recruitment_post',ad,'restore');
  if (select count(*) from moderation_logs where target_id=ad)<>4 then raise exception 'Review audit mismatch'; end if;
  update skills set is_active=false where id=tech;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if not exists(select from get_recommended_project_groups() where project_group_id=project and match_score is null and total_weight=0)
    then raise exception 'Disabled skill still counted'; end if;
  insert into join_requests(project_group_id,applicant_id,desired_role,message)
    values(project,b,'Frontend','I can help with the UI') returning id into request_id;
  if exists(select from get_recommended_project_groups() where project_group_id=project) then raise exception 'Pending group suggested again'; end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  update project_groups set recruiting_roles=array['Frontend','Backend'] where id=project;
  if not exists(select from project_groups where id=project and moderation_status='pending') then raise exception 'Edit skipped review'; end if;
  begin
    perform accept_join_request(request_id); raise exception 'Unapproved group accepted a member';
  exception when raise_exception then if sqlerrm <> 'GROUP_NOT_RECRUITING' then raise; end if; end;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform moderate_entity('project_group',project,'approve');
  perform set_config('request.jwt.claim.sub',a::text,true);
  update project_groups set operational_status='closed' where id=project;
  begin
    perform accept_join_request(request_id); raise exception 'Closed group accepted a member';
  exception when raise_exception then if sqlerrm <> 'GROUP_NOT_RECRUITING' then raise; end if; end;

  perform set_config('request.jwt.claim.sub',b::text,true);
  insert into contact_requests(requester_id,recipient_id,intro_message,recruitment_post_id)
    values(b,a,'Hello student',ad) returning id into invitation;
  update contact_requests set status='cancelled' where id=invitation;
  perform set_config('request.jwt.claim.sub',a::text,true);
  if exists(select from conversations where conversation_type='direct') then raise exception 'Cancelled chat opened'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  insert into contact_requests(requester_id,recipient_id,intro_message)
    values(b,a,'New invitation') returning id into invitation;
  perform set_config('request.jwt.claim.sub',a::text,true);
  if (select count(*) from notifications where metadata->>'contact_request_id'=invitation::text)<>1
    then raise exception 'Incorrect invitation count'; end if;
  chat := accept_contact_request(invitation);
  if (select count(*) from conversations where conversation_type='direct')<>1 or
     not exists(select from conversations where id=chat) then raise exception 'Wrong direct chat'; end if;
  if exists(select from profile_private where user_id=b) then raise exception 'Private data shared'; end if;
end $$;
rollback;
