import ExcelJS, { type CellValue } from "exceljs";
import Papa from "papaparse";
import { normalizeVietnameseText } from "@/lib/security/vietnamese";
import type { CourseCategory, ProjectType } from "@/types/database";
import {
  courseColumnMappingSchema,
  courseImportRowSchema,
  detectForbiddenGradeColumns,
  type CourseColumnMapping,
  type ValidatedCourseImportRow,
} from "./schemas";

export const MAX_IMPORT_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMPORT_EXTENSIONS = ["csv", "xlsx"] as const;
export type ImportFileType = (typeof ALLOWED_IMPORT_EXTENSIONS)[number];

export interface RawCourseFileParseResult {
  fileName: string;
  fileType: ImportFileType;
  headers: string[];
  rawRows: Record<string, string>[];
  sampleRows: Record<string, string>[];
}

export interface GradeColumnInspectionResult {
  hasForbiddenColumns: boolean;
  detectedColumns: string[];
  safeHeaders: string[];
  warningMessage: string | null;
}

export interface InvalidCourseRow {
  rowNumber: number;
  rawCode: string;
  rawName: string;
  reasons: string[];
}

export interface DuplicateCourseCodeInfo {
  code: string;
  rowNumbers: number[];
}

export interface CatalogCreditSummary {
  totalCourses: number;
  totalCredits: number;
  creditsWithoutPeAndDefense: number;
  defenseCourseCount: number;
}

export interface CourseImportPreviewResult {
  fileName: string;
  fileType: ImportFileType;
  headers: string[];
  mapping: CourseColumnMapping;
  rejectedGradeColumns: string[];
  warnings: string[];
  totalDataRows: number;
  validRows: ValidatedCourseImportRow[];
  invalidRows: InvalidCourseRow[];
  duplicateCodes: DuplicateCourseCodeInfo[];
  summary: CatalogCreditSummary;
  canCommit: boolean;
}

export interface CourseUpsertRecord {
  university_id: string;
  code: string;
  name: string;
  credits: number;
  recommended_semester: number | null;
  curriculum_version: string;
  category: CourseCategory;
  allow_study_group: boolean;
  linked_project_type: ProjectType | null;
  is_demo: boolean;
  is_active: boolean;
}

const COLUMN_ALIASES: Record<keyof CourseColumnMapping, readonly string[]> = {
  code: ["code", "ma hoc phan", "mahocphan", "ma hp", "ma mon", "mamon", "course code", "subject code"],
  name: ["name", "ten hoc phan", "tenhocphan", "ten hp", "ten mon", "tenmon", "course name", "subject name", "title"],
  credits: ["credits", "credit", "so tin chi", "sotinchi", "tin chi", "tinchi", "stc", "tc"],
  recommendedSemester: [
    "recommended semester",
    "recommended_semester",
    "semester",
    "hoc ky",
    "hocky",
    "hk",
    "hoc ky de xuat",
    "hoc ky du kien",
    "ky",
  ],
  curriculumVersion: [
    "curriculum version",
    "curriculum_version",
    "curriculum",
    "ctdt",
    "chuong trinh",
    "chuong trinh dao tao",
    "phien ban",
  ],
  category: ["category", "loai", "loai hoc phan", "nhom mon", "khoi kien thuc", "type"],
  note: ["note", "notes", "ghi chu", "ghichu", "mo ta"],
};

function normalizeHeaderForMatch(header: string): string {
  return normalizeVietnameseText(header)
    .replace(/^\uFEFF/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateImportFileMeta(
  fileName: string,
  sizeBytes: number,
  maxBytes = MAX_IMPORT_FILE_SIZE_BYTES,
): { ok: true; fileType: ImportFileType } | { ok: false; error: string } {
  const trimmed = fileName.trim();
  if (!trimmed) {
    return { ok: false, error: "Tên tệp không hợp lệ." };
  }
  const dotIdx = trimmed.lastIndexOf(".");
  const ext = dotIdx >= 0 ? trimmed.slice(dotIdx + 1).toLowerCase() : "";
  if (ext !== "csv" && ext !== "xlsx") {
    return { ok: false, error: "Chỉ hỗ trợ tệp định dạng .csv hoặc .xlsx." };
  }
  if (sizeBytes <= 0) {
    return { ok: false, error: "Tệp rỗng, không có dữ liệu để import." };
  }
  if (sizeBytes > maxBytes) {
    return {
      ok: false,
      error: `Kích thước tệp vượt quá giới hạn ${(maxBytes / (1024 * 1024)).toFixed(0)}MB.`,
    };
  }
  return { ok: true, fileType: ext };
}

function stripUtf8Bom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function extractExcelCellText(value: CellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value).trim();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object") {
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("result" in value && value.result !== undefined && value.result !== null) {
      return String(value.result).trim();
    }
  }
  return "";
}

