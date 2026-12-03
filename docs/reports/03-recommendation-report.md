# Member 03 — Wave 2 Implementation & Recommendation Report

**Role:** Member 03 (Full-stack & Recommendation Engineer)  
**Scope:** Courses catalog & CSV/XLSX import pipeline, Study Groups, Project Groups, Recruitment Board, My Groups, and Explainable Skill-Matching Recommendation Engine.

---

## 1. Implemented Modules & Routes

### 1.1 Courses & Import Pipeline
- `src/features/courses/schemas.ts`: Zod validation (`courseFilterSchema`, `courseColumnMappingSchema`, `courseImportRowSchema`, `courseRawRowNoGradesSchema`, `commitCourseImportSchema`, `toggleCourseStudyGroupSchema`) and forbidden personal grade/GPA column detection (`isForbiddenGradeColumn`, `detectForbiddenGradeColumns`, `stripForbiddenGradeColumns`). Supports `credits >= 0` (including 0-credit GDQP courses).
- `src/features/courses/parser.ts`: Real CSV (`papaparse`, UTF-8 BOM stripped) and XLSX (`exceljs`) parser (`parseRawCourseFile`, `validateAndBuildCourseImportPreview`, `deduplicateValidatedCourses`, `buildCourseUpsertPayload`, `computeCatalogCreditSummary`, `resolveCoursePolicy`, `verifyHutech58CourseChecklist`).
- `src/features/courses/queries.ts` & `src/features/courses/actions.ts`: Diacritic-insensitive Vietnamese search (`listCourses`, `getCourseById`), Admin 8-step import actions (`previewCourseImportAction`, `commitCourseImportAction`) with idempotent UPSERT on `(university_id, code)` and `import_batches` audit logging, plus `toggleCourseStudyGroupAction`.
- `src/features/courses/components/courses-browser.tsx` & `src/features/courses/components/course-import-wizard.tsx`: Interactive course/study-group filter browser and 8-step Admin import wizard.
- `scripts/import-courses/import.ts`: CLI importer (`npm run import:courses -- --file <path> [--dry-run] [--demo] [--allow-strip-grades] [--verify-hutech58]`).
- Routes: `src/app/(app)/courses/page.tsx`, `src/app/(app)/courses/[id]/page.tsx`.
- Demo fixture: `data/demo_courses_sample.csv` (13 rows clearly tagged `[DEMO]` / `is_demo = true` for automated testing only).

### 1.2 Study Groups
- `src/features/study-groups/schemas.ts`: `createStudyGroupSchema` (`maxSize >= targetSize`), `evaluateStudyGroupCourseEligibility` (enforces active DB course with `allowStudyGroup === true` and routes `CMP436` -> `/projects/new?type=specialized`, `CMP497` -> `/projects/new?type=graduation`), and `getStudyGroupStatusLabel` (displays `"Đã đạt sĩ số đề xuất"` for `target_reached`, never `"Nhà trường đã mở lớp"`).
- `src/features/study-groups/queries.ts` & `src/features/study-groups/actions.ts`: `listStudyGroups`, `getStudyGroupById`, `listMyStudyGroups`, `createStudyGroupAction`, `joinStudyGroupAction` (RPC `join_study_group`), `leaveStudyGroupAction` (RPC `leave_study_group`), `closeStudyGroupAction`.
- Components & Routes: `src/features/study-groups/components/create-study-group-form.tsx`, `src/features/study-groups/components/study-group-detail-actions.tsx`, `src/app/(app)/study-groups/page.tsx`, `src/app/(app)/study-groups/new/page.tsx`, `src/app/(app)/study-groups/[id]/page.tsx`.

### 1.3 Project Groups & Recruitment Board & My Groups
- `src/features/project-groups/schemas.ts`, `queries.ts`, `actions.ts`: `createProjectGroupAction` (RPC `create_project_group_with_leader`), `submitJoinRequestAction`, `acceptJoinRequestAction` (RPC `accept_join_request`), `rejectJoinRequestAction` (RPC `reject_join_request`), `withdrawJoinRequestAction`, `removeProjectMemberAction` / `leaveProjectGroupAction` (RPC `remove_project_member`), `transferLeadershipAction` (RPC `transfer_project_leadership`), `closeProjectGroupAction`, `listProjectGroups` (filters by type, major, skill, role, missing slots), `getProjectGroupById`, `listMyProjectGroups`.
- Components & Routes for Projects:
  - `src/features/project-groups/components/projects-browser.tsx` & `src/app/(app)/projects/page.tsx`
  - `src/features/project-groups/components/create-project-group-form.tsx` & `src/app/(app)/projects/new/page.tsx`
  - `src/features/project-groups/components/project-group-detail-client.tsx` & `src/app/(app)/projects/[id]/page.tsx`
