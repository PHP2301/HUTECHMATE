-- The identity comes from the verified session. Any failed step rolls the whole save back.
create or replace function public.save_student_profile(
  p_profile jsonb, p_skill_ids uuid[], p_complete_onboarding boolean default false
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := auth.uid();
  school uuid := (p_profile->>'university_id')::uuid;
  faculty uuid := (p_profile->>'faculty_id')::uuid;
  major uuid := (p_profile->>'major_id')::uuid;
begin
  if actor is null or not public.is_active_user(actor) then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (
    select 1 from public.majors m join public.faculties f on f.id = m.faculty_id
    join public.universities u on u.id = f.university_id
    where m.id = major and f.id = faculty and u.id = school and m.university_id = school
      and m.is_active and f.is_active and u.is_active
  ) then raise exception 'INVALID_ACADEMIC_PATH'; end if;
  if coalesce(cardinality(p_skill_ids),0) not between 1 and 20 or
     (select count(*) from public.skills where id = any(p_skill_ids) and is_active) <> cardinality(p_skill_ids)
     then raise exception 'INVALID_SKILLS'; end if;
  if coalesce(length(trim(p_profile->>'preferred_role')),0) < 2
    or p_profile->>'academic_year' is null or p_profile->>'interested_project_type' is null
    then raise exception 'INVALID_PROFILE'; end if;

  update public.profiles set
    display_name = trim(p_profile->>'display_name'), university_id = school, faculty_id = faculty, major_id = major,
    academic_year = (p_profile->>'academic_year')::smallint, preferred_role = p_profile->>'preferred_role',
    interested_project_type = (p_profile->>'interested_project_type')::public.project_type,
    bio = p_profile->>'bio', github_url = p_profile->>'github_url', portfolio_url = p_profile->>'portfolio_url',
    onboarding_completed = onboarding_completed or coalesce(p_complete_onboarding,false)
  where id = actor and account_status = 'active';
  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;
  update public.profile_private set student_code = p_profile->>'student_code', phone = p_profile->>'phone'
    where user_id = actor;
  if not found then raise exception 'PRIVATE_PROFILE_NOT_FOUND'; end if;
  -- Retain proficiency and timestamps on unchanged skills. The profile update serializes concurrent saves.
  delete from public.user_skills where user_id = actor and not (skill_id = any(p_skill_ids));
  insert into public.user_skills(user_id, skill_id)
    select actor, skill from unnest(p_skill_ids) skill
    on conflict (user_id,skill_id) do nothing;
end;
$$;

create or replace function public.request_account_deletion()
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  update public.profiles set account_status = 'deletion_requested'
    where id = actor and account_status = 'active';
  if not found then raise exception 'ACCOUNT_NOT_ACTIVE'; end if;
  update public.profile_private set deletion_requested_at = now() where user_id = actor;
  if not found then raise exception 'PRIVATE_PROFILE_NOT_FOUND'; end if;
end;
$$;

create or replace function public.set_student_status(p_student uuid, p_status public.account_status, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not public.is_admin(actor) or actor = p_student or p_status not in ('active','suspended')
    or coalesce(length(trim(p_reason)),0) not between 4 and 500 then raise exception 'INVALID_STATUS_CHANGE'; end if;
  update public.profiles set account_status = p_status
    where id = p_student and account_status <> 'deletion_requested' and account_status <> p_status;
  if not found then raise exception 'STATUS_CONFLICT'; end if;
  insert into public.moderation_logs(actor_id,target_type,target_id,action,reason)
    values (actor,'profile',p_student,case when p_status = 'suspended' then 'suspend' else 'activate' end,trim(p_reason));
end;
$$;

revoke execute on function public.save_student_profile(jsonb,uuid[],boolean), public.request_account_deletion(),
  public.set_student_status(uuid,public.account_status,text) from public, anon;
grant execute on function public.save_student_profile(jsonb,uuid[],boolean), public.request_account_deletion(),
  public.set_student_status(uuid,public.account_status,text) to authenticated;

-- Limit direct edits to fields actually edited by the browser or server action.
revoke update on public.profiles, public.profile_private, public.notifications, public.conversation_members,
  public.join_requests, public.contact_requests, public.reports from authenticated;
grant update(display_name,university_id,faculty_id,major_id,academic_year,preferred_role,interested_project_type,
  bio,github_url,portfolio_url,onboarding_completed) on public.profiles to authenticated;
grant update(student_code,phone) on public.profile_private to authenticated;
grant update(is_read,read_at) on public.notifications to authenticated;
grant update(last_read_at) on public.conversation_members to authenticated;
grant update(status) on public.join_requests to authenticated;
grant update(status,responded_at) on public.contact_requests to authenticated;
grant update(status,handled_by,handled_at,resolution_note) on public.reports to authenticated;

-- An application or invitation is only committed if its recipient gets the notification.
create function public.notify_new_join_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  grp public.project_groups%rowtype;
  applicant text;
begin
  select * into strict grp from public.project_groups where id = new.project_group_id for update;
  if grp.moderation_status <> 'approved' or grp.operational_status <> 'recruiting'
    or grp.recruitment_deadline < (now() at time zone 'Asia/Ho_Chi_Minh')::date
    or grp.leader_id = new.applicant_id or public.is_project_group_member(grp.id,new.applicant_id)
    or (select count(*) from public.project_group_members where project_group_id=grp.id
      and left_at is null and removed_at is null) >= grp.max_members
    then raise exception 'GROUP_NOT_RECRUITING'; end if;
  select display_name into strict applicant from public.profiles where id = new.applicant_id and account_status='active';
  insert into public.notifications(recipient_id,type,title,body,link_path,metadata)
    values(grp.leader_id,'join_request_received','Có yêu cầu tham gia nhóm mới',
      format('%s muốn ứng tuyển vào nhóm "%s".',applicant,grp.title),'/projects/' || grp.id,
      jsonb_build_object('join_request_id',new.id,'project_group_id',grp.id));
  return new;
end;
$$;
create trigger notify_new_join after insert on public.join_requests
  for each row when (new.status = 'pending') execute function public.notify_new_join_request();

alter table public.contact_requests add column recruitment_post_id uuid references public.recruitment_posts(id) on delete set null;
create function public.notify_contact_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare applicant text;
begin
  if not public.is_active_user(new.recipient_id) then raise exception 'RECIPIENT_NOT_ACTIVE'; end if;
  if new.recruitment_post_id is not null then
    perform 1 from public.recruitment_posts where id = new.recruitment_post_id
      and author_id = new.recipient_id and is_open and moderation_status = 'approved' for share;
    if not found then raise exception 'POST_CLOSED'; end if;
  end if;
  select display_name into strict applicant from public.profiles where id=new.requester_id and account_status='active';
  insert into public.notifications(recipient_id,type,title,body,link_path,metadata)
    values(new.recipient_id,'contact_request_received','Yêu cầu kết nối mới',
      applicant || ' đã gửi lời mời trò chuyện trực tiếp với bạn.','/messages',
      jsonb_build_object('contact_request_id',new.id));
  return new;
end;
$$;
create trigger notify_contact after insert on public.contact_requests
  for each row when (new.status = 'pending') execute function public.notify_contact_request();

create function public.log_course_policy()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_admin() then
    insert into public.moderation_logs(actor_id,target_type,target_id,action,reason)
      values(auth.uid(),'course',new.id,'update_policy',
        case when new.allow_study_group then 'Cho phép mở nhóm học vượt' else 'Tắt quyền mở nhóm học vượt' end);
  end if;
  return new;
end;
$$;
create trigger audit_course after update of allow_study_group on public.courses
  for each row when (old.allow_study_group is distinct from new.allow_study_group)
  execute function public.log_course_policy();
revoke execute on function public.log_course_policy() from public, anon, authenticated;

create function public.log_skill_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_admin() then
    insert into public.moderation_logs(actor_id,target_type,target_id,action,reason)
      values(auth.uid(),'skill',new.id,'update_policy',
        format('%s (%s) %s',new.name,new.category,case when new.is_active then 'đang bật' else 'đã tắt' end));
  end if;
  return new;
end;
$$;
create trigger audit_skill after insert or update on public.skills for each row execute function public.log_skill_change();

create function public.log_report_handling()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() or new.handled_by is distinct from auth.uid()
     or coalesce(length(trim(new.resolution_note)),0) < 4 or old.status in ('dismissed','resolved')
     or new.status not in ('reviewing','resolved','dismissed') then raise exception 'INVALID_REPORT_UPDATE'; end if;
  insert into public.moderation_logs(actor_id,target_type,target_id,action,reason)
    values(auth.uid(),'report',new.id,
      case new.status when 'dismissed' then 'dismiss_report' when 'reviewing' then 'requeue_review' else 'resolve_report' end,
      new.resolution_note);
  if new.status in ('dismissed','resolved') then
    insert into public.notifications(recipient_id,type,title,body,link_path,metadata)
      values(new.reporter_id,'report_resolved','Báo cáo vi phạm đã được xử lý',
        case when new.status = 'resolved' then 'Quản trị viên đã xử lý báo cáo của bạn.'
             else 'Quản trị viên đã bác bỏ báo cáo của bạn.' end,
        '/notifications',jsonb_build_object('report_id',new.id));
  end if;
  return new;
end;
$$;
create trigger audit_report after update of status on public.reports for each row execute function public.log_report_handling();
revoke execute on function public.notify_new_join_request(), public.notify_contact_request(),
  public.log_skill_change(), public.log_report_handling() from public, anon, authenticated;

-- Deliver membership changes so an open chat can revoke access without waiting for a reload.
do $$
begin
  if exists (select from pg_publication where pubname='supabase_realtime') and
     not exists (select from pg_publication_tables where pubname='supabase_realtime'
                 and schemaname='public' and tablename='conversation_members') then
    alter publication supabase_realtime add table public.conversation_members;
  end if;
end;
$$;
