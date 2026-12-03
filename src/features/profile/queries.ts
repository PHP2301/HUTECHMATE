import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AcademicTermRow, FacultyRow, MajorRow, ProfileRow, SkillRow, UniversityRow } from "@/types/database";

export interface ProfileReferenceData {
  universities: UniversityRow[];
  faculties: FacultyRow[];
  majors: MajorRow[];
  terms: AcademicTermRow[];
  skills: SkillRow[];
}

export interface FullUserProfile {
  profile: ProfileRow | null;
  privateInfo: {
    email: string;
    studentCode: string | null;
    phone: string | null;
    deletionRequestedAt: string | null;
  } | null;
  selectedSkillIds: string[];
}

export async function getProfileReferenceData(): Promise<ProfileReferenceData> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { universities: [], faculties: [], majors: [], terms: [], skills: [] };
  }

  const [uniRes, facRes, majRes, termRes, skillRes] = await Promise.all([
    supabase.from("universities").select("id, code, name, short_name, allowed_email_domains, is_active").eq("is_active", true).order("name"),
    supabase.from("faculties").select("id, university_id, code, name, is_active").eq("is_active", true).order("name"),
    supabase.from("majors").select("id, university_id, faculty_id, code, name, curriculum_version, is_active").eq("is_active", true).order("name"),
    supabase.from("academic_terms").select("id, university_id, code, name, starts_on, ends_on, is_active").eq("is_active", true).order("code", { ascending: false }),
    supabase.from("skills").select("id, slug, name, category, is_active").eq("is_active", true).order("category").order("name"),
  ]);

  return {
    universities: (uniRes.data ?? []) as UniversityRow[],
    faculties: (facRes.data ?? []) as FacultyRow[],
    majors: (majRes.data ?? []) as MajorRow[],
    terms: (termRes.data ?? []) as AcademicTermRow[],
    skills: (skillRes.data ?? []) as SkillRow[],
  };
}

export async function getMyFullProfile(userId: string): Promise<FullUserProfile> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { profile: null, privateInfo: null, selectedSkillIds: [] };
  }

  const [profileRes, privateRes, skillsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("profile_private").select("email, student_code, phone, deletion_requested_at").eq("user_id", userId).maybeSingle(),
    supabase.from("user_skills").select("skill_id").eq("user_id", userId),
  ]);

  return {
    profile: (profileRes.data ?? null) as ProfileRow | null,
    privateInfo: privateRes.data
      ? {
          email: privateRes.data.email,
          studentCode: privateRes.data.student_code,
          phone: privateRes.data.phone,
          deletionRequestedAt: privateRes.data.deletion_requested_at,
        }
      : null,
    selectedSkillIds: (skillsRes.data ?? []).map((row: { skill_id: string }) => row.skill_id),
  };
}
