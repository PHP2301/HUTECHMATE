-- Migration 0011: Fix RLS mutual recursion between study_groups <-> study_group_members and project_groups <-> project_group_members

CREATE OR REPLACE FUNCTION public.is_study_group_member(
  p_study_group_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_user_id IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.study_group_members sgm
      WHERE sgm.study_group_id = p_study_group_id
        AND sgm.user_id = p_user_id
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.is_project_group_member(
  p_project_group_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_user_id IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.project_group_members pgm
      WHERE pgm.project_group_id = p_project_group_id
        AND pgm.user_id = p_user_id
        AND pgm.left_at IS NULL
        AND pgm.removed_at IS NULL
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.is_study_group_member(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_study_group_member(uuid, uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.is_project_group_member(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_project_group_member(uuid, uuid) TO anon, authenticated;

-- Replace recursive SELECT policies on study_groups & project_groups
DROP POLICY IF EXISTS "study_groups_select" ON public.study_groups;
CREATE POLICY "study_groups_select" ON public.study_groups
  FOR SELECT USING (
    moderation_status = 'approved'
    OR creator_id = auth.uid()
    OR public.is_admin()
    OR public.is_study_group_member(id)
  );

DROP POLICY IF EXISTS "project_groups_select" ON public.project_groups;
CREATE POLICY "project_groups_select" ON public.project_groups
  FOR SELECT USING (
    moderation_status = 'approved'
    OR leader_id = auth.uid()
    OR public.is_admin()
    OR public.is_project_group_member(id)
  );
