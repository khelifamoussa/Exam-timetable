const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const url='http://127.0.0.1:8765/'
const exams=['M1','L2','M2-N','M2-M'].map((x,i)=>({c:[x],id:'sample'+i,d:6+i,a:'08:00',b:'10:00',m:['Computing','Circuits','A long electrical engineering module name for mobile devices','Workshop'][i],ar:'مقياس'}))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 for(const [width,height,language] of [[1366,920,'ar'],[360,800,'ar'],[390,844,'en'],[1440,950,'en'],[768,990,'ar'],[1210,830,'en']]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:width===390?'no-preference':'reduce',hasTouch:width<800})
  const tag=language+width
  const err=e=>{errors.push(tag+' '+e);console.log('ERR',tag,String(e).slice(0,450))}
  p.setDefaultTimeout(3700)
  p.on('pageerror',e=>err(e.stack))
  let released=false
  const now=Date.parse('2026-12-18T09:00:00Z')
  await p.route('**/*',r=>{
   if(r.request().url().startsWith(url))return r.continue()
   if(!r.request().url().includes('/functions/v1/ee-january-27'))return r.abort()
   const b=r.request().postDataJSON()
   const meta={approved:released,rev:released?2:1,source:'pdf',status:'published',schedulePublished:true,next:now+1800000}
   const result=b.action==='lookup'?(b.reg==='00001234'&&b.name==='Test User'?{...meta,status:'ok',reg:b.reg,name:b.name,c:'M1',mine:[{...exams[0],room:'TEST-ROOM'}]}:{status:'unknown'}):{...meta,exams:b.action==='catalog'?exams:[]}
   return r.fulfill({json:{result,now},headers:{'access-control-allow-origin':'*'}})
  })
  async function shot(name){
   await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(380)
   const w=await p.evaluate(()=>document.documentElement.scrollWidth)
   if(w>width+1)err(name+' overflow '+w)
   await p.screenshot({path:'/tmp/shots/'+tag+'-'+name+'.png'})
  }
  try{
   await p.goto(url+'?lang='+language)
   await shot('home')
   await p.waitForSelector('.moduleBtn')
   assert.equal(await p.locator('.moduleBtn').count(),4)
   await p.click('.revisionActions [data-a=studyGuide]');await p.click('.guideSteps details:nth-child(2) summary')
   await p.keyboard.press('Escape')
   await p.click('.revisionActions [data-a=seats]')
   assert(!(await p.innerText('dialog')).includes('TEST-ROOM'));await p.keyboard.press('Escape')
   await p.click('.revisionActions a')
   await p.waitForSelector('.browsing .moduleBtn')
   await p.fill('#criteria input','Circuits')
   assert.equal(await p.locator('.moduleBtn').count(),1)
   await p.click('[data-a=clearCriteria]');await p.selectOption('select[name=level]','M2');await p.selectOption('select[name=track]','N')
   assert.equal(await p.locator('.moduleBtn').count(),1)
   await p.click('.heading [data-a=print]');await p.waitForSelector('.pressPage')
   assert.equal(await p.locator('.pressPage tbody tr').count(),1)
   await p.keyboard.press('Escape')
   await p.click('.moduleBtn');await p.click('dialog [data-a=enterStudent]')
   await shot('login')
   const login=async()=>{
    await p.fill('#identify input[name=name]','Test User')
    await p.fill('#identify input[name=reg]','00009999')
    await p.click('.enter');await p.waitForSelector('#feedback:not(:empty)')
    await p.fill('#identify input[name=reg]','٠٠٠٠١٢٣٤')
    await p.click('.enter');await p.waitForSelector('.myRecord')
   }
   await login()
   assert(!(await p.innerText('body')).includes('TEST-ROOM'))
   await p.click('[data-a=logout]');await p.waitForSelector('.revisionHero')
   released=true;await p.reload();await p.waitForSelector('.moduleBtn')
   await p.click('.revisionActions [data-a=seats]');await login();await p.waitForSelector('#myRooms')
   assert((await p.innerText('#myRooms')).includes('TEST-ROOM'))
   await p.fill('[name=registration]','1234');assert(!(await p.innerText('#myRooms')).includes('TEST-ROOM'))
   console.log('PASS',tag,'schedule, rooms, privacy, filters, print and login')
  }catch(e){err(e.stack);await shot('fail')}
  await p.close()
 }
 for(const width of [1366,390]){
 const now=Date.parse('2027-01-06T08:05:00+01:00')
 const exam=exams[0]
 let snapshot=null
 for(const role of ['faculty','admin']){
 const p=await browser.newPage({viewport:{width,height:920},reducedMotion:'reduce'})
 p.setDefaultTimeout(4500)
 const shot=async name=>{await p.waitForTimeout(300);await p.screenshot({path:'/tmp/shots/'+role+width+name+'.png'});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,240))})
 p.on('dialog',d=>d.accept())
 await p.route('**/*',r=>{
  if(r.request().url().startsWith(url))return r.continue()
  if(!r.request().url().includes('/functions/v1/ee-january-27'))return r.abort()
  const b=r.request().postDataJSON()
  const data={approved:true,schedulePublished:true,rev:2,role,name:'Sample facilitator',mine:[{...exam,room:'LAB'}]}
  let result=data
  if(b.action==='admin')result={role:'owner',rev:2,value:{plan:{gaps:[]}},live:{approved:true}}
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
 if(role==='faculty'){
 await p.waitForSelector('#activate')
 await p.evaluate(async()=>{token='local-fixture';await sync(true)})
 await p.click('[data-a=chooseRoll]');await p.click('[data-a=beginRoll]')
 await p.click('[data-a=cardCheck]');await p.check('input[name=card]');await p.click('#markStudent button')
 await p.waitForSelector('.attendanceFlag.yes')
 await p.click('[data-a=noteStudent]');await p.selectOption('[name=kind]','suspected')
 await p.fill('[name=note]','ملاحظة تجريبية لا تخص أي طالب حقيقي')
 await p.click('#saveNote button')
 await p.waitForSelector('.rollRow strong')
 await shot('roll')
 assert.equal(snapshot.present,1);assert.equal(snapshot.incidents,1)
 }else{
 await p.waitForSelector('#signin')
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
 }
 console.log('PASS',role,width,'staff UI, simulated session')
 }catch(e){errors.push(e.message);console.log('ERR',role,width,e.stack.slice(0,500));await p.screenshot({path:'/tmp/shots/'+role+width+'err.png'})}
 await p.close()
 }
 }

 const fs=require('node:fs')
 fs.writeFileSync('/tmp/offline-tests.json',JSON.stringify(exams))
 require('child_process').execFileSync('python3',['tests/offline-build.py'])
 for(const mode of ['Student-Review','Attendance-Lab']){
  const p=await browser.newPage({viewport:{width:390,height:910}})
  p.setDefaultTimeout(4600)
  p.on('pageerror',e=>{errors.push(e.message);console.log('ERR offline',mode,e.stack.slice(0,310))})
  p.on('dialog',d=>d.accept())
  p.on('request',r=>{if(r.url().startsWith('http'))errors.push('unexpected connection')})
  try{
   await p.goto('file:///tmp/EE-'+mode+'.html')
   if(mode==='Student-Review'){
    await p.waitForSelector('#allPDF')
    assert.equal(await p.locator('.moduleBtn').count(),4)
    await p.click('.revisionActions [data-a=enterStudent]')
    assert(await p.locator('input[name=name]').isDisabled())
    await p.click('button.enter')
    await p.waitForSelector('.myRecord')
    await p.click('[data-a=logout]');await p.waitForSelector('.revisionHero')
    await p.selectOption('#language','en');await p.waitForSelector('html[dir=ltr] .moduleBtn')
    await p.click('.heading [data-a=print]');await p.waitForSelector('.pressPage')
   }else{
    await p.click('[data-a=chooseRoll]');await p.click('[data-a=beginRoll]')
    await p.click('[data-a=cardCheck]');await p.check('[name=card]');await p.click('#markStudent button')
    await p.waitForSelector('.attendanceFlag.yes')
    await p.click('[data-a=asAdmin]');await p.click('[data-a=chooseRoll]')
    await p.waitForSelector('.attendanceFlag.yes')
    assert.equal(await p.locator('[data-a=printRegister]').count(),0)
    await p.click('[data-a=skipHour]');await p.click('[data-a=chooseRoll]')
    await p.evaluate(()=>{window.print=()=>{}})
    await p.click('[data-a=printRegister]');await p.waitForSelector('.regSheet',{state:'attached'})
    await p.pdf({path:'/tmp/shots/Simulation.pdf',preferCSSPageSize:true,printBackground:true})
   }
   console.log('PASS offline',mode)
  }catch(e){console.log('ERR offline',mode,e.stack.slice(0,390));errors.push(e.message);await p.screenshot({path:'/tmp/shots/failed-'+mode+'.png'})}
  await p.close()
 }

 await browser.close()
 if(errors.length)process.exitCode=1
})().catch(e=>{console.log('ERR',e.stack);process.exit(1)})