function toNodeBuffer(content: string | ArrayBuffer | Uint8Array): Buffer {
  if (typeof content === "string") {
    return Buffer.from(content, "utf8");
  }
  if (content instanceof Uint8Array) {
    return Buffer.from(content.buffer, content.byteOffset, content.byteLength);
  }
  return Buffer.from(new Uint8Array(content));
}

export async function parseRawCourseFile(input: {
  fileName: string;
  content: string | ArrayBuffer | Uint8Array;
  maxBytes?: number;
}): Promise<RawCourseFileParseResult> {
  const byteLength =
    typeof input.content === "string"
      ? Buffer.byteLength(input.content, "utf8")
      : input.content instanceof Uint8Array
        ? input.content.byteLength
        : input.content.byteLength;

  const meta = validateImportFileMeta(input.fileName, byteLength, input.maxBytes);
  if (!meta.ok) {
    throw new Error(meta.error);
  }

  if (meta.fileType === "csv") {
    const rawText =
      typeof input.content === "string"
        ? stripUtf8Bom(input.content)
        : stripUtf8Bom(new TextDecoder("utf-8").decode(input.content));

    const parsed = Papa.parse<Record<string, unknown>>(rawText, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (header: string) => stripUtf8Bom(header).trim(),
    });

    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      const firstError = parsed.errors[0];
      throw new Error(`Lỗi đọc CSV: ${firstError?.message ?? "Định dạng không hợp lệ."}`);
    }

    const headers = (parsed.meta.fields ?? []).map((h) => h.trim()).filter((h) => h.length > 0);
    const rawRows: Record<string, string>[] = parsed.data.map((row) => {
      const normalizedRow: Record<string, string> = {};
      for (const header of headers) {
        const cell = row[header];
        normalizedRow[header] = cell === null || cell === undefined ? "" : String(cell).trim();
      }
      return normalizedRow;
    });

    return {
      fileName: input.fileName,
      fileType: "csv",
      headers,
      rawRows,
      sampleRows: rawRows.slice(0, 5),
    };
  }

  const workbook = new ExcelJS.Workbook();
  const nodeBuf = toNodeBuffer(input.content);
  await workbook.xlsx.load(nodeBuf as unknown as Parameters<ExcelJS.Xlsx["load"]>[0]);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error("Tệp Excel không có trang tính nào.");
  }

  const headerRow = worksheet.getRow(1);
  const headersByCol = new Map<number, string>();
  const headers: string[] = [];

  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const headerText = stripUtf8Bom(extractExcelCellText(cell.value));
    if (headerText.length > 0) {
      headersByCol.set(colNumber, headerText);
      headers.push(headerText);
    }
  });

  if (headers.length === 0) {
    throw new Error("Không tìm thấy dòng tiêu đề ở hàng 1 của tệp Excel.");
  }

  const rawRows: Record<string, string>[] = [];
  for (let rowIdx = 2; rowIdx <= worksheet.rowCount; rowIdx += 1) {
    const row = worksheet.getRow(rowIdx);
    const record: Record<string, string> = {};
    let hasValue = false;

    for (const [colNumber, header] of headersByCol.entries()) {
      const text = extractExcelCellText(row.getCell(colNumber).value);
      record[header] = text;
      if (text.length > 0) {
        hasValue = true;
      }
    }

    if (hasValue) {
      rawRows.push(record);
    }
  }

  return {
    fileName: input.fileName,
    fileType: "xlsx",
    headers,
    rawRows,
    sampleRows: rawRows.slice(0, 5),
  };
}

