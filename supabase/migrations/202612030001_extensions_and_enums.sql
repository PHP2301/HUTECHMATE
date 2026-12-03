-- Migration 0001: Extensions, immutable Vietnamese search normalization, and domain enums

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Pure IMMUTABLE Vietnamese diacritic normalizer safe for GENERATED ALWAYS AS (...) STORED columns
CREATE OR REPLACE FUNCTION public.normalize_vi_search(input_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
PARALLEL SAFE
AS $$
  SELECT regexp_replace(
    lower(
      translate(
        btrim(input_text),
        'áàảãạăắằẳẵặâấầẩẫậđéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÉÈẺẼẸÊẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÚÙỦŨỤƯỨỪỬỮỰÝỲỶỸỴ',
        'aaaaaaaaaaaaaaaaadeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyaaaaaaaaaaaaaaaaadeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyy'
      )
    ),
    '\s+',
    ' ',
    'g'
  );
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('student', 'admin');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_status') THEN
    CREATE TYPE public.account_status AS ENUM ('active', 'suspended', 'deletion_requested');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'moderation_status') THEN
    CREATE TYPE public.moderation_status AS ENUM ('pending', 'approved', 'rejected', 'hidden');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'study_group_status') THEN
    CREATE TYPE public.study_group_status AS ENUM ('recruiting', 'target_reached', 'closed', 'cancelled');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'study_demand_reason') THEN
    CREATE TYPE public.study_demand_reason AS ENUM ('accelerate', 'retake', 'improve');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'project_type') THEN
    CREATE TYPE public.project_type AS ENUM ('specialized', 'graduation');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'project_group_status') THEN
    CREATE TYPE public.project_group_status AS ENUM ('recruiting', 'full', 'closed', 'cancelled');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'project_member_role') THEN
    CREATE TYPE public.project_member_role AS ENUM ('leader', 'member');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'skill_requirement_level') THEN
    CREATE TYPE public.skill_requirement_level AS ENUM ('required', 'preferred');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'recruitment_post_type') THEN
    CREATE TYPE public.recruitment_post_type AS ENUM ('seeking_group', 'recruiting_members');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'join_request_status') THEN
    CREATE TYPE public.join_request_status AS ENUM ('pending', 'accepted', 'rejected', 'withdrawn');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'contact_request_status') THEN
    CREATE TYPE public.contact_request_status AS ENUM ('pending', 'accepted', 'rejected', 'cancelled');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'conversation_type') THEN
    CREATE TYPE public.conversation_type AS ENUM ('direct', 'project_group', 'study_group');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_type') THEN
    CREATE TYPE public.notification_type AS ENUM (
      'group_approved',
      'group_rejected',
      'group_hidden',
      'post_approved',
      'post_rejected',
      'join_request_received',
      'join_request_accepted',
      'join_request_rejected',
      'study_target_reached',
      'contact_request_received',
      'contact_request_accepted',
      'new_message',
      'report_resolved'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'report_status') THEN
    CREATE TYPE public.report_status AS ENUM ('pending', 'reviewing', 'resolved', 'dismissed');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'report_target_type') THEN
    CREATE TYPE public.report_target_type AS ENUM ('study_group', 'project_group', 'recruitment_post', 'profile', 'message');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'course_category') THEN
    CREATE TYPE public.course_category AS ENUM (
      'general',
      'core',
      'elective',
      'project',
      'internship',
      'physical_education',
      'national_defense'
    );
  END IF;
END $$;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
