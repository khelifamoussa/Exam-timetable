const { chromium } = require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const base=process.env.PME_TEST_ORIGIN||'http://127.0.0.1:3000';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname),'Use an isolated loopback test environment');
const url=base+'/python-mastery-exam/';
const out=(process.env.PME_TEST_OUTPUT||require('node:os').tmpdir())+'/';
fs.mkdirSync(out,{recursive:true});
const check=(condition,message)=>{assert.ok(condition,message);console.log('PASS '+message);};
async function waitForSignal(checkSignal,message) {
  const deadline=Date.now()+8000;
  while (!checkSignal() && Date.now()<deadline) await new Promise(resolve=>setTimeout(resolve,50));
  check(checkSignal(),message);
}
async function command(action,fields={}) {
  const response=await fetch(base+'/functions/v1/pme-admission',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({action,...fields})});
  return response.json();
}
async function main(){
  const auth=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json',apikey:process.env.PME_LOCAL_ANON||'local-development-key'},
    body:JSON.stringify({email:process.env.PME_LOCAL_STAFF||'faculty@example.test',password:process.env.PME_LOCAL_PASSWORD||'TrainingOnly!2026'})});
  const {access_token:accessToken}=await auth.json();assert.ok(accessToken);
  const startsAt=new Date(Date.now()+40_000).toISOString();
  const assessment={checkin:15,duration:2,attempts:1,releaseDelay:0,specialty:'ELT',group:'01',exercises:['linear','measurements'],marks:[8,12]};
  const event=await command('manage_event',{accessToken,payload:{title:'PME integration case',room:'Integration 120',startsAt,assessment}});
  assert.ok(event.id,JSON.stringify(event));
  const bad=await command('checkin',{event:event.id,name:'Not OnRoster',mat:'FAKE099',token:randomUUID()});
  check(bad.error==='invalid_identity','server rejects an unregistered student');
  const browser=await chromium.launch({executablePath:process.env.PME_TEST_CHROMIUM,headless:true,args:['--no-sandbox']});
  const studentContext=await browser.newContext({viewport:{width:1280,height:900}});
  const teacherContext=await browser.newContext({viewport:{width:1440,height:1000}});
  for (const context of [studentContext,teacherContext]) {
    await context.route('**/*',route=>['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)
      ? route.continue() : route.abort());
  }
  const student=await studentContext.newPage(),teacher=await teacherContext.newPage();
  const errors=[];
  const requireRealtime=process.env.PME_TEST_ASSERT_REALTIME==='1';
  let joined=false, broadcasts=0;
  student.on('websocket',socket=>{
    if (!new URL(socket.url()).pathname.startsWith('/realtime/')) return;
    socket.on('framereceived',({payload})=>{
      try {
        const frame=JSON.parse(payload.toString());
        if (!frame.topic?.startsWith('realtime:pme-attempt:')) return;
        if (frame.event==='phx_reply' && frame.payload?.status==='ok') joined=true;
        if (frame.event==='broadcast' && frame.payload?.event==='changed') broadcasts++;
      } catch { /* A malformed frame cannot count as a verification signal. */ }
    });
  });
  student.on('pageerror',e=>errors.push(e.message));teacher.on('pageerror',e=>errors.push(e.message));
  try {
    await Promise.all([student.goto(url),teacher.goto(url+'supervisor.html')]);
    for (const page of [student,teacher]) {
      const endpoint=await page.evaluate(()=>window.PME_ADMISSION_ENDPOINT);
      assert.equal(new URL(endpoint).origin,base,'The browser must use the isolated admission service');
    }
    await student.screenshot({path:out+'student-home.png'});
    await student.locator('#studentBtn').click();
    await student.locator('#eventSelect option').first().waitFor({state:'attached'});
    await student.locator('#eventSelect').selectOption(event.id);
    await student.locator('#nm').fill('LoCaL');
    await student.locator('#surname').fill(' LEARNER ');
    await student.locator('#mt').fill('LOCAL001');
    await student.locator('#go').click();
    await student.locator('#approvalStatus').waitFor();
    check((await student.locator('#approvalStatus').textContent()).includes('Waiting'), 'student accesses waiting room with normalized official-like roster identity');
    // Switching visibility in the waiting room must not consume the attempt.
    await student.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document,'hidden',{value:false,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const duplicate=await command('checkin',{event:event.id,mat:'LOCAL001',name:'Local Learner',token:randomUUID()});
    check(duplicate.error==='account_in_use','a second session cannot reserve the same identity');
    await teacher.locator('#email').fill(process.env.PME_LOCAL_STAFF||'faculty@example.test');
    await teacher.locator('#password').fill(process.env.PME_LOCAL_PASSWORD||'TrainingOnly!2026');
    await teacher.locator('#signIn').click();
    await teacher.locator('#event option').first().waitFor({state:'attached'});
    await teacher.locator('#event').selectOption(event.id);
    const row=teacher.locator('#students tr').filter({hasText:'LOCAL001'});
    await row.waitFor();
    check((await row.textContent()).includes('Pending'),'faculty sees student check-in in another browser context');
    if (requireRealtime) await waitForSignal(()=>joined,'student subscribed to the real Supabase Realtime channel');
    const beforeApproval=broadcasts;
    teacher.once('dialog',d=>d.accept());
    await row.getByRole('button',{name:/Approve/}).click();
    if (requireRealtime) await waitForSignal(()=>broadcasts>beforeApproval,'faculty approval triggered a real Realtime broadcast');
    await student.getByText('Presence confirmed.',{exact:false}).waitFor();
    check(await student.locator('#beginActual').isHidden(),'approval before server start cannot begin the exam');
    await student.locator('.cm-content').waitFor({timeout:60000});
    check(Date.now()>=Date.parse(startsAt),'student automatically enters when server permits without reload');
    await teacher.locator('#refresh').click();
    await row.getByText(/Active/).waitFor();
    check(true,'faculty sees active state');
    check(await student.locator('.lab-tabs button').count()===2,'two exercises are presented');
    check(await student.locator('.lab-question-languages [lang="ar"][dir="rtl"]').isVisible() &&
      await student.locator('.lab-question-languages [lang="en"][dir="ltr"]').isVisible(),'both exercise languages are visible in their correct directions');
    const editor=()=>student.locator('.cm-content');
    async function source(code) {
      await editor().focus();
      await student.keyboard.press('Control+a');
      await student.keyboard.insertText(code);
    }
    await source('print(1/0)');
    const firstRunAt=Date.now();
    await student.locator('#runCode').click();
    await student.locator('.lab-stderr').getByText('ZeroDivisionError',{exact:false}).waitFor({timeout:15000});
    check(await student.locator('.python-error-line').count()===1,'CPython exception is displayed and the failing editor line is highlighted');
    check(await student.locator('.lab-stderr').evaluate(el=>getComputedStyle(el).color)==='rgb(169, 37, 64)','exception output is red');
    const first='a=int(input())\nb=int(input())\nif a:\n    print(f"{-b/a:.2f}")\nelse:\n    print("NONE")';
    await source(first);
    await student.locator('#stdin').fill('2\n-8');
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,1400-(Date.now()-firstRunAt))));
    await student.locator('#runCode').click();
    await student.locator('.lab-stdout').getByText('4.00',{exact:true}).waitFor({timeout:15000});
    check((await student.locator('.lab-console-meta').textContent()).includes('Python 3.12.12'),'real CPython executed stdin and produced expected output');
    await student.locator('#saveCode').click();
    await student.getByText(/Server saved/).waitFor({timeout:10000});
    check(true,'manual save receives server acknowledgment');
    await student.locator('.lab-tabs button').nth(1).click();
    const second='n=int(input())\nx=[int(input()) for _ in range(n)]\nprint(f"{sum(x)/n:.2f}")\nprint(min(x))\nprint(max(x))';
    await studentContext.setOffline(true);
    await source(second);
    await student.locator('#stdin').fill('3\n1\n2\n3');
    await student.getByText('Offline',{exact:true}).waitFor();
    await studentContext.setOffline(false);
    await student.getByText(/Server saved/).waitFor({timeout:10000});
    check(true,'offline draft reaches server after reconnection');
    await student.locator('.lab-tabs button').nth(0).click();
    check((await editor().textContent()).includes('a=int(input())')&&(await student.locator('#stdin').inputValue())==='2\n-8'&&
      (await student.locator('.lab-stdout').textContent()).trim()==='4.00','source, stdin and stdout survive exercise navigation');
    await student.screenshot({path:out+'student-lab.png'});
    await student.locator('#submitExam').click();
    await student.locator('#confirmSubmit').click();
    await student.locator('#confirmedResult').waitFor({timeout:18000});
    check(true,'final submission is locked after server acknowledgment');
    await student.locator('#confirmedResult').click();
    await student.getByText(/Marks are hidden until/).waitFor();
    check(true,'student cannot read marks before release');
    await teacher.locator('#refresh').click();
    await row.getByRole('button',{name:/Review/}).click();
    await teacher.locator('#printDetail').waitFor();
    const details=await command('details',{event:event.id,accessToken,payload:{admissionId:(await command('roster',{event:event.id,accessToken})).students[0].id}});
    assert.equal(details.answers['1'],second);
    const deadline=Date.now()+125000;
    let graded;
    while (Date.now()<deadline) {
      const table=await command('roster',{event:event.id,accessToken});
      if (table.students[0].score!=null) {
        graded=await command('details',{event:event.id,accessToken,payload:{admissionId:table.students[0].id}});break;
      }
      await new Promise(resolve=>setTimeout(resolve,1200));
    }
    assert.ok(graded,'asynchronous grading should complete');
    assert.equal(graded.grade.method,'python');
    assert.equal(graded.grade.score,18.4);
    assert.equal(graded.grade.items[0].score,6.4);
    assert.equal(graded.grade.items[1].score,12);
    check(true,'server grading awarded 18.40/20 with partial credit from real Python execution');
    assert.ok(!('tests' in graded.questions[0]));
    await teacher.evaluate(data=>window.PMEReport.mount([{...data,name:'طالب تجريبي / Demonstration Student',registration:'DEMO001',
      eventTitle:'Python Lab · corrected sample'}],true),graded);
    await teacher.pdf({path:out+'sample-corrected-answer.pdf',preferCSSPageSize:true,printBackground:true});
    check(fs.statSync(out+'sample-corrected-answer.pdf').size>10000,'printable bilingual PDF exported by Chromium');
    await teacher.locator('#closeDetail').click();
    await teacher.locator('#refresh').click();
    await row.getByRole('button',{name:/Review/}).click();
    const marks=teacher.locator('.gradeInput');
    await marks.nth(0).fill('7');
    await teacher.locator('#gradeReason').fill('Partial credit confirmed after manual review.');
    await teacher.locator('#saveGrade').click();
    await teacher.getByText(/Teacher reviewed/).waitFor();
    check(true,'faculty changes marks with an audited reason');
    const confirmed=await command('details',{event:event.id,accessToken,payload:{admissionId:graded.id}});
    assert.equal(confirmed.grade.score,19);
    assert.equal(confirmed.gradeNote,'Partial credit confirmed after manual review.');
    check(confirmed.history.some(item=>item.action==='grade_changed'),'grade revision recorded in audit history');
    assert.deepEqual(errors,[]);
    console.log('E2E fully passed');
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
