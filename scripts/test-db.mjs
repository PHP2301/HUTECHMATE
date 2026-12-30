// Self-contained PostgreSQL integration test. Never reads .env or connects to an existing database.
import { promisify } from "node:util";
import { checkConcurrency } from "./test-db-concurrency.mjs";
import { execFile, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import assert from "node:assert/strict";
import Papa from "papaparse";

const localWin = "C:/Program Files/PostgreSQL/18/bin";
const bin = process.env.PG_BIN || (process.platform === "win32" && existsSync(localWin) ? localWin : "");
const root = mkdtempSync(join(tmpdir(), "unimate-db-"));
const cluster = join(root, "data");
const password = randomBytes(32).toString("hex");
const passwordFile = join(root, "pw");
const host = "127.0.0.1";
const probe = createServer();
await new Promise((ok, fail) => probe.once("error", fail).listen(0, host, ok));
const port = String(probe.address().port);
await new Promise((resolve) => probe.close(resolve));
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("PG"))),
  PGHOST: host,
  PGPORT: port,
  PGUSER: "postgres",
  PGPASSWORD: password,
  PGDATABASE: "postgres",
  PGCLIENTENCODING: "UTF8",
  PGOPTIONS: "-c client_min_messages=warning",
};

function pgTool(name) {
  return bin ? join(bin, name + (process.platform === "win32" ? ".exe" : "")) : name;
}

function run(name, args, options = {}) {
  return execFileSync(pgTool(name), args, {
    windowsHide: true,
    encoding: "utf8",
    env,
    stdio: ["pipe", "pipe", "inherit"],
    ...options,
  });
}

const sql = (text, db = "postgres") =>
  run("psql", ["-XqAt", "-v", "ON_ERROR_STOP=1", "-d", db], { input: text }).trim();
const runFile = (file, db) => sql(readFileSync(file, "utf8"), db);
const courses = Papa.parse(readFileSync("data/unimate_hutech_cntt_courses.csv", "utf8"), {
  header: true,
  skipEmptyLines: true,
}).data;
const testFiles = readdirSync("supabase/tests")
  .filter((f) => f.endsWith(".sql"))
  .sort();
