-- Migration 0008: Reference academic hierarchy & normalized skills catalog
-- NOTE: Does NOT seed fake official HUTECH courses. Courses are imported via scripts/import-courses or Admin wizard.

INSERT INTO public.universities (id, code, name, short_name)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'HUTECH', 'Trường Đại học Công nghệ TP.HCM (Dữ liệu tham chiếu)', 'HUTECH')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.faculties (id, university_id, code, name)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'VJIT', 'Viện Công nghệ Việt - Hàn'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'FIT', 'Khoa Công nghệ thông tin')
ON CONFLICT (university_id, code) DO NOTHING;

INSERT INTO public.majors (id, university_id, faculty_id, code, name, curriculum_version)
VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'CNTT', 'Công nghệ thông tin', 'HUTECH-VJIT-CNTT'),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'KTPM', 'Kỹ thuật phần mềm', 'HUTECH-FIT-KTPM'),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'ATTT', 'An toàn thông tin', 'HUTECH-FIT-ATTT'),
  ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'KHMT', 'Khoa học máy tính', 'HUTECH-FIT-KHMT')
ON CONFLICT (university_id, code) DO NOTHING;

INSERT INTO public.academic_terms (id, university_id, code, name, starts_on, ends_on)
VALUES
  ('44444444-4444-4444-8444-444444444401', '11111111-1111-4111-8111-111111111101', '2026-2027-HK2', 'Học kỳ 2 (2026–2027)', '2027-01-11', '2027-05-15'),
  ('44444444-4444-4444-8444-444444444402', '11111111-1111-4111-8111-111111111101', '2026-2027-HK3', 'Học kỳ hè (2026–2027)', '2027-06-01', '2027-08-15'),
  ('44444444-4444-4444-8444-444444444403', '11111111-1111-4111-8111-111111111101', '2027-2028-HK1', 'Học kỳ 1 (2027–2028)', '2027-09-06', '2027-12-24')
ON CONFLICT (university_id, code) DO NOTHING;

INSERT INTO public.skills (slug, name, category) VALUES
  ('react', 'React', 'Frontend'),
  ('nextjs', 'Next.js', 'Frontend'),
  ('typescript', 'TypeScript', 'Frontend'),
  ('tailwind-css', 'Tailwind CSS', 'Frontend'),
  ('vue', 'Vue.js', 'Frontend'),
  ('html-css', 'HTML/CSS', 'Frontend'),
  ('nodejs', 'Node.js', 'Backend'),
  ('java', 'Java', 'Backend'),
  ('spring-boot', 'Spring Boot', 'Backend'),
  ('csharp', 'C#', 'Backend'),
  ('dotnet', '.NET', 'Backend'),
  ('python', 'Python', 'Backend'),
  ('fastapi', 'FastAPI', 'Backend'),
  ('postgresql', 'PostgreSQL', 'Data'),
  ('sql-server', 'SQL Server', 'Data'),
  ('mongodb', 'MongoDB', 'Data'),
  ('data-analysis', 'Phân tích dữ liệu', 'Data'),
  ('machine-learning', 'Machine Learning', 'AI'),
  ('deep-learning', 'Deep Learning', 'AI'),
  ('computer-vision', 'Computer Vision', 'AI'),
  ('nlp', 'Xử lý ngôn ngữ tự nhiên', 'AI'),
  ('react-native', 'React Native', 'Mobile'),
  ('flutter', 'Flutter', 'Mobile'),
  ('android-kotlin', 'Android (Kotlin)', 'Mobile'),
  ('ui-ux', 'UI/UX', 'UI/UX'),
  ('figma', 'Figma', 'UI/UX'),
  ('unity', 'Unity', 'Game'),
  ('unreal-engine', 'Unreal Engine', 'Game'),
  ('docker', 'Docker', 'DevOps'),
  ('git', 'Git', 'DevOps'),
  ('github-actions', 'GitHub Actions', 'DevOps'),
  ('linux', 'Linux', 'DevOps'),
  ('cybersecurity', 'An toàn mạng', 'Other'),
  ('testing-qa', 'Kiểm thử phần mềm', 'Other')
ON CONFLICT (slug) DO NOTHING;
