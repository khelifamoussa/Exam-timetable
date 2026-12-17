const {chromium}=require('playwright');const assert=require('node:assert/strict'),fs=require('fs');
const base='http://127.0.0.1:8765/';fs.mkdirSync('electra-test',{recursive:true});
(async()=>{
 const b=await chromium.launch({headless:true,channel:'chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage();const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('ERR',e.message)});
 // No live backend, no real identities, no real notification.
 await p.route('https://**/*',r=>r.abort());await p.clock.install({time:new Date('2026-12-17T22:00:00+01:00')});
 for(const [width,height] of [[360,800],[390,844],[768,1024],[1366,768],[1920,1080],[3840,2160]]){
   await p.setViewportSize({width,height});
   for(const path of ['', 'faculty/','secretariat/','admin/']){
     await p.goto(base+path);await p.waitForSelector(path?'form':'.electra-tile');
     await p.waitForTimeout(100);
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+path+' overflow');
     assert.equal(await p.locator(path?'.electra-auth':'.electra-dock').count(),1);
     if(!path){
       assert.equal(await p.locator('.exam').count(),43);
       if(width===390){const r=await p.locator('.electra-ring').boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+r.width/2-110,r.y+r.height/2,{steps:7});await p.mouse.up();await p.waitForTimeout(150);assert.notEqual(await p.locator('.electra-tile[data-centered=true]').getAttribute('data-electra'),'schedule');}

       await p.selectOption('#level','M1');
       await p.screenshot({path:'electra-test/student-'+width+'.png'});
       await p.fill('#search','Python');
       assert.equal(await p.locator('.exam').count(),1);
       await p.click('[data-a=detail]');
       assert(await p.locator('dialog').isVisible());await p.keyboard.press('Escape');
       await p.locator('.dock-dots button').nth(1).click();
       await p.locator('[data-electra=countdown]').click();
       await p.waitForSelector('[data-electra-clock]');
       assert.equal(await p.locator('.electra-count').count(),4);
       if(width===1366)await p.screenshot({path:'electra-test/countdown-'+width+'.png'});
       await p.keyboard.press('Escape');
       await p.locator('.dock-dots button').nth(10).click();
       await p.locator('[data-electra=settings]').click();
       await p.click('[data-a=electraQuality]');
       assert.equal(await p.locator('.electra-dock').getAttribute('data-flat'),'true');
       await p.locator('[data-electra=profile]').click();await p.waitForSelector('dialog form');await p.keyboard.press('Escape');
       await p.evaluate(()=>localStorage.removeItem('ee27-level'));
     }else if(width===390||width===1366)await p.screenshot({path:'electra-test/'+path.slice(0,-1)+'-'+width+'.png'});
     console.log('PASS',width,path||'student','navigation_ms',Math.round(await p.evaluate(()=>performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd||0)));
   }
 }
 assert.deepEqual(errors,[]);
 await p.goto(base+'?lang=en&level=M1');
 assert.equal(await p.locator('html').getAttribute('dir'),'ltr');
 await p.locator('.dock-dots button').nth(3).click();await p.locator('[data-electra=study]').click();
 await p.click('#study button.primary');assert(await p.locator('#studyPlan b').count()>0);await p.keyboard.press('Escape');
 await p.goto(base+'?lang=fr');assert.equal(await p.locator('html').getAttribute('lang'),'fr');
 console.log('PASS FR/EN study plan');
 await p.goto(base+'admin/');
 await p.evaluate(()=>{
  const s={staff:[{role:'faculty',id:'X1',name:'Test teacher'},{role:'faculty',id:'X2',name:'Other fixture'},{role:'secretariat',id:'Z1',name:'Test office'}],students:[],exams:[{id:'M',c:['M1'],m:'Demo Python',ar:'بايثون',d:11,a:'13:00',b:'15:00',r:[['D','',2]]},{id:'N',c:['L2'],m:'Demo Test',ar:'مقياس آخر',d:10,a:'08:00',b:'10:00',r:[['109','',3]]}],caps:{D:85},maps:{},plan:{duties:[{who:'X1',exam:'M',room:'D'},{who:'X2',exam:'N',room:'109'}],shifts:[{who:'Z1',slot:'11|13:00|15:00'}],gaps:[],seats:{}},locks:[],shiftPrefs:{}};
  A={info:{},role:'owner',rev:1,value:s,live:{approved:false}};S=structuredClone(s);jwt='synthetic-only';window.calls=[];api=async a=>{calls.push(a);if(a!=='admin')throw Error('Unexpected call');return structuredClone(A)};render();
 });
 await p.setViewportSize({width:1366,height:768});
 await p.waitForSelector('.electra-dock');await p.screenshot({path:'electra-test/admin-dashboard-1366.png'});
 await p.click('[data-a=lab]');
 const frame=p.frameLocator('#lab iframe');
 await frame.locator('.electra-dock').waitFor();
 assert.equal(await frame.locator('.exam').count(),1);
 await p.screenshot({path:'electra-test/sandbox-student-1366.png'});
 await p.click('[data-portal=faculty]');await frame.getByText('Test teacher',{exact:true}).waitFor();await frame.locator('.electra-dock').waitFor();
 assert.equal(await frame.locator('.exam').count(),1);
 assert(!(await frame.locator('body').innerText()).includes('Other fixture'));
 await p.screenshot({path:'electra-test/sandbox-faculty-1366.png'});await p.click('[data-portal=secretariat]');await frame.getByText('Test office',{exact:false}).first().waitFor();await frame.locator('.electra-dock').waitFor();await p.screenshot({path:'electra-test/sandbox-secretariat-1366.png'});
 await frame.locator('[data-a="log"][data-i="M/D"]').waitFor();
 await frame.locator('[data-a="log"][data-i="M/D"]').click();
 try{await frame.locator('dialog[open] #log').waitFor({timeout:5000})}catch(e){
  console.log('SECRETARIAT DIAGNOSTIC',await frame.locator('body').innerText(),await frame.locator('dialog').innerHTML());
  await p.screenshot({path:'electra-test/secretariat-diagnostic.png'});throw e
 }
 await frame.locator('[name=present]').fill('2');await frame.locator('[name=papers]').fill('2');await frame.locator('#log button.primary').click();
 await frame.locator('dialog').waitFor({state:'hidden'});await p.click('#labExit');await p.locator('#lab').waitFor({state:'detached'});assert.deepEqual(await p.evaluate(()=>calls),['admin']);
 console.log('PASS owner sandbox, privacy and local-only records');

 console.log('PASS no uncaught JS errors',errors);
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)})
