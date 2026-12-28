-- Resources and events are private until their author opts in and an admin approves.
CREATE TABLE public.campus_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 120 AND title !~ '[[:cntrl:]]'),
  url text NOT NULL CHECK (char_length(url) <= 1000 AND url ~ '^https://[^[:space:]/@]+([/?#][^[:space:]]*)?$'),
  course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  event_date date,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'pending', 'published', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(course_id, event_date) = 1)
);
CREATE INDEX campus_by_course ON public.campus_items(course_id, created_at DESC);
CREATE INDEX campus_by_owner ON public.campus_items(owner_id);
CREATE INDEX campus_by_event ON public.campus_items(event_date) WHERE event_date IS NOT NULL;
ALTER TABLE public.campus_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.campus_items FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.campus_items TO authenticated;
GRANT INSERT (title, url, course_id, event_date, visibility), UPDATE (visibility) ON public.campus_items TO authenticated;

CREATE POLICY campus_read ON public.campus_items FOR SELECT TO authenticated USING (
  public.is_active_user() AND (
    owner_id = auth.uid()
    OR (visibility = 'published' AND public.is_active_user(owner_id))
    OR (visibility IN ('pending','published','rejected') AND public.is_admin())
  )
);
CREATE POLICY campus_add ON public.campus_items FOR INSERT TO authenticated WITH CHECK (
  public.is_active_user() AND owner_id = auth.uid() AND visibility IN ('private','pending')
  AND (course_id IS NULL OR EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.is_active))
  AND (event_date IS NULL OR event_date >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)
);
CREATE POLICY campus_review ON public.campus_items FOR UPDATE TO authenticated
  USING (public.is_admin() AND public.is_active_user() AND visibility = 'pending')
  WITH CHECK (visibility IN ('published', 'rejected'));
CREATE POLICY campus_remove ON public.campus_items FOR DELETE TO authenticated USING (
  public.is_active_user() AND (owner_id = auth.uid() OR (public.is_admin() AND visibility IN ('pending','published')))
);
