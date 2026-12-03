-- Migration 0007: Row Level Security (100% tables), least-privilege grants, and Realtime publication

-- Enable RLS on ALL public tables
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.majors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_private ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_required_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruitment_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_events ENABLE ROW LEVEL SECURITY;

-- Reference tables: public read, admin write
CREATE POLICY "ref_universities_read" ON public.universities FOR SELECT USING (true);
CREATE POLICY "ref_universities_admin" ON public.universities FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "ref_faculties_read" ON public.faculties FOR SELECT USING (true);
CREATE POLICY "ref_faculties_admin" ON public.faculties FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "ref_majors_read" ON public.majors FOR SELECT USING (true);
CREATE POLICY "ref_majors_admin" ON public.majors FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "ref_terms_read" ON public.academic_terms FOR SELECT USING (true);
CREATE POLICY "ref_terms_admin" ON public.academic_terms FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "ref_skills_read" ON public.skills FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "ref_skills_admin" ON public.skills FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Courses: students & public read active courses; ONLY admin can insert/update/delete
CREATE POLICY "courses_read" ON public.courses FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "courses_admin_write" ON public.courses FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Import batches: admin only
CREATE POLICY "import_batches_admin" ON public.import_batches FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Profiles: authenticated read active profiles, owner update own non-status profile fields
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated
  USING (account_status = 'active' OR id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND account_status = 'active')
  WITH CHECK (id = auth.uid() AND account_status = 'active');

CREATE POLICY "profiles_admin_update" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Profile private: strictly owner only (not exposed publicly)
CREATE POLICY "profile_private_own_select" ON public.profile_private
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "profile_private_own_update" ON public.profile_private
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- User roles: owner can read own role; ONLY admin can read/modify roles (students CANNOT escalate)
CREATE POLICY "user_roles_select_own" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "user_roles_admin_manage" ON public.user_roles
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- User skills: authenticated read, owner manage own
CREATE POLICY "user_skills_select" ON public.user_skills FOR SELECT TO authenticated USING (true);
CREATE POLICY "user_skills_insert_own" ON public.user_skills
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_active_user());
CREATE POLICY "user_skills_delete_own" ON public.user_skills
  FOR DELETE TO authenticated USING (user_id = auth.uid() AND public.is_active_user());

-- Study groups: approved groups visible to authenticated/public; pending/rejected only to creator, members, or admin
CREATE POLICY "study_groups_select" ON public.study_groups
  FOR SELECT USING (
    moderation_status = 'approved'
    OR creator_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.study_group_members sgm
      WHERE sgm.study_group_id = id AND sgm.user_id = auth.uid()
    )
  );

CREATE POLICY "study_groups_insert_active" ON public.study_groups
  FOR INSERT TO authenticated
  WITH CHECK (
    creator_id = auth.uid()
    AND public.is_active_user()
    AND moderation_status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.courses c
      WHERE c.id = course_id AND c.is_active = true AND c.allow_study_group = true
    )
  );

