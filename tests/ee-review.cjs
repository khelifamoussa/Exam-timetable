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
  p.setDefaultTimeout(5200)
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
   await p.waitForTimeout(470)
   const w=await p.evaluate(()=>document.documentElement.scrollWidth)
   if(w>width+1)err(name+' overflow '+w)
   if(width!==1210)await p.screenshot({path:'/tmp/shots/'+tag+'-'+name+'.png'})
  }
  const count=async n=>assert.equal(await p.locator('tbody tr').count(),n)
  try{
   await p.goto(url+'?lang='+language)
   await shot('home')
   assert.equal(await p.locator('.flux > *').count(),8)
   await p.click('button[data-scene="1"]')
   await p.waitForFunction(()=>document.querySelector('.flux img').currentSrc.includes('field-')&&document.querySelector('.flux img').naturalWidth)
   await p.click('button[data-scene="0"]')
   await p.waitForFunction(()=>document.querySelector('.flux img').currentSrc.includes('study-')&&document.querySelector('.flux img').naturalWidth)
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
   await p.click('.heading [data-a=print]')
   await p.waitForSelector('.pressPage')
   assert.equal(await p.locator('.pressPage tbody tr').count(),1)
   await p.keyboard.press('Escape')
   await p.click('.moduleBtn');await p.click('dialog [data-a=enterStudent]')
   await shot('login')
   await p.click('.windowSize')
   assert(await p.locator('dialog.wide').isVisible())
   await p.click('.windowSize')
   assert.equal(await p.locator('dialog.wide').count(),0)
   await p.fill('#identify input[name=name]','Test User')
   await p.fill('#identify input[name=reg]','00009999')
   await p.click('.enter');await p.waitForSelector('#feedback:not(:empty)')
   await p.fill('#identify input[name=reg]','٠٠٠٠١٢٣٤')
   await p.click('.enter');await p.waitForSelector('.myRecord')
   await shot('account')
   await p.waitForSelector('.neuralSpace')
   if(width===390){await p.click('.motionKey');await p.click('.motionKey')}
   await p.click('.flight [data-a=print]')
   await p.waitForSelector('.pressPage')
   assert(!/TEST-ROOM|00001234|Test User/.test(await p.innerText('.pressPage')))
   await p.keyboard.press('Escape')
   if(width===1366)await p.pdf({path:'/tmp/shots/personal.pdf',preferCSSPageSize:true,printBackground:true})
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
 const published=[{"id": "JAN27-05", "m": "Fault Diagnosis in Electrical Installations", "ar": "تشخيص الأعطال في التركيبات الكهربائية", "c": ["M2-I"], "d": 5, "a": "08:00", "b": "10:00"}, {"id": "JAN27-19", "m": "Compliance with Standards and Rules of Ethics and Integrity", "ar": "احترام المعايير وقواعد الأخلاق والنزاهة", "c": ["M1"], "d": 5, "a": "08:00", "b": "10:00"}, {"id": "JAN27-26", "m": "Computer-Aided Design", "ar": "التصميم بمساعدة الحاسوب", "c": ["M2-M"], "d": 5, "a": "08:00", "b": "10:00"}, {"id": "JAN27-39", "m": "Integration of Renewable Energy Sources into Electrical Networks", "ar": "دمج مصادر الطاقة المتجددة في الشبكات الكهربائية", "c": ["M2-N"], "d": 5, "a": "08:00", "b": "10:00"}, {"id": "JAN27-09", "m": "Transient Regimes of Electrical Systems", "ar": "الأنظمة العابرة للمنظومات الكهربائية", "c": ["M2-I"], "d": 5, "a": "10:30", "b": "12:30"}, {"id": "JAN27-16", "m": "Stability and Dynamics of Electrical Networks", "ar": "استقرار وديناميكية الشبكات الكهربائية", "c": ["M2-N"], "d": 5, "a": "10:30", "b": "12:30"}, {"id": "JAN27-30", "m": "Advanced Python Programming", "ar": "البرمجة المتقدمة بلغة بايثون", "c": ["M1"], "d": 5, "a": "10:30", "b": "12:30"}, {"id": "JAN27-33", "m": "Control of Electrical Machines", "ar": "التحكم في الآلات الكهربائية", "c": ["M2-M"], "d": 5, "a": "10:30", "b": "12:30"}, {"id": "JAN27-04", "m": "Advanced Electrical Machines", "ar": "الآلات الكهربائية المتقدمة", "c": ["M1"], "d": 6, "a": "08:00", "b": "10:00"}, {"id": "JAN27-11", "m": "Transient Regimes of Electrical Machines", "ar": "الأنظمة العابرة للآلات الكهربائية", "c": ["M2-M"], "d": 6, "a": "08:00", "b": "10:00"}, {"id": "JAN27-15", "m": "Control of Electrical Systems", "ar": "التحكم في الأنظمة الكهربائية", "c": ["M2-I"], "d": 6, "a": "08:00", "b": "10:00"}, {"id": "JAN27-25", "m": "Industrial Electrical Networks", "ar": "الشبكات الكهربائية الصناعية", "c": ["M2-N"], "d": 6, "a": "08:00", "b": "10:00"}, {"id": "JAN27-06", "m": "Smart Electrical Grids", "ar": "الشبكات الكهربائية الذكية", "c": ["M2-N"], "d": 7, "a": "08:00", "b": "10:00"}, {"id": "JAN27-24", "m": "Artificial Intelligence Techniques", "ar": "تقنيات الذكاء الاصطناعي", "c": ["M2-I"], "d": 7, "a": "08:00", "b": "10:00"}, {"id": "JAN27-37", "m": "Electric Power Transmission and Distribution Networks", "ar": "شبكات نقل وتوزيع الطاقة الكهربائية", "c": ["M1"], "d": 7, "a": "08:00", "b": "10:00"}, {"id": "JAN27-40", "m": "Heating and Cooling of Electromagnetic Actuators", "ar": "تسخين وتبريد المشغلات الكهرومغناطيسية", "c": ["M2-M"], "d": 7, "a": "08:00", "b": "10:00"}, {"id": "JAN27-10", "m": "High Voltage Techniques", "ar": "تقنيات الجهد العالي", "c": ["M2-N"], "d": 7, "a": "10:30", "b": "12:30"}, {"id": "JAN27-17", "m": "Identification and Diagnosis of Electrical Machines", "ar": "تحديد خصائص الآلات الكهربائية وتشخيصها", "c": ["M2-M"], "d": 7, "a": "10:30", "b": "12:30"}, {"id": "JAN27-23", "m": "Microprocessors and Microcontrollers", "ar": "المعالجات والمتحكمات الدقيقة", "c": ["M1"], "d": 7, "a": "10:30", "b": "12:30"}, {"id": "JAN27-31", "m": "Power Quality and Electromagnetic Compatibility", "ar": "جودة الطاقة والتوافق الكهرومغناطيسي", "c": ["M2-I"], "d": 7, "a": "10:30", "b": "12:30"}, {"id": "JAN27-07", "m": "Special Electrical Machines", "ar": "الآلات الكهربائية الخاصة", "c": ["M2-M"], "d": 9, "a": "08:00", "b": "10:00"}, {"id": "JAN27-14", "m": "Advanced Power Electronics", "ar": "إلكترونيات القدرة المتقدمة", "c": ["M1"], "d": 9, "a": "08:00", "b": "10:00"}, {"id": "JAN27-32", "m": "Operation of Electrical Networks", "ar": "استغلال الشبكات الكهربائية", "c": ["M2-N"], "d": 9, "a": "08:00", "b": "10:00"}, {"id": "JAN27-38", "m": "Design and Sizing of Industrial Systems", "ar": "تصميم الأنظمة الصناعية وتحديد أبعادها", "c": ["M2-I"], "d": 9, "a": "08:00", "b": "10:00"}, {"id": "JAN27-08", "m": "Applied Numerical Methods and Optimization", "ar": "الطرق العددية التطبيقية والتحسين", "c": ["M1"], "d": 9, "a": "10:30", "b": "12:30"}, {"id": "JAN27-43", "m": "Reverse Engineering", "ar": "الهندسة العكسية", "c": ["M2-I", "M2-N", "M2-M"], "d": 9, "a": "10:30", "b": "12:30"}, {"id": "JAN27-34", "m": "Electrical Safety", "ar": "السلامة الكهربائية", "c": ["L3"], "d": 9, "a": "13:00", "b": "15:00"}, {"id": "JAN27-02", "m": "Control Systems", "ar": "أنظمة التحكم", "c": ["L3"], "d": 9, "a": "15:30", "b": "17:30"}, {"id": "JAN27-42", "m": "State of the Art in Electrical Engineering", "ar": "أحدث التطورات في الهندسة الكهربائية", "c": ["L2"], "d": 10, "a": "08:00", "b": "10:00"}, {"id": "JAN27-13", "m": "Fundamental Electrotechnics I", "ar": "الكهروتقني الأساسي واحد", "c": ["L2"], "d": 10, "a": "10:30", "b": "12:30"}, {"id": "JAN27-22", "m": "Electromagnetic Field Theory", "ar": "نظرية الحقل الكهرومغناطيسي", "c": ["L3"], "d": 10, "a": "13:00", "b": "15:00"}, {"id": "JAN27-41", "m": "Simulation Software", "ar": "برمجيات المحاكاة", "c": ["L3"], "d": 10, "a": "15:30", "b": "17:30"}, {"id": "JAN27-01", "m": "Mathematical Analysis III", "ar": "الرياضيات، التحليل الرياضي ثلاثة", "c": ["L2"], "d": 11, "a": "08:00", "b": "10:00"}, {"id": "JAN27-35", "m": "Python Programming", "ar": "البرمجة بلغة بايثون", "c": ["L2"], "d": 11, "a": "10:30", "b": "12:30"}, {"id": "JAN27-12", "m": "Power Electronics", "ar": "إلكترونيات القدرة", "c": ["L3"], "d": 11, "a": "13:00", "b": "15:00"}, {"id": "JAN27-36", "m": "Electrical Schematics and Equipment", "ar": "المخططات والتجهيزات الكهربائية", "c": ["L3"], "d": 11, "a": "15:30", "b": "17:30"}, {"id": "JAN27-03", "m": "Fundamental Electronics I", "ar": "الإلكترونيك الأساسي واحد", "c": ["L2"], "d": 13, "a": "08:00", "b": "10:00"}, {"id": "JAN27-28", "m": "Probability and Statistics", "ar": "الاحتمالات والإحصاء", "c": ["L2"], "d": 13, "a": "10:30", "b": "12:30"}, {"id": "JAN27-18", "m": "Electrical Networks", "ar": "الشبكات الكهربائية", "c": ["L3"], "d": 13, "a": "13:00", "b": "15:00"}, {"id": "JAN27-29", "m": "Sensors and Metrology", "ar": "المستشعرات والقياس", "c": ["L3"], "d": 13, "a": "15:30", "b": "17:30"}, {"id": "JAN27-21", "m": "Waves and Vibrations", "ar": "الأمواج والاهتزازات", "c": ["L2"], "d": 14, "a": "08:00", "b": "10:00"}, {"id": "JAN27-27", "m": "Energy and Environment", "ar": "الطاقة والبيئة", "c": ["L2"], "d": 14, "a": "10:30", "b": "12:30"}]
 for(const lang of ['ar','en','fr']){
  const p=await browser.newPage({viewport:{width:1366,height:950},reducedMotion:'reduce'})
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.message)})
  await p.route('https://**/*',r=>r.fulfill({json:{result:{approved:false,rev:1,source:'pdf',status:'published',schedulePublished:true,exams:published},now:Date.now()},headers:{'access-control-allow-origin':'*'}}))
  await p.goto(url+'?lang='+lang+'#schedule')
  await p.waitForSelector('#allPDF')
  await p.click('.heading [data-a=print]')
  await p.waitForSelector('.pressPage')
  assert.equal(await p.locator('.pressPage').count(),4)
  assert.equal(await p.locator('.pressPage tbody tr').count(),42)
  for(let i=0;i<3;i++)await p.click('[data-a=nextSheet]')
  await p.waitForTimeout(450)
  await p.screenshot({path:'/tmp/shots/'+lang+'-studio.png'})
  await p.keyboard.press('Escape')
  await p.pdf({path:'/tmp/shots/public-'+lang+'.pdf',preferCSSPageSize:true,printBackground:true})
  await p.close()
  console.log('PASS',lang,'A4 preview, 42 exams')
 }
 await browser.close()
 if(errors.length)process.exitCode=1
})().catch(e=>{console.log('ERR',String(e));process.exit(1)})
