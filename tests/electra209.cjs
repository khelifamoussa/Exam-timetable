const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const url='http://127.0.0.1:8765/'
const exams=['M1','L2','M2-N','M2-M'].map((x,i)=>({c:[x],id:'sample'+i,d:6+i,a:'08:00',b:'10:00',m:['Computing','Circuits','A long electrical engineering module name for mobile devices','Workshop'][i],ar:'مقياس'}))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 for(const [width,height,language] of [[1366,920,'ar'],[360,800,'ar'],[390,844,'en'],[1440,950,'en'],[768,990,'ar'],[1210,830,'fr'],[320,765,'ar'],[430,932,'ar'],[1024,920,'en'],[1920,1080,'ar'],[2560,1440,'ar']]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:width===390?'no-preference':'reduce',hasTouch:width<800})
  const tag=language+width
  const err=e=>{errors.push(tag+' '+e);console.log('ERR',tag,String(e).slice(0,450))}
  p.setDefaultTimeout(3700)
  p.on('pageerror',e=>err(e.stack))
  let released=false
  const now=Date.parse('2027-01-04T08:00:00Z')
  await p.route('**/*',r=>{
   if(r.request().url().startsWith(url))return r.continue()
   if(!r.request().url().includes('/functions/v1/ee-january-27'))return r.abort()
   const b=r.request().postDataJSON()
   const meta={approved:released,rev:released?2:1,source:'pdf',status:'published',schedulePublished:true,next:now+1800000}
   const result=b.action==='lookup'?(b.reg==='00001234'&&b.name==='Test'&&b.surname==='User'?{...meta,status:'ok',reg:b.reg,name:'Test User',c:'M1',directions:{'TEST-ROOM':{text:'Map text'}},mine:['Computing','Control Theory','Network Design','Field Analysis','Power Systems','Signal Processing'].map((m,i)=>({...exams[0],m,d:i+6,id:'sample'+i,room:'TEST-ROOM'}))}:{status:'unknown'}):{...meta,exams:b.action==='catalog'?exams:[]}
   return r.fulfill({json:{result,now},headers:{'access-control-allow-origin':'*'}})
  })
  async function shot(name){
   await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(380)
   const w=await p.evaluate(()=>document.documentElement.scrollWidth)
   if(w>width+1)err(name+' overflow '+w)
   if([1024,1920,2560,320].includes(width)&&!['home','student','fail'].includes(name))return
   await p.screenshot({path:'/tmp/shots/'+tag+'-'+name+'.png'})
  }
  try{
   await p.addInitScript(()=>{
    window.bench={LCPms:0,CLS:0}
    new PerformanceObserver(l=>{for(const r of l.getEntries())bench.LCPms=Math.round(r.startTime)}).observe({type:'largest-contentful-paint',buffered:true})
    new PerformanceObserver(l=>{for(const r of l.getEntries())if(!r.hadRecentInput){bench.CLS+=r.value;if(r.value>.025)bench.sources=r.sources.map(z=>z.node?.className||z.node?.tagName).join(',')}}).observe({type:'layout-shift',buffered:true})
   })
   await p.addInitScript(()=>{window.events208=[];new PerformanceObserver(l=>{for(const r of l.getEntries())if(r.interactionId)events208.push({d:r.duration,n:r.name,t:r.target?.closest?.('button')?.dataset?.a||r.target?.tagName})}).observe({type:'event',durationThreshold:16,buffered:true})})
   await p.goto(url+'?lang='+language)
   await shot('home');assert.equal(await p.locator('a[href*="faculty/"],a[href*="admin/"],a[href*="secretariat/"],a[href*="archive/"]').count(),0);console.log('PASS metrics',tag,await p.evaluate(()=>bench))
   assert.equal(await p.locator('.moduleBtn,#listing,#allPDF').count(),0)
   await p.click('.revisionActions [data-a=studyGuide]');await p.click('.guideSteps details:nth-child(2) summary')
   await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.click('.revisionActions [data-a=seats]')
   assert(!(await p.innerText('dialog')).includes('TEST-ROOM'));await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.click('.revisionActions a')
   await shot('login')
   const login=async()=>{
    await p.fill('#identify input[name=name]','Test')
    await p.fill('#identify input[name=surname]','User')
    await p.fill('#identify input[name=reg]','00009999')
    await p.click('.enter');await p.waitForSelector('#feedback:not(:empty)')
    await p.fill('#identify input[name=reg]','٠٠٠٠١٢٣٤')
    await p.click('.enter');await p.waitForSelector('.myRecord')
   }
   await login()
   assert(!(await p.innerText('body')).includes('TEST-ROOM'))
   await shot('student');assert.equal(await p.locator('footer a').count(),0)
   assert.equal(await p.locator('.signals208 button').count(),6)
   await p.locator('.signals208 button').first().click()
   await p.click('[data-a=printExam]')
   assert.equal(await p.locator('.pressPage tbody tr').count(),1)
   await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.click('.console27 [data-a=progress]')
   await p.fill('#customFocus input','7');await p.click('#customFocus button')
   await p.waitForFunction(()=>document.querySelector('#focusClock')?.textContent==='07:00')
   if(width===1366)await shot('focus')
   await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.click('.console27 [data-a=assistant]');await p.waitForSelector('[data-a=response]')
   await p.fill('[name=question]','Control Theory');await p.click('#consult button')
   assert((await p.innerText('.answer27')).includes('Control Theory'))
   if(width===1366||width===360)await shot('assistant')
   await p.fill('[name=question]','خطة مراجعة خمسة أيام');await p.click('#consult button')
   await p.waitForSelector('#studyPlan b')
   assert.equal(await p.inputValue('#study input[name=span]'),'5')
   await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.click('.console27 [data-a=daily]');await p.fill('#addTodo input','Study');await p.click('#addTodo button')
   await p.check('.todo27 input[type=checkbox]');await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.click('.console27 [data-a=plan]');await p.waitForSelector('#study');await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.click('.console27 [data-a=messages]');await p.waitForSelector('dialog .panel27');await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   for(const x of ['calendar','timeline','list']){
    await p.click('.switch27 [data-i='+x+']')
    if(x==='calendar'){await p.waitForSelector('.calendar27');await shot('calendar')}
   }
   await p.evaluate(()=>location.hash='schedule')
   await p.waitForSelector('.browsing .moduleBtn')
   assert.equal(await p.locator('.moduleBtn').count(),6)
   await p.fill('#criteria input','Circuits')
   assert.equal(await p.locator('.moduleBtn').count(),0)
   await p.click('[data-a=clearCriteria]');await p.selectOption('select[name=level]','M1')
   assert.equal(await p.locator('.moduleBtn').count(),6)
   await p.click('.heading [data-a=print]');await p.waitForSelector('.pressPage')
   assert.equal(await p.locator('.pressPage tbody tr').count(),6)
   if(width===1366)await p.pdf({path:'/tmp/shots/Student.pdf',preferCSSPageSize:true,printBackground:true})
   await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   await p.locator('.moduleBtn').first().click();await p.click('dialog [data-a=enterStudent]');await p.waitForSelector('.myRecord')
   await p.click('[data-a=logout]');await p.waitForSelector('.revisionHero')
   assert.equal(await p.evaluate(()=>programme.forPaper().rows.length),0)
   assert(!(await p.innerText('body')).includes('Computing'))
   console.log('PASS events',tag,await p.evaluate(()=>{let a=events208.sort((x,y)=>y.d-x.d);return [a[0]?.d||0,a[0]?.n,a[0]?.t,a[Math.floor(a.length*.25)]?.d||0].join('|')}))
   await p.goto(url+'?lang='+language+'#schedule')
   await p.waitForSelector('#identify');assert.equal(await p.locator('.moduleBtn,#listing').count(),0)
   await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
   released=true;await p.goto(url+'?lang='+language+'&a=2');await p.waitForSelector('.revisionHero')
   await p.waitForFunction(()=>programme.approved())
   await p.click('.revisionActions [data-a=seats]');await login();await p.waitForSelector('#myRooms')
   assert((await p.innerText('#myRooms')).includes('TEST-ROOM'))
   await p.click('#myRooms [data-a=myRoute]');await p.waitForSelector('.wayText')
   await shot('directions');await p.click('dialog [data-a=seats]')
   await p.fill('[name=registration]','1234');assert(!(await p.innerText('#myRooms')).includes('TEST-ROOM'))
   if(width===1366){
    await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})
    await p.evaluate(()=>{
     actions.progress();actions.cycleTime(25);actions.startFocus()
     const time=Date.now()
     Date.now=()=>time+16*60000
     document.dispatchEvent(new Event('visibilitychange'))
    })
    assert(await p.evaluate(()=>!!me&&focusState.end>Date.now()))
    await p.evaluate(()=>{
     document.dispatchEvent(new Event('wheel'))
     actions.startFocus()
     if(!me||focusState.end)throw Error('focus pause')
     const time=Date.now()
     Date.now=()=>time+16*60000
     document.dispatchEvent(new Event('visibilitychange'))
    })
    assert(await p.evaluate(()=>!me&&!dlg.open&&!programme.forPaper().rows.length))
    console.log('PASS active focus continues at 16 minutes and idle privacy lock resumes on pause')
   }
   console.log('PASS',tag,'schedule, rooms, privacy, filters, print and login')
  }catch(e){err(e.stack);await shot('fail')}
  await p.close()
 }
 for(const width of [1366,390]){
 const now=Date.parse('2027-01-06T08:05:00+01:00')
 const exam=exams[0]
 let snapshot=null,added=null
 for(const role of ['faculty','secretariat','admin']){
 const p=await browser.newPage({viewport:{width,height:920},reducedMotion:'reduce'})
 p.setDefaultTimeout(4500)
 const shot=async name=>{await p.waitForTimeout(300);await p.screenshot({path:'/tmp/shots/'+role+width+name+'.png'});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,425))})
 p.on('dialog',d=>d.accept())
 await p.route('**/*',r=>{
  if(r.request().url().startsWith(url))return r.continue()
  if(!r.request().url().includes('/functions/v1/ee-january-27'))return r.abort()
  const b=r.request().postDataJSON()
  const data={approved:true,schedulePublished:true,rev:2,role,name:'Sample facilitator',mine:[{...exam,room:'LAB'},{...exams[1],room:'TEST'}, {...exams[2],room:'HALL'}],exams:exams.map(e=>({...e,r:[['LAB','',28]]})),records:{}}
  let result=data
  if(b.action==='public')result={...data,status:'published'}
  if(b.action==='admin')result={role:'owner',bulletins:{value:[],rev:0},rev:2,referenceExams:exams,referenceChanges:1,info:{},value:{exams:exams.map(e=>({...e,r:[['LAB','',28]]})),students:added?[added]:[],staff:[{id:'TT',name:'Preview',role:'faculty'},{id:'SS',name:'Office',role:'secretariat'}],caps:{LAB:30},plan:{duties:[{who:'TT',exam:exam.id,room:'LAB'}],shifts:[{who:'SS',slot:'6|08:00|10:00'}],seats:{},gaps:[]}},live:{approved:false,rev:1}}
  if(b.action==='addStudent'){
   const v=b.student
   if(b.rev!==2||b.live!==1||!b.confirm||v.reg!=='00002468'||v.first!=='Test'||v.last!=='Addition'||v.c!=='M1'||v.only.length!==0)return r.abort()
   added={...v,id:'test-id',name:v.first+' '+v.last,addedByOffice:true}
   result={rev:3,count:1}
  }
  if(b.action==='roll')result=snapshot||{pending:true,canStart:true}
  if(b.action==='beginRoll'){
   snapshot={revision:2,version:1,exam,room:'LAB',start:now,end:now+7200000,lead:'Review Teacher',staff:['Review Teacher'],total:28,absent:28,present:0,incidents:0,closed:false,printable:false,rows:Array.from({length:28},(_,i)=>({id:'id'+i,reg:'000000'+i,name:'Synthetic Student '+(i+1),present:false,note:''}))}
   result=snapshot
  }
  if(['markRoll','noteRoll'].includes(b.action)){
   const row=snapshot.rows.find(x=>x.id===b.student)
   if(b.action==='markRoll'){row.present=true;row.by=snapshot.lead;row.when=now;snapshot.present++;snapshot.absent--}
   else{row.note=b.note;row.kind=b.kind;row.author=snapshot.lead;row.noted=now;snapshot.incidents++}
   snapshot.version++;result=snapshot
  }
  if(b.action==='registers')result=[snapshot]
  if(['inspectRoll','minutes'].includes(b.action))result=snapshot
  if(b.action==='incidentSheet')result={...snapshot,rows:[snapshot.rows[0]]}
  return r.fulfill({json:{result,now:role==='admin'?now+4000000:now},headers:{'access-control-allow-origin':'*'}})
 })
 try{
 await p.goto(url+role+'/?lang=ar#'+(role==='admin'?'minutes':'attendance'))
 if(role!=='admin'){
 await p.waitForSelector('#activate');await shot('login')
 await p.evaluate(async()=>{token='local-fixture';await sync(true)})
 await p.waitForSelector('.dutyTable')
 await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
 await shot('dashboard')
 await p.click('[data-a=view209][data-i=timeline]');await p.waitForSelector('.moment209');await shot('timeline')
 await p.click('[data-a=view209][data-i=calendar]');await shot('calendar');await p.click('.days209 button')
 await p.click('[data-a=view209][data-i=list]')
 await p.fill('#lookup209','Computing');assert.equal(await p.locator('.row209').count(),1)
 await p.click('.dutyTable [data-a=workDetail]');await p.waitForSelector('.big209')
 await p.keyboard.press('Escape')
 await p.evaluate(()=>{window.print=()=>{}})
 await p.click('[data-a=workPrint]');await p.waitForSelector('#dutyPaper',{state:'attached'})
 await p.pdf({path:'/tmp/shots/'+role+width+'.pdf',preferCSSPageSize:true,printBackground:true})
 await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')))
 if(role==='secretariat'){
 await p.click('.row209 [data-a=log]');await p.waitForSelector('#log');await shot('log')
 await p.keyboard.press('Escape')
 }else{
 await p.click('[data-a=chooseRoll][data-i="0"]');await p.click('[data-a=beginRoll]')
 await p.click('[data-a=cardCheck]');await p.check('input[name=card]');await p.click('#markStudent button')
 await p.waitForSelector('.attendanceFlag.yes')
 await p.click('[data-a=noteStudent]');await p.selectOption('[name=kind]','suspected')
 await p.fill('[name=note]','ملاحظة تجريبية لا تخص أي طالب حقيقي')
 await p.click('#saveNote button')
 await p.waitForSelector('.rollRow strong')
 await shot('roll')
 assert.equal(snapshot.present,1);assert.equal(snapshot.incidents,1)
 }
 }else{
 await p.waitForSelector('#signin');await shot('login')
 snapshot.printable=true
 await p.evaluate(async()=>{jwt='local-fixture';await refresh()})
 await p.click('[data-a=chooseRoll]');await p.waitForSelector('[data-a=printRegister]')
 await shot('review')
 await p.evaluate(()=>{window.print=()=>{}})
 for(const action of ['printRegister','incidentPrint']){
 await p.click('[data-a='+action+']')
 await p.waitForSelector('#minuteBook',{state:'attached'})
 assert.equal(await p.locator('.regSheet').count(),action==='printRegister'?3:1)
 await p.pdf({path:'/tmp/shots/'+action+width+'.pdf',preferCSSPageSize:true,printBackground:true})
 await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')))
 }
 await p.click('[data-a=tab][data-i=messages]');await p.selectOption('#announce [name=scope]','student');await p.waitForSelector('#announce [name=to]')
 await p.click('[data-a=tab][data-i=calendar]')
 await p.click('[data-a=moveTime][data-i=sample0]');await p.fill('#moveTime input[name=d]','7')
 await p.click('#moveTime button');await p.waitForSelector('[data-a=sendTimes]');await p.click('[data-a=resetTimes]')
 await p.click('[data-a=tab][data-i=summary]');await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await shot('dashboard')
 await p.click('[data-a=lab]');await p.waitForSelector('#lab iframe')
 await p.frameLocator('#lab iframe').locator('.myRecord').first().waitFor()
 await shot('trial')
 assert.equal(await p.frameLocator('#lab iframe').locator('[data-a=myRoute]').count(),0)
 for(const [mode,sel] of [['faculty','.dutyTable'],['secretariat','.dutyTable'],['head','#tab']]){
 await p.click('#lab [data-portal='+mode+']')
 await p.frameLocator('#lab iframe').locator(sel).first().waitFor()
 if(mode==='head')assert.equal(await p.frameLocator('#lab iframe').locator('[data-a=moveTime]:enabled').count(),0)
 await shot('trial'+mode)
 }
 await p.click('#labExit')
 await p.evaluate(async()=>{location.hash='add-student';await refresh()})
 await p.waitForSelector('#enroll')
 await p.fill('#enroll [name=reg]','٠٠٠٠٢٤٦٨')
 await p.fill('#enroll [name=first]','Test');await p.fill('#enroll [name=last]','Addition')
 await p.selectOption('#enroll [name=c]','M1');await shot('add')
 await p.click('#enroll button.primary')
 await p.waitForFunction(()=>document.querySelector('#studentSearch')?.value==='00002468')
 assert((await p.innerText('#tab')).includes('Test Addition'))
 await p.click('[data-a=newStudent]')
 await p.fill('#enroll [name=reg]','00002468');await p.fill('#enroll [name=first]','Test')
 await p.fill('#enroll [name=last]','Duplicate');await p.selectOption('#enroll [name=c]','M1')
 await p.click('#enroll button.primary');await p.waitForSelector('dialog aside:not([hidden])')
 assert((await p.innerText('dialog aside')).includes('مسبق'))
 console.log('PASS add student, search and duplicate prevention',width)
 }
 console.log('PASS',role,width,'staff UI, simulated session')
 }catch(e){errors.push(e.message);console.log('ERR',role,width,e.stack.slice(0,680));await p.screenshot({path:'/tmp/shots/'+role+width+'err.png'})}
 await p.close()
 }
 }

 await browser.close()
 if(errors.length)process.exitCode=1
})().catch(e=>{console.log('ERR',e.stack);process.exit(1)})