export function autoMapCourseColumns(
  headers: ReadonlyArray<string>,
  override?: Partial<CourseColumnMapping>,
): CourseColumnMapping {
  const findHeader = (aliases: readonly string[]): string | null => {
    for (const header of headers) {
      const norm = normalizeHeaderForMatch(header);
      if (aliases.includes(norm)) {
        return header;
      }
    }
    return null;
  };

  return {
    code: override?.code ?? findHeader(COLUMN_ALIASES.code) ?? "",
    name: override?.name ?? findHeader(COLUMN_ALIASES.name) ?? "",
    credits: override?.credits ?? findHeader(COLUMN_ALIASES.credits) ?? "",
    recommendedSemester:
      override?.recommendedSemester !== undefined
        ? override.recommendedSemester
        : findHeader(COLUMN_ALIASES.recommendedSemester),
    curriculumVersion:
      override?.curriculumVersion !== undefined
        ? override.curriculumVersion
        : findHeader(COLUMN_ALIASES.curriculumVersion),
    category:
      override?.category !== undefined ? override.category : findHeader(COLUMN_ALIASES.category),
    note: override?.note !== undefined ? override.note : findHeader(COLUMN_ALIASES.note),
  };
}

export function inspectGradeColumns(headers: ReadonlyArray<string>): GradeColumnInspectionResult {
  const detectedColumns = detectForbiddenGradeColumns(headers);
  const detectedSet = new Set(detectedColumns);
  const safeHeaders = headers.filter((header) => !detectedSet.has(header));

  return {
    hasForbiddenColumns: detectedColumns.length > 0,
    detectedColumns,
    safeHeaders,
    warningMessage:
      detectedColumns.length > 0
        ? `Phát hiện cột điểm/GPA cá nhân bị từ chối (${detectedColumns.join(", ")}). UniMate không lưu điểm số sinh viên.`
        : null,
  };
}

export function resolveCoursePolicy(
  code: string,
  category: CourseCategory,
): { allowStudyGroup: boolean; linkedProjectType: ProjectType | null } {
  const normalizedCode = code.trim().toUpperCase();
  const linkedProjectType: ProjectType | null =
    normalizedCode === "CMP436"
      ? "specialized"
      : normalizedCode === "CMP497"
        ? "graduation"
        : null;

  const isDisallowedByCategory =
    category === "project" || category === "internship" || category === "national_defense";
  const allowStudyGroup = !isDisallowedByCategory && linkedProjectType === null;

  return { allowStudyGroup, linkedProjectType };
}

export function normalizeCourseCategory(
  rawCategory: string | undefined,
  code: string,
  name: string,
): { category: CourseCategory; valid: boolean } {
  const trimmed = (rawCategory ?? "").trim();
  const normCode = code.trim().toUpperCase();
  const normName = normalizeVietnameseText(name);

  if (!trimmed) {
    if (normCode === "CMP436" || normCode === "CMP497" || normName.includes("do an")) {
      return { category: "project", valid: true };
    }
    if (
      normCode.startsWith("NDF") ||
      normName.includes("quoc phong") ||
      normName.includes("gdqp")
    ) {
      return { category: "national_defense", valid: true };
    }
    if (
      normCode.startsWith("PHT") ||
      normName.includes("giao duc the chat") ||
      normName.includes("the hinh") ||
      normName.includes("gdtc")
    ) {
      return { category: "physical_education", valid: true };
    }
    if (normName.includes("thuc tap") || normName.includes("thuc te doanh nghiep")) {
      return { category: "internship", valid: true };
    }
    if (/^(POS|MAT|LAW|SKL|KOR)/.test(normCode)) {
      return { category: "general", valid: true };
    }
    return { category: "core", valid: true };
  }

  const normCat = normalizeHeaderForMatch(trimmed);
  if (normCat === "general" || normCat === "dai cuong" || normCat === "kien thuc dai cuong") {
    return { category: "general", valid: true };
  }
  if (
    normCat === "core" ||
    normCat === "co so nganh" ||
    normCat === "chuyen nganh" ||
    normCat === "bat buoc"
  ) {
    return { category: "core", valid: true };
  }
  if (normCat === "elective" || normCat === "tu chon") {
    return { category: "elective", valid: true };
  }
  if (normCat === "project" || normCat === "do an" || normCat === "khoa luan") {
    return { category: "project", valid: true };
  }
  if (normCat === "internship" || normCat === "thuc tap") {
    return { category: "internship", valid: true };
  }
  if (
    normCat === "physical education" ||
    normCat === "giao duc the chat" ||
    normCat === "gdtc"
  ) {
    return { category: "physical_education", valid: true };
  }
  if (
    normCat === "national defense" ||
    normCat === "giao duc quoc phong" ||
    normCat === "gdqp"
  ) {
    return { category: "national_defense", valid: true };
  }

  return { category: "core", valid: false };
}