CREATE POLICY "study_groups_update_creator" ON public.study_groups
  FOR UPDATE TO authenticated
  USING ((creator_id = auth.uid() AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((creator_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "study_group_members_select" ON public.study_group_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.study_groups sg
      WHERE sg.id = study_group_id AND (sg.moderation_status = 'approved' OR sg.creator_id = auth.uid())
    )
  );

-- Project groups & skills
CREATE POLICY "project_groups_select" ON public.project_groups
  FOR SELECT USING (
    moderation_status = 'approved'
    OR leader_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.project_group_members pgm
      WHERE pgm.project_group_id = id AND pgm.user_id = auth.uid() AND pgm.left_at IS NULL AND pgm.removed_at IS NULL
    )
  );

CREATE POLICY "project_groups_update_leader" ON public.project_groups
  FOR UPDATE TO authenticated
  USING ((leader_id = auth.uid() AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((leader_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "project_group_members_select" ON public.project_group_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.project_groups pg
      WHERE pg.id = project_group_id AND (pg.moderation_status = 'approved' OR pg.leader_id = auth.uid())
    )
  );

CREATE POLICY "project_required_skills_select" ON public.project_required_skills
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.project_groups pg
      WHERE pg.id = project_group_id AND (pg.moderation_status = 'approved' OR pg.leader_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY "project_required_skills_leader_write" ON public.project_required_skills
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.project_groups pg
      WHERE pg.id = project_group_id AND pg.leader_id = auth.uid() AND public.is_active_user()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.project_groups pg
      WHERE pg.id = project_group_id AND pg.leader_id = auth.uid() AND public.is_active_user()
    )
  );

-- Recruitment posts
CREATE POLICY "recruitment_posts_select" ON public.recruitment_posts
  FOR SELECT USING (moderation_status = 'approved' OR author_id = auth.uid() OR public.is_admin());

CREATE POLICY "recruitment_posts_insert" ON public.recruitment_posts
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND public.is_active_user() AND moderation_status = 'pending');

CREATE POLICY "recruitment_posts_update" ON public.recruitment_posts
  FOR UPDATE TO authenticated
  USING ((author_id = auth.uid() AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((author_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

-- Join requests: visible to applicant and group leader
CREATE POLICY "join_requests_select" ON public.join_requests
  FOR SELECT TO authenticated
  USING (
    applicant_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.project_groups pg
      WHERE pg.id = project_group_id AND pg.leader_id = auth.uid()
    )
  );

CREATE POLICY "join_requests_insert_applicant" ON public.join_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    applicant_id = auth.uid()
    AND public.is_active_user()
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.project_groups pg
      WHERE pg.id = project_group_id
        AND pg.moderation_status = 'approved'
        AND pg.operational_status = 'recruiting'
        AND pg.leader_id <> auth.uid()
    )
  );

CREATE POLICY "join_requests_withdraw_applicant" ON public.join_requests
  FOR UPDATE TO authenticated
  USING (applicant_id = auth.uid() AND status = 'pending')
  WITH CHECK (applicant_id = auth.uid() AND status = 'withdrawn');

-- Contact requests: strictly requester and recipient
CREATE POLICY "contact_requests_select" ON public.contact_requests
  FOR SELECT TO authenticated
  USING (requester_id = auth.uid() OR recipient_id = auth.uid());

CREATE POLICY "contact_requests_insert" ON public.contact_requests
  FOR INSERT TO authenticated
  WITH CHECK (requester_id = auth.uid() AND public.is_active_user() AND status = 'pending');

CREATE POLICY "contact_requests_update" ON public.contact_requests
  FOR UPDATE TO authenticated
  USING (requester_id = auth.uid() OR recipient_id = auth.uid())
  WITH CHECK (requester_id = auth.uid() OR recipient_id = auth.uid());

-- Conversations & Messages: STRICT active membership only (Admin does NOT get blanket read access!)
CREATE POLICY "conversations_select_active_member" ON public.conversations
  FOR SELECT TO authenticated
  USING (public.is_active_conversation_member(id));

CREATE POLICY "conversation_members_select" ON public.conversation_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_active_conversation_member(conversation_id));

CREATE POLICY "conversation_members_update_read" ON public.conversation_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND left_at IS NULL)
  WITH CHECK (user_id = auth.uid() AND left_at IS NULL);

CREATE POLICY "messages_select_active_member" ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_active_conversation_member(conversation_id));

CREATE POLICY "messages_insert_active_member" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND public.is_active_user()
    AND public.is_active_conversation_member(conversation_id)
  );

-- Notifications: recipient only
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT TO authenticated USING (recipient_id = auth.uid());
CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE TO authenticated USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());

-- Moderation logs: admin read only
CREATE POLICY "moderation_logs_admin_select" ON public.moderation_logs
  FOR SELECT TO authenticated USING (public.is_admin());

-- Reports: reporter sees own; admin manages all
CREATE POLICY "reports_select" ON public.reports
  FOR SELECT TO authenticated USING (reporter_id = auth.uid() OR public.is_admin());
CREATE POLICY "reports_insert" ON public.reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid() AND public.is_active_user() AND status = 'pending');
CREATE POLICY "reports_admin_update" ON public.reports
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Rate limit events: no direct client reads/writes
CREATE POLICY "rate_limit_no_direct_access" ON public.rate_limit_events
  FOR SELECT TO authenticated USING (false);

-- Least-privilege function execution grants
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.join_study_group(uuid, public.study_demand_reason) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_study_group(uuid, public.study_demand_reason) TO authenticated;

REVOKE ALL ON FUNCTION public.leave_study_group(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.leave_study_group(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.create_project_group_with_leader(uuid, uuid, uuid, uuid, text, public.project_type, text, text[], integer, date, uuid[], uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_project_group_with_leader(uuid, uuid, uuid, uuid, text, public.project_type, text, text[], integer, date, uuid[], uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.accept_join_request(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_join_request(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.reject_join_request(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reject_join_request(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.remove_project_member(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.remove_project_member(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.transfer_project_leadership(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transfer_project_leadership(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.accept_contact_request(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_contact_request(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.send_message_idempotent(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_message_idempotent(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.moderate_entity(text, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moderate_entity(text, uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_recommended_project_groups(uuid, public.project_type, uuid, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_recommended_project_groups(uuid, public.project_type, uuid, integer, integer) TO authenticated;

-- Enable Realtime on messages and notifications
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
