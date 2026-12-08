const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');
const root='python-mastery-exam/server/';

test('attendance report, device lock, unique variants and the original retry deadline',async()=>{
 const db=new PGlite();
 try {
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key)');
  for(const path of ['admission.sql','results-migration.sql',...fs.readdirSync(root+'supabase/migrations').sort().map(name=>'supabase/migrations/'+name)])
   await db.exec(fs.readFileSync(root+path,'utf8'));

  const faculty={actor:randomUUID(),email:'staff@example.test'};
  await db.query('insert into auth.users values ($1)',[faculty.actor]);
  await db.query('insert into public.pme_owners values ($1)',[faculty.email]);
  const event=(await db.query(`insert into public.pme_exam_events(title,room,checkin_at,starts_at,ends_at,enabled,visible,booking_group)
   values('Local exam','210',now()-interval '10 minutes',now()+interval '1 minute',
   now()+interval '31 minutes',true,true,gen_random_uuid()) returning id`)).rows[0].id;
  const call=async(action,{key=null,token=null,actor=null,email=null}={},payload={})=>
   (await db.query('select public.pme_admission_command($1,$2,$3,$4,$5,$6,$7) as data',
    [action,event,key,token,actor,payload,email])).rows[0].data;
  const students=[1,2,3].map(index=>({key:String(index).repeat(64),token:randomUUID(),
   info:{name:'Student '+index,registration:'90000000'+index,
    identity:{firstName:'Student',lastName:String(index),specialty:'M1 Électrotechnique'}}}));
  for(const s of students)assert.equal((await call('book',s,s.info)).state,'confirmed');
  const [first,second,absent]=students;
  const checked=await call('checkin',first,first.info);
  assert.equal(checked.state,'pending');
  assert.equal((await call('checkin',{...first,token:randomUUID()},first.info)).error,'account_in_use');
  assert.equal((await call('roster',first)).error,'forbidden');
  assert.equal((await call('approve',faculty,{admissionId:checked.id,presentConfirmed:true})).state,'approved');
  const initialReport=(await call('roster',faculty)).attendance;
  assert.equal(initialReport.find(row=>row.registration===absent.info.registration).present,false);
  assert.equal(initialReport.find(row=>row.id===checked.id).present,true);

  const secondCheck=await call('checkin',second,second.info);
  await call('approve',faculty,{admissionId:secondCheck.id,presentConfirmed:true});
  await db.query("update public.pme_exam_events set starts_at=now()-interval '10 minutes',ends_at=now()+interval '20 minutes' where id=$1",[event]);
  const {generateScheduledQuestions}=await import('../python-mastery-exam/server/exam-engine.mjs');
  const selected=generateScheduledQuestions(first.key,event,1,30);
  const other=generateScheduledQuestions(second.key,event,1,30);
  const variants=[selected,generateScheduledQuestions(first.key,event,2,30)];
  const begin=await call('begin',first,{variants});
  assert.equal(begin.state,'active');
  assert.ok(Date.parse(begin.endsAt)-Date.parse(begin.serverNow)<21*60000);
  // The same questions in a different order are still a duplicate.
  const duplicate=[...selected].reverse();
  assert.equal((await call('begin',second,{variants:[duplicate]})).error,'variant_unavailable');
  const startedSecond=await call('begin',second,{variants:[duplicate],alternativeVariants:[[other]]});
  assert.equal(startedSecond.state,'active');
  assert.notDeepEqual(startedSecond.questions.map(q=>q.prompt).sort(),begin.questions.map(q=>q.prompt).sort());
  assert.equal((await call('begin',{...first,token:randomUUID()},{variants})).error,'account_in_use');
  const left=await call('leave',first,{answers:{},version:1});
  assert.equal(left.state,'completed');
  assert.equal((await call('retry',faculty,{admissionId:checked.id})).attempt,2);
  const retrySession={...first,token:randomUUID()};
  await call('checkin',retrySession,first.info);
  const resumed=await call('begin',retrySession,{variants});
  assert.equal(resumed.endsAt,begin.endsAt);
  assert.equal((await call('status',first)).error,'account_in_use');
  await call('finish',retrySession,{answers:{0:'answer'},version:1});
  const report=(await call('roster',faculty)).attendance;
  const record=report.find(row=>row.id===checked.id);
  assert.deepEqual([record.firstName,record.lastName,record.registration,record.specialty,record.present,record.attemptsUsed],
   ['Student','1','900000001','M1 Électrotechnique',true,2]);
  assert.equal(typeof record.score,'number');

  await call('leave',second,{answers:{},version:1});
  await db.query("update public.pme_admissions set deadline=now()-interval '1 second' where id=$1",[secondCheck.id]);
  assert.equal((await call('retry',faculty,{admissionId:secondCheck.id})).error,'retry_time_elapsed');
 }finally{await db.close();}
});