function parseStrictIntegerCredits(rawValue: string): number | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isSafeInteger(num) ? num : null;
}

function parseOptionalSemester(rawValue: string | undefined): { value: number | null; valid: boolean } {
  const trimmed = (rawValue ?? "").trim();
  if (!trimmed) {
    return { value: null, valid: true };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, valid: false };
  }
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 1 || num > 12) {
    return { value: null, valid: false };
  }
  return { value: num, valid: true };
}

export function computeCatalogCreditSummary(
  courses: ReadonlyArray<{ credits: number; category: CourseCategory }>,
): CatalogCreditSummary {
  let totalCredits = 0;
  let creditsWithoutPeAndDefense = 0;
  let defenseCourseCount = 0;

  for (const course of courses) {
    totalCredits += course.credits;
    if (course.category === "national_defense") {
      defenseCourseCount += 1;
    }
    if (course.category !== "physical_education" && course.category !== "national_defense") {
      creditsWithoutPeAndDefense += course.credits;
    }
  }

  return {
    totalCourses: courses.length,
    totalCredits,
    creditsWithoutPeAndDefense,
    defenseCourseCount,
  };
}

export function validateAndBuildCourseImportPreview(input: {
  fileName: string;
  fileType: ImportFileType;
  headers: ReadonlyArray<string>;
  rawRows: ReadonlyArray<Record<string, string>>;
  mappingOverride?: Partial<CourseColumnMapping>;
  isDemo?: boolean;
  allowStripGradeColumns?: boolean;
}): CourseImportPreviewResult {
  const gradeInspection = inspectGradeColumns(input.headers);
  const warnings: string[] = [];
  if (gradeInspection.warningMessage) {
    warnings.push(gradeInspection.warningMessage);
  }

  const autoMapped = autoMapCourseColumns(gradeInspection.safeHeaders, input.mappingOverride);
  const mappingCheck = courseColumnMappingSchema.safeParse(autoMapped);
  const mapping = mappingCheck.success ? mappingCheck.data : autoMapped;

  if (!mappingCheck.success) {
    for (const issue of mappingCheck.error.issues) {
      warnings.push(issue.message);
    }
  }

  const validRows: ValidatedCourseImportRow[] = [];
  const invalidRows: InvalidCourseRow[] = [];
  const seenRowNumbersByCode = new Map<string, number[]>();

  input.rawRows.forEach((rawRow, index) => {
    const rowNumber = index + 2; // 1-based sheet/CSV row including header
    const rawCode = mapping.code ? (rawRow[mapping.code] ?? "").trim() : "";
    const rawName = mapping.name ? (rawRow[mapping.name] ?? "").trim() : "";
    const rawCredits = mapping.credits ? (rawRow[mapping.credits] ?? "").trim() : "";
    const rawSemester = mapping.recommendedSemester
      ? rawRow[mapping.recommendedSemester]
      : undefined;
    const rawCurriculum = mapping.curriculumVersion
      ? (rawRow[mapping.curriculumVersion] ?? "").trim()
      : "";
    const rawCategory = mapping.category ? rawRow[mapping.category] : undefined;
    const rawNote = mapping.note ? (rawRow[mapping.note] ?? "").trim() : "";

    const reasons: string[] = [];

    if (!mappingCheck.success) {
      reasons.push("Thiếu ánh xạ cột bắt buộc (code, name, credits).");
    }

    const parsedCredits = parseStrictIntegerCredits(rawCredits);
    if (parsedCredits === null) {
      reasons.push("Số tín chỉ phải là số nguyên (ví dụ: 0, 1, 3, 12).");
    } else if (parsedCredits < 0 || parsedCredits > 30) {
      reasons.push("Số tín chỉ phải nằm trong khoảng từ 0 đến 30.");
    }

    const semesterResult = parseOptionalSemester(rawSemester);
    if (!semesterResult.valid) {
      reasons.push("Học kỳ khuyến nghị phải là số nguyên từ 1 đến 12.");
    }

    const categoryResult = normalizeCourseCategory(rawCategory, rawCode, rawName);
    if (!categoryResult.valid) {
      reasons.push(`Loại học phần không hợp lệ: "${rawCategory ?? ""}".`);
    }

    const normalizedCode = rawCode.toUpperCase();
    const policy = resolveCoursePolicy(normalizedCode, categoryResult.category);
    const curriculumVersion = rawCurriculum || "HUTECH-VJIT-CNTT";
    const isDemoRow =
      Boolean(input.isDemo) ||
      curriculumVersion.toUpperCase().includes("[DEMO]") ||
      curriculumVersion.toUpperCase().includes("DEMO-") ||
      rawName.toUpperCase().includes("[DEMO]") ||
      rawNote.toUpperCase().includes("[DEMO]");

    if (normalizedCode) {
      const existingRows = seenRowNumbersByCode.get(normalizedCode) ?? [];
      existingRows.push(rowNumber);
      seenRowNumbersByCode.set(normalizedCode, existingRows);
      if (existingRows.length > 1) {
        reasons.push(`Mã học phần "${normalizedCode}" bị trùng lặp trong tệp (đã xuất hiện ở dòng ${existingRows[0]}).`);
      }
    }

    if (reasons.length > 0) {
      invalidRows.push({
        rowNumber,
        rawCode,
        rawName,
        reasons,
      });
      return;
    }

    const candidate = courseImportRowSchema.safeParse({
      code: normalizedCode,
      name: rawName,
      credits: parsedCredits,
      recommendedSemester: semesterResult.value,
      curriculumVersion,
      category: categoryResult.category,
      allowStudyGroup: policy.allowStudyGroup,
      linkedProjectType: policy.linkedProjectType,
      isDemo: isDemoRow,
    });

    if (!candidate.success) {
      invalidRows.push({
        rowNumber,
        rawCode,
        rawName,
        reasons: candidate.error.issues.map((issue) => issue.message),
      });
      return;
    }

    validRows.push(candidate.data);
  });

  const duplicateCodes: DuplicateCourseCodeInfo[] = [];
  for (const [code, rowNumbers] of seenRowNumbersByCode.entries()) {
    if (rowNumbers.length > 1) {
      duplicateCodes.push({ code, rowNumbers });
    }
  }

  const summary = computeCatalogCreditSummary(validRows);
  const blockedByGrades =
    gradeInspection.hasForbiddenColumns && !input.allowStripGradeColumns;
  const canCommit =
    mappingCheck.success &&
    !blockedByGrades &&
    validRows.length > 0 &&
    invalidRows.length === 0;

  return {
    fileName: input.fileName,
    fileType: input.fileType,
    headers: [...input.headers],
    mapping,
    rejectedGradeColumns: gradeInspection.detectedColumns,
    warnings,
    totalDataRows: input.rawRows.length,
    validRows,
    invalidRows,
    duplicateCodes,
    summary,
    canCommit,
  };
}

