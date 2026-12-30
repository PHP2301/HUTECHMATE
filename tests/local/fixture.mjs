// Disposable harness. Only synthetic @example.test users. No production env inputs.
import { createServer, request } from "node:http";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID, createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { join, resolve } from "node:path";
import { once } from "node:events";
import { exercise } from "./student-flow.mjs";
const key = () => randomBytes(32).toString("hex");
const jwtKey = key(),
  apiPass = key(),
  password = key();
const school = "11111111-1111-4111-8111-111111111101",
  faculty = "22222222-2222-4222-8222-222222222201",
  major = "33333333-3333-4333-8333-333333333301",
  term = "44444444-4444-4444-8444-444444444401";
const prefix = "http://127.0.0.1:3037";
const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sign = (u, role = "authenticated") => {
  const header = enc({ alg: "HS256", typ: "JWT" }),
    body = enc({
      sub: u.id,
      role,
      email: u.email,
      exp: Math.floor(Date.now() / 1000) + 5400,
      session_id: randomUUID(),
    });
  return (
    header +
    "." +
    body +
    "." +
    createHmac("sha256", jwtKey)
      .update(header + "." + body)
      .digest("base64url")
  );
};
const accountMap = new Map(),
  sessions = new Map(),
  mail = new Map();
const q = (x) => "'" + String(x).replaceAll("'", "''") + "'";
let outbox;
export async function runBrowserSuite({ sql, host, port }) {
  if (host !== "127.0.0.1") throw Error("unexpected database host");
  // Check all listeners before starting. Never use a server that happens to be running.
  for (const port of [3037, 55441, 55442]) {
    const probe = createServer();
    probe.listen(port, host);
    await once(probe, "listening");
    await new Promise((resolve) => probe.close(resolve));
  }
  function add(email, pass, name, confirmed = true) {
    if (!/^[a-z0-9.-]+@example\.test$/.test(email) || accountMap.has(email))
      throw Error("invalid local alias");
    const id = randomUUID(),
      time = new Date().toISOString();
    const user = {
      id,
      email,
      role: "authenticated",
      aud: "authenticated",
      user_metadata: { display_name: name },
      app_metadata: { provider: "email" },
      created_at: time,
      updated_at: time,
      email_confirmed_at: confirmed ? time : null,
      identities: [{ user_id: id }],
    };
    sql(
      "INSERT INTO auth.users(id,email,raw_user_meta_data,created_at) values(" +
        q(id) +
        "," +
        q(email) +
        "," +
        q(JSON.stringify(user.user_metadata)) +
        ",now());",
    );
    accountMap.set(email, { user, hash: scryptSync(pass, id, 32) });

    return user;
  }
  const student = add("student@example.test", password, "Mai Anh");
  const leader = add("leader@example.test", password, "Trần Minh");
  const admin = add("admin@example.test", password, "Quản trị thử");
  const project = randomUUID(),
    group = randomUUID(),
    conv = randomUUID(),
    study = randomUUID(),
    course = sql("select id from courses where code='CMP175'");
  sql(`create role local_api login noinherit password '${apiPass}';
 grant anon,authenticated,service_role to local_api;
 update user_roles set role='admin' where user_id='${admin.id}';
 update profiles set university_id='${school}',faculty_id='${faculty}',major_id='${major}',academic_year=3,
 preferred_role='Frontend',interested_project_type='specialized',onboarding_completed=true;
 insert into user_skills(user_id,skill_id) select '${student.id}',id from skills where slug='react';
 insert into project_groups(id,university_id,major_id,term_id,leader_id,title,project_type,summary,recruiting_roles,max_members,moderation_status,recruitment_deadline)
 values('${project}','${school}','${major}','${term}','${leader.id}','UniMate Mobile QA','specialized','Cùng xây dựng ứng dụng quản lý lịch học cho sinh viên.',array['Frontend','Backend'],4,'approved',current_date+8);
 insert into project_group_members(project_group_id,user_id,member_role) values('${project}','${leader.id}','leader');
 insert into project_required_skills(project_group_id,skill_id,requirement_level) select '${project}',id,case when slug='react' then 'required'::skill_requirement_level else 'preferred'::skill_requirement_level end from skills where slug in ('react','typescript');
 insert into conversations(id,conversation_type,project_group_id,title) values('${group}','project_group','${project}','UniMate Mobile QA');
 insert into conversation_members(conversation_id,user_id) values('${group}','${leader.id}');
 insert into conversations(id,conversation_type,direct_key) values('${conv}','direct','${[student.id, leader.id].sort().join(":")}');
 insert into conversation_members(conversation_id,user_id) values('${conv}','${student.id}'),('${conv}','${leader.id}');
 insert into study_groups(id,creator_id,course_id,term_id,title,demand_reason,target_size,max_size,moderation_status)
 values('${study}','${leader.id}','${course}','${term}','Lập trình Web học kỳ hè','accelerate',5,6,'approved');
 insert into recruitment_posts(author_id,title,content,post_type,moderation_status) values('${leader.id}','Tìm đồng đội cùng làm dự án','Mình cần tìm bạn đồng hành phát triển ứng dụng sinh viên.','seeking_group','approved');
 insert into notifications(recipient_id,type,title,body,link_path,created_at)
 select '${student.id}','group_approved','Thông báo học phần '||n,'Nội dung thử trên máy','/courses',now()-n*interval '1 minute' from generate_series(1,61)n;`);
  const rest = spawn(process.env.POSTGREST_BIN || "postgrest", [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      SystemRoot: process.env.SystemRoot,
      PATH: process.env.PATH,
      PGRST_DB_URI: "postgresql://local_api:" + apiPass + "@127.0.0.1:" + port + "/postgres",
      PGRST_DB_ANON_ROLE: "anon",
      PGRST_SERVER_HOST: host,
      PGRST_SERVER_PORT: "55442",
      PGRST_JWT_SECRET: jwtKey,
      PGRST_LOG_LEVEL: "error",
    },
  });
  let bootError;
  rest.once("error", (e) => {
    bootError = e;
  });
  let app, server;
  try {
    let ready = false;
    for (let n = 0; n < 40; n++) {
      try {
        const resp = await fetch("http://127.0.0.1:55442/courses?limit=1");
        if (resp.ok) {
          ready = true;
          break;
        }
      } catch {}
      await delay(200);
    }
    if (bootError || !ready || rest.exitCode !== null)
      throw Error("PostgREST failed to start. Check POSTGREST_BIN and local ports.");
    const serviceToken = sign({ id: randomUUID() }, "service_role");
    const webhookKey = key();
    const sandboxIpn = key();
    const merchantSecret = key();
    server = createServer(async (req, res) => {
      const u = new URL(req.url, "http://127.0.0.1:55441");
      const token = req.headers.authorization?.split(" ")[1];
      const identity = sessions.get(token);
      const output = (status, item) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(item));
      };
      const fail = () =>
        output(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid local credentials" });
      const give = (user) => {
        const t = sign(user);
        sessions.set(t, user);
        output(200, { access_token: t, token_type: "bearer", expires_in: 5400, refresh_token: key(), user });
      };
      if (req.headers.origin && req.headers.origin !== prefix) return output(403, {});
      if (req.headers.origin === prefix) res.setHeader("Access-Control-Allow-Origin", prefix);
      res.setHeader("Access-Control-Allow-Headers", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, POST, PATCH, OPTIONS, PUT, DELETE");
      res.setHeader("Access-Control-Expose-Headers", "Content-Range");
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
      }
      if (u.pathname.startsWith("/rest/v1/")) {
        if (u.pathname === "/rest/v1/rpc/save_student_profile" && local.legacyProfile) {
          return output(404, { code: "PGRST202", message: "Could not find public.save_student_profile" });
        }
        if (req.url.includes("..")) return output(400, {});
        const headers = { ...req.headers, host: "127.0.0.1:55442" };
        if (!identity && token !== serviceToken) delete headers.authorization;
        const r = request(
          { host, port: 55442, path: req.url.slice(8), method: req.method, headers },
          (pr) => {
            if (pr.statusCode >= 400) console.log("PostgREST", pr.statusCode, u.pathname);
            res.writeHead(pr.statusCode, pr.headers);
            pr.pipe(res);
          },
        );
        r.on("error", fail);
        req.pipe(r);
        return;
      }
      if (!u.pathname.startsWith("/auth/v1/")) return output(404, {});
      let s = "";
      for await (const b of req) s += b;
      try {
        const a = s ? JSON.parse(s) : {};
        const record = accountMap.get(a.email);
        const route = u.pathname.split("/").at(-1);
        const issue = (type, user) => {
          const hash = key();
          mail.set(hash, user);
          outbox = {
            type,
            email: user.email,
            link:
              prefix +
              "/auth/callback?token_hash=" +
              hash +
              "&type=" +
              type +
              "&next=" +
              (type === "recovery" ? "/reset-password" : "/onboarding"),
          };
        };
        if (route === "signup") {
          if (record) return fail();
          const user = add(a.email, a.password, a.data.display_name, false);
          issue("signup", user);
          return output(200, user);
        }
        if (route === "recover") {
          if (record) issue("recovery", record.user);
          return output(200, {});
        }
        if (route === "verify") {
          const user = mail.get(a.token_hash);
          if (!user) return fail();
          mail.delete(a.token_hash);
          user.email_confirmed_at = new Date().toISOString();
          return give(user);
        }
        if (
          route === "token" &&
          record &&
          record.user.email_confirmed_at &&
          timingSafeEqual(scryptSync(a.password, record.user.id, 32), record.hash)
        )
          return give(record.user);
        if (route === "user" && identity) {
          if (req.method === "PUT" && a.password)
            accountMap.get(identity.email).hash = scryptSync(a.password, identity.id, 32);
          return output(200, identity);
        }
        if (route === "logout") {
          sessions.delete(token);
          return output(200, {});
        }
        return fail();
      } catch {
        return fail();
      }
    });
    server.on("upgrade", (_req, socket) => socket.destroy());
    await new Promise((ok, fail) => server.once("error", fail).listen(55441, host, ok));

    const local = {
      webhookKey,
      sandboxIpn,
      merchantSecret,
      legacyProfile: false,
      password,
      project,
      group,
      conv,
      study,
      course,
      student: student.email,
      leader: leader.email,
      admin: admin.email,
    };
    const env = {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55441",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "unimate-local-only",
      SUPABASE_SERVICE_ROLE_KEY: serviceToken,
      SEPAY_ENABLED: "true",
      SEPAY_BANK: "TestBank",
      SEPAY_ACCOUNT: "000000000",
      SEPAY_QR_ACCOUNT: "000000000",
      SEPAY_HOLDER: "TEST ONLY",
      SEPAY_MEMO_PREFIX: "",
      SEPAY_SUB_ACCOUNT: "",
      SEPAY_WEBHOOK_SECRET: webhookKey,
      SEPAY_PG_SANDBOX_ENABLED: "true",
      SEPAY_PG_MERCHANT_ID: "local-test-merchant",
      SEPAY_PG_SECRET_KEY: merchantSecret,
      SEPAY_PG_IPN_SECRET: sandboxIpn,
      SEPAY_PG_RETURN_ORIGIN: prefix,
      RECOVERY_PROVIDER: "supabase",
      AUTH_MAIL_LIMIT: "memory",
      NEXT_PUBLIC_APP_URL: prefix,
      NEXT_TELEMETRY_DISABLED: "1",
      ALLOWED_STUDENT_EMAIL_DOMAINS: "example.test",
      PLAYWRIGHT_BASE_URL: prefix,
      PLAYWRIGHT_WEB_SERVER_COMMAND: "npm run start -- -H 127.0.0.1 -p 3037",
    };
    delete env.CI;
    const next = resolve("node_modules/next/dist/bin/next");
    const start = (args, vars = env) =>
      spawn(process.execPath, args, { env: vars, stdio: "inherit", windowsHide: true });
    const run = async (args, vars) => {
      const [code] = await once(start(args, vars), "exit");
      if (code !== 0) throw Error("Local command failed: " + args.slice(0, 2).join(" "));
    };
    await run([next, "build"]);
    app = start([next, "start", "-H", host, "-p", "3037"]);
    let online = false;
    for (let n = 0; n < 90 && app.exitCode === null; n++) {
      try {
        if ((await fetch(prefix + "/login")).ok) {
          online = true;
          break;
        }
      } catch {}
      await delay(250);
    }
    if (!online || app.exitCode !== null) throw Error("Local Next.js did not start");
    await exercise(local, () => outbox, sql);
    if (process.env.UNIMATE_MARKET_ONLY === "1") return;
    // Keep credentials only in memory. Trace and screenshots on errors are disabled for signed-in flows.
    const cli = join("node_modules", "@playwright", "test", "cli.js");
    await run([cli, "test", "--workers=2", "--grep-invert", "Live Supabase"], {
      ...env,
      E2E_SUPABASE_ENABLED: "false",
    });
    await run([cli, "test", "tests/e2e/live-supabase.spec.ts", "--workers=1"], {
      ...env,
      E2E_SUPABASE_ENABLED: "true",
      E2E_STUDENT_A_EMAIL: local.student,
      E2E_STUDENT_A_PASSWORD: password,
      E2E_STUDENT_B_EMAIL: local.leader,
      E2E_STUDENT_B_PASSWORD: password,
      E2E_ADMIN_EMAIL: local.admin,
      E2E_ADMIN_PASSWORD: password,
      E2E_CONVERSATION_ID: conv,
    });
  } finally {
    if (app && app.exitCode === null) app.kill();
    server?.close();
    server?.closeAllConnections();
    rest.kill();
  }
}
