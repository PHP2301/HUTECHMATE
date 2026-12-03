-- Migration 0006: Transactional RPCs (FOR UPDATE), material-edit re-moderation, rate limiting, and explainable PostgreSQL Recommendation engine

-- 1. Server/DB rate limiter
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_action_key text,
  p_window_seconds integer,
  p_max_attempts integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  DELETE FROM public.rate_limit_events
  WHERE user_id = v_uid
    AND action_key = p_action_key
    AND created_at < now() - make_interval(secs => p_window_seconds);

  SELECT count(*) INTO v_count
  FROM public.rate_limit_events
  WHERE user_id = v_uid
    AND action_key = p_action_key
    AND created_at >= now() - make_interval(secs => p_window_seconds);

  IF v_count >= p_max_attempts THEN
    RETURN false;
  END IF;

  INSERT INTO public.rate_limit_events (user_id, action_key)
  VALUES (v_uid, p_action_key);

  RETURN true;
END;
$$;

-- 2. Helper: check active conversation membership
CREATE OR REPLACE FUNCTION public.is_active_conversation_member(p_conversation_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members cm
    WHERE cm.conversation_id = p_conversation_id
      AND cm.user_id = p_user_id
      AND cm.left_at IS NULL
  );
$$;

-- 3. Study Group: transactional join with FOR UPDATE lock
CREATE OR REPLACE FUNCTION public.join_study_group(
  p_study_group_id uuid,
  p_demand_reason public.study_demand_reason DEFAULT 'accelerate'
)
RETURNS TABLE(member_count integer, operational_status public.study_group_status)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_group public.study_groups%ROWTYPE;
  v_count integer;
  v_conv_id uuid;
  v_new_status public.study_group_status;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  SELECT * INTO v_group
  FROM public.study_groups
  WHERE id = p_study_group_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'STUDY_GROUP_NOT_FOUND';
  END IF;

  IF v_group.moderation_status <> 'approved' THEN
    RAISE EXCEPTION 'STUDY_GROUP_NOT_APPROVED';
  END IF;

  IF v_group.operational_status IN ('closed', 'cancelled') THEN
    RAISE EXCEPTION 'STUDY_GROUP_CLOSED';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.study_group_members
    WHERE study_group_id = p_study_group_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'ALREADY_JOINED';
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.study_group_members
  WHERE study_group_id = p_study_group_id;

  IF v_count >= v_group.max_size THEN
    RAISE EXCEPTION 'STUDY_GROUP_FULL';
  END IF;

  INSERT INTO public.study_group_members (study_group_id, user_id, demand_reason)
  VALUES (p_study_group_id, v_uid, p_demand_reason);

  v_count := v_count + 1;
  v_new_status := CASE
    WHEN v_count >= v_group.target_size THEN 'target_reached'::public.study_group_status
    ELSE 'recruiting'::public.study_group_status
  END;

  UPDATE public.study_groups
  SET operational_status = v_new_status
  WHERE id = p_study_group_id;

  SELECT id INTO v_conv_id
  FROM public.conversations
  WHERE study_group_id = p_study_group_id;

  IF v_conv_id IS NOT NULL THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, left_at)
    VALUES (v_conv_id, v_uid, NULL)
    ON CONFLICT (conversation_id, user_id) DO UPDATE SET left_at = NULL, joined_at = now();
  END IF;

  IF v_group.operational_status <> 'target_reached' AND v_new_status = 'target_reached' THEN
    INSERT INTO public.notifications (recipient_id, type, title, body, link_path)
    SELECT sgm.user_id,
           'study_target_reached'::public.notification_type,
           'Nhóm học vượt đã đạt sĩ số đề xuất',
           format('Nhóm "%s" đã đạt %s/%s thành viên đề xuất.', v_group.title, v_count, v_group.target_size),
           format('/study-groups/%s', p_study_group_id)
    FROM public.study_group_members sgm
    WHERE sgm.study_group_id = p_study_group_id;
  END IF;

  RETURN QUERY SELECT v_count, v_new_status;
