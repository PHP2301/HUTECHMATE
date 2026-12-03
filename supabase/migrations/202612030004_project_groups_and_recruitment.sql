-- Migration 0004: Project groups, required/preferred skills, recruitment posts, and join requests

CREATE TABLE public.project_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  major_id uuid NOT NULL REFERENCES public.majors(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  leader_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 4 AND 140),
  project_type public.project_type NOT NULL,
  summary text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 10 AND 1200),
  recruiting_roles text[] NOT NULL DEFAULT '{}',
  max_members integer NOT NULL DEFAULT 4 CHECK (max_members BETWEEN 2 AND 10),
  recruitment_deadline date,
  moderation_status public.moderation_status NOT NULL DEFAULT 'pending',
  operational_status public.project_group_status NOT NULL DEFAULT 'recruiting',
  rejection_reason text,
  moderated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  moderated_at timestamptz,
  search_text text GENERATED ALWAYS AS (public.normalize_vi_search(title || ' ' || summary)) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.project_group_members (
  project_group_id uuid NOT NULL REFERENCES public.project_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role public.project_member_role NOT NULL DEFAULT 'member',
  position_label text CHECK (position_label IS NULL OR char_length(position_label) <= 80),
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz,
  removed_at timestamptz,
  PRIMARY KEY (project_group_id, user_id)
);

CREATE TABLE public.project_required_skills (
  project_group_id uuid NOT NULL REFERENCES public.project_groups(id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  requirement_level public.skill_requirement_level NOT NULL DEFAULT 'required',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_group_id, skill_id)
);

CREATE TABLE public.recruitment_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  post_type public.recruitment_post_type NOT NULL,
  project_group_id uuid REFERENCES public.project_groups(id) ON DELETE CASCADE,
  major_id uuid REFERENCES public.majors(id) ON DELETE SET NULL,
  project_type public.project_type NOT NULL DEFAULT 'specialized',
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 5 AND 140),
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 10 AND 1500),
  desired_roles text[] NOT NULL DEFAULT '{}',
  moderation_status public.moderation_status NOT NULL DEFAULT 'pending',
  is_open boolean NOT NULL DEFAULT true,
  rejection_reason text,
  moderated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  moderated_at timestamptz,
  search_text text GENERATED ALWAYS AS (public.normalize_vi_search(title || ' ' || content)) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_recruiting_members_has_group CHECK (
    (post_type = 'recruiting_members' AND project_group_id IS NOT NULL)
    OR post_type = 'seeking_group'
  )
);

CREATE TABLE public.join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_group_id uuid NOT NULL REFERENCES public.project_groups(id) ON DELETE CASCADE,
  applicant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  desired_role text NOT NULL CHECK (char_length(btrim(desired_role)) BETWEEN 2 AND 80),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 5 AND 600),
  status public.join_request_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text CHECK (review_note IS NULL OR char_length(review_note) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate active pending join requests per student per group
CREATE UNIQUE INDEX idx_join_requests_unique_pending
  ON public.join_requests(project_group_id, applicant_id)
  WHERE status = 'pending';

-- Indexes
CREATE INDEX idx_project_groups_filter ON public.project_groups(project_type, major_id, moderation_status, operational_status);
CREATE INDEX idx_project_groups_leader ON public.project_groups(leader_id);
CREATE INDEX idx_project_groups_search_trgm ON public.project_groups USING gin(search_text gin_trgm_ops);
CREATE INDEX idx_project_group_members_active ON public.project_group_members(user_id) WHERE left_at IS NULL AND removed_at IS NULL;
CREATE INDEX idx_project_required_skills_skill ON public.project_required_skills(skill_id, requirement_level);
CREATE INDEX idx_recruitment_posts_filter ON public.recruitment_posts(post_type, project_type, moderation_status, is_open);
CREATE INDEX idx_recruitment_posts_search_trgm ON public.recruitment_posts USING gin(search_text gin_trgm_ops);
CREATE INDEX idx_join_requests_group_status ON public.join_requests(project_group_id, status);
CREATE INDEX idx_join_requests_applicant ON public.join_requests(applicant_id, status);

CREATE TRIGGER trg_project_groups_updated_at BEFORE UPDATE ON public.project_groups FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_recruitment_posts_updated_at BEFORE UPDATE ON public.recruitment_posts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_join_requests_updated_at BEFORE UPDATE ON public.join_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
