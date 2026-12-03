# Wave 3 — Member 03 Data & Business/Recommendation Acceptance Report

**Role:** Member 03 (Full-stack & Recommendation Engineer)  
**Date:** 2026-12-03  
**Scope:** 58-Course HUTECH CNTT Verification Readiness (`BLK-01`), Study/Project Group Business Policy Acceptance, and Explainable Recommendation Acceptance (10 scenarios).

---

## 1. Blocker `BLK-01` & 58-Course Checklist Readiness

### 1.1 Official CSV Availability Check
- Checked `d:\PTPMMNM\data\`: only `data/demo_courses_sample.csv` (1,726 bytes, `[DEMO]` tagged) is present.
- `data/unimate_hutech_cntt_courses.csv` is **NOT yet supplied** in `d:\PTPMMNM\data\`. Consistent with project policy, zero official HUTECH curriculum data was fabricated.
- Running the CLI against the missing official path fails safely with the `BLK-01` notice:
  ```
  > npm run import:courses -- --file data/unimate_hutech_cntt_courses.csv --dry-run --verify-hutech58
  Loi: Khong tim thay tep tai "D:\PTPMMNM\data\unimate_hutech_cntt_courses.csv".
  Ghi chu (BLK-01): Tep chinh thuc data/unimate_hutech_cntt_courses.csv chua duoc cung cap trong workspace. Co the kiem thu quy trinh voi data/demo_courses_sample.csv --demo --dry-run.
  ```

### 1.2 Demo Dry-Run Output (`data/demo_courses_sample.csv`)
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

### 1.3 Automated 58-Course Verification Helper (`--verify-hutech58`)
- Added `verifyHutech58CourseChecklist(courses)` in `src/features/courses/parser.ts` and `--verify-hutech58` CLI flag in `scripts/import-courses/import.ts`.
- Automatically checks all 8 Wave 3 Section 5.1 numeric & policy acceptance criteria:
  1. `totalCourses === 58`
  2. `uniqueCodes === 58`
  3. `totalCredits === 155`
  4. `creditsWithoutPeAndDefense === 150`
  5. `peCredits === 5`
  6. `defenseZeroCreditCount === 4` (4 GDQP courses with `credits === 0`)
  7. `CMP436` exists with `credits === 3` and `linkedProjectType === "specialized"`
  8. `CMP497` exists with `credits === 12` and `linkedProjectType === "graduation"`
- Verified in `tests/unit/courses/parser.test.ts` using an in-memory synthetic 58-row arithmetic fixture (never written to disk) plus long Vietnamese course name handling (`"Thực tế doanh nghiệp ngành Công nghệ thông tin"`, `"Kiểm thử và đảm bảo chất lượng phần mềm"`, `"Đồ án tốt nghiệp ngành Công nghệ thông tin"`) and diacritic-insensitive search (`matchesVietnameseQuery`).

---

## 2. Study Group & Project Group Business Policy Checks

Verified via `tests/unit/study-groups/validation.test.ts`, `tests/unit/project-groups/validation.test.ts`, and `tests/integration/matching/matching-flow.test.ts`:
- **Course DB Selection & `CMP436`/`CMP497` Routing:** `evaluateStudyGroupCourseEligibility` blocks `CMP436` (redirects to `/projects/new?type=specialized`), blocks `CMP497` (redirects to `/projects/new?type=graduation`), and blocks courses with `allowStudyGroup = false` (such as 0-credit GDQP `DEF001` or internship courses).
- **Target-Reached Phrasing:** `getStudyGroupStatusLabel("target_reached")` returns `"Đã đạt sĩ số đề xuất"` and never claims `"Nhà trường đã mở lớp"`.
- **Skill Deduplication & Precedence:** `normalizeProjectSkillRequirements` deduplicates required/preferred skills with `required` overriding `preferred`.
- **Join Request Eligibility:** `evaluateJoinRequestEligibility` rejects self-requests from leaders, active members, duplicate pending requests, non-approved groups, non-recruiting groups, and full groups.
- **Recruitment Post Constraints:** `createRecruitmentPostSchema` enforces `projectGroupId !== null` for `recruiting_members` while permitting `null` for `seeking_group`.

---

## 3. Recommendation Acceptance (All 10 Wave 3 Section 5.5 Scenarios)

Implemented in `src/features/recommendations/engine.ts` (`computeSkillMatchScore`, `rankRecommendedGroups`, `filterEligibleRecommendedGroups`, `formatMatchScoreLabel`) with 1:1 parity against PostgreSQL `public.get_recommended_project_groups` (`supabase/migrations/202612030006_functions_transactions_and_recommendation.sql`) and verified in `tests/unit/recommendations/engine.test.ts`:

| # | Scenario | Expected Behavior | Verified Test |
|---|---|---|---|
| 1 | Full match | `matchScore = 100`, `missingSkills = []`, `"100% phù hợp kỹ năng"` | `engine.test.ts` Case 1 |
| 2 | Partial match | Weighted sum `(matchedWeight / totalWeight) * 100` rounded (`5/7 -> 71`), lists matched & missing skills | `engine.test.ts` Case 2 |
| 3 | Zero match | `matchScore = 0`, `matchedSkills = []`, required missing skills listed before preferred | `engine.test.ts` Case 3 |
| 4 | No declared skills | `matchScore = null`, `formatMatchScoreLabel(null) === "Chưa đủ dữ liệu"` | `engine.test.ts` Case 4 |
| 5 | Required weight = 2 | `REQUIRED_SKILL_WEIGHT === 2`; matching 1 required vs (1 req + 1 pref) scores `2/3 = 67%` | `engine.test.ts` Sec 5.5 |
| 6 | Preferred weight = 1 | `PREFERRED_SKILL_WEIGHT === 1`; matching 1 preferred vs (1 req + 1 pref) scores `1/3 = 33%` | `engine.test.ts` Sec 5.5 |
| 7 | Full group excluded | Excluded by `filterEligibleRecommendedGroups` when `currentMemberCount >= maxMembers` or `operationalStatus === "full"` | `engine.test.ts` Sec 5.5 |
| 8 | Unapproved group excluded | Excluded when `moderationStatus` is `"pending"`, `"rejected"`, or `"hidden"` | `engine.test.ts` Sec 5.5 |
| 9 | Closed group excluded | Excluded when `operationalStatus` is `"closed"` or `"cancelled"` | `engine.test.ts` Sec 5.5 |
| 10 | Already-member group excluded | Excluded when `activeMemberIds` contains current `userId` | `engine.test.ts` Sec 5.5 |

---

## 4. Exact Verification Command Outputs

### `npm run typecheck`
```
> unimate@0.1.0 typecheck
> tsc --noEmit
(exit code 0)
```

### `npx eslint` on Member 03 Paths
```
npx eslint src/features/courses src/features/study-groups src/features/project-groups src/features/recruitment src/features/recommendations scripts/import-courses src/app/(app)/courses src/app/(app)/study-groups src/app/(app)/projects src/app/(app)/recruitment src/app/(app)/my-groups tests/unit/courses tests/unit/recommendations tests/unit/study-groups tests/unit/project-groups tests/integration/matching
(exit code 0, 0 errors, 0 warnings)
```

### `npm run test:unit`
```
> unimate@0.1.0 test:unit
> vitest run

 RUN  v5.1.2 D:/PTPMMNM

 ✓ tests/unit/recommendations/engine.test.ts (8 tests) 22ms
 ✓ tests/unit/study-groups/validation.test.ts (4 tests) 14ms
 ✓ tests/unit/project-groups/validation.test.ts (3 tests) 17ms
 ✓ tests/unit/chat/state.test.ts (5 tests) 16ms
 ✓ tests/unit/security/moderation-admin.test.ts (3 tests) 16ms
 ✓ tests/unit/auth-security/security.test.ts (6 tests) 10ms
 ✓ tests/integration/matching/matching-flow.test.ts (2 tests) 40ms
 ✓ tests/unit/courses/parser.test.ts (8 tests) 113ms

 Test Files  8 passed (8)
      Tests  39 passed (39)
```