END;
$$;

-- 4. Study Group: transactional leave & member count recalculation
CREATE OR REPLACE FUNCTION public.leave_study_group(p_study_group_id uuid)
RETURNS TABLE(member_count integer, operational_status public.study_group_status)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_group public.study_groups%ROWTYPE;
  v_count integer;
  v_new_status public.study_group_status;
  v_deleted integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  SELECT * INTO v_group
  FROM public.study_groups
  WHERE id = p_study_group_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'STUDY_GROUP_NOT_FOUND';
  END IF;

  DELETE FROM public.study_group_members
  WHERE study_group_id = p_study_group_id AND user_id = v_uid;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted = 0 THEN
    RAISE EXCEPTION 'NOT_A_MEMBER';
  END IF;

  UPDATE public.conversation_members cm
  SET left_at = now()
  FROM public.conversations c
  WHERE c.id = cm.conversation_id
    AND c.study_group_id = p_study_group_id
    AND cm.user_id = v_uid
    AND cm.left_at IS NULL;

  SELECT count(*)::integer INTO v_count
  FROM public.study_group_members
  WHERE study_group_id = p_study_group_id;

  IF v_group.operational_status IN ('closed', 'cancelled') THEN
    v_new_status := v_group.operational_status;
  ELSIF v_count >= v_group.target_size THEN
    v_new_status := 'target_reached'::public.study_group_status;
  ELSE
    v_new_status := 'recruiting'::public.study_group_status;
  END IF;

  UPDATE public.study_groups
  SET operational_status = v_new_status
  WHERE id = p_study_group_id;

  RETURN QUERY SELECT v_count, v_new_status;
END;
$$;

