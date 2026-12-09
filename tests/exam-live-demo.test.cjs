const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');
const root='python-mastery-exam/server/';
test('live demo is launched by the owner, isolated from official lists and starts after approval',async()=>{
 const db=new PGlite();
 try {
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key)');
  for(const name of ['admission.sql','results-migration.sql',...fs.readdirSync(root+'supabase/migrations').sort().map(name=>'supabase/migrations/'+name)]){
   await db.exec(fs.readFileSync(root+name,'utf8'));
  }
  const actor=randomUUID(),email='owner@example.test',student='a'.repeat(64),token=randomUUID();
  await db.query('insert into auth.users values ($1)',[actor]);
  await db.query('insert into public.pme_owners values ($1)',[email]);
  async function rpc(action,event=null,payload={},staff=false){
   return (await db.query('select public.pme_admission_command($1,$2,$3,$4,$5,$6,$7) as r',
     [action,event,student,token,staff?actor:null,payload,staff?email:null])).rows[0].r;
  }
  const before=(await rpc('events')).events;
  assert.equal((await rpc('launch_demo')).error,'forbidden');
  const launched=await rpc('launch_demo',null,{},true);
  assert.ok(launched.id);
  assert.deepEqual((await rpc('events')).events,before);
  const demo=(await rpc('events',null,{demoId:launched.id})).events[0];
  assert.equal(demo.title,'PYTHON 1 — تجريبي');
  assert.equal(demo.startsAt,demo.checkinAt);
  assert.ok((await rpc('staff_events',null,{},true)).events.find(x=>x.id===demo.id).liveDemo);
  assert.deepEqual(before,[]);
  const official=(await rpc('staff_events',null,{},true)).events.find(entry=>!entry.demo);
  assert.deepEqual((await rpc('events',null,{demoId:official.id})).events,[]);
  assert.equal((await rpc('checkin',demo.id,{})).error,'invalid_demo');
  assert.equal((await rpc('checkin',official.id,{demoSession:official.id})).error,'invalid_demo');
  assert.equal((await rpc('set_visibility',demo.id,{visible:true},true)).error,'demo_private');
  const demoOnly={demoSession:demo.id};
  const attendance=await rpc('checkin',demo.id,{...demoOnly,name:'طالب تجريبي',registration:'••••1234'});
  assert.equal(attendance.state,'pending');
  assert.equal((await rpc('begin',demo.id,demoOnly)).error,'not_approved');
  assert.equal((await rpc('approve',demo.id,{admissionId:attendance.id,presentConfirmed:true},true)).state,'approved');
  const {generateScheduledQuestions}=await import('../python-mastery-exam/server/exam-engine.mjs');
  const questions=generateScheduledQuestions(student,demo.id,1,30);
  const attempt=await rpc('begin',demo.id,{...demoOnly,variants:[questions]});
  assert.equal(attempt.state,'active');
  assert.equal(attempt.questions.length,8);
  assert.ok(attempt.questions.every(q=>q.promptAr&&!q.rules));
  assert.equal(attempt.questions.reduce((sum,q)=>sum+q.p,0),15);
  assert.equal((await rpc('finish',demo.id,{...demoOnly,answers:{0:'42'},version:1})).state,'completed');
  assert.equal((await rpc('result',demo.id,demoOnly)).released,true);
  assert.equal((await rpc('result',official.id)).state,'not_started');
  const another=await rpc('launch_demo',null,{},true);
  assert.notEqual(another.id,demo.id);
  assert.equal((await rpc('roster',another.id,{},true)).students.length,0);
 }finally{await db.close();}
});
