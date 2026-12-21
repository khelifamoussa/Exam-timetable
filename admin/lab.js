'use strict'
// The owner has already authenticated. Only projections of the saved draft go into the sandbox.
const labRoles={student:'طالب',faculty:'أستاذ',secretariat:'أمانة'}
actions.lab=async()=>{
 if(!jwt||A?.role!=='owner'||$('#lab'))return
 const snapshot=await api('admin')
 if(snapshot.role!=='owner'||!jwt)throw Error('الدخول للمالك فقط')
 const s=snapshot.value
 const windowEl=document.createElement('dialog')
 windowEl.id='lab'
 windowEl.setAttribute('aria-label','تجربة المنصة')
 windowEl.innerHTML=`<section class="labPanel">
 <div class="row spread"><div class="row"><strong>تجربة المنصة</strong><span class="tag warn">مسودة محفوظة رقم ${+snapshot.rev}</span></div>
 <button type="button" id="labExit" class="light">العودة إلى الإدارة</button></div>
 <div class="labTools"><div role="group" aria-label="اختيار البوابة" class="labRoles">${Object.entries(labRoles).map(([key,name])=>`<button type="button" data-portal="${key}">${name}</button>`).join('')}</div>
 <select id="person" aria-label="اختيار المستوى أو الشخص"></select><button type="button" id="labReset">إعادة التجربة</button></div>
 <small>تجربة معزولة • تُمسح بيانات التجربة عند التبديل أو الخروج. لا تُرسل أي إشعارات.${dirty?' تعديلاتك غير المحفوظة باقية خارج التجربة.':''}</small>
 </section><div id="labView"></div>`
 document.body.append(windowEl)
 const pick=$('#person',windowEl),host=$('#labView',windowEl)
 let mode='student'
 const members=()=>mode==='student'?s.students.filter(p=>p.c!=='ING-2'):s.staff.filter(u=>u.role===mode)
 function choose(next){
  mode=next
  for(let b of all('[data-portal]',windowEl)){
   const on=b.dataset.portal===mode
   b.classList.toggle('active',on)
   b.setAttribute('aria-pressed',String(on))
  }
  const profiles=members().map(u=>`<option value="${esc(u.id)}">${esc(u.name)}${u.reg?' · '+esc(u.reg):''}</option>`).join('')
  pick.innerHTML=mode==='student'?`<optgroup label="طالب افتراضي">${Object.entries(levels).map(([id,name])=>`<option value="sample-${id}">تجريبي • ${esc(name)}</option>`).join('')}</optgroup>${profiles?'<optgroup label="الطلبة في المسودة">'+profiles+'</optgroup>':''}`:profiles
  if(mode==='student')pick.value='sample-M1'
  loadProfile()
 }
 function loadProfile(){
  const person=members().find(p=>p.id===pick.value)
  const sample=mode==='student'&&!person&&pick.value.startsWith('sample-')
  if(!person&&!sample){host.textContent='لا توجد حسابات لهذا الدور في المسودة.';return}
  const c=sample?pick.value.slice(7):person.c
  const data={role:mode,rev:snapshot.rev,name:sample?'طالب تجريبي':person.name,c,group:person?.group,track:person?.track,mine:[],approved:false}
  const maps={}
  const useReference=mode==='student'&&snapshot.referenceChanges>0
  const exams=(useReference?snapshot.referenceExams:s.exams).slice().sort((a,b)=>time(a)-time(b))
  for(const e of exams){
   let assigned
   if(sample){
    if(!e.c.includes(c))continue
    const rooms=(e.r||[]).filter(x=>!x[1]||x[1]===c)
    assigned=rooms[Math.floor(rooms.length/2)]?.[0]
   }else if(mode==='student'){
    assigned=useReference?'':s.plan.seats?.[person.id]?.[e.id]
    if(!assigned&&!(person.only?.length?person.only.includes(e.id):e.c.includes(c)))continue
   }else if(mode==='faculty'){
    assigned=s.plan.duties.find(d=>d.who===person.id&&d.exam===e.id)?.room
    if(!assigned)continue
   }else{
    if(!s.plan.shifts.some(z=>z.who===person.id&&z.slot===slot(e)))continue
    assigned='الأمانة'
   }
   const {id,d,a,b,m,ar,c:cohorts}=e
   data.mine.push({id,d,a,b,m,ar,c:cohorts,room:assigned||'غير مسندة'})
   const map=s.maps?.[assigned]
   if(map)maps[assigned]={text:map.text,x:map.x,y:map.y,url:/^data:image\/(png|jpeg);base64,/.test(map.url)?map.url:''}
  }
  if(mode==='secretariat'){
   data.exams=exams
   data.records={}
  }
  const payload=JSON.stringify({data,maps,sample,clock,useReference}).replaceAll('<','\\u003c')
  const frame=document.createElement('iframe')
  frame.setAttribute('sandbox','allow-scripts allow-forms')
  frame.title='تجربة بوابة '+labRoles[mode]
  frame.referrerPolicy='no-referrer'
  frame.srcdoc=`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${location.origin}; style-src ${location.origin} 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
  <meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="../campus.css?v=29">
  <style>body{min-height:100vh}main{padding-top:12px}.trialNote{width:min(1180px,92%);margin:12px auto 0;padding:8px 12px;background:#edf2ff;border-radius:12px;color:#35338f}.trialNote:empty,header,footer{display:none} .paper{display:none!important}</style>
  <link rel="stylesheet" href="../type.css"><link rel="stylesheet" href="../electra.css?v=94"></head><body data-role="${mode}"><header></header><div class="trialNote" role="status"></div><main>جارٍ فتح التجربة…</main><footer></footer><dialog></dialog><aside hidden role="status"></aside>
  <script type="application/json" id="trialPayload">${payload}</script>
  <script src="../portal.js?v=94"></script><script src="../electra.js?v=94"></script><script src="../agenda.js?v=94"></script><script src="../focus.js?v=94"></script><script src="./trial.js?v=94"></script><script defer src="../reactor.js?v=94"></script></body></html>`
  host.replaceChildren(frame)
 }
 windowEl.onclose=()=>{host.replaceChildren();windowEl.remove();document.body.classList.remove('trying');window.speechSynthesis?.cancel()}
 $('#labExit',windowEl).onclick=()=>windowEl.close()
 $('#labReset',windowEl).onclick=loadProfile
 for(const el of all('[data-portal]',windowEl))el.onclick=()=>choose(el.dataset.portal)
 pick.onchange=loadProfile
 document.body.classList.add('trying')
 windowEl.showModal()
 choose('student')
}
