const assert=require('node:assert/strict');
const { readFile }=require('node:fs/promises');
const path=require('node:path');
const { chromium }=require('playwright');

const site='http://127.0.0.1:8782';
const root='/python-mastery-exam/';
const mime={css:'text/css', html:'text/html', js:'application/javascript'};
const activeTitle='تم إغلاق المحاولة / Attempt closed';

async function testStudent(browser,width,arabic,questions) {
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  const page=await context.newPage();
  const errors=[], calls=[];
  let state='pending', started;
  page.on('pageerror',error=>errors.push(error.message));
  const now=Date.now();
  const event={id:'local-studio',title:'Studio QA',room:'210',demo:true,managed:true,capacity:50,confirmed:0,
    startsAt:new Date(now-10000).toISOString(),endsAt:new Date(now+1790000).toISOString(),
    checkinAt:new Date(now-910000).toISOString()};
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin===site&&url.pathname.startsWith(root)){
      const file=url.pathname.slice(root.length)||'index.html';
      const type=mime[path.extname(file).slice(1)];
      if(!type||file.includes('/'))return route.abort();
      return route.fulfill({body:await readFile(path.join('python-mastery-exam',file)),contentType:type});
    }
    if(!url.pathname.endsWith('/pme-admission'))return route.abort();
    const call=route.request().postDataJSON();
    calls.push(call);
    if(call.action==='events')return route.fulfill({json:{events:[event],serverNow:new Date().toISOString()}});
    if(call.action==='book')return route.fulfill({json:{...event,state:'confirmed',serverNow:new Date().toISOString()}});
    if(call.action==='begin'){
      assert.equal(state,'approved');
      state='active';
      started=Date.now();
    }
    if(call.action==='finish')state='completed';
    if(call.action==='leave')state='left';
    return route.fulfill({json:{
      id:'studio-attempt', attempt:1, state, released:false,
      questions:call.action==='begin'?questions:null,
      releaseAt:new Date(now+9000000).toISOString(),
      startedAt:started?new Date(started).toISOString():null,
      endsAt:new Date((started||now)+1800000).toISOString(),
      serverNow:new Date().toISOString(),
    }});
  });
  const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  try{
    await page.goto(site+root);
    await page.locator('#eventSelect option[value="local-studio"]').waitFor({state:'attached'});
    assert.ok(await fits());
    assert.equal(await page.locator('.studio-scene').count(),1);
    assert.equal(await page.locator('a[href="supervisor.html"]').count(),1);
    await page.locator('#nm').fill('طالب');
    await page.locator('#surname').fill('تجريبي');
    await page.locator('#mt').fill('DEMO001');
    if(arabic){
      await page.locator('#langBtn').click();
      await page.locator('#eventSelect option[value="local-studio"]').waitFor({state:'attached'});
      assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
      assert.equal(await page.locator('#surname').inputValue(),'تجريبي');
      assert.equal(await page.locator('#mt').inputValue(),'DEMO001');
      assert.ok(await fits());
    }
    if(process.env.PME_TEST_SCREENSHOTS)await page.screenshot({path:`/tmp/studio-entry-${width}.png`,fullPage:true});
    await page.locator('#bookSlot').click();
    await page.getByText(/Reservation confirmed|تأكد الحجز/).waitFor();
    assert.equal(calls.find(call=>call.action==='book').name,'طالب تجريبي');
    await page.locator('#surname').press('Enter');
    await page.locator('#approvalStatus').waitFor();
    assert.equal(await page.locator('#beginActual').isHidden(),true);
    assert.equal(calls.find(call=>call.action==='checkin').name,'طالب تجريبي');
    state='approved';
    await page.locator('#ans').waitFor({timeout:6000});
    assert.ok(await fits());
    assert.match(await page.locator('#timer').innerText(),/29:|30:/);
    await page.locator('#ans').fill('print(42)');
    await page.getByText(/Synced to server|تمت المزامنة/).waitFor();
    await page.locator('.qdot').last().click();
    await page.locator('#ans').fill('print(7)');
    await page.locator('#next').click();
    const modal=page.getByRole('dialog');
    await modal.waitFor();
    assert.equal(state,'active');
    await modal.locator('[value="cancel"]').click();
    await modal.waitFor({state:'hidden'});
    assert.equal(await page.locator('#ans').inputValue(),'print(7)');
    await page.locator('#next').click();
    await page.locator('#confirmSubmit').click();
    await page.getByText(activeTitle).waitFor();
    assert.equal(state,'completed');
    assert.ok(await fits());
    assert.equal(calls.filter(call=>call.action==='finish').length,1);
    assert.equal(calls.find(call=>call.action==='finish').payload.answers[0],'print(42)');
    assert.equal(calls.find(call=>call.action==='finish').payload.answers[7],'print(7)');
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px: entry, gated approval, editor, synced draft, cancel, confirm and results`);
  }finally{await context.close();}
}

(async()=>{
  const {generateQuestions}=await import('../python-mastery-exam/server/exam-engine.mjs');
  const questions=generateQuestions('DEMO001',1).map(({rules,checks,ans,numeric,...q})=>q);
  const browser=await chromium.launch({headless:true,executablePath:process.env.PME_CHROMIUM,args:['--no-sandbox']});
  try{
    await testStudent(browser,1440,false,questions);
    await testStudent(browser,390,true,questions);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
