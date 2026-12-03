import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  buildCourseUpsertPayload,
  computeCatalogCreditSummary,
  deduplicateValidatedCourses,
  parseRawCourseFile,
  validateAndBuildCourseImportPreview,
  validateImportFileMeta,
  verifyHutech58CourseChecklist,
  type Hutech58CourseCheckInput,
} from "@/features/courses/parser";
import {
  courseImportRowSchema,
  courseRawRowNoGradesSchema,
  detectForbiddenGradeColumns,
} from "@/features/courses/schemas";
import { matchesVietnameseQuery, normalizeVietnameseText } from "@/lib/security/vietnamese";

describe("Course CSV/XLSX Parser & Validation", () => {
  it("parses data/demo_courses_sample.csv cleanly with 0-credit courses, CMP436/CMP497 mapping, and [DEMO] tag", async () => {
    const csvPath = path.resolve(process.cwd(), "data/demo_courses_sample.csv");
    const content = fs.readFileSync(csvPath, "utf8");

    const raw = await parseRawCourseFile({
      fileName: "demo_courses_sample.csv",
      content,
    });
    const preview = validateAndBuildCourseImportPreview({
      fileName: raw.fileName,
      fileType: raw.fileType,
      headers: raw.headers,
      rawRows: raw.rawRows,
    });

    expect(preview.canCommit).toBe(true);
    expect(preview.invalidRows).toHaveLength(0);
    expect(preview.duplicateCodes).toHaveLength(0);
    expect(preview.validRows.length).toBe(13);

    // Every demo row must have isDemo = true
    expect(preview.validRows.every((r) => r.isDemo)).toBe(true);

    // 0-credit GDQP courses are supported
    const def1 = preview.validRows.find((r) => r.code === "DEF001");
    expect(def1?.credits).toBe(0);
    expect(def1?.category).toBe("national_defense");
    expect(def1?.allowStudyGroup).toBe(false);

    // CMP436 & CMP497 project mapping
    const cmp436 = preview.validRows.find((r) => r.code === "CMP436");
    expect(cmp436?.credits).toBe(3);
    expect(cmp436?.allowStudyGroup).toBe(false);
    expect(cmp436?.linkedProjectType).toBe("specialized");

    const cmp497 = preview.validRows.find((r) => r.code === "CMP497");
    expect(cmp497?.credits).toBe(12);
    expect(cmp497?.allowStudyGroup).toBe(false);
    expect(cmp497?.linkedProjectType).toBe("graduation");

    // Credit summary totals
    expect(preview.summary).toEqual({
      totalCourses: 13,
      totalCredits: 40,
      creditsWithoutPeAndDefense: 39,
      defenseCourseCount: 2,
    });
  });

  it("supports UTF-8 BOM CSV and 0-credit integer validation while rejecting negative credits", async () => {
    const csvWithBom =
      "\uFEFFcode,name,credits,category\nGDQP01,Giáo dục quốc phòng 1,0,national_defense\nBAD01,Môn lỗi tín chỉ,-1,core\n";

    const raw = await parseRawCourseFile({
      fileName: "courses-bom.csv",
      content: csvWithBom,
    });
    const preview = validateAndBuildCourseImportPreview({
      fileName: raw.fileName,
      fileType: raw.fileType,
      headers: raw.headers,
      rawRows: raw.rawRows,
    });

    expect(preview.validRows).toHaveLength(1);
    expect(preview.validRows[0]?.credits).toBe(0);
    expect(preview.invalidRows).toHaveLength(1);
    expect(preview.invalidRows[0]?.rawCode).toBe("BAD01");
    expect(preview.canCommit).toBe(false);

    expect(
      courseImportRowSchema.safeParse({
        code: "GDQP01",
        name: "Quốc phòng",
        credits: 0,
        allowStudyGroup: false,
      }).success,
    ).toBe(true);

    expect(
      courseImportRowSchema.safeParse({
        code: "BAD01",
        name: "Sai",
        credits: -1,
        allowStudyGroup: true,
      }).success,
    ).toBe(false);
  });

  it("detects duplicate course codes within the file and deduplicates UPSERT payload idempotently", async () => {
    const csv = [
      "code,name,credits,category",
      "CMP101,Nhập môn lập trình,3,core",
      "cmp101,Nhập môn lập trình (trùng),3,core",
      "CMP102,Cấu trúc dữ liệu,3,core",
    ].join("\n");

    const raw = await parseRawCourseFile({ fileName: "dup.csv", content: csv });
    const preview = validateAndBuildCourseImportPreview({
      fileName: raw.fileName,
      fileType: raw.fileType,
      headers: raw.headers,
      rawRows: raw.rawRows,
    });

    expect(preview.duplicateCodes).toEqual([{ code: "CMP101", rowNumbers: [2, 3] }]);
    expect(preview.invalidRows).toHaveLength(1);
    expect(preview.invalidRows[0]?.rowNumber).toBe(3);

    const deduped = deduplicateValidatedCourses([
      ...preview.validRows,
      {
        code: "cmp101",
        name: "Nhập môn lập trình (cập nhật)",
        credits: 3,
        recommendedSemester: 1,
        curriculumVersion: "HUTECH-VJIT-CNTT",
        category: "core",
        allowStudyGroup: true,
        linkedProjectType: null,
        isDemo: false,
      },
    ]);
    expect(deduped).toHaveLength(2);
    const payload = buildCourseUpsertPayload("11111111-1111-4111-8111-111111111101", deduped);
    expect(payload.map((p) => p.code)).toEqual(["CMP101", "CMP102"]);
  });

  it("rejects personal grade, score, GPA, and student classification columns", async () => {
    const forbiddenHeaders = ["diem", "diem_tk", "gpa", "grade", "score", "xep_loai"];
    expect(detectForbiddenGradeColumns(forbiddenHeaders)).toEqual(forbiddenHeaders);

    for (const col of forbiddenHeaders) {
      const schemaCheck = courseRawRowNoGradesSchema.safeParse({
        code: "CMP101",
        name: "Lập trình C",
        credits: 3,
        [col]: "8.5",
      });
      expect(schemaCheck.success).toBe(false);
    }

    const csvWithGrades =
      "code,name,credits,diem_tk,gpa,xep_loai\nCMP101,Lập trình C,3,8.5,3.4,Gioi\n";
    const raw = await parseRawCourseFile({
      fileName: "transcript.csv",
      content: csvWithGrades,
    });
    const preview = validateAndBuildCourseImportPreview({
      fileName: raw.fileName,
      fileType: raw.fileType,
      headers: raw.headers,
      rawRows: raw.rawRows,
    });

    expect(preview.rejectedGradeColumns).toEqual(["diem_tk", "gpa", "xep_loai"]);
    expect(preview.canCommit).toBe(false);
    expect(preview.warnings.length).toBeGreaterThan(0);
  });

  it("parses XLSX workbooks via ExcelJS and validates 5MB / extension limits", async () => {
    expect(validateImportFileMeta("courses.csv", 1024)).toEqual({ ok: true, fileType: "csv" });
    expect(validateImportFileMeta("courses.xlsx", 1024)).toEqual({ ok: true, fileType: "xlsx" });
    expect(validateImportFileMeta("courses.exe", 1024).ok).toBe(false);
    expect(validateImportFileMeta("courses.csv", 6 * 1024 * 1024).ok).toBe(false);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Courses");
    sheet.addRow(["code", "name", "credits", "category"]);
    sheet.addRow(["CMP436", "Đồ án chuyên ngành", 3, "project"]);
    sheet.addRow(["DEF001", "Giáo dục quốc phòng 1", 0, "national_defense"]);
    const buffer = await workbook.xlsx.writeBuffer();

    const raw = await parseRawCourseFile({
      fileName: "courses.xlsx",
      content: buffer as ArrayBuffer,
    });
    const preview = validateAndBuildCourseImportPreview({
      fileName: raw.fileName,
      fileType: raw.fileType,
      headers: raw.headers,
      rawRows: raw.rawRows,
    });

    expect(preview.fileType).toBe("xlsx");
    expect(preview.validRows).toHaveLength(2);
    expect(preview.validRows[0]?.linkedProjectType).toBe("specialized");
    expect(preview.validRows[1]?.credits).toBe(0);
  });

  it("computes credit summary totals and supports Vietnamese diacritic-insensitive search", () => {
    const summary = computeCatalogCreditSummary([
      { credits: 3, category: "core" },
      { credits: 12, category: "project" },
      { credits: 1, category: "physical_education" },
      { credits: 0, category: "national_defense" },
      { credits: 0, category: "national_defense" },
    ]);

    expect(summary).toEqual({
      totalCourses: 5,
      totalCredits: 16,
      creditsWithoutPeAndDefense: 15,
      defenseCourseCount: 2,
    });

    expect(normalizeVietnameseText("Đồ án Tốt Nghiệp CNTT")).toBe("do an tot nghiep cntt");
    expect(matchesVietnameseQuery("Lập trình hướng đối tượng", "huong doi tuong")).toBe(true);
    expect(matchesVietnameseQuery("CMP497 Đồ án tốt nghiệp", "do an tot nghiep")).toBe(true);
  });

  it("handles long Vietnamese course names and diacritic-insensitive search cleanly", async () => {
    const longNamesCsv = [
      "code,name,credits,category",
      "CMP401,Thực tế doanh nghiệp ngành Công nghệ thông tin,3,internship",
      "CMP402,Kiểm thử và đảm bảo chất lượng phần mềm,3,core",
      "CMP497,Đồ án tốt nghiệp ngành Công nghệ thông tin,12,project",
    ].join("\n");

    const raw = await parseRawCourseFile({
      fileName: "long-names.csv",
      content: longNamesCsv,
    });
    const preview = validateAndBuildCourseImportPreview({
      fileName: raw.fileName,
      fileType: raw.fileType,
      headers: raw.headers,
      rawRows: raw.rawRows,
    });

    expect(preview.canCommit).toBe(true);
    expect(preview.validRows).toHaveLength(3);
    expect(preview.validRows[0]?.allowStudyGroup).toBe(false);
    expect(preview.validRows[1]?.allowStudyGroup).toBe(true);
    expect(preview.validRows[2]?.linkedProjectType).toBe("graduation");

    expect(
      matchesVietnameseQuery(
        "Thực tế doanh nghiệp ngành Công nghệ thông tin",
        "thuc te doanh nghiep",
      ),
    ).toBe(true);
    expect(
      matchesVietnameseQuery(
        "Thực tế doanh nghiệp ngành Công nghệ thông tin",
        "nganh cong nghe thong tin",
      ),
    ).toBe(true);
    expect(
      matchesVietnameseQuery(
        "Kiểm thử và đảm bảo chất lượng phần mềm",
        "dam bao chat luong",
      ),
    ).toBe(true);
    expect(
      matchesVietnameseQuery(
        "Đồ án tốt nghiệp ngành Công nghệ thông tin",
        "do an tot nghiep nganh cntt",
      ),
    ).toBe(false);
    expect(
      matchesVietnameseQuery(
        "Đồ án tốt nghiệp ngành Công nghệ thông tin",
        "do an tot nghiep nganh cong nghe",
      ),
    ).toBe(true);
  });

  it("verifies all 8 Wave 3 HUTECH 58-course checklist criteria using an in-memory synthetic fixture", () => {
    // Pure in-memory arithmetic fixture (58 rows = 46x3 + 1x12 - wait: 45x3 + 1x12 + 3x1 + 5x0? Let's compute exact arithmetic:
    // 45 core courses x 3 credits = 135
    // + CMP436 (3 credits, specialized) => 138
    // + CMP497 (12 credits, graduation) => 150 (without PE & Defense)
    // + 5 PE courses x 1 credit = 5 (total 52 courses, 155 credits)
    // + 4 GDQP courses x 0 credits = 0 (total 56 courses)
    // Let's adjust to exactly 58 courses:
    // 43 core x 3 = 129; 3 elective x 2 = 6; CMP436 = 3; CMP497 = 12 => 48 courses, 150 credits!
    // + 5 PE x 1 = 5 (53 courses, 155 credits)
    // + 4 GDQP x 0 = 0 (57 courses)
    // Need 1 more course without changing 150 credits -> e.g. 42 core x 3 (126) + 4 elective x 2 (8)? Wait: 42*3 + 4*2 = 134, + 3 + 12 = 149!
    // Try: 40 core x 3 (120) + 7 elective x 2 (14) + 1x1 (1) + CMP436 (3) + CMP497 (12) = 50 courses, 150 credits!
    // Actually: 41 core x 3 (123) + 6 elective x 2 (12) + CMP436 (3) + CMP497 (12) = 49 courses, 150 credits -> + 5 PE x 1 (5) + 4 GDQP x 0 = 58 courses, 155 credits!
    const fixture: Hutech58CourseCheckInput[] = [];

    for (let i = 1; i <= 41; i += 1) {
      fixture.push({
        code: `SYN_CORE_${String(i).padStart(2, "0")}`,
        credits: 3,
        category: "core",
      });
    }
    for (let i = 1; i <= 6; i += 1) {
      fixture.push({
        code: `SYN_ELEC_${String(i).padStart(2, "0")}`,
        credits: 2,
        category: "elective",
      });
    }
    fixture.push({
      code: "CMP436",
      credits: 3,
      category: "project",
      linkedProjectType: "specialized",
    });
    fixture.push({
      code: "CMP497",
      credits: 12,
      category: "project",
      linkedProjectType: "graduation",
    });
    for (let i = 1; i <= 5; i += 1) {
      fixture.push({
        code: `SYN_PE_${i}`,
        credits: 1,
        category: "physical_education",
      });
    }
    for (let i = 1; i <= 4; i += 1) {
      fixture.push({
        code: `SYN_DEF_${i}`,
        credits: 0,
        category: "national_defense",
      });
    }

    const result = verifyHutech58CourseChecklist(fixture);
    expect(result.passed).toBe(true);
    expect(result.failures).toHaveLength(0);
    expect(result.metrics).toEqual({
      totalCourses: 58,
      uniqueCodes: 58,
      totalCredits: 155,
      creditsWithoutPeAndDefense: 150,
      peCredits: 5,
      defenseZeroCreditCount: 4,
      cmp436Credits: 3,
      cmp436LinkedProjectType: "specialized",
      cmp497Credits: 12,
      cmp497LinkedProjectType: "graduation",
    });

    // Verify failure reporting when criteria are violated
    const broken = fixture.slice(0, 57);
    const brokenResult = verifyHutech58CourseChecklist(broken);
    expect(brokenResult.passed).toBe(false);
    expect(brokenResult.failures.length).toBeGreaterThan(0);
  });
});
