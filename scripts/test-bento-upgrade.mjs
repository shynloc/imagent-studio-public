// Rehearse migration/rollback with synthetic pre-Bento rows in an empty test DB.
// The outer transaction always rolls back. There is no override for the safety guard.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { readMigrationFiles } from "drizzle-orm/migrator";

const url = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost","127.0.0.1"].includes(url.hostname) || url.pathname !== "/pn_bento_upgrade_test")
  throw new Error("A dedicated loopback pn_bento_upgrade_test database is required");
const client = postgres(url.href,{max:1,prepare:false});
const migrations = readMigrationFiles({migrationsFolder:fileURLToPath(new URL("../src/db/migrations",import.meta.url))});
const complete = new Error("End of isolated rehearsal");
try {
  await client.begin(async tx=>{
    const [{existing}] = await tx`select to_regclass('public."user"') as existing`;
    assert.equal(existing,null,"Refusing to modify a populated database");
    for (const m of migrations.slice(0,19))
      for (const statement of m.sql) await tx.unsafe(statement);
    await tx`insert into "user"(id,name,email) values ('test-a','A','a@example.test'),('test-b','B','b@example.test')`;
    await tx`insert into prompt_notes(user_id,title,prompt,favorite,archived_at,deleted_at) values
      ('test-a','active','one',true,null,null),('test-a','archived','two',true,now(),null),
      ('test-a','trashed','three',true,null,now()),('test-a','plain','four',false,null,null),('test-b','active','five',true,null,null)`;
    const interrupted = new Error("Simulated release rollback");
    await assert.rejects(tx.savepoint(async sp=>{
      for(const migration of migrations.slice(19,21))
        for(const statement of migration.sql) await sp.unsafe(statement);
      throw interrupted;
    }),err=>err===interrupted);
    assert.equal((await tx`select to_regclass('public.bento_entries') as t`)[0].t,null);
    assert.equal((await tx`select count(*)::int as n from prompt_notes where favorite`)[0].n,4);
    for(const migration of migrations.slice(19,21))
      for(const statement of migration.sql) await tx.unsafe(statement);
    assert.equal((await tx`select count(*)::int as n from bento_entries where style_prompt=''`)[0].n,4);
    assert.equal((await tx`select count(*)::int as n from bento_entries where collection='原收藏'`)[0].n,4);
    const visible = await tx`select e.user_id as owner,n.title from bento_entries e join prompt_notes n
      on n.id=e.note_id and n.user_id=e.user_id where n.favorite and n.archived_at is null and n.deleted_at is null order by owner`;
    assert.deepEqual(Array.from(visible,r=>[r.owner,r.title]),[["test-a","active"],["test-b","active"]]);
    throw complete;
  });
} catch(e) {
  if(e!==complete) throw e;
  console.log("Bento upgrade OK: old favorites, archived/trash, owner isolation and interrupted migration rollback.");
} finally { await client.end(); }
