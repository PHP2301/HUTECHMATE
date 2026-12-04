-- Migration 0013: Automatically add study_group creator to study_group_members atomically in DB trigger
-- Eliminates dependency on SUPABASE_SERVICE_ROLE_KEY during student study group creation while keeping direct table inserts locked down.

CREATE OR REPLACE FUNCTION public.add_study_group_creator_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.study_group_members (study_group_id, user_id, demand_reason)
  VALUES (NEW.id, NEW.creator_id, NEW.demand_reason)
  ON CONFLICT (study_group_id, user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_study_groups_add_creator_member ON public.study_groups;
CREATE TRIGGER trg_study_groups_add_creator_member
  AFTER INSERT ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.add_study_group_creator_member();

-- Backfill any study groups created before this trigger existed
INSERT INTO public.study_group_members (study_group_id, user_id, demand_reason)
SELECT sg.id, sg.creator_id, sg.demand_reason
FROM public.study_groups sg
ON CONFLICT (study_group_id, user_id) DO NOTHING;
