const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');const {randomUUID}=require('node:crypto'),{PGlite}=require('@electric-sql/pglite');
test('server marks, delayed release, individual review, role separation and final retry',async()=>{
 const {generateQuestions}=await import('../python-mastery-exam/server/exam-engine.mjs');const variants=[generateQuestions('DEMO001',1),generateQuestions('DEMO001',2)];const db=new PGlite();await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);grant usage on schema public to service_role;');
 await db.exec(fs.readFileSync('python-mastery-exam/server/admission.sql','utf8'));await db.exec(fs.readFileSync('python-mastery-exam/server/results-migration.sql','utf8'));
 const event=randomUUID(),owner=randomUUID(),teacher=randomUUID(),inv=randomUUID(),student='a'.repeat(64),token=randomUUID();
 await db.query('insert into auth.users values($1),($2),($3)',[owner,teacher,inv]);await db.exec("insert into public.pme_owners values('owner@test.example')");await db.query("insert into public.pme_exam_events(id,title,room,starts_at,ends_at,enabled)values($1,'Test','210',now()-interval '1 minute',now()+interval '29 minutes',true)",[event]);await db.query("insert into public.pme_event_staff(event_id,email,role)values($1,'teacher@test.example','teacher'),($1,'guard@test.example','invigilator')",[event]);
 const T={actor:teacher,email:'teacher@test.example'},I={actor:inv,email:'guard@test.example'};
 async function cmd(action,o={}){return (await db.query('select public.pme_admission_command($1,$2,$3,$4,$5,$6,$7) r',[action,event,o.student||student,o.token||token,o.actor||null,o.payload||{},o.email||null])).rows[0].r;}
 await db.exec('set role service_role');let a=await cmd('checkin',{payload:{name:'Student',registration:'DEMO001'}});await cmd('approve',{...I,payload:{admissionId:a.id,presentConfirmed:true}});a=await cmd('begin',{payload:{variants}});assert.equal(a.questions.length,8);assert.ok(!JSON.stringify(a.questions).includes('rules'));assert.equal(a.questions[0].ans,undefined);
 const q=variants[0];const answers={0:q[0].ans};let ended=await cmd('leave',{payload:{answers,version:1}});assert.equal(ended.state,'completed');assert.equal(ended.mayLeave,true);assert.equal(ended.score,undefined);assert.equal(ended.grade,undefined);
 const list=await cmd('roster',I);assert.equal(list.students[0].score,1);assert.equal(list.canRetry,true);assert.equal(list.canGrade,false);
 assert.equal((await cmd('details',{...I,payload:{admissionId:a.id}})).error,'forbidden');
 let detail=await cmd('details',{...T,payload:{admissionId:a.id}});assert.equal(detail.grade.score,1);assert.equal(Date.parse(detail.releaseAt)-Date.parse(a.endsAt),7200000);
 for(const action of ['result','request_review']){const hidden=await cmd(action);assert.equal(hidden.released,false);for(const key of ['score','grade','answers','points','questions'])assert.equal(hidden[key],undefined);}
 assert.equal((await cmd('set_review',{...T,payload:{admissionId:a.id,allowed:true}})).error,'release_not_due');
 assert.equal((await cmd('set_grade',{...I,payload:{admissionId:a.id,scores:[1,1.5,1.5,2,2,2,2,3],reason:'review'}})).error,'forbidden');
 assert.equal((await cmd('set_grade',{...T,payload:{admissionId:a.id,scores:[2,0,0,0,0,0,0,0],reason:'review'}})).error,'invalid_grade');
 detail=await cmd('set_grade',{...T,payload:{admissionId:a.id,scores:[1,1.5,1.5,2,2,2,2,3],reason:'Validated equivalent correct solutions'}});assert.equal(detail.grade.score,15);assert.equal(detail.grade.reviewed,true);
 await db.query("update public.pme_admissions set release_at=now()-interval '1 second' where id=$1",[a.id]);
 let result=await cmd('result');assert.equal(result.score,15);assert.equal(result.answers,undefined);
 await cmd('set_review',{...T,payload:{admissionId:a.id,allowed:true}});result=await cmd('result');assert.equal(result.answers[0],answers[0]);assert.equal(result.points[0].score,1);assert.equal(result.questions[0].rules,undefined);
 assert.equal((await cmd('result',{student:'b'.repeat(64)})).state,'not_started');
 await cmd('set_review',{...T,payload:{admissionId:a.id,allowed:false}});assert.equal((await cmd('result')).answers,undefined);
 const retry=await cmd('retry',{...I,payload:{admissionId:a.id}});assert.equal(retry.attempt,2);const token2=randomUUID();await cmd('checkin',{token:token2,payload:{name:'Student',registration:'DEMO001'}});await cmd('begin',{token:token2,payload:{variants}});await cmd('finish',{token:token2,payload:{answers:{},version:1}});assert.equal((await cmd('retry',{...I,payload:{admissionId:a.id}})).error,'final_attempt_used');
 assert.equal((await cmd('result')).score,undefined);
 await db.exec('reset role;set role anon');await assert.rejects(cmd('result'),/permission denied/);await db.close();
});
