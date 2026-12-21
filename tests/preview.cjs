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
 // STAFF
 await browser.close()
 if(errors.length)process.exitCode=1
})().catch(e=>{console.log('ERR',e.stack);process.exit(1)})
