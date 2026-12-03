import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  buildCourseUpsertPayload,
  deduplicateValidatedCourses,
  parseRawCourseFile,
  validateAndBuildCourseImportPreview,
  verifyHutech58CourseChecklist,
} from "../../src/features/courses/parser";

interface CliOptions {
  filePath: string | null;
  dryRun: boolean;
  demo: boolean;
  universityCode: string;
  allowStripGrades: boolean;
  verifyHutech58: boolean;
}

function loadLocalEnvFiles(): void {
  for (const envFile of [".env.local", ".env"]) {
    const fullPath = path.resolve(process.cwd(), envFile);
    if (!fs.existsSync(fullPath)) {
      continue;
    }
    const content = fs.readFileSync(fullPath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) {
        continue;
      }
      const eqIdx = line.indexOf("=");
      if (eqIdx <= 0) {
        continue;
      }
      const key = line.slice(0, eqIdx).trim();
      let value = line.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  }
}

function parseCliArgs(argv: ReadonlyArray<string>): CliOptions {
  const options: CliOptions = {
    filePath: null,
    dryRun: false,
    demo: false,
    universityCode: "HUTECH",
    allowStripGrades: false,
    verifyHutech58: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--demo") {
      options.demo = true;
    } else if (arg === "--allow-strip-grades") {
      options.allowStripGrades = true;
    } else if (arg === "--verify-hutech58") {
      options.verifyHutech58 = true;
    } else if (arg === "--file" && i + 1 < argv.length) {
      options.filePath = argv[i + 1] ?? null;
      i += 1;
    } else if (arg.startsWith("--file=")) {
      options.filePath = arg.slice("--file=".length);
    } else if (arg === "--university" && i + 1 < argv.length) {
      options.universityCode = (argv[i + 1] ?? "HUTECH").trim().toUpperCase();
      i += 1;
    } else if (arg.startsWith("--university=")) {
      options.universityCode = arg.slice("--university=".length).trim().toUpperCase();
    }
  }

  return options;
}