-- 5. Create Project Group atomically with leader, required/preferred skills, and group chat
CREATE OR REPLACE FUNCTION public.create_project_group_with_leader(
  p_university_id uuid,
  p_major_id uuid,
  p_term_id uuid,
  p_course_id uuid,
  p_title text,
  p_project_type public.project_type,
  p_summary text,
  p_recruiting_roles text[],
  p_max_members integer,
  p_recruitment_deadline date,
  p_required_skill_ids uuid[],
  p_preferred_skill_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_group_id uuid;
  v_conv_id uuid;
  v_sid uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  IF NOT public.check_rate_limit('create_project_group', 3600, 5) THEN
    RAISE EXCEPTION 'RATE_LIMITED';
  END IF;

  INSERT INTO public.project_groups (
    university_id, major_id, term_id, course_id, leader_id,
    title, project_type, summary, recruiting_roles, max_members, recruitment_deadline
  )
  VALUES (
    p_university_id, p_major_id, p_term_id, p_course_id, v_uid,
    btrim(p_title), p_project_type, btrim(p_summary), COALESCE(p_recruiting_roles, '{}'),
    p_max_members, p_recruitment_deadline
  )
  RETURNING id INTO v_group_id;

  INSERT INTO public.project_group_members (project_group_id, user_id, member_role, position_label)
  VALUES (v_group_id, v_uid, 'leader', 'Trưởng nhóm');

  FOREACH v_sid IN ARRAY COALESCE(p_required_skill_ids, '{}')
  LOOP
    INSERT INTO public.project_required_skills (project_group_id, skill_id, requirement_level)
    VALUES (v_group_id, v_sid, 'required')
    ON CONFLICT (project_group_id, skill_id) DO NOTHING;
  END LOOP;

  FOREACH v_sid IN ARRAY COALESCE(p_preferred_skill_ids, '{}')
  LOOP
    INSERT INTO public.project_required_skills (project_group_id, skill_id, requirement_level)
    VALUES (v_group_id, v_sid, 'preferred')
    ON CONFLICT (project_group_id, skill_id) DO NOTHING;
  END LOOP;

  INSERT INTO public.conversations (conversation_type, project_group_id, title)
  VALUES ('project_group', v_group_id, left(btrim(p_title), 120))
  RETURNING id INTO v_conv_id;

  INSERT INTO public.conversation_members (conversation_id, user_id)
  VALUES (v_conv_id, v_uid);

  RETURN v_group_id;
END;
$$;

-- 6. Project Group: transactional accept join request (prevents exceeding max_members under concurrency)
CREATE OR REPLACE FUNCTION public.accept_join_request(p_request_id uuid)
RETURNS TABLE(member_count integer, operational_status public.project_group_status)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.join_requests%ROWTYPE;
  v_group public.project_groups%ROWTYPE;
  v_count integer;
  v_conv_id uuid;
  v_new_status public.project_group_status;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  SELECT * INTO v_req
  FROM public.join_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'JOIN_REQUEST_NOT_FOUND';
  END IF;

  SELECT * INTO v_group
  FROM public.project_groups
  WHERE id = v_req.project_group_id
  FOR UPDATE;

  IF v_group.leader_id <> v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'REQUEST_NOT_PENDING';
  END IF;

  IF v_group.operational_status IN ('closed', 'cancelled', 'full') THEN
    RAISE EXCEPTION 'GROUP_NOT_RECRUITING';
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.project_group_members
  WHERE project_group_id = v_group.id
    AND left_at IS NULL
    AND removed_at IS NULL;

  IF v_count >= v_group.max_members THEN
    UPDATE public.project_groups SET operational_status = 'full' WHERE id = v_group.id;
    RAISE EXCEPTION 'GROUP_FULL';
  END IF;

  INSERT INTO public.project_group_members (project_group_id, user_id, member_role, position_label, left_at, removed_at)
  VALUES (v_group.id, v_req.applicant_id, 'member', v_req.desired_role, NULL, NULL)
  ON CONFLICT (project_group_id, user_id) DO UPDATE
    SET left_at = NULL, removed_at = NULL, position_label = EXCLUDED.position_label, joined_at = now();

  UPDATE public.join_requests
  SET status = 'accepted', reviewed_by = v_uid, reviewed_at = now()
  WHERE id = p_request_id;

  v_count := v_count + 1;
  v_new_status := CASE WHEN v_count >= v_group.max_members THEN 'full'::public.project_group_status ELSE v_group.operational_status END;

  UPDATE public.project_groups
  SET operational_status = v_new_status
  WHERE id = v_group.id;

  SELECT id INTO v_conv_id
  FROM public.conversations
  WHERE project_group_id = v_group.id;

  IF v_conv_id IS NOT NULL THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, left_at)
    VALUES (v_conv_id, v_req.applicant_id, NULL)
    ON CONFLICT (conversation_id, user_id) DO UPDATE SET left_at = NULL, joined_at = now();
  END IF;

  INSERT INTO public.notifications (recipient_id, type, title, body, link_path)
  VALUES (
    v_req.applicant_id,
    'join_request_accepted',
    'Yêu cầu tham gia nhóm được chấp nhận',
    format('Bạn đã được chấp nhận vào nhóm "%s".', v_group.title),
    format('/projects/%s', v_group.id)
  );

  RETURN QUERY SELECT v_count, v_new_status;
END;
$$;

