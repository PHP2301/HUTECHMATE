import { createClient } from "@supabase/supabase-js";

const REQUIRED_PUBLIC_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
] as const;

const REQUIRED_SERVER_VARS = ["SUPABASE_SERVICE_ROLE_KEY"] as const;

function isPlaceholder(val: string | undefined): boolean {
  if (!val || !val.trim()) return true;
  return (
    val.includes("your-project-ref") ||
    val.includes("your-supabase-anon-key") ||
    val.includes("your-supabase-service-role-key")
  );
}

async function main() {
  const missing: string[] = [];
  for (const key of [...REQUIRED_PUBLIC_VARS, ...REQUIRED_SERVER_VARS]) {
    if (isPlaceholder(process.env[key])) {
      missing.push(key);
    }
  }

  if (missing.length > 0) {
    console.error("BLK-02: Missing required Supabase environment variables (values never printed):");
    for (const key of missing) {
      console.error(`  - ${key}`);
    }
    console.error("Configure them in .env.local and rerun: npx tsx scripts/verify-supabase-live.ts");
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();

  const anonClient = createClient(url, anonKey, { auth: { persistSession: false } });
  const adminClient = createClient(url, serviceKey, { auth: { persistSession: false } });

  const tablesToCheck = [
    "universities",
    "faculties",
    "majors",
    "academic_terms",
    "skills",
    "courses",
    "study_groups",
    "project_groups",
    "recruitment_posts",
    "messages",
    "notifications",
    "moderation_logs",
    "reports",
  ];

  console.log("Verifying live Supabase connection (URL host only):", new URL(url).host);

  let failed = false;
  for (const table of tablesToCheck) {
    const { count, error } = await adminClient
      .from(table)
      .select("*", { count: "exact", head: true });
    if (error) {
      console.error(`  [FAIL] table ${table}: ${error.message}`);
      failed = true;
    } else {
      console.log(`  [OK]   table ${table}: ${count ?? 0} rows`);
    }
  }

  // Verify anon cannot read profile_private or moderation_logs or messages
  for (const privateTable of ["profile_private", "moderation_logs", "messages", "notifications"]) {
    const { data, error } = await anonClient.from(privateTable).select("*").limit(1);
    if (!error && Array.isArray(data) && data.length > 0) {
      console.error(`  [FAIL] anon unexpectedly read rows from ${privateTable}`);
      failed = true;
    } else {
      console.log(`  [OK]   anon blocked from reading ${privateTable}`);
    }
  }

  if (failed) {
    process.exit(1);
  }
  console.log("Live Supabase baseline & anon RLS sanity check PASSED.");
}

main().catch((err: unknown) => {
  console.error("Verification failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