export function deduplicateValidatedCourses(
  rows: ReadonlyArray<ValidatedCourseImportRow>,
): ValidatedCourseImportRow[] {
  const byCode = new Map<string, ValidatedCourseImportRow>();
  for (const row of rows) {
    const code = row.code.trim().toUpperCase();
    byCode.set(code, { ...row, code });
  }
  return Array.from(byCode.values());
}

export function buildCourseUpsertPayload(
  universityId: string,
  rows: ReadonlyArray<ValidatedCourseImportRow>,
): CourseUpsertRecord[] {
  const deduplicated = deduplicateValidatedCourses(rows);
  return deduplicated.map((row) => ({
    university_id: universityId,
    code: row.code,
    name: row.name,
    credits: row.credits,
    recommended_semester: row.recommendedSemester,
    curriculum_version: row.curriculumVersion,
    category: row.category,
    allow_study_group: row.allowStudyGroup,
    linked_project_type: row.linkedProjectType,
    is_demo: row.isDemo,
    is_active: true,
  }));
}

export interface Hutech58CourseCheckInput {
  code: string;
  credits: number;
  category: CourseCategory;
  linkedProjectType?: ProjectType | null;
}

export interface Hutech58ChecklistCriterion {
  id: string;
  label: string;
  passed: boolean;
  expected: string;
  actual: string;
}

export interface Hutech58ChecklistResult {
  passed: boolean;
  metrics: {
    totalCourses: number;
    uniqueCodes: number;
    totalCredits: number;
    creditsWithoutPeAndDefense: number;
    peCredits: number;
    defenseZeroCreditCount: number;
    cmp436Credits: number | null;
    cmp436LinkedProjectType: ProjectType | null;
    cmp497Credits: number | null;
    cmp497LinkedProjectType: ProjectType | null;
  };
  criteria: Hutech58ChecklistCriterion[];
  failures: string[];
}

