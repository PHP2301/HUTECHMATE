-- Migration 0009: Wave 3 Security Hardening (Anti-self-approval, full material-edit re-queue, contact_requests & recommendation RPC guards)

-- 1. Guard moderation columns on study_groups, project_groups, recruitment_posts
-- Prevents non-admin creators/leaders from self-approving via direct Supabase Data API UPDATE,
-- and re-queues approved entities to 'pending' whenever ANY material field is edited.
CREATE OR REPLACE FUNCTION public.guard_study_group_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    -- Block tampering with admin-controlled moderation metadata
    IF NEW.moderated_by IS DISTINCT FROM OLD.moderated_by
       OR NEW.moderated_at IS DISTINCT FROM OLD.moderated_at
       OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
      RAISE EXCEPTION 'FORBIDDEN_MODERATION_FIELD';
    END IF;

    -- Block non-admin from self-approving or changing hidden/rejected to approved
    IF NEW.moderation_status IS DISTINCT FROM OLD.moderation_status THEN
      IF NOT (OLD.moderation_status = 'rejected' AND NEW.moderation_status = 'pending') THEN
        RAISE EXCEPTION 'FORBIDDEN_SELF_MODERATION';
      END IF;
    END IF;

    -- Material edit on an already-approved study group requires re-moderation
    IF OLD.moderation_status = 'approved' AND (
      NEW.title IS DISTINCT FROM OLD.title
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.course_id IS DISTINCT FROM OLD.course_id
      OR NEW.term_id IS DISTINCT FROM OLD.term_id
      OR NEW.demand_reason IS DISTINCT FROM OLD.demand_reason
    ) THEN
      NEW.moderation_status := 'pending';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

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
      OR NEW.course_id IS DISTINCT FROM OLD.course_id
    ) THEN
      NEW.moderation_status := 'pending';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_recruitment_post_update()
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
      OR NEW.content IS DISTINCT FROM OLD.content
      OR NEW.post_type IS DISTINCT FROM OLD.post_type
      OR NEW.project_type IS DISTINCT FROM OLD.project_type
    ) THEN
      NEW.moderation_status := 'pending';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_study_groups_material_edit ON public.study_groups;
CREATE TRIGGER trg_study_groups_material_edit
  BEFORE UPDATE ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.guard_study_group_update();

DROP TRIGGER IF EXISTS trg_project_groups_material_edit ON public.project_groups;
CREATE TRIGGER trg_project_groups_material_edit
  BEFORE UPDATE ON public.project_groups
  FOR EACH ROW EXECUTE FUNCTION public.guard_project_group_update();

DROP TRIGGER IF EXISTS trg_recruitment_posts_material_edit ON public.recruitment_posts;
CREATE TRIGGER trg_recruitment_posts_material_edit
  BEFORE UPDATE ON public.recruitment_posts
  FOR EACH ROW EXECUTE FUNCTION public.guard_recruitment_post_update();

-- 2. Tighten contact_requests_update RLS:
-- Requester may only cancel their own pending request; recipient may only reject.
-- Accepting MUST go through accept_contact_request(p_request_id) RPC.
DROP POLICY IF EXISTS "contact_requests_update" ON public.contact_requests;

CREATE POLICY "contact_requests_requester_cancel" ON public.contact_requests
  FOR UPDATE TO authenticated
  USING (requester_id = auth.uid() AND status = 'pending')
  WITH CHECK (requester_id = auth.uid() AND status = 'cancelled');

CREATE POLICY "contact_requests_recipient_reject" ON public.contact_requests
  FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid() AND status = 'pending')
  WITH CHECK (recipient_id = auth.uid() AND status = 'rejected');

-- 3. Harden get_recommended_project_groups SECURITY DEFINER against cross-user IDOR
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
