const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:8765/'
const exams=['M1','L2','M2-N','M2-M'].map((x,i)=>({c:[x],id:'sample'+i,d:6+i,a:'08:00',b:'10:00',m:['Computing','Circuits','A long electrical engineering module name for mobile devices','Workshop'][i],ar:'مقياس',r:[['TEST-ROOM']]}))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 for(const [width,height,language] of [[1366,860,'ar'],[360,800,'ar'],[390,844,'en'],[1440,900,'en'],[768,990,'ar'],[1210,830,'en']]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:width===390?'no-preference':'reduce',hasTouch:width<800})
  const tag=language+width
  const err=e=>{errors.push(tag+' '+e);console.log('ERR',tag,String(e).slice(0,450))}
  p.setDefaultTimeout(3200)
  p.on('pageerror',e=>err(e.stack))
  let released=false
  await p.route('**/*',r=>{
   if(r.request().url().startsWith(url))return r.continue()
   if(!r.request().url().includes('/functions/v1/ee-january-27'))return r.abort()
   const b=r.request().postDataJSON()
   const now=Date.parse('2026-12-18T09:00:00Z')
   const meta={approved:released,rev:released?2:1,source:'pdf',status:'published',schedulePublished:true,next:released?now+3000:now+1800000}
   const result=b.action==='lookup'?(b.reg==='00001234'&&b.name==='Test User'?{...meta,status:'ok',reg:b.reg,name:b.name,c:'M1',mine:[exams[0]]}:{status:'unknown'}):b.action==='me'?{...meta,c:'M1',reg:'00001234',name:'Test User',mine:[{...exams[0],room:'TEST-ROOM'}]}:{...meta,exams:b.action==='catalog'?exams:[]}
   return r.fulfill({json:{result,now},headers:{'access-control-allow-origin':'*'}})
  })
  async function shot(name){
   await p.evaluate(()=>document.fonts.ready)
   await p.waitForTimeout(130)
   const w=await p.evaluate(()=>document.documentElement.scrollWidth)
   if(w>width+1)err(name+' overflow '+w)
   if(width!==1210)await p.screenshot({path:'/tmp/shots/'+tag+'-'+name+'.png'})
  }
  const count=async n=>assert.equal(await p.locator('tbody tr').count(),n)
  try{
   await p.goto(url+'?lang='+language)
   await shot('home')
   assert.equal(await p.locator('html').getAttribute('dir'),language==='ar'?'rtl':'ltr')
   await p.waitForSelector('#countdownLine')
   assert((await p.innerText('.roomNews')).includes(language==='ar'?'لاحقًا':'later'))
   if(width<1000){
    await p.click('.miniMenu');await p.waitForSelector('#campusLinks.expanded')
    await p.keyboard.press('Escape');assert(await p.locator('#campusLinks').isHidden())
   }
   await p.click('.welcomeButtons a')
   await p.waitForSelector('.moduleBtn')
   await shot('table')
   await count(4)
   assert(!(await p.innerText('body')).includes('TEST-ROOM'))
   await p.selectOption('select[name=level]','M2');await count(2)
   await p.selectOption('select[name=track]','N');await count(1)
   await p.selectOption('select[name=day]','6');await count(0)
   await p.click('[data-a=clearCriteria]');await count(4)
   await p.fill('#criteria input','circuits');await count(1)
   await p.emulateMedia({media:'print'});assert(await p.locator('.moduleBtn').isVisible());await p.emulateMedia({media:'screen'})
   await p.click('.moduleBtn');await p.click('dialog [data-a=enterStudent]')
   await shot('login')
   await p.fill('#identify input[name=name]','Test User')
   await p.fill('#identify input[name=reg]','00009999')
   await p.click('.enter');await p.waitForSelector('#feedback:not(:empty)')
   await p.fill('#identify input[name=reg]','٠٠٠٠١٢٣٤')
   await p.click('.enter');await p.waitForSelector('.myRecord')
   await shot('account')
   assert.equal(await p.locator('main [data-a=login]').count(),0)
   await p.waitForSelector('.next [data-count]')
   assert(!(await p.innerText('body')).includes('TEST-ROOM'))
   await p.fill('#search','nope');assert.equal(await p.locator('article.exam').count(),0)
   await p.fill('#search','Computing');await p.click('article [data-a=detail]')
   await p.waitForSelector('dialog[open]');await p.keyboard.press('Escape')
   await p.click('[data-a=logout]');await p.waitForSelector('.grade')
   assert(!(await p.innerText('body')).includes('00001234'))
   await p.click('.grade[data-i=M1]');await p.waitForSelector('.moduleBtn');await count(1)
   console.log('PASS',tag,'filters, print, identity, privacy, logout')
   released=true
   await p.goto(url+'?lang='+language)
   await p.waitForSelector('#countdownLine')
   if(width===1366)await p.waitForSelector('#countdownLine',{state:'hidden',timeout:4500})
   await p.evaluate(()=>sessionStorage.setItem('ee27-student','test'))
   await p.reload()
   await p.waitForSelector('.ownRoom')
   if(width===1366){
    await p.goto(url+'?lang=en#schedule')
    await p.waitForSelector('.moduleBtn')
    await p.route('**/functions/v1/ee-january-27',r=>r.abort())
    await p.reload()
    await p.waitForSelector('[data-a=refreshFeed]')
    await p.unroute('**/functions/v1/ee-january-27')
    await p.click('[data-a=refreshFeed]')
    await p.waitForSelector('.moduleBtn')
    console.log('PASS offline retry and countdown expiry')
   }
   console.log('PASS',tag,'approved countdown & token')
  }catch(e){err(e.stack);await shot('fail')}
  for(const role of ['admin','faculty','secretariat']){
   try{
    await p.goto(url+role+'/?lang='+language)
    await p.waitForSelector(role==='admin'?'#signin':'#activate')
    await shot(role)
    console.log('PASS',tag,role)
   }catch(e){err(e.stack)}
  }
  await p.close()
 }
 const offline=await browser.newPage({viewport:{width:390,height:860}})
 offline.setDefaultTimeout(3500)
 offline.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.message)})
 offline.on('request',r=>{if(/^https?:/.test(r.url())){errors.push('network');console.log('ERR unexpected network')}})
 const fs=require('node:fs')
 fs.writeFileSync('/tmp/sample.json',JSON.stringify(exams))
 require('node:child_process').execFileSync('python3',['tests/build-review.py','/tmp/sample.json','/tmp/preview.html'])
 await offline.goto('file:///tmp/preview.html')
 await offline.click('.welcomeButtons a')
 await offline.waitForSelector('.moduleBtn')
 assert.equal(await offline.locator('.moduleBtn').count(),4)
 await offline.click('.signIn')
 assert(await offline.locator('input[name=name]').isDisabled())
 await offline.click('button.enter')
 await offline.waitForSelector('.myRecord')
 await offline.click('button[data-a=logout]')
 await offline.waitForSelector('.welcome')
 await offline.selectOption('#language','en')
 await offline.waitForSelector('html[dir=ltr] .welcome')
 assert(await offline.locator('.labArt img').evaluate(el=>el.naturalWidth>0))
 console.log('PASS offline export, disabled credentials, language, assets, no network')
 await offline.close()
 await browser.close()
 if(errors.length)process.exitCode=1
})().catch(e=>{console.log('ERR',String(e));process.exit(1)})
