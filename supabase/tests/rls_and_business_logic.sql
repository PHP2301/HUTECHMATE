-- UniMate PostgreSQL RLS & Business Logic Verification Suite
-- Safe to run on local/staging DB: wrapped in BEGIN ... ROLLBACK so zero test data persists.
-- Run: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_business_logic.sql

BEGIN;

DO $$
DECLARE
  v_student_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_student_b uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_student_c uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  v_student_d uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';
  v_student_e uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5';
  v_student_f uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6';
  v_student_g uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7';
  v_admin_id  uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

  v_uni_id    uuid := '11111111-1111-4111-8111-111111111101';
  v_major_id  uuid := '33333333-3333-4333-8333-333333333301';
  v_term_id   uuid := '44444444-4444-4444-8444-444444444401';

  v_course_open_id uuid;
  v_course_gdqp_id uuid;
  v_study_group_id uuid;
  v_project_group_id uuid;
  v_project_conv_id uuid;
  v_join_req_b_id uuid;
  v_join_req_c_id uuid;
  v_contact_req_id uuid;
  v_direct_conv_id uuid;
  v_dm_msg_id uuid;
  v_msg_1_id uuid;
  v_msg_2_id uuid;
  v_client_msg_id uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
  v_dm_client_msg_id uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';

  v_count integer;
  v_status text;
  v_role text;
  v_caught boolean;
