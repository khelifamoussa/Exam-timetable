const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');const {JSDOM}=require('jsdom');const {randomUUID}=require('node:crypto');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function fixture(){const {generateQuestions}=await import('../python-mastery-exam/server/exam-engine.mjs');const questions=generateQuestions('DEMO001',1).map(({rules,checks,ans,numeric,...q})=>q);let state='pending',start=null,calls=[];const event={id:'event1',title:'اختبار تجريبي',room:'210',demo:true,startsAt:new Date(Date.now()-10000).toISOString(),endsAt:new Date(Date.now()+1790000).toISOString(),checkinAt:new Date(Date.now()-910000).toISOString()};
const dom=new JSDOM(fs.readFileSync('python-mastery-exam/index.html','utf8'),{url:'https://khelifamoussa.github.io/Exam-timetable/python-mastery-exam/',runScripts:'outside-only',pretendToBeVisual:true});const w=dom.window;w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};w.crypto.randomUUID=randomUUID;w.AbortSignal=AbortSignal;w.fetch=async(url,options)=>{const b=JSON.parse(options.body);calls.push(b);let result;if(b.action==='arrive'){event.arrivedAt=new Date().toISOString();result={arrivedAt:event.arrivedAt};}else if(b.action==='my_events')result={events:[event]};else{if(b.action==='begin'){if(state!=='approved')return {ok:true,json:async()=>({error:'not_approved'})};state='active';start=Date.now();}if(b.action==='finish')state='completed';if(b.action==='leave')state='completed';result={questions:b.action==='begin'?questions:null,released:false,releaseAt:new Date(Date.now()+9000000).toISOString(),id:'admission1',attempt:1,state,startedAt:start?new Date(start).toISOString():null,endsAt:new Date((start||Date.now())+1800000).toISOString()};}result.serverNow=new Date().toISOString();return {ok:true,json:async()=>result};};
for(const file of ['roster-hashes.js','session-config.js','admission-client.js','exam-guard.js'])w.eval(fs.readFileSync('python-mastery-exam/'+file,'utf8'));
for(const m of fs.readFileSync('python-mastery-exam/index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))w.eval(m[1]);
const $=id=>w.document.getElementById(id);await wait(10);assert.equal(calls.length,0);assert.equal($('eventSelect').closest('.portal-session-strip').hidden,true);$('nm').value='طالب';$('surname').value='تجريبي';$('mt').value='900000001';$('surname').dispatchEvent(new w.Event('input'));$('findAssignment').click();await wait(30);assert.equal($('eventSelect').options.length,1);assert.ok($('eventInfo').textContent.includes('210'));assert.equal($('myResults').hidden,true);$('go').click();await wait(15);$('bookSlot').click();await wait(15);return {dom,w,$,calls,approve:()=>{state='approved'},state:()=>state};}
test('student waiting gate, approved start, navigation and confirmed completion',async()=>{const f=await fixture();try{assert.equal(f.$('beginActual').hidden,true);f.approve();const startDeadline=Date.now()+3000;while(!f.$('timer')&&Date.now()<startDeadline)await wait(25);assert.ok(f.$('timer'));assert.match(f.$('timer').textContent,/30:00|29:59/);f.$('ans').value='answer';f.$('ans').dispatchEvent(new f.w.Event('input'));f.w.document.querySelectorAll('.qdot')[7].click();f.$('ans').value='final';f.$('ans').dispatchEvent(new f.w.Event('input'));f.$('next').click();const dialog=f.w.document.querySelector('dialog[open]');assert.ok(dialog);assert.equal(f.state(),'active');dialog.returnValue='submit';dialog.dispatchEvent(new f.w.Event('close'));await wait(30);assert.equal(f.state(),'completed');assert.match(f.w.document.body.textContent,/بعد ساعتين/);assert.equal(f.calls.find(x=>x.action==='finish').payload.answers[0],'answer');}finally{f.dom.window.close();}});
test('waiting room pagehide keeps the pending attempt reserved',async()=>{
  const f=await fixture();
  try {
    f.w.dispatchEvent(new f.w.Event('pagehide'));
    await wait(20);
    assert.equal(f.state(),'pending');
    assert.equal(f.$('beginActual').hidden,true);
    assert.equal(f.calls.filter(call=>call.action==='leave').length,0);
    assert.equal(f.calls.filter(call=>call.action==='checkin').length,1);
  } finally {f.dom.window.close();}
});
test('owner dashboard offers individual approval, final retry and a new scheduled exam',async()=>{const dom=new JSDOM(fs.readFileSync('python-mastery-exam/supervisor.html','utf8'),{url:'https://khelifamoussa.github.io/Exam-timetable/python-mastery-exam/supervisor.html',runScripts:'outside-only'});const w=dom.window;const calls=[];let state='pending';w.AbortSignal=AbortSignal;w.confirm=()=>true;w.fetch=async(url,opt)=>{if(url.includes('/auth/'))return {ok:true,json:async()=>({access_token:'test-jwt'})};const b=JSON.parse(opt.body);calls.push(b.action);let data={};if(b.action==='staff_events')data={isOwner:true,events:[{id:'event1',title:'Demo',room:'210',startsAt:new Date().toISOString(),endsAt:new Date(Date.now()+1800000).toISOString(),checkinAt:new Date().toISOString(),demo:true}]};if(b.action==='roster')data={isOwner:true,canRetry:true,canGrade:true,serverNow:new Date().toISOString(),students:[{id:'a1',name:'Test',registration:'DEMO001',attempt:1,state,mayLeave:false}]};if(b.action==='approve')state='approved';return {ok:true,json:async()=>data};};for(const f of ['session-config.js','admission-client.js','supervisor.js'])w.eval(fs.readFileSync('python-mastery-exam/'+f,'utf8'));const $=id=>w.document.getElementById(id);try{$('email').value='owner@example.test';$('password').value='test password';$('signIn').click();await wait(20);assert.equal($('ownerTools').hidden,false);$('students').querySelector('button').click();await wait(20);assert.ok(calls.includes('approve'));state='left';$('refresh').click();await wait(20);assert.match($('students').textContent,/المحاولة الأخيرة/);$('students').querySelector('button').click();await wait(20);assert.ok(calls.includes('retry'));$('newTitle').value='New exam';$('newRoom').value='210';
$('newCheckin').value='2027-01-01T11:00';$('newStart').value='2027-01-01T11:15';$('newEnd').value='2027-01-01T11:45';
$('newExamForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await wait(20);assert.ok(calls.includes('manage_event'));}finally{w.close();}});

test('confirming exit with no answers immediately removes the exam and leaves a terminal receipt',async()=>{
 const f=await fixture();
 try{
  f.approve();
  const deadline=Date.now()+3500;
  while(!f.$('endExam')&&Date.now()<deadline)await wait(20);
  f.$('endExam').click();
  const dialog=f.w.document.querySelector('dialog[open]');
  dialog.returnValue='submit';dialog.dispatchEvent(new f.w.Event('close'));
  assert.equal(f.$('ans'),null);assert.equal(f.$('timer'),null);
  assert.match(f.w.document.body.textContent,/انتهى الاختبار/);
  await wait(50);
  assert.deepEqual(f.calls.find(c=>c.action==='finish').payload.answers,{});
  assert.ok(f.$('exitReceipt'));assert.equal(f.state(),'completed');
  f.$('langBtn').click();assert.match(f.w.document.body.textContent,/Exam ended/);
  assert.equal(f.$('ans'),null);assert.equal(f.calls.filter(c=>c.action==='finish').length,1);
 }finally{f.dom.window.close();}
});