- Recruitment Board: `src/features/recruitment/schemas.ts`, `queries.ts`, `actions.ts`, `src/features/recruitment/components/recruitment-board.tsx`, `src/app/(app)/recruitment/page.tsx` (`seeking_group` & `recruiting_members` posts with moderation status visibility, contact requests, and reporting).
- My Groups: `src/features/project-groups/components/my-groups-client.tsx` & `src/app/(app)/my-groups/page.tsx` (joined/created project & study groups, incoming/outgoing join requests with withdraw/accept/reject, and user's recruitment posts).

---

## 2. Explainable Recommendation Formula (No LLM / AI APIs)

Implemented identically in PostgreSQL (`public.get_recommended_project_groups` in `supabase/migrations/202612030006_functions_transactions_and_recommendation.sql`) and TypeScript (`src/features/recommendations/engine.ts`, queried via `src/features/recommendations/queries.ts`):

- **Weights:** `REQUIRED_SKILL_WEIGHT = 2`, `PREFERRED_SKILL_WEIGHT = 1`.
- **Active & Deduplicated Skills Only:** Only `skills` with `is_active = true` are included; duplicate `skill_id` entries on either user or group side are deduplicated (with `required` taking precedence over `preferred`).
- **Score Formula:**
  - `totalWeight = sum(weight of active deduplicated group skills)`
  - `matchedWeight = sum(weight of group skills present in user's active skills)`
  - If `totalWeight === 0`, `matchScore = null` -> UI renders `"Chưa đủ dữ liệu"`.
  - Otherwise `matchScore = Math.round((matchedWeight / totalWeight) * 100)`.
- **Exclusion Rules (`filterEligibleRecommendedGroups` / SQL `WHERE`):**
  - Excludes non-approved groups (`moderationStatus !== "approved"`).
  - Excludes non-recruiting groups (`operationalStatus !== "recruiting"` — i.e. `full`, `closed`, `cancelled`).
  - Excludes full groups (`currentMemberCount >= maxMembers`).
  - Excludes groups where the current user is already an active member.
- **Deterministic Ordering (`rankRecommendedGroups`):** `matchScore DESC NULLS LAST, updatedAt DESC, id ASC`.
- **UI Compliance:** Zero AI/sparkle icons, zero success-probability framing; matched skills and missing skills are explicitly itemized.

---

## 3. Official 58-Course CSV Readiness (`BLK-01`)

- **Status:** `BLK-01` remains open — `data/unimate_hutech_cntt_courses.csv` is NOT yet present in `d:\PTPMMNM\data\`. No official curriculum rows were fabricated.
- **Readiness:** Both `scripts/import-courses/import.ts` (`--verify-hutech58`) and `CourseImportWizard` (`src/features/courses/components/course-import-wizard.tsx`) are ready to ingest the official CSV verbatim once supplied.
- **Demo Dry-Run Verification:**
  ```
  > npm run import:courses -- --file data/demo_courses_sample.csv --demo --dry-run
  === UniMate Course Catalog Import Summary ===
  Tep: demo_courses_sample.csv (CSV)
  Che do: DRY-RUN (khong ghi DB) [DEMO]
  Tong dong du lieu: 13
  Hop le: 13 | Loi: 0 | Ma trung: 0
  Tong tin chi: 40
  Tin chi khong tinh GDTC & GDQP: 39
  So hoc phan GDQP: 2
  Ket qua dry-run: San sang UPSERT 13 hoc phan (skipped=0, errors=0).
  ```

---

## 4. Verification Commands & Observed Outputs

1. **TypeScript (`npm run typecheck`):**
   - Command: `npm run typecheck` (`tsc --noEmit`)
   - Result: Exit code `0` (0 errors).

2. **ESLint on Member 03 Owned Paths:**
   - Command: `npx eslint src/features/courses src/features/study-groups src/features/project-groups src/features/recruitment src/features/recommendations scripts/import-courses src/app/(app)/courses src/app/(app)/study-groups src/app/(app)/projects src/app/(app)/recruitment src/app/(app)/my-groups tests/unit/courses tests/unit/recommendations tests/unit/study-groups tests/unit/project-groups tests/integration/matching`
   - Result: Exit code `0` (0 errors, 0 warnings).

3. **Unit & Integration Test Suite (`npm run test:unit`):**
   - Command: `npm run test:unit` (`vitest run`)
   - Result: Exit code `0` — **8 test files passed (8), 39 tests passed (39)**:
     - `tests/unit/recommendations/engine.test.ts` (8 tests)
     - `tests/unit/study-groups/validation.test.ts` (4 tests)
     - `tests/unit/project-groups/validation.test.ts` (3 tests)
     - `tests/unit/chat/state.test.ts` (5 tests)
     - `tests/unit/security/moderation-admin.test.ts` (3 tests)
     - `tests/unit/auth-security/security.test.ts` (6 tests)
     - `tests/integration/matching/matching-flow.test.ts` (2 tests)
     - `tests/unit/courses/parser.test.ts` (8 tests)
