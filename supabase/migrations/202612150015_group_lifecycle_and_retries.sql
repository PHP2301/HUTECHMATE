-- Keep moderation, capacity and recruitment rules consistent across the group workflow.
-- Existing functions retain their grants. The actions below still run under the original user.

CREATE OR REPLACE FUNCTION public.guard_project_group_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    IF NEW.moderated_by IS DISTINCT FROM OLD.moderated_by
       OR NEW.moderated_at IS DISTINCT FROM OLD.moderated_at
       OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
      RAISE EXCEPTION 'FORBIDDEN_MODERATION_FIELD';
    END IF;

    IF NEW.moderation_status IS DISTINCT FROM OLD.moderation_status THEN
      IF NOT (OLD.moderation_status = 'rejected' AND NEW.moderation_status = 'pending') THEN
        RAISE EXCEPTION 'FORBIDDEN_SELF_MODERATION';
      END IF;
    END IF;

    IF OLD.moderation_status = 'approved' AND (
      NEW.title IS DISTINCT FROM OLD.title
      OR NEW.summary IS DISTINCT FROM OLD.summary
      OR NEW.project_type IS DISTINCT FROM OLD.project_type
      OR NEW.major_id IS DISTINCT FROM OLD.major_id
      OR NEW.university_id IS DISTINCT FROM OLD.university_id
      OR NEW.term_id IS DISTINCT FROM OLD.term_id
      OR NEW.recruiting_roles IS DISTINCT FROM OLD.recruiting_roles
      OR NEW.recruitment_deadline IS DISTINCT FROM OLD.recruitment_deadline
      OR NEW.max_members IS DISTINCT FROM OLD.max_members
      OR NEW.course_id IS DISTINCT FROM OLD.course_id
    ) THEN
      NEW.moderation_status := 'pending';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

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

  IF v_group.moderation_status <> 'approved'
    OR v_group.operational_status <> 'recruiting'
    OR v_group.recruitment_deadline < (now() at time zone 'Asia/Ho_Chi_Minh')::date
    OR NOT public.is_active_user(v_req.applicant_id)
    OR public.is_project_group_member(v_group.id, v_req.applicant_id) THEN
    RAISE EXCEPTION 'GROUP_NOT_RECRUITING';
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.project_group_members
  WHERE project_group_id = v_group.id
    AND left_at IS NULL
    AND removed_at IS NULL;

  IF v_count >= v_group.max_members THEN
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
  IF v_uid IS NULL OR NOT public.is_active_user(v_uid) THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;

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

  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_A_MEMBER'; END IF;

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
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_target uuid := COALESCE(p_user_id, auth.uid());
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  IF v_target <> v_caller AND NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  RETURN QUERY
  WITH active_user_skills AS (
    SELECT DISTINCT us.skill_id
    FROM public.user_skills us
    JOIN public.skills s ON s.id = us.skill_id
    WHERE us.user_id = v_target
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
    AND (pg.recruitment_deadline IS NULL OR pg.recruitment_deadline >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
    AND NOT EXISTS (
      SELECT 1 FROM public.join_requests pending
      WHERE pending.project_group_id = pg.id AND pending.applicant_id = v_target AND pending.status = 'pending'
    )
    AND COALESCE(am.cnt, 1) < pg.max_members
    AND (p_project_type IS NULL OR pg.project_type = p_project_type)
    AND (p_major_id IS NULL OR pg.major_id = p_major_id)
    AND NOT EXISTS (
      SELECT 1
      FROM public.project_group_members self_m
      WHERE self_m.project_group_id = pg.id
        AND self_m.user_id = v_target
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
END;
$$;

-- Concurrent retries with the same client id must return the same persisted row.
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
  ON CONFLICT (conversation_id, sender_id, client_message_id) DO NOTHING
  RETURNING * INTO v_msg;

  IF NOT FOUND THEN
    SELECT * INTO STRICT v_msg FROM public.messages
    WHERE conversation_id = p_conversation_id AND sender_id = v_uid
      AND client_message_id = p_client_message_id;
    RETURN v_msg;
  END IF;

  UPDATE public.conversations SET updated_at = now() WHERE id = p_conversation_id;

  RETURN v_msg;
END;
$$;