BEGIN
  -- ---------------------------------------------------------------------------
  -- 1. Fixture Setup: Create auth.users -> triggers handle_new_user()
  -- ---------------------------------------------------------------------------
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_student_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student.a.test@unimate.local', 'hash', now(), '{}'::jsonb, '{"display_name":"Sinh vien A"}'::jsonb, now(), now()),
    (v_student_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student.b.test@unimate.local', 'hash', now(), '{}'::jsonb, '{"display_name":"Sinh vien B"}'::jsonb, now(), now()),
    (v_student_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student.c.test@unimate.local', 'hash', now(), '{}'::jsonb, '{"display_name":"Sinh vien C"}'::jsonb, now(), now()),
    (v_student_d, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student.d.test@unimate.local', 'hash', now(), '{}'::jsonb, '{"display_name":"Sinh vien D"}'::jsonb, now(), now()),
    (v_student_e, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student.e.test@unimate.local', 'hash', now(), '{}'::jsonb, '{"display_name":"Sinh vien E"}'::jsonb, now(), now()),
    (v_student_f, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student.f.test@unimate.local', 'hash', now(), '{}'::jsonb, '{"display_name":"Sinh vien F"}'::jsonb, now(), now()),
    (v_student_g, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student.g.test@unimate.local', 'hash', now(), '{}'::jsonb, '{"display_name":"Sinh vien G"}'::jsonb, now(), now()),
    (v_admin_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin.test@unimate.local',     'hash', now(), '{}'::jsonb, '{"display_name":"Quan tri vien"}'::jsonb, now(), now());

  -- Promote Admin in user_roles (superuser context)
  UPDATE public.user_roles SET role = 'admin', assigned_by = v_admin_id WHERE user_id = v_admin_id;

  -- Verify default role for Student A is 'student'
  SELECT role::text INTO v_role FROM public.user_roles WHERE user_id = v_student_a;
  IF v_role <> 'student' THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Expected student role for Student A, got %', v_role;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. Admin Course Upsert (Idempotent + 0-Credit GDQP Support)
  -- ---------------------------------------------------------------------------
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);

  INSERT INTO public.courses (university_id, major_id, code, name, credits, category, allow_study_group, is_demo)
  VALUES
    (v_uni_id, v_major_id, 'TEST101', 'Lap trinh Test', 3, 'core', true, true),
    (v_uni_id, v_major_id, 'GDQP001', 'Giao duc Quoc phong Test', 0, 'national_defense', false, true)
  ON CONFLICT (university_id, code) DO UPDATE
    SET name = EXCLUDED.name, credits = EXCLUDED.credits;

  -- Re-run idempotent UPSERT on GDQP001 (0 credits)
  INSERT INTO public.courses (university_id, major_id, code, name, credits, category, allow_study_group, is_demo)
  VALUES
    (v_uni_id, v_major_id, 'GDQP001', 'Giao duc Quoc phong Test (Updated)', 0, 'national_defense', false, true)
  ON CONFLICT (university_id, code) DO UPDATE
    SET name = EXCLUDED.name, credits = EXCLUDED.credits;

  RESET ROLE;
  SELECT id INTO v_course_open_id FROM public.courses WHERE university_id = v_uni_id AND code = 'TEST101';
  SELECT id INTO v_course_gdqp_id FROM public.courses WHERE university_id = v_uni_id AND code = 'GDQP001';
  SELECT count(*) INTO v_count FROM public.courses WHERE university_id = v_uni_id AND code = 'GDQP001';
  IF v_count <> 1 OR v_course_gdqp_id IS NULL THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: 0-credit course idempotent upsert failed';
  END IF;

  -- ---------------------------------------------------------------------------
  -- 3. Student RLS Security Assertions (Role Escalation, Other Profile, Courses)
  -- ---------------------------------------------------------------------------
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_a::text, 'role', 'authenticated')::text, true);

  -- 3a. Student CANNOT escalate own role in user_roles
  v_caught := false;
  BEGIN
    UPDATE public.user_roles SET role = 'admin' WHERE user_id = v_student_a;
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  RESET ROLE;
  SELECT role::text INTO v_role FROM public.user_roles WHERE user_id = v_student_a;
  IF v_role <> 'student' THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Student A escalated role to %', v_role;
  END IF;

  -- 3b. Student A CANNOT edit Student B's profile
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_a::text, 'role', 'authenticated')::text, true);

  UPDATE public.profiles SET display_name = 'Hacked B' WHERE id = v_student_b;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Student A modified Student B profile';
  END IF;

  -- 3c. Student A CANNOT insert or update courses
  v_caught := false;
  BEGIN
    INSERT INTO public.courses (university_id, code, name, credits)
    VALUES (v_uni_id, 'HACK999', 'Mon hoc gia', 3);
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Student A was able to insert into courses';
  END IF;

  -- ---------------------------------------------------------------------------
  -- 4. Pending Groups Hidden from Non-Creators & Mandatory Moderation Reason
  -- ---------------------------------------------------------------------------
  INSERT INTO public.study_groups (course_id, term_id, creator_id, title, demand_reason, target_size, max_size, moderation_status)
  VALUES (v_course_open_id, v_term_id, v_student_a, 'Nhom hoc vuot TEST101 cho duyet', 'accelerate', 5, 6, 'pending')
  RETURNING id INTO v_study_group_id;

  INSERT INTO public.study_group_members (study_group_id, user_id, demand_reason)
  VALUES (v_study_group_id, v_student_a, 'accelerate');

  v_project_group_id := public.create_project_group_with_leader(
    v_uni_id,
    v_major_id,
    v_term_id,
    NULL,
    'Nhom do an Test Pending',
    'specialized',
    'Mo ta du an test tim thanh vien frontend va backend cho do an chuyen nganh.',
    ARRAY['Frontend', 'Backend'],
    2,
    NULL,
    ARRAY[]::uuid[],
    ARRAY[]::uuid[]
  );

  -- Switch to Student B: pending groups MUST be hidden
  PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_b::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.study_groups WHERE id = v_study_group_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Pending study group leaked to Student B';
  END IF;

  SELECT count(*) INTO v_count FROM public.project_groups WHERE id = v_project_group_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Pending project group leaked to Student B';
  END IF;

  -- Switch to Admin: test mandatory reason on reject, then approve both groups
  PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.moderate_entity('study_group', v_study_group_id, 'reject', NULL);
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%REASON_REQUIRED%' THEN
      v_caught := true;
    END IF;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Reject without reason did not fail with REASON_REQUIRED';
  END IF;

  PERFORM public.moderate_entity('study_group', v_study_group_id, 'approve', NULL);
  PERFORM public.moderate_entity('project_group', v_project_group_id, 'approve', NULL);

  -- ---------------------------------------------------------------------------
  -- 5. Study Group Capacity & target_reached Guard
  -- ---------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_b::text, 'role', 'authenticated')::text, true);
  PERFORM public.join_study_group(v_study_group_id, 'accelerate');

  PERFORM set_config('request.jwt.claim.sub', v_student_c::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_c::text, 'role', 'authenticated')::text, true);
  PERFORM public.join_study_group(v_study_group_id, 'retake');

  PERFORM set_config('request.jwt.claim.sub', v_student_d::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_d::text, 'role', 'authenticated')::text, true);
  PERFORM public.join_study_group(v_study_group_id, 'improve');

  PERFORM set_config('request.jwt.claim.sub', v_student_e::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_e::text, 'role', 'authenticated')::text, true);
  SELECT operational_status::text INTO v_status FROM public.join_study_group(v_study_group_id, 'accelerate');
  IF v_status <> 'target_reached' THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Expected target_reached on 5th member, got %', v_status;
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_student_f::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_f::text, 'role', 'authenticated')::text, true);
  PERFORM public.join_study_group(v_study_group_id, 'accelerate');

  -- 7th student exceeds max_size = 6 -> MUST raise STUDY_GROUP_FULL
  PERFORM set_config('request.jwt.claim.sub', v_student_g::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_g::text, 'role', 'authenticated')::text, true);
  v_caught := false;
  BEGIN
    PERFORM public.join_study_group(v_study_group_id, 'accelerate');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%STUDY_GROUP_FULL%' THEN
      v_caught := true;
    END IF;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Study group allowed exceeding max_size';
  END IF;

  -- ---------------------------------------------------------------------------
  -- 6. Project Group Join Capacity, Group Chat Idempotency & Immediate Revocation
  -- ---------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_b::text, 'role', 'authenticated')::text, true);
  INSERT INTO public.join_requests (project_group_id, applicant_id, desired_role, message)
  VALUES (v_project_group_id, v_student_b, 'Backend', 'Em co kinh nghiem PostgreSQL va Next.js.')
  RETURNING id INTO v_join_req_b_id;

  PERFORM set_config('request.jwt.claim.sub', v_student_c::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_c::text, 'role', 'authenticated')::text, true);
  INSERT INTO public.join_requests (project_group_id, applicant_id, desired_role, message)
  VALUES (v_project_group_id, v_student_c, 'Frontend', 'Em co kinh nghiem React va Tailwind CSS.')
  RETURNING id INTO v_join_req_c_id;

  -- Leader A accepts B (max_members = 2 -> group becomes 'full')
  PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_a::text, 'role', 'authenticated')::text, true);
  SELECT operational_status::text INTO v_status FROM public.accept_join_request(v_join_req_b_id);
  IF v_status <> 'full' THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Expected project group full at 2/2, got %', v_status;
  END IF;

  -- Leader A tries to accept C while full -> MUST fail
  v_caught := false;
  BEGIN
    PERFORM public.accept_join_request(v_join_req_c_id);
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%GROUP_NOT_RECRUITING%' OR SQLERRM LIKE '%GROUP_FULL%' THEN
      v_caught := true;
    END IF;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Project group accepted beyond max_members';
  END IF;

  RESET ROLE;
  SELECT id INTO v_project_conv_id FROM public.conversations WHERE project_group_id = v_project_group_id;

  -- Student C (non-member) blocked from sending or reading messages
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_student_c::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_c::text, 'role', 'authenticated')::text, true);
  v_caught := false;
  BEGIN
    PERFORM public.send_message_idempotent(v_project_conv_id, gen_random_uuid(), 'Tin nhan trai phep');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%FORBIDDEN%' THEN
      v_caught := true;
    END IF;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Non-member Student C sent message to project chat';
  END IF;

  -- Student B (active member) sends idempotent message twice with same client_message_id
  PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_b::text, 'role', 'authenticated')::text, true);
  SELECT id INTO v_msg_1_id FROM public.send_message_idempotent(v_project_conv_id, v_client_msg_id, 'Chao nhom do an');
  SELECT id INTO v_msg_2_id FROM public.send_message_idempotent(v_project_conv_id, v_client_msg_id, 'Chao nhom do an');
  IF v_msg_1_id <> v_msg_2_id THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Duplicate message created for same client_message_id';
  END IF;

  -- Leader A removes Student B -> Student B immediately loses read & write access
  PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_a::text, 'role', 'authenticated')::text, true);
  PERFORM public.remove_project_member(v_project_group_id, v_student_b);

  PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_b::text, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_count FROM public.messages WHERE conversation_id = v_project_conv_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Removed member Student B still reads project messages';
  END IF;

  v_caught := false;
  BEGIN
    PERFORM public.send_message_idempotent(v_project_conv_id, gen_random_uuid(), 'Tin nhan sau khi bi xoa');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%FORBIDDEN%' THEN
      v_caught := true;
    END IF;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Removed member Student B was still able to send message';
  END IF;

  -- ---------------------------------------------------------------------------
  -- 7. Direct 1-1 Chat & Admin Privacy Boundary (No Blanket DM Read Access)
  -- ---------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_a::text, 'role', 'authenticated')::text, true);
  INSERT INTO public.contact_requests (requester_id, recipient_id, intro_message)
  VALUES (v_student_a, v_student_b, 'Chao ban, minh muon trao doi ve do an.')
  RETURNING id INTO v_contact_req_id;

  PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_b::text, 'role', 'authenticated')::text, true);
  v_direct_conv_id := public.accept_contact_request(v_contact_req_id);

  PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_a::text, 'role', 'authenticated')::text, true);
  SELECT id INTO v_dm_msg_id FROM public.send_message_idempotent(v_direct_conv_id, v_dm_client_msg_id, 'Tin nhan rieng tu A gui B');

  -- Admin CANNOT read private un-reported DMs via RLS
  PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_count FROM public.messages WHERE conversation_id = v_direct_conv_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Admin gained blanket read access to private DM messages!';
  END IF;

  -- Student B reports that specific message with bounded evidence_snapshot; Admin CAN inspect report
  PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_b::text, 'role', 'authenticated')::text, true);
  INSERT INTO public.reports (reporter_id, target_type, target_id, reason, evidence_snapshot)
  VALUES (
    v_student_b,
    'message',
    v_dm_msg_id,
    'Ngon tu khong phu hop',
    jsonb_build_object('messageId', v_dm_msg_id, 'bodyExcerpt', 'Tin nhan rieng tu A gui B')
  );

  PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_count FROM public.reports WHERE target_id = v_dm_msg_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'ASSERTION_FAILED: Admin could not read reported message snapshot in reports table';
  END IF;

  RAISE NOTICE 'ALL_RLS_AND_BUSINESS_LOGIC_ASSERTIONS_PASSED';
END $$;

ROLLBACK;