/**
 * Verifies the 8 Wave 3 Section 5.1 numeric & policy acceptance criteria for the
 * official 58-course HUTECH CNTT curriculum dataset once supplied (`BLK-01`).
 */
export function verifyHutech58CourseChecklist(
  courses: ReadonlyArray<Hutech58CourseCheckInput>,
): Hutech58ChecklistResult {
  const totalCourses = courses.length;
  const uniqueCodeSet = new Set<string>();
  let totalCredits = 0;
  let creditsWithoutPeAndDefense = 0;
  let peCredits = 0;
  let defenseZeroCreditCount = 0;

  let cmp436Credits: number | null = null;
  let cmp436LinkedProjectType: ProjectType | null = null;
  let cmp497Credits: number | null = null;
  let cmp497LinkedProjectType: ProjectType | null = null;

  for (const course of courses) {
    const code = course.code.trim().toUpperCase();
    uniqueCodeSet.add(code);
    totalCredits += course.credits;

    if (course.category === "physical_education") {
      peCredits += course.credits;
    } else if (course.category === "national_defense") {
      if (course.credits === 0) {
        defenseZeroCreditCount += 1;
      }
    } else {
      creditsWithoutPeAndDefense += course.credits;
    }

    const resolvedLinked =
      course.linkedProjectType ??
      resolveCoursePolicy(code, course.category).linkedProjectType;

    if (code === "CMP436") {
      cmp436Credits = course.credits;
      cmp436LinkedProjectType = resolvedLinked;
    } else if (code === "CMP497") {
      cmp497Credits = course.credits;
      cmp497LinkedProjectType = resolvedLinked;
    }
  }

  const uniqueCodes = uniqueCodeSet.size;
  const criteria: Hutech58ChecklistCriterion[] = [
    {
      id: "total_courses",
      label: "Tổng số học phần đúng 58",
      passed: totalCourses === 58,
      expected: "58",
      actual: String(totalCourses),
    },
    {
      id: "unique_codes",
      label: "Số mã học phần duy nhất đúng 58",
      passed: uniqueCodes === 58,
      expected: "58",
      actual: String(uniqueCodes),
    },
    {
      id: "total_credits",
      label: "Tổng số tín chỉ toàn CTĐT đúng 155",
      passed: totalCredits === 155,
      expected: "155",
      actual: String(totalCredits),
    },
    {
      id: "credits_without_pe_defense",
      label: "Tổng tín chỉ không tính GDTC & GDQP đúng 150",
      passed: creditsWithoutPeAndDefense === 150,
      expected: "150",
      actual: String(creditsWithoutPeAndDefense),
    },
    {
      id: "pe_credits",
      label: "Tổng tín chỉ Giáo dục thể chất đúng 5",
      passed: peCredits === 5,
      expected: "5",
      actual: String(peCredits),
    },
    {
      id: "defense_zero_credit_count",
      label: "Số học phần Giáo dục quốc phòng 0 tín chỉ đúng 4",
      passed: defenseZeroCreditCount === 4,
      expected: "4",
      actual: String(defenseZeroCreditCount),
    },
    {
      id: "cmp436_specialized",
      label: "CMP436 tồn tại với 3 tín chỉ và linkedProjectType = 'specialized'",
      passed: cmp436Credits === 3 && cmp436LinkedProjectType === "specialized",
      expected: "credits=3, linkedProjectType=specialized",
      actual: `credits=${String(cmp436Credits)}, linkedProjectType=${String(cmp436LinkedProjectType)}`,
    },
    {
      id: "cmp497_graduation",
      label: "CMP497 tồn tại với 12 tín chỉ và linkedProjectType = 'graduation'",
      passed: cmp497Credits === 12 && cmp497LinkedProjectType === "graduation",
      expected: "credits=12, linkedProjectType=graduation",
      actual: `credits=${String(cmp497Credits)}, linkedProjectType=${String(cmp497LinkedProjectType)}`,
    },
  ];

  const failures = criteria
    .filter((c) => !c.passed)
    .map((c) => `${c.label} (kỳ vọng: ${c.expected}, thực tế: ${c.actual})`);

  return {
    passed: failures.length === 0,
    metrics: {
      totalCourses,
      uniqueCodes,
      totalCredits,
      creditsWithoutPeAndDefense,
      peCredits,
      defenseZeroCreditCount,
      cmp436Credits,
      cmp436LinkedProjectType,
      cmp497Credits,
      cmp497LinkedProjectType,
    },
    criteria,
    failures,
  };
}
