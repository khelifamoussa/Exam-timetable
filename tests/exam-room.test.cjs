const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');

test('assigned room lookup, attendance gates, instructor stop, extension and reschedule',async()=>{
 const db=new PGlite(),root='python-mastery-exam/server/';
 try{
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key)');
  for(const file of ['admission.sql','results-migration.sql',...fs.readdirSync(root+'supabase/migrations').sort().map(n=>'supabase/migrations/'+n)])await db.exec(fs.readFileSync(root+file,'utf8'));
  const actor=randomUUID(),group=randomUUID(),token=randomUUID(),key='a'.repeat(64);
  await db.query('insert into auth.users values($1)',[actor]);
  await db.exec("insert into pme_owners values('owner@example.test')");
  const ids=[];
  for(let i=0;i<2;i++)ids.push((await db.query("insert into pme_exam_events(title,room,starts_at,ends_at,checkin_at,enabled,visible,assigned_seats,booking_group) values('batch','210',now()+interval '1 hour',now()+interval '80 minutes',now()+interval '45 minutes',true,true,true,$1) returning id",[group])).rows[0].id);
  await db.query("insert into pme_bookings(booking_group,event_id,student_key,state) values($1,$2,$3,'confirmed')",[group,ids[1],key]);
  const call=async(action,id,payload={},staff=false)=>(await db.query('select pme_admission_command($1,$2,$3,$4,$5,$6,$7) as r',[action,id,key,token,staff?actor:null,payload,staff?'owner@example.test':null])).rows[0].r;
  assert.equal((await call('book',ids[0])).id,ids[1]);
  assert.equal((await call('checkin',ids[0])).error,'wrong_batch');
  assert.equal((await call('checkin',ids[1])).error,'checkin_not_open');
  assert.equal((await call('manage_event',ids[1],{operation:'stop'})).error,'forbidden');
  const start=new Date(Date.now()+300000).toISOString();
  await call('manage_event',ids[1],{operation:'reschedule',startsAt:start},true);
  const checked=await call('checkin',ids[1],{name:'Fixture',registration:'1000'});
  assert.equal(checked.state,'pending');
  assert.equal((await call('approve',ids[1],{admissionId:checked.id,presentConfirmed:true},true)).state,'approved');
  assert.equal((await call('begin',ids[1])).error,'not_started');
  await db.query("update pme_exam_events set starts_at=now()-interval '1 minute',ends_at=now()+interval '19 minutes' where id=$1",[ids[1]]);
  const {generateScheduledQuestions}=await import('../python-mastery-exam/server/exam-engine.mjs');
  const q=generateScheduledQuestions(key,ids[1],1,20);
  assert.equal(q.length,4);assert.equal(q.reduce((s,v)=>s+v.p,0),15);
  const active=await call('begin',ids[1],{variants:[q,q]});
  assert.equal(active.state,'active');
  const ext={operation:'extend',minutes:5,expectedEnd:(await db.query('select ends_at::text as t from pme_exam_events where id=$1',[ids[1]])).rows[0].t};
  assert.equal((await call('manage_event',ids[1],ext,true)).ok,true);
  assert.equal((await call('manage_event',ids[1],ext,true)).error,'schedule_changed');
  assert.equal(Date.parse((await call('status',ids[1])).endsAt)-Date.parse(active.endsAt),300000);
  assert.equal((await call('manage_event',ids[1],{operation:'stop',admissionId:checked.id},true)).ok,true);
  assert.equal((await call('status',ids[1])).state,'completed');
  assert.equal((await call('save',ids[1],{answers:{},version:1})).error,'attempt_closed');
 }finally{await db.close();}
});