-- 7. Reject join request
CREATE OR REPLACE FUNCTION public.reject_join_request(p_request_id uuid, p_note text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.join_requests%ROWTYPE;
  v_group public.project_groups%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;

  SELECT * INTO v_req FROM public.join_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'JOIN_REQUEST_NOT_FOUND'; END IF;

  SELECT * INTO v_group FROM public.project_groups WHERE id = v_req.project_group_id;
  IF v_group.leader_id <> v_uid THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF v_req.status <> 'pending' THEN RAISE EXCEPTION 'REQUEST_NOT_PENDING'; END IF;

  UPDATE public.join_requests
  SET status = 'rejected', reviewed_by = v_uid, reviewed_at = now(), review_note = p_note
  WHERE id = p_request_id;

  INSERT INTO public.notifications (recipient_id, type, title, body, link_path)
  VALUES (
    v_req.applicant_id,
    'join_request_rejected',
    'Yêu cầu tham gia nhóm chưa được duyệt',
    format('Yêu cầu vào nhóm "%s" đã bị từ chối.', v_group.title),
    format('/projects/%s', v_group.id)
  );
END;
$$;

-- 8. Remove project member or leave project group (immediately revokes chat access)
CREATE OR REPLACE FUNCTION public.remove_project_member(p_project_group_id uuid, p_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_group public.project_groups%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;

  SELECT * INTO v_group FROM public.project_groups WHERE id = p_project_group_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'GROUP_NOT_FOUND'; END IF;

  IF v_group.leader_id <> v_uid AND v_uid <> p_target_user_id THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF p_target_user_id = v_group.leader_id THEN
    RAISE EXCEPTION 'LEADER_CANNOT_LEAVE_WITHOUT_TRANSFER';
  END IF;

  UPDATE public.project_group_members
  SET removed_at = CASE WHEN v_uid <> p_target_user_id THEN now() ELSE removed_at END,
      left_at = CASE WHEN v_uid = p_target_user_id THEN now() ELSE left_at END
  WHERE project_group_id = p_project_group_id
    AND user_id = p_target_user_id
    AND left_at IS NULL
    AND removed_at IS NULL;

  UPDATE public.conversation_members cm
  SET left_at = now()
  FROM public.conversations c
  WHERE c.id = cm.conversation_id
    AND c.project_group_id = p_project_group_id
    AND cm.user_id = p_target_user_id
    AND cm.left_at IS NULL;

  IF v_group.operational_status = 'full' THEN
    UPDATE public.project_groups
    SET operational_status = 'recruiting'
    WHERE id = p_project_group_id;
  END IF;
END;
$$;

-- 9. Transfer project leadership
CREATE OR REPLACE FUNCTION public.transfer_project_leadership(p_project_group_id uuid, p_new_leader_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_group public.project_groups%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;

  SELECT * INTO v_group FROM public.project_groups WHERE id = p_project_group_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'GROUP_NOT_FOUND'; END IF;
  IF v_group.leader_id <> v_uid THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_new_leader_id = v_uid THEN RAISE EXCEPTION 'SAME_LEADER'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.project_group_members
    WHERE project_group_id = p_project_group_id
      AND user_id = p_new_leader_id
      AND left_at IS NULL
      AND removed_at IS NULL
  ) THEN
    RAISE EXCEPTION 'TARGET_NOT_ACTIVE_MEMBER';
  END IF;

  UPDATE public.project_group_members SET member_role = 'member' WHERE project_group_id = p_project_group_id AND user_id = v_uid;
  UPDATE public.project_group_members SET member_role = 'leader' WHERE project_group_id = p_project_group_id AND user_id = p_new_leader_id;
  UPDATE public.project_groups SET leader_id = p_new_leader_id WHERE id = p_project_group_id;
END;
$$;

-- 10. Accept direct contact request -> creates 1-1 conversation atomically
CREATE OR REPLACE FUNCTION public.accept_contact_request(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.contact_requests%ROWTYPE;
  v_direct_key text;
  v_conv_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  SELECT * INTO v_req FROM public.contact_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CONTACT_REQUEST_NOT_FOUND'; END IF;
  IF v_req.recipient_id <> v_uid THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF v_req.status <> 'pending' THEN RAISE EXCEPTION 'REQUEST_NOT_PENDING'; END IF;

  UPDATE public.contact_requests
  SET status = 'accepted', responded_at = now()
  WHERE id = p_request_id;

  v_direct_key := LEAST(v_req.requester_id::text, v_req.recipient_id::text) || ':' || GREATEST(v_req.requester_id::text, v_req.recipient_id::text);

  INSERT INTO public.conversations (conversation_type, direct_key)
  VALUES ('direct', v_direct_key)
  ON CONFLICT (direct_key) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_conv_id;

  INSERT INTO public.conversation_members (conversation_id, user_id, left_at)
  VALUES (v_conv_id, v_req.requester_id, NULL), (v_conv_id, v_req.recipient_id, NULL)
  ON CONFLICT (conversation_id, user_id) DO UPDATE SET left_at = NULL;

  INSERT INTO public.notifications (recipient_id, type, title, body, link_path)
  VALUES (
    v_req.requester_id,
    'contact_request_accepted',
    'Yêu cầu kết nối đã được chấp nhận',
    'Bạn có thể bắt đầu nhắn tin trực tiếp ngay bây giờ.',
    format('/messages?c=%s', v_conv_id)
  );

  RETURN v_conv_id;
END;
$$;

-- 11. Idempotent message send with membership check and rate limit
CREATE OR REPLACE FUNCTION public.send_message_idempotent(
  p_conversation_id uuid,
  p_client_message_id uuid,
  p_body text
)
RETURNS public.messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_msg public.messages%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  IF NOT public.is_active_conversation_member(p_conversation_id, v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT * INTO v_msg
  FROM public.messages
  WHERE conversation_id = p_conversation_id
    AND sender_id = v_uid
    AND client_message_id = p_client_message_id;

  IF FOUND THEN
    RETURN v_msg;
  END IF;

  IF NOT public.check_rate_limit('send_message', 60, 30) THEN
    RAISE EXCEPTION 'RATE_LIMITED';
  END IF;

  INSERT INTO public.messages (conversation_id, sender_id, client_message_id, body)
  VALUES (p_conversation_id, v_uid, p_client_message_id, btrim(p_body))
  RETURNING * INTO v_msg;

  UPDATE public.conversations SET updated_at = now() WHERE id = p_conversation_id;

  RETURN v_msg;
END;
$$;

-- 12. Admin moderation action with audit log & mandatory reason on reject/hide
CREATE OR REPLACE FUNCTION public.moderate_entity(
  p_target_type text,
  p_target_id uuid,
  p_action text,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner_id uuid;
  v_title text;
  v_new_mod public.moderation_status;
BEGIN
  IF NOT public.is_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF p_action IN ('reject', 'hide') AND NULLIF(btrim(COALESCE(p_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'REASON_REQUIRED';
  END IF;

  v_new_mod := CASE p_action
    WHEN 'approve' THEN 'approved'::public.moderation_status
    WHEN 'restore' THEN 'approved'::public.moderation_status
    WHEN 'reject' THEN 'rejected'::public.moderation_status
    WHEN 'hide' THEN 'hidden'::public.moderation_status
    ELSE NULL
  END;

  IF v_new_mod IS NULL THEN
    RAISE EXCEPTION 'INVALID_ACTION';
  END IF;

  IF p_target_type = 'study_group' THEN
    UPDATE public.study_groups
    SET moderation_status = v_new_mod,
        rejection_reason = CASE WHEN v_new_mod IN ('rejected', 'hidden') THEN btrim(p_reason) ELSE NULL END,
        moderated_by = v_uid,
        moderated_at = now()
    WHERE id = p_target_id
    RETURNING creator_id, title INTO v_owner_id, v_title;

    IF v_owner_id IS NOT NULL AND v_new_mod = 'approved' THEN
      INSERT INTO public.conversations (conversation_type, study_group_id, title)
      VALUES ('study_group', p_target_id, left(v_title, 120))
      ON CONFLICT (study_group_id) DO NOTHING;

      INSERT INTO public.conversation_members (conversation_id, user_id)
      SELECT c.id, sgm.user_id
      FROM public.conversations c
      JOIN public.study_group_members sgm ON sgm.study_group_id = p_target_id
      WHERE c.study_group_id = p_target_id
      ON CONFLICT (conversation_id, user_id) DO NOTHING;
    END IF;
  ELSIF p_target_type = 'project_group' THEN
    UPDATE public.project_groups
    SET moderation_status = v_new_mod,
        rejection_reason = CASE WHEN v_new_mod IN ('rejected', 'hidden') THEN btrim(p_reason) ELSE NULL END,
        moderated_by = v_uid,
        moderated_at = now()
    WHERE id = p_target_id
    RETURNING leader_id, title INTO v_owner_id, v_title;
  ELSIF p_target_type = 'recruitment_post' THEN
    UPDATE public.recruitment_posts
    SET moderation_status = v_new_mod,
        rejection_reason = CASE WHEN v_new_mod IN ('rejected', 'hidden') THEN btrim(p_reason) ELSE NULL END,
        moderated_by = v_uid,
        moderated_at = now()
    WHERE id = p_target_id
    RETURNING author_id, title INTO v_owner_id, v_title;
  ELSE
    RAISE EXCEPTION 'INVALID_TARGET_TYPE';
  END IF;

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'TARGET_NOT_FOUND';
  END IF;

  INSERT INTO public.moderation_logs (actor_id, target_type, target_id, action, reason)
  VALUES (v_uid, p_target_type, p_target_id, p_action, NULLIF(btrim(COALESCE(p_reason, '')), ''));

  INSERT INTO public.notifications (recipient_id, type, title, body, link_path)
  VALUES (
    v_owner_id,
    CASE
      WHEN v_new_mod = 'approved' AND p_target_type = 'recruitment_post' THEN 'post_approved'::public.notification_type
      WHEN v_new_mod = 'rejected' AND p_target_type = 'recruitment_post' THEN 'post_rejected'::public.notification_type
      WHEN v_new_mod = 'approved' THEN 'group_approved'::public.notification_type
      WHEN v_new_mod = 'hidden' THEN 'group_hidden'::public.notification_type
      ELSE 'group_rejected'::public.notification_type
    END,
    CASE
      WHEN v_new_mod = 'approved' THEN 'Nội dung đã được duyệt'
      WHEN v_new_mod = 'hidden' THEN 'Nội dung đã bị ẩn'
      ELSE 'Nội dung cần chỉnh sửa'
    END,
    CASE
      WHEN v_new_mod = 'approved' THEN format('"%s" đã được Admin duyệt và hiển thị công khai.', v_title)
      ELSE format('"%s": %s', v_title, btrim(p_reason))
    END,
    CASE p_target_type
      WHEN 'study_group' THEN format('/study-groups/%s', p_target_id)
      WHEN 'project_group' THEN format('/projects/%s', p_target_id)
      ELSE '/recruitment'
    END
  );
END;
$$;

-- 13. Re-queue approved content to pending when non-admin owner edits material content
CREATE OR REPLACE FUNCTION public.requeue_on_material_edit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.moderation_status = 'approved' AND NOT public.is_admin(auth.uid()) THEN
    IF NEW.title IS DISTINCT FROM OLD.title THEN
      NEW.moderation_status := 'pending';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_study_groups_material_edit
  BEFORE UPDATE ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.requeue_on_material_edit();

CREATE TRIGGER trg_project_groups_material_edit
  BEFORE UPDATE ON public.project_groups
  FOR EACH ROW EXECUTE FUNCTION public.requeue_on_material_edit();

CREATE TRIGGER trg_recruitment_posts_material_edit
  BEFORE UPDATE ON public.recruitment_posts
  FOR EACH ROW EXECUTE FUNCTION public.requeue_on_material_edit();

-- 14. Explainable PostgreSQL Skill-Matching Recommendation Function (Required=2, Preferred=1)
CREATE OR REPLACE FUNCTION public.get_recommended_project_groups(
  p_user_id uuid DEFAULT auth.uid(),
  p_project_type public.project_type DEFAULT NULL,
  p_major_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  project_group_id uuid,
  title text,
  project_type public.project_type,
  major_id uuid,
  major_name text,
  summary text,
  max_members integer,
  current_member_count integer,
  recruiting_roles text[],
  recruitment_deadline date,
  updated_at timestamptz,
  match_score integer,
  matched_weight integer,
  total_weight integer,
  matched_skill_names text[],
  missing_skill_names text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH active_user_skills AS (
    SELECT DISTINCT us.skill_id
    FROM public.user_skills us
    JOIN public.skills s ON s.id = us.skill_id
    WHERE us.user_id = p_user_id
      AND s.is_active = true
  ),
  group_skill_eval AS (
    SELECT
      prs.project_group_id,
      SUM(CASE WHEN prs.requirement_level = 'required' THEN 2 ELSE 1 END)::integer AS total_w,
      SUM(
        CASE
          WHEN aus.skill_id IS NOT NULL THEN
            CASE WHEN prs.requirement_level = 'required' THEN 2 ELSE 1 END
          ELSE 0
        END
      )::integer AS matched_w,
      ARRAY_REMOVE(ARRAY_AGG(CASE WHEN aus.skill_id IS NOT NULL THEN s.name END ORDER BY s.name), NULL) AS matched_names,
      ARRAY_REMOVE(ARRAY_AGG(CASE WHEN aus.skill_id IS NULL THEN s.name END ORDER BY prs.requirement_level ASC, s.name), NULL) AS missing_names
    FROM public.project_required_skills prs
    JOIN public.skills s ON s.id = prs.skill_id AND s.is_active = true
    LEFT JOIN active_user_skills aus ON aus.skill_id = prs.skill_id
    GROUP BY prs.project_group_id
  ),
  active_members AS (
    SELECT pgm.project_group_id, count(*)::integer AS cnt
    FROM public.project_group_members pgm
    WHERE pgm.left_at IS NULL AND pgm.removed_at IS NULL
    GROUP BY pgm.project_group_id
  )
  SELECT
    pg.id AS project_group_id,
    pg.title,
    pg.project_type,
    pg.major_id,
    m.name AS major_name,
    pg.summary,
    pg.max_members,
    COALESCE(am.cnt, 1) AS current_member_count,
    pg.recruiting_roles,
    pg.recruitment_deadline,
    pg.updated_at,
    CASE
      WHEN COALESCE(gse.total_w, 0) = 0 THEN NULL
      ELSE ROUND((gse.matched_w::numeric / gse.total_w::numeric) * 100)::integer
    END AS match_score,
    COALESCE(gse.matched_w, 0) AS matched_weight,
    COALESCE(gse.total_w, 0) AS total_weight,
    COALESCE(gse.matched_names, '{}') AS matched_skill_names,
    COALESCE(gse.missing_names, '{}') AS missing_skill_names
  FROM public.project_groups pg
  JOIN public.majors m ON m.id = pg.major_id
  LEFT JOIN group_skill_eval gse ON gse.project_group_id = pg.id
  LEFT JOIN active_members am ON am.project_group_id = pg.id
  WHERE pg.moderation_status = 'approved'
    AND pg.operational_status = 'recruiting'
    AND COALESCE(am.cnt, 1) < pg.max_members
    AND (p_project_type IS NULL OR pg.project_type = p_project_type)
    AND (p_major_id IS NULL OR pg.major_id = p_major_id)
    AND NOT EXISTS (
      SELECT 1
      FROM public.project_group_members self_m
      WHERE self_m.project_group_id = pg.id
        AND self_m.user_id = p_user_id
        AND self_m.left_at IS NULL
        AND self_m.removed_at IS NULL
    )
  ORDER BY
    CASE
      WHEN COALESCE(gse.total_w, 0) = 0 THEN NULL
      ELSE ROUND((gse.matched_w::numeric / gse.total_w::numeric) * 100)::integer
    END DESC NULLS LAST,
    pg.updated_at DESC,
    pg.id ASC
  LIMIT LEAST(GREATEST(p_limit, 1), 50)
  OFFSET GREATEST(p_offset, 0);
$$;
