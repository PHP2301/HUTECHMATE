import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Run only inside the disposable restored database. Separate psql sessions race on the same row.
export async function checkConcurrency(sql, connect) {
  const [owner, a, b, c, d, e] = Array.from({ length: 6 }, () => randomUUID());
  const study = randomUUID();
  const term = "44444444-4444-4444-8444-444444444401";
  const as = (user, query) => `set role authenticated; set request.jwt.claim.sub = '${user}'; ${query};`;
  const race = async (commands, error) => {
    const results = await Promise.allSettled(
      commands.map((command) => connect(`begin; ${command} select pg_sleep(0.2); commit;`)),
    );
    const rejected = results.filter((result) => result.status === "rejected");
    assert.equal(rejected.length, 1, rejected.map((r) => r.reason.stderr).join("\n"));
    assert.match(rejected[0].reason.stderr, error);
    return results.findIndex((result) => result.status === "fulfilled");
  };

  sql(`insert into auth.users(id,email,raw_user_meta_data) values
      ${[owner, a, b, c, d, e].map((id) => `('${id}','${id}@example.test','{}')`).join(",")};
    insert into study_groups(id,creator_id,course_id,term_id,title,demand_reason,target_size,max_size,moderation_status)
      values('${study}','${owner}',(select id from courses where code='CMP175'),'${term}','Last available place','accelerate',5,5,'approved');`);
  for (const user of [a, b, c]) sql(as(user, `select * from join_study_group('${study}')`));
  const candidates = [d, e];
  const winner = await race(
    candidates.map((user) => as(user, `select * from join_study_group('${study}')`)),
    /STUDY_GROUP_FULL/,
  );
  assert.equal(sql(`select count(*) from study_group_members where study_group_id='${study}'`), "5");
  assert.equal(sql(as(candidates[winner], `select * from leave_study_group('${study}')`)), "4|recruiting");
  sql(as(owner, `update study_groups set operational_status='closed' where id='${study}'`));
  await assert.rejects(connect(as(d, `select * from join_study_group('${study}')`)), /STUDY_GROUP_CLOSED/);

  const project = sql(
    as(
      owner,
      `select create_project_group_with_leader(
    '11111111-1111-4111-8111-111111111101','33333333-3333-4333-8333-333333333301',
    '${term}',null,'Last project slot','specialized','Project limited to two people',
    array['Frontend'],2,current_date+7,'{}','{}')`,
    ),
  );
  sql(`update user_roles set role='admin' where user_id='${a}'`);
  sql(as(a, `select moderate_entity('project_group','${project}','approve')`));
  const requests = candidates.map((user) =>
    sql(
      as(
        user,
        `insert into join_requests(project_group_id,applicant_id,desired_role,message)
    values('${project}','${user}','Frontend','I would like to join') returning id`,
      ),
    ),
  );
  const accepted = await race(
    requests.map((id) => as(owner, `select * from accept_join_request('${id}')`)),
    /GROUP_NOT_RECRUITING|GROUP_FULL/,
  );
  assert.equal(
    sql(
      `select count(*) from project_group_members where project_group_id='${project}' and left_at is null and removed_at is null`,
    ),
    "2",
  );
  assert.equal(
    sql(`select count(*) from join_requests where project_group_id='${project}' and status='accepted'`),
    "1",
  );
  assert.equal(
    sql(
      `select count(*) from notifications where type='join_request_accepted' and recipient_id='${candidates[accepted]}'`,
    ),
    "1",
  );
  const chat = sql(`select id from conversations where project_group_id='${project}'`);
  assert.equal(
    sql(`select count(*) from conversation_members where conversation_id='${chat}' and left_at is null`),
    "2",
  );
  const id = randomUUID();
  const retry = as(owner, `select (send_message_idempotent('${chat}','${id}','same content')).id`);
  const responses = await Promise.all([
    connect(`begin; ${retry} select pg_sleep(0.2); commit;`),
    connect(retry),
  ]);
  assert.equal(responses[0].stdout.trim(), responses[1].stdout.trim());
  assert.equal(sql(`select count(*) from messages where client_message_id='${id}'`), "1");
  const joined = candidates[accepted];
  sql(as(joined, `select remove_project_member('${project}','${joined}')`));
  assert.equal(sql(`select operational_status from project_groups where id='${project}'`), "recruiting");
  assert.equal(sql(as(joined, `select count(*) from messages where conversation_id='${chat}'`)), "0");
  await assert.rejects(
    connect(as(joined, `select send_message_idempotent('${chat}','${randomUUID()}','after leave')`)),
    /FORBIDDEN/,
  );
  console.log("Concurrent study joins, project approvals, chat retries and leave checks passed.");
}