async function main(): Promise<void> {
  loadLocalEnvFiles();
  const options = parseCliArgs(process.argv.slice(2));

  if (!options.filePath) {
    console.error("Loi: Thieu tham so --file <duong-dan-tep-csv-hoac-xlsx>.");
    console.error("Vi du: npm run import:courses -- --file data/unimate_hutech_cntt_courses.csv --dry-run");
    process.exit(1);
  }

  const resolvedPath = path.resolve(process.cwd(), options.filePath);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`Loi: Khong tim thay tep tai "${resolvedPath}".`);
    if (options.filePath.includes("unimate_hutech_cntt_courses.csv")) {
      console.error(
        "Ghi chu (BLK-01): Tep chinh thuc data/unimate_hutech_cntt_courses.csv chua duoc cung cap trong workspace. Co the kiem thu quy trinh voi data/demo_courses_sample.csv --demo --dry-run.",
      );
    }
    process.exit(1);
  }

  const fileBuffer = fs.readFileSync(resolvedPath);
  const fileName = path.basename(resolvedPath);

  const rawParsed = await parseRawCourseFile({
    fileName,
    content: fileBuffer,
  });

  const preview = validateAndBuildCourseImportPreview({
    fileName: rawParsed.fileName,
    fileType: rawParsed.fileType,
    headers: rawParsed.headers,
    rawRows: rawParsed.rawRows,
    isDemo: options.demo,
    allowStripGradeColumns: options.allowStripGrades,
  });

  console.log("=== UniMate Course Catalog Import Summary ===");
  console.log(`Tep: ${preview.fileName} (${preview.fileType.toUpperCase()})`);
  console.log(`Che do: ${options.dryRun ? "DRY-RUN (khong ghi DB)" : "COMMIT (UPSERT DB)"}${options.demo ? " [DEMO]" : ""}`);
  console.log(`Tong dong du lieu: ${preview.totalDataRows}`);
  console.log(`Hop le: ${preview.validRows.length} | Loi: ${preview.invalidRows.length} | Ma trung: ${preview.duplicateCodes.length}`);
  console.log(`Tong tin chi: ${preview.summary.totalCredits}`);
  console.log(`Tin chi khong tinh GDTC & GDQP: ${preview.summary.creditsWithoutPeAndDefense}`);
  console.log(`So hoc phan GDQP: ${preview.summary.defenseCourseCount}`);

  if (preview.warnings.length > 0) {
    console.warn("Canh bao:");
    for (const warning of preview.warnings) {
      console.warn(`  - ${warning}`);
    }
  }

  if (preview.rejectedGradeColumns.length > 0 && !options.allowStripGrades) {
    console.error(
      `Loi: Phat hien cot diem/GPA ca nhan bi tu choi (${preview.rejectedGradeColumns.join(", ")}). Huy import.`,
    );
    process.exit(1);
  }

  if (preview.invalidRows.length > 0) {
    console.error("Chi tiet dong loi:");
    for (const invalid of preview.invalidRows.slice(0, 20)) {
      console.error(
        `  - Dong ${invalid.rowNumber} (${invalid.rawCode || "N/A"} - ${invalid.rawName || "N/A"}): ${invalid.reasons.join("; ")}`,
      );
    }
    process.exit(1);
  }

  if (preview.validRows.length === 0) {
    console.error("Loi: Khong co hoc phan hop le nao de import.");
    process.exit(1);
  }

  const deduplicated = deduplicateValidatedCourses(preview.validRows);
  const skippedCount = preview.validRows.length - deduplicated.length;

  if (options.verifyHutech58) {
    const checklist = verifyHutech58CourseChecklist(deduplicated);
    console.log("=== HUTECH 58-Course Acceptance Checklist ===");
    for (const item of checklist.criteria) {
      console.log(
        `  [${item.passed ? "PASS" : "FAIL"}] ${item.label} (ky vong: ${item.expected} | thuc te: ${item.actual})`,
      );
    }
    if (!checklist.passed) {
      console.error("Loi: Tep khong dat du 8 tieu chi nghiem thu 58 mon HUTECH CNTT.");
      process.exit(1);
    }
  }

  if (options.dryRun) {
    console.log(
      `Ket qua dry-run: San sang UPSERT ${deduplicated.length} hoc phan (skipped=${skippedCount}, errors=0).`,
    );
    process.exit(0);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey || supabaseUrl.includes("your-project-ref")) {
    console.error(
      "Loi: Thieu NEXT_PUBLIC_SUPABASE_URL hoac SUPABASE_SERVICE_ROLE_KEY de ghi vao Supabase.",
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: uniData, error: uniErr } = await supabase
    .from("universities")
    .select("id, code")
    .eq("code", options.universityCode)
    .maybeSingle();

  if (uniErr || !uniData) {
    console.error(
      `Loi: Khong tim thay truong dai hoc voi ma "${options.universityCode}" trong bang universities.`,
    );
    process.exit(1);
  }

  const universityId = (uniData as { id: string }).id;
  const payload = buildCourseUpsertPayload(universityId, deduplicated);
  const codes = payload.map((item) => item.code);

  const { data: existingRows, error: existingErr } = await supabase
    .from("courses")
    .select("code")
    .eq("university_id", universityId)
    .in("code", codes);

  if (existingErr) {
    console.error(`Loi truy van courses hien co: ${existingErr.message}`);
    process.exit(1);
  }

  const existingSet = new Set(
    ((existingRows ?? []) as Array<{ code: string }>).map((r) => r.code.toUpperCase()),
  );
  const updatedCount = codes.filter((c) => existingSet.has(c)).length;
  const insertedCount = codes.length - updatedCount;

  const { error: upsertErr } = await supabase
    .from("courses")
    .upsert(payload, { onConflict: "university_id,code" });

  if (upsertErr) {
    console.error(`Loi UPSERT courses: ${upsertErr.message}`);
    process.exit(1);
  }

  const { error: batchErr } = await supabase.from("import_batches").insert({
    uploaded_by: null,
    university_id: universityId,
    file_name: preview.fileName,
    file_type: preview.fileType,
    total_rows: preview.totalDataRows,
    inserted_count: insertedCount,
    updated_count: updatedCount,
    skipped_count: skippedCount,
    error_count: preview.invalidRows.length,
    notes: options.demo ? "[DEMO] CLI import" : "CLI import",
  });

  if (batchErr) {
    console.error(`Canh bao: UPSERT thanh cong nhung ghi import_batches that bai: ${batchErr.message}`);
  }

  console.log(
    `Hoan tat UPSERT: inserted=${insertedCount}, updated=${updatedCount}, skipped=${skippedCount}, errors=${preview.invalidRows.length}`,
  );
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Loi nghiem trong khi import hoc phan: ${message}`);
  process.exit(1);
});
