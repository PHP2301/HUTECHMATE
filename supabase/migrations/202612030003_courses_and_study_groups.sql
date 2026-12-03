-- Migration 0003: Courses catalog (supports 0-credit courses, no grade columns), import batches, and study groups

CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  major_id uuid REFERENCES public.majors(id) ON DELETE SET NULL,
  code text NOT NULL CHECK (char_length(btrim(code)) BETWEEN 2 AND 32),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 200),
  credits integer NOT NULL CHECK (credits >= 0 AND credits <= 30),
  recommended_semester smallint CHECK (recommended_semester IS NULL OR (recommended_semester BETWEEN 1 AND 12)),
  curriculum_version text NOT NULL DEFAULT 'HUTECH-VJIT-CNTT',
  category public.course_category NOT NULL DEFAULT 'core',
  allow_study_group boolean NOT NULL DEFAULT true,
  linked_project_type public.project_type,
  is_demo boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  search_text text GENERATED ALWAYS AS (public.normalize_vi_search(code || ' ' || name)) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (university_id, code)
);

CREATE TABLE public.import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('csv', 'xlsx')),
  total_rows integer NOT NULL DEFAULT 0 CHECK (total_rows >= 0),
  inserted_count integer NOT NULL DEFAULT 0 CHECK (inserted_count >= 0),
  updated_count integer NOT NULL DEFAULT 0 CHECK (updated_count >= 0),
  skipped_count integer NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  error_count integer NOT NULL DEFAULT 0 CHECK (error_count >= 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.study_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 4 AND 140),
  demand_reason public.study_demand_reason NOT NULL DEFAULT 'accelerate',
  description text CHECK (description IS NULL OR char_length(description) <= 1000),
  target_size integer NOT NULL CHECK (target_size BETWEEN 5 AND 120),
  max_size integer NOT NULL CHECK (max_size BETWEEN 5 AND 150 AND max_size >= target_size),
  moderation_status public.moderation_status NOT NULL DEFAULT 'pending',
  operational_status public.study_group_status NOT NULL DEFAULT 'recruiting',
  rejection_reason text,
  moderated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  moderated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.study_group_members (
  study_group_id uuid NOT NULL REFERENCES public.study_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  demand_reason public.study_demand_reason NOT NULL DEFAULT 'accelerate',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (study_group_id, user_id)
);

-- Indexes
CREATE INDEX idx_courses_university_active ON public.courses(university_id, is_active);
CREATE INDEX idx_courses_category_credits ON public.courses(category, credits);
CREATE INDEX idx_courses_search_trgm ON public.courses USING gin(search_text gin_trgm_ops);
CREATE INDEX idx_study_groups_course_mod_op ON public.study_groups(course_id, moderation_status, operational_status);
CREATE INDEX idx_study_groups_creator ON public.study_groups(creator_id);
CREATE INDEX idx_study_group_members_user ON public.study_group_members(user_id);

CREATE TRIGGER trg_courses_updated_at BEFORE UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_study_groups_updated_at BEFORE UPDATE ON public.study_groups FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
