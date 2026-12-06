const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');

const server=path.resolve(__dirname,'../python-mastery-exam/server');
const read=file=>fs.readFileSync(path.join(server,file),'utf8');
const migrationName=fs.readdirSync(path.join(server,'supabase/migrations')).find(name=>name.endsWith('_next_generation_lab.sql'));
const config={duration:17,checkin:15,attempts:1,releaseDelay:0,showSolution:true,exercises:['linear','measurements'],marks:[8,12]};
const owner='faculty@example.test';
const invigilator='proctor@example.test';

test('additive migration preserves a legacy grade and enforces timed, role-scoped Python labs',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);`);
    await db.exec(read('admission.sql'));
    await db.exec(read('results-migration.sql'));
    const event=randomUUID(),user=randomUUID(),proctor=randomUUID(),legacy=randomUUID();
    const studentKey='a'.repeat(64),token=randomUUID();
    await db.query('insert into auth.users values ($1),($2)',[user,proctor]);
    await db.query('insert into public.pme_owners values ($1)',[owner]);
    await db.query(`insert into public.pme_exam_events(id,title,room,starts_at,ends_at,enabled)
      values($1,'Old event','A',now()-interval '1 day',now()-interval '1 day'+interval '30 minutes',true)`,[legacy]);
    const {generateQuestions}=await import('../python-mastery-exam/server/exam-engine.mjs');
    const historicalGrade={score:13.5,max:15,method:'teacher',reviewed:true,items:[]};
    await db.query(`insert into public.pme_admissions(event_id,student_key,display_name,registration,state,grade,questions,finished_at)
      values($1,$2,'Historical student','OLD', 'completed',$3,$4,now()-interval '1 day')`,
      [legacy,studentKey,historicalGrade,JSON.stringify(generateQuestions('OLD',1))]);
    await db.exec(read('supabase/migrations/'+migrationName));
    const retained=(await db.query('select display_name, grade from public.pme_admissions where event_id=$1',[legacy])).rows[0];
    assert.deepEqual(retained,{display_name:'Historical student',grade:historicalGrade});
    assert.equal((await db.query('select assessment from public.pme_exam_events where id=$1',[legacy])).rows[0].assessment,null);

    await db.query(`insert into public.pme_exam_events(id,title,room,starts_at,ends_at,enabled,assessment)
      values($1,'Next','B',now()+interval '2 minutes',now()+interval '19 minutes',true,$2)`,[event,config]);
    await db.query('insert into public.pme_event_staff(event_id,email) values($1,$2)',[event,invigilator]);
    const rpc=(action,{actor=null,email=null,payload={},key=studentKey,bearer=token}={})=>db.query(
      'select public.pme_admission_command($1,$2,$3,$4,$5,$6,$7) as out',
      [action,event,key,bearer,actor,payload,email],
    ).then(r=>r.rows[0].out);
    const staff=(action,payload={})=>rpc(action,{actor:user,email:owner,payload});
    const checked=await rpc('checkin',{payload:{name:'Local student',registration:'LOCAL001'}});
    assert.equal(checked.state,'pending');
    assert.equal((await rpc('checkin',{bearer:randomUUID(),payload:{name:'Local student',registration:'LOCAL001'}})).error,'account_in_use');
    assert.equal((await rpc('leave',{payload:{answers:{},version:1}})).state,'pending');
    assert.equal((await staff('approve_many',{admissionIds:[checked.id],presentConfirmed:true})).count,1);
    assert.equal((await rpc('begin')).error,'not_started');
    await db.query(`update public.pme_exam_events set starts_at=now()-interval '10 seconds' where id=$1`,[event]);
    const {generateLab}=await import('../python-mastery-exam/server/exercises.mjs');
    const fresh=generateLab(config,event,1,{linear:'INFINITE'});
    const started=await rpc('begin',{payload:{attemptId:checked.attemptId,questions:fresh}});
    assert.equal(started.state,'active');
    assert.equal(started.questions.length,2);
    assert.ok(started.questions.every(q=>!q.tests&&!q.solution));
    assert.ok(started.questions.every(q=>q.data.en&&q.data.ar&&q.task.en&&q.task.ar));
    assert.equal(Math.round((Date.parse(started.endsAt)-Date.parse(started.startedAt))/60000),17);
    assert.equal((await staff('add_time',{admissionId:checked.id,minutes:5,reason:'Technical interruption'})).ok,true);
    assert.equal((await rpc('status')).duration,22);
    await rpc('save',{payload:{answers:{0:'newer'},runs:{0:{input:'2'}},version:3}});
    await rpc('save',{payload:{answers:{0:'older'},version:2}});
    const closed=await rpc('leave',{payload:{answers:{0:'stale'},version:2,reason:'page_hidden'}});
    assert.equal(closed.state,'left');
    assert.equal((await rpc('begin')).error,'not_approved');
    const queued=(await db.query('select public.pme_claim_grade() as out')).rows[0].out;
    assert.equal(queued.answers['0'],'newer');
    assert.ok(queued.questions[0].tests.length);
    assert.equal((await staff('retry',{admissionId:checked.id,reason:'Classroom interruption',duration:20})).error,'grading_pending');
    const autoGrade={score:1.6,max:20,method:'python',reviewed:false,items:[{score:1.6,max:8,criteria:[{
      label:{en:'Zero root',ar:'جذر صفري'},earned:1.6,max:1.6,input:'secret',expected:'secret',actual:'secret',error:'secret',verdict:'passed',
    }]}]};
    assert.equal((await db.query('select public.pme_complete_grade($1,$2,$3) as out',[queued.attemptId,queued.lease,autoGrade])).rows[0].out,true);
    const early=await rpc('result');
    assert.equal(early.released,false);
    assert.equal(early.score,undefined);
    assert.equal(early.solutions,undefined);
    assert.equal((await rpc('details',{actor:proctor,email:invigilator,payload:{admissionId:checked.id}})).error,'forbidden');
    assert.equal((await rpc('retry',{actor:proctor,email:invigilator,payload:{admissionId:checked.id}})).error,'forbidden');
    await db.query('update public.pme_admissions set release_at=now()-interval \'1 second\' where id=$1',[checked.id]);
    assert.equal((await staff('set_review',{admissionId:checked.id,allowed:true})).reviewAllowed,true);
    const review=await rpc('result');
    assert.equal(review.answers[0],'newer');
    assert.ok(!JSON.stringify(review).includes('secret'));
    assert.equal(review.max,20);
    assert.match(review.solutions[0],/INFINITE/);
    const analytics=await staff('analytics');
    assert.equal(analytics.exercises[0].average,20);
    assert.equal((await rpc('analytics',{actor:proctor,email:invigilator})).error,'forbidden');
    const older=await staff('details',{admissionId:checked.id});
    assert.equal(older.grade.items[0].criteria[0].input,'secret');
    const again=await staff('retry',{admissionId:checked.id,reason:'Authorized retake',duration:12});
    assert.equal(again.attempt,2);
    assert.equal((await rpc('status')).error,'account_in_use');
    const token2=randomUUID(),newAdmission=await rpc('checkin',{bearer:token2,payload:{name:'Local student',registration:'LOCAL001'}});
    assert.notEqual(newAdmission.attemptId,checked.attemptId);
    const newQuestions=generateLab(config,event,2);
    assert.notDeepEqual(fresh[0].example,newQuestions[0].example);
    await rpc('begin',{bearer:token2,payload:{attemptId:newAdmission.attemptId,questions:newQuestions}});
    await db.query('update public.pme_admissions set deadline=now()-interval \'1 second\' where id=$1',[checked.id]);
    const expired=await rpc('status',{bearer:token2});
    assert.equal(expired.state,'expired');
    await staff('set_grade',{admissionId:checked.id,reason:'Manual adjudication',scores:[0,0]});
    const third=await staff('retry',{admissionId:checked.id,reason:'Teacher-approved extra attempt',duration:18});
    assert.equal(third.attempt,3);
    const audit=(await db.query(`select snapshot from public.pme_admission_audit where action='final_retry_authorized'
      and admission_id=$1 order by id`,[checked.id])).rows;
    assert.equal(audit[0].snapshot.answers['0'],'newer');
    assert.equal(audit[0].snapshot.grade.score,1.6);
    assert.equal(audit[0].snapshot.reason,'Authorized retake');
    assert.equal(audit[0].snapshot.token,undefined);
    await db.exec('set role anon');
    await assert.rejects(db.query('select * from public.pme_admissions'),/permission denied/);
    await assert.rejects(db.query('select public.pme_claim_grade()'),/permission denied/);
    await assert.rejects(db.query('select * from public.pme_grade_jobs'),/permission denied/);
  } finally {await db.close();}
});

test('closed-form expected outputs accept equivalent Python and partial credit',async()=>{
  const {generateLab}=await import('../python-mastery-exam/server/exercises.mjs');
  const {grade}=await import('../python-mastery-exam/server/judge/grade.mjs');
  const questions=generateLab(config,'course',1);
  const result=await grade({questions,answers:{0:'one',1:'two'}},async(code,input)=>{
    const match=questions[code==='one'?0:1].tests.find(test=>test.input===input);
    return {status:'ok',stdout:match.expected==='INFINITE'?'NONE':'  '+match.expected+'\n'};
  });
  assert.equal(result.score,18.4);
  assert.equal(result.items[0].score,6.4);
  assert.equal(result.items[1].score,12);
  const decimalMarks=generateLab({...config,marks:[4.02,15.98]},'course',1);
  for(const exercise of decimalMarks) {
    assert.equal(exercise.tests.reduce((total,item)=>total+Math.round(item.points*100),0),Math.round(exercise.p*100));
  }
});
