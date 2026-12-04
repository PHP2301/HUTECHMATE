-- Migration 0010: Explicit least-privilege table grants for anon & authenticated roles
-- RLS policies enforce row-level authorization; explicit SQL grants enable PostgREST access only on permitted tables/verbs.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 1. Publicly readable reference & approved catalog tables (anon: SELECT only)
GRANT SELECT ON TABLE
  public.universities,
  public.faculties,
  public.majors,
  public.academic_terms,
  public.skills,
  public.courses,
  public.study_groups,
  public.study_group_members,
  public.project_groups,
  public.project_group_members,
  public.project_required_skills,
  public.recruitment_posts
TO anon;

-- Ensure anon has ZERO privileges on private/admin/messaging tables
REVOKE ALL ON TABLE
  public.profiles,
  public.profile_private,
  public.user_roles,
  public.user_skills,
  public.import_batches,
  public.join_requests,
  public.contact_requests,
  public.conversations,
  public.conversation_members,
  public.messages,
  public.notifications,
  public.moderation_logs,
  public.reports,
  public.rate_limit_events
FROM anon;

-- 2. Authenticated role least-privilege table grants (strictly gated by RLS policies + triggers)
-- Reference & catalog (Admin writes guarded by is_admin() RLS policy)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.universities,
  public.faculties,
  public.majors,
  public.academic_terms,
  public.skills,
  public.courses
TO authenticated;

GRANT SELECT, INSERT ON TABLE public.import_batches TO authenticated;

-- Profiles & skills (owner-only updates guarded by RLS; no direct DELETE)
GRANT SELECT, UPDATE ON TABLE public.profiles, public.profile_private TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_roles TO authenticated; -- RLS restricts writes strictly to is_admin()
GRANT SELECT, INSERT, DELETE ON TABLE public.user_skills TO authenticated;

-- Study groups, project groups, recruitment, join requests
GRANT SELECT, INSERT, UPDATE ON TABLE
  public.study_groups,
  public.project_groups,
  public.recruitment_posts,
  public.join_requests
TO authenticated;

GRANT SELECT ON TABLE
  public.study_group_members,
  public.project_group_members
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.project_required_skills TO authenticated;

-- Chat, contact requests, notifications (mutations guarded by RLS + SECURITY DEFINER RPCs)
GRANT SELECT, INSERT, UPDATE ON TABLE public.contact_requests TO authenticated;
GRANT SELECT ON TABLE public.conversations TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.conversation_members TO authenticated;
GRANT SELECT, INSERT ON TABLE public.messages TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.notifications TO authenticated;

-- Moderation & reports (moderation_logs read-only for Admin via RLS; rate_limit_events no direct access)
GRANT SELECT ON TABLE public.moderation_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.reports TO authenticated;
REVOKE ALL ON TABLE public.rate_limit_events FROM authenticated;