function check(db) {
  const rows = JSON.parse(
    sql(
      "select json_agg(json_build_array(code, name, credits) order by code) from courses where not is_demo",
      db,
    ),
  );
  assert.equal(rows.length, 58);
  for (const { course_code, course_name, credits } of courses) {
    assert.deepEqual(
      rows.find(([code]) => code === course_code),
      [course_code, course_name, Number(credits)],
    );
  }
  assert.equal(
    sql(
      "select sum(credits), sum(credits) filter(where category not in ('national_defense','physical_education')), count(*) filter(where category='national_defense' and credits=0) from courses where not is_demo",
      db,
    ),
    "155|150|4",
  );
  assert.equal(
    sql(
      "select count(*) from pg_publication_tables where pubname='supabase_realtime' and tablename in ('notifications','messages','conversation_members')",
      db,
    ),
    "3",
  );
  for (const name of testFiles) {
    console.log(db, name);
    const result = runFile(join("supabase/tests", name), db);
    if (result) console.log(result);
    assert.equal(sql("select count(*) from auth.users", db), "0", "test users were not rolled back");
  }
}
let started = false;
try {
  writeFileSync(passwordFile, password + "\n", { mode: 0o600 });
  run("initdb", [
    "-D",
    cluster,
    "-U",
    "postgres",
    "-A",
    "scram-sha-256",
    "--pwfile=" + passwordFile,
    "--locale=C",
    "-E",
    "UTF8",
    "--no-sync",
  ]);
  const socket = process.platform === "win32" ? "" : " -k '" + root + "'";
  run(
    "pg_ctl",
    [
      "start",
      "-w",
      "-D",
      cluster,
      "-l",
      join(root, "postgres.log"),
      "-o",
      "-h " + host + " -p " + port + " -c wal_level=logical" + socket,
    ],
    { stdio: "ignore" },
  );
  started = true;
  // Minimum Supabase Auth interface used by the migrations. Email delivery and JWTs need separate E2E tests.
  sql(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin;
    create schema auth;
    create table auth.users (
      id uuid primary key, email text unique, instance_id uuid, aud text, role text, encrypted_password text,
      email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz
    );
    create function auth.uid() returns uuid language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
    create publication supabase_realtime;
  `);
  const migrations = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const previousDump = join(root, "before-upgrade.dump");
  const previousData =
    "select display_name, bio from profiles where id='88888888-1111-4111-8111-111111111101'";
  const before = migrations.findIndex((name) => name.startsWith("202612150014_"));
  assert.ok(before > 0);
  for (const [i, name] of migrations.entries()) {
    const path = join("supabase/migrations", name);
    if (i === before) {
      // Branch a snapshot of schema 0013 including a pre-existing profile and an unread alert.
      run("createdb", ["-T", "postgres", "upgrade"]);
      sql(
        `insert into auth.users(id,email,raw_user_meta_data)
        values('88888888-1111-4111-8111-111111111101','prior@example.test','{"display_name":"Before upgrade"}');
        update profiles set bio='Original text' where id='88888888-1111-4111-8111-111111111101';
        insert into notifications(recipient_id,type,title,body)
          values('88888888-1111-4111-8111-111111111101','group_approved','Original notification','Original text');`,
        "upgrade",
      );
      run("pg_dump", ["-Fc", "-f", previousDump, "upgrade"]);
    }
    for (const db of i >= before ? ["postgres", "upgrade"] : ["postgres"]) {
      run("psql", ["-Xq", "-v", "ON_ERROR_STOP=1", "-d", db, "-1", "-f", path]);
    }
  }
  const recoveryStart = Date.now();
  run("createdb", ["before_upgrade"]);
  run("pg_restore", ["--exit-on-error", "-d", "before_upgrade", previousDump]);
  for (const db of ["upgrade", "before_upgrade"]) {
    assert.equal(sql(previousData, db), "Before upgrade|Original text");
    assert.equal(
      sql("select count(*) from notifications where title='Original notification' and not is_read", db),
      "1",
    );
    assert.equal(sql("select count(*) from courses where not is_demo", db), "58");
    assert.equal(
      sql("select count(*) from pg_proc where proname='save_student_profile'", db),
      db === "upgrade" ? "1" : "0",
    );
  }
  console.log("Verified upgrade and independent recovery of 0013 in", Date.now() - recoveryStart, "ms");
  console.log(migrations.length, "migrations applied in isolated PostgreSQL");
  check("postgres");
  const dump = join(root, "local.dump");
  run("pg_dump", ["-Fc", "-f", dump, "postgres"]);
  const now = Date.now();
  run("createdb", ["restored"]);
  run("pg_restore", ["--exit-on-error", "-d", "restored", dump]);
  console.log("Restored disposable snapshot in", Date.now() - now, "ms");
  check("restored");
  await checkConcurrency(
    (text) => sql(text, "restored"),
    (text) =>
      promisify(execFile)(pgTool("psql"), ["-XqAt", "-v", "ON_ERROR_STOP=1", "-d", "restored", "-c", text], {
        env,
        encoding: "utf8",
        windowsHide: true,
        timeout: 15000,
      }),
  );
  console.log("Database tests passed.");
  if (process.argv[2] === "--browser") {
    const { runBrowserSuite } = await import("../tests/local/fixture.mjs");
    await runBrowserSuite({ sql, host, port });
  }
} finally {
  if (started) run("pg_ctl", ["stop", "-w", "-D", cluster, "-m", "fast"]);
  // Only this randomly created, disposable directory is removed.
  if (root.startsWith(join(tmpdir(), "unimate-db-")))
    rmSync(root, { recursive: true, force: true, maxRetries: 4 });
}
