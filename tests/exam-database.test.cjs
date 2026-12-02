// Install @electric-sql/pglite@0.3.14 outside the repo; run with NODE_PATH pointing to that node_modules.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');const {randomUUID}=require('node:crypto');
test('Postgres state machine: one owner, exact two attempts, terminal states and restricted API',async()=>{
 const db=new PGlite();await db.exec('create role anon;create role authenticated;create role service_role bypassrls;');
 await db.exec(fs.readFileSync('python-mastery-exam/server/schema.sql','utf8'));
 async function cmd(action,key,token,result=null){return (await db.query('select public.pme_command($1,$2,$3,$4) as r',[action,key,token,result])).rows[0].r;}
 const k='a'.repeat(64),t1=randomUUID(),t2=randomUUID();
 await db.exec('set role service_role');
 const starts=await Promise.all([cmd('start',k,t1),cmd('start',k,t2)]);
 assert.equal(starts.filter(x=>x.status==='active').length,1);assert.equal(starts.filter(x=>x.error==='account_in_use').length,1);
 const first=starts[0];assert.equal(first.n,1);
 assert.equal((await cmd('start',k,t1)).id,first.id);
 assert.equal((await cmd('cancel',k,randomUUID())).error,'invalid_session');
 assert.equal((await cmd('cancel',k,t1)).status,'cancelled');
 assert.equal((await cmd('cancel',k,t1)).status,'cancelled');
 assert.equal((await cmd('complete',k,t1,{score:15})).status,'cancelled');
 assert.equal((await cmd('start',k,t2)).n,2);
 await cmd('cancel',k,t2);assert.equal((await cmd('start',k,randomUUID())).error,'attempts_exhausted');
 const k2='b'.repeat(64),t3=randomUUID();await cmd('start',k2,t3);await cmd('complete',k2,t3,{score:4});
 assert.equal((await cmd('cancel',k2,t3)).status,'completed');assert.equal((await cmd('start',k2,randomUUID())).error,'already_completed');
 const k3='c'.repeat(64),t4=randomUUID();await cmd('start',k3,t4);await db.query("update public.pme_attempts set deadline=now()-interval '1 minute' where student_key=$1",[k3]);
 assert.equal((await cmd('status',k3,t4)).status,'cancelled');assert.equal((await cmd('start',k3,randomUUID())).n,2);
 await db.exec('reset role;set role anon');await assert.rejects(cmd('start','d'.repeat(64),randomUUID()),/permission denied/);await assert.rejects(db.query('select * from public.pme_attempts'),/permission denied/);
 await db.exec('reset role;set role authenticated');await assert.rejects(db.query('select * from public.pme_students'),/permission denied/);await db.close();
});
