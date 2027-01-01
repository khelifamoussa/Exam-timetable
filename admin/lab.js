'use strict'
// The owner has already authenticated. Only projections of the saved draft go into the sandbox.
const labRoles={student:'طالب',faculty:'أستاذ',secretariat:'أمانة',head:'إداري'}
actions.lab=async()=>{
 if(!jwt||A?.role!=='owner'||$('#lab'))return
 const snapshot=await api('admin')
 if(snapshot.role!=='owner'||!jwt)throw Error('الدخول للمالك فقط')
 const s=snapshot.value
 const windowEl=document.createElement('dialog')
 windowEl.id='lab'
 windowEl.setAttribute('aria-label','تجربة المنصة')
 windowEl.innerHTML=`<section class="labPanel">
 <div class="row spread"><div class="row"><strong>تجربة المنصة</strong><span class="tag warn">${snapshot.issued?.source===snapshot.rev?'بيانات الحراسات المنشورة':'مسودة محفوظة'}</span></div>
 <button type="button" id="labExit" class="light">العودة إلى الإدارة</button></div>
 <div class="labTools"><div role="group" aria-label="اختيار البوابة" class="labRoles">${Object.entries(labRoles).map(([key,name])=>`<button type="button" data-portal="${key}">${name}</button>`).join('')}</div>
 <select id="person" aria-label="اختيار المستوى أو الشخص"></select><input type="datetime-local" id="labClock" aria-label="التوقيت التجريبي"><button type="button" id="labApply">تطبيق الوقت</button><button type="button" id="labReset">إعادة التجربة</button></div>
 <small>تجربة معزولة • تُمسح بيانات التجربة عند التبديل أو الخروج. لا تُرسل أي إشعارات.${dirty?' تعديلاتك غير المحفوظة باقية خارج التجربة.':''}</small>
 </section><div id="labView"></div>`
 document.body.append(windowEl)
 const pick=$('#person',windowEl),host=$('#labView',windowEl)
 let mode='student',generation=0
 const members=()=>mode==='student'?s.students.filter(p=>p.c!=='ING-2'):s.staff.filter(u=>u.role===mode)
 function choose(next){
  mode=next;$('#labClock',windowEl).value='';pick.hidden=mode==='head'
  for(let b of all('[data-portal]',windowEl)){
   const on=b.dataset.portal===mode
   b.classList.toggle('active',on)
   b.setAttribute('aria-pressed',String(on))
  }
  const profiles=members().map(u=>`<option value="${esc(u.id)}">${esc(u.nameEn||u.name)}${u.reg?' · '+esc(u.reg):''}</option>`).join('')
  pick.innerHTML=mode==='student'?`<optgroup label="طالب افتراضي">${Object.entries(levels).map(([id,name])=>`<option value="sample-${id}">تجريبي • ${esc(name)}</option>`).join('')}</optgroup>${profiles?'<optgroup label="الطلبة في المسودة">'+profiles+'</optgroup>':''}`:profiles
  if(mode==='student')pick.value='sample-M1'
  loadProfile()
 }
 async function loadProfile(){
  const current=++generation
  host.textContent='جارٍ تحميل المعاينة…'
  if(mode==='head')return project({role:'admin'},false,false,{})
  const person=members().find(p=>p.id===pick.value)
  const sample=mode==='student'&&!person&&pick.value.startsWith('sample-')
  if(!person&&!sample){host.textContent='لا توجد حسابات لهذا الدور في المسودة.';return}
  const c=sample?pick.value.slice(7):person.c
  const data={role:mode,rev:snapshot.rev,name:sample?'طالب تجريبي':(person.nameEn||person.name),c,group:person?.group,track:person?.track,mine:[],approved:false}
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
   data.mine.push({id,d,a,b,m,ar,c:cohorts,...(assigned?{room:assigned}:{})})
   const map=s.maps?.[assigned]
   if(map)maps[assigned]={text:map.text,x:map.x,y:map.y,url:/^data:image\/(png|jpeg);base64,/.test(map.url)?map.url:''}
  }
  if(mode==='secretariat'){
   data.exams=exams
   data.records={}
  }
  if(mode==='faculty'||mode==='secretariat'){
   try{
    const result=await api('previewNotice',{who:person.id,rev:snapshot.rev})
    if(current!==generation||!windowEl.open)return
    data.noticePDF=result.pdf
    if(mode==='faculty'&&result.groups)for(const e of data.mine)if(result.groups[e.id])e.c=[result.groups[e.id]]
   }catch(error){
    if(current!==generation||!windowEl.open)return
    data.noticeError=error.message
   }
  }
  project(data,sample,useReference,maps)
 }
 function project(data,sample,useReference,maps){
  const input=$('#labClock',windowEl)
  const exam=data.mine?.[0]
  const start=exam?time(exam)+300000:now()
  if(!input.value)input.value=new Date(start+3600000).toISOString().slice(0,16)
  const offset=Date.parse(input.value+':00+01:00')-Date.now()
  const model=mode==='head'?{...snapshot,role:'owner',info:{...snapshot.info,entries:[]}}:null
  const payload=JSON.stringify({data,maps,sample,clock:Number.isFinite(offset)?offset:clock,useReference,model,language:lang}).replaceAll('<','\\u003c')
  const frame=document.createElement('iframe')
  frame.setAttribute('sandbox','allow-scripts allow-forms allow-modals'+(data.noticePDF?' allow-downloads':''))
  frame.title='تجربة بوابة '+labRoles[mode]
  frame.referrerPolicy='no-referrer'
  const common=['portal','electra','campus-nav','depth']
  const extra=mode==='student'?['neural','programme','orbit','student-tools','agenda','focus','print-studio','companion']:mode==='head'?['admin/deny','control','admin/operations','register','allocation-ui']:['duties','agenda','focus','reactor','print-studio','register']
  const scripts=[...common,...extra,'lumen','suite','admin/trial'].filter(k=>k!=='admin/deny')
  const css=['campus','type','electra','orbit','aurora','neural','semester','print-studio','register','horizon','lumen','suite','future']
  const root=new URL('../',location.href).href
  frame.srcdoc=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${location.origin}; style-src ${location.origin} 'unsafe-inline'; img-src data: ${location.origin}; font-src data: ${location.origin}; connect-src 'none'; form-action 'none'; base-uri 'none'">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  ${css.map(k=>'<link rel="stylesheet" href="'+root+k+'.css?v=316">').join('')}
  <style>body{min-height:100vh}header,footer{display:none!important}.trialNote{text-align:center;color:#654486;padding:8px}.paper{display:none!important}</style></head>
  <body data-role="${data.role}" class="${mode==='student'?'studentPortal':''}"><header></header><a class="skip" hidden></a><div class="trialNote" role="status"></div><main>جارٍ فتح التجربة…</main><footer></footer><dialog></dialog><aside hidden role="status"></aside>
  <script type="application/json" id="trialPayload">${payload}</script>
  ${scripts.map(k=>'<script src="'+root+k+'.js?v=341"></script>').join('')}</body></html>`
  host.replaceChildren(frame)
 }
 windowEl.onclose=()=>{host.replaceChildren();windowEl.remove();document.body.classList.remove('trying');window.speechSynthesis?.cancel()}
 $('#labExit',windowEl).onclick=()=>windowEl.close()
 $('#labReset',windowEl).onclick=()=>{$('#labClock',windowEl).value='';loadProfile()};$('#labApply',windowEl).onclick=loadProfile
 for(const el of all('[data-portal]',windowEl))el.onclick=()=>choose(el.dataset.portal)
 pick.onchange=loadProfile
 document.body.classList.add('trying')
 windowEl.showModal()
 choose(['faculty','secretariat'].includes(param.get('preview'))?param.get('preview'):'student')
}


