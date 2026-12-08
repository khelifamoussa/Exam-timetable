const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');
const root='python-mastery-exam/server/';
const election='20261209-1000-4000-8000-000000000001';
const owner=randomUUID(),email='faculty@example.test';
const key=n=>n.toString(16).padStart(64,'0');

test('published slots, atomic seat limits, overflow permission, fixed closing and grades',async()=>{
 const db=new PGlite();
 try {
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key)');
  for(const name of ['admission.sql','results-migration.sql']){
    await db.exec(fs.readFileSync(root+name,'utf8'));
  }
  await db.query('insert into auth.users values ($1)',[owner]);
  await db.query('insert into public.pme_owners values ($1)',[email]);
  await db.exec(`insert into public.pme_exam_events(title,room,starts_at,ends_at,enabled)
    values('Old exam','111',now()-interval '2 days',now()-interval '2 days'+interval '30 minutes',true)`);
  await db.exec(fs.readFileSync(root+'supabase/migrations/20261208114500_exam_reservations.sql','utf8'));
  async function rpc(action,event=null,{student=null,token=null,actor=null,mail=null,payload={}}={}){
    return (await db.query('select public.pme_admission_command($1,$2,$3,$4,$5,$6,$7) as r',
      [action,event,student,token,actor,payload,mail])).rows[0].r;
  }
  const manager=(action,event,payload)=>rpc(action,event,{actor:owner,mail:email,payload});
  const listing=(await rpc('events')).events;
  assert.deepEqual(listing.map(x=>[x.checkinAt,x.startsAt,x.endsAt]),[
   ['2026-12-09T10:00:00+00:00','2026-12-09T10:15:00+00:00','2026-12-09T10:45:00+00:00'],
   ['2026-12-09T10:50:00+00:00','2026-12-09T11:00:00+00:00','2026-12-09T11:30:00+00:00'],
   ['2026-12-10T09:00:00+00:00','2026-12-10T09:15:00+00:00','2026-12-10T09:30:00+00:00'],
  ]);
  assert.ok((await manager('staff_events')).events.some(e=>e.title==='Old exam'));
  const [first,second,short]=listing.map(x=>x.id);
  // Move the same test slots relative to the clock so this suite remains valid after December 2026.
  await db.query(`update public.pme_exam_events
   set checkin_at=now()+interval '10 minutes',starts_at=now()+interval '30 minutes',ends_at=now()+interval '60 minutes'
   where booking_group=$1`,[election]);
  const book=(slot,n)=>rpc('book',slot,{student:key(n),token:randomUUID()});
  for(let n=1;n<=50;n++)assert.equal((await book(first,n)).state,'confirmed');
  assert.equal((await book(first,51)).error,'event_full');
  assert.equal((await book(second,1)).error,'already_booked');
  for(let n=51;n<=100;n++)assert.equal((await book(second,n)).state,'confirmed');
  assert.equal((await book(second,101)).state,'waitlist');
  assert.equal((await book(second,102)).state,'waitlist');
  assert.equal((await rpc('allow_overflow',second)).error,'forbidden');
  assert.equal((await manager('allow_overflow',second)).count,2);
  assert.equal((await book(second,101)).state,'confirmed');
  assert.equal((await manager('set_room',short,{room:'211'})).ok,true);
  assert.equal((await rpc('events')).events.find(x=>x.id===short).room,'211');
  assert.equal((await manager('set_visibility',short,{visible:false})).ok,true);
  assert.equal((await rpc('events')).events.some(x=>x.id===short),false);
  assert.equal((await manager('set_visibility',short,{visible:true})).ok,true);
  const upcoming=new Date(Date.now()+7200000).toISOString();
  assert.ok((await manager('manage_event',null,{
     title:'Future exam',room:'210',checkinAt:upcoming,startsAt:upcoming,endsAt:new Date(Date.parse(upcoming)+900000).toISOString(),
  })).id);
  assert.equal((await book(short,103)).state,'confirmed');
  assert.equal((await rpc('checkin',short,{student:key(103),token:randomUUID()})).error,'checkin_not_open');
  await db.query(`update public.pme_exam_events set checkin_at=now()-interval '15 minutes',
    starts_at=now()-interval '10 seconds',ends_at=now()+interval '14 minutes 50 seconds' where id=$1`,[short]);
  const token=randomUUID(), student=key(103), attendance={name:'Test Learner',registration:'LOCAL103'};
  const checked=await rpc('checkin',short,{student,token,payload:attendance});
  assert.equal(checked.state,'pending');
  assert.equal((await rpc('checkin',short,{student:key(104),token:randomUUID(),payload:attendance})).error,'booking_required');
  assert.equal((await rpc('begin',short,{student,token})).error,'not_approved');
  assert.equal((await manager('approve',short,{admissionId:checked.id,presentConfirmed:true})).state,'approved');
  const {generateScheduledQuestions}=await import('../python-mastery-exam/server/exam-engine.mjs');
  const questions=generateScheduledQuestions(student,short,1,15);
  const full=generateScheduledQuestions(student,short,1,30);
  assert.equal(full.reduce((sum,q)=>sum+q.p,0),15);
  assert.equal(questions.reduce((sum,q)=>sum+q.p,0),15);
  assert.equal(questions.length,4);
  assert.notDeepEqual(questions,generateScheduledQuestions(key(105),short,1,15));
  assert.ok(questions.every(q=>q.promptAr&&q.prompt));
  const started=await rpc('begin',short,{student,token,payload:{variants:[questions]}});
  assert.equal(started.state,'active');
  const close=(await rpc('events')).events.find(x=>x.id===short).endsAt;
  assert.equal(started.endsAt,close);
  assert.ok(started.questions.every(q=>!q.rules));
  assert.equal((await rpc('leave',short,{student,token,payload:{answers:{},version:1}})).state,'completed');
  assert.equal((await manager('retry',short,{admissionId:checked.id})).attempt,2);
 }finally{await db.close();}
});
