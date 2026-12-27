'use strict'
const registers=(()=>{
 const office=role==='admin',L=(ar,en)=>lang?en:ar
 const label=L('الحضور الإلكتروني','Attendance'),reload=L('تحديث','Refresh')
 const when=n=>new Date(n).toLocaleTimeString('en-GB',{timeZone:'Africa/Algiers',hour12:false})
 const present=L('حاضر','Present'),absent=L('غائب','Absent')
 const kind=k=>k==='suspected'?L('بلاغ اشتباه في غش','Suspected misconduct'):L('ملاحظة','Observation')
 const heading=s=>`<div class="registerTitle"><span>${esc(room(s.room))} · ${date(s.exam.d)}</span><h2 dir="ltr">${esc(s.exam.m)}</h2><b>${period(s.exam)}</b></div>`
 const stat=s=>`<div class="regStats"><span>${s.total} ${L('مسجّلون','enrolled')}</span><span>${s.present} ${present}</span><span>${s.absent} ${absent}</span><span>${s.incidents} ${L('ملاحظات','notes')}</span></div>`
 const times=s=>`<div class="regTimes">${L('التوقيت الفعلي','Actual time')} <bdi>${when(s.start)} – ${when(s.end)}</bdi> · ${esc(s.lead)} · <b id="rollTime">${s.closed?L('مغلق','Closed'):L('جارٍ','In progress')}</b></div>`
 let collection=[],current=null,chosen=null,query='',filterBy='',serial=0,updating=false
 const box=()=>$('#registers')
 const ready=()=>office?!!jwt&&['head','owner'].includes(A?.role)&&tab==='minutes':!!me&&!!token&&me.approved
 const allowed=()=>box()&&ready()
 const refresh=()=>btn('refreshRoll',lineIcon('calendar',17)+reload,'light')
 const refs=s=>({exam:s.exam.id,room:s.room,revision:s.revision})
 function stamp(){
  if(!current||!allowed())return
  const left=Math.ceil((current.end-now())/1000)
  $('#rollTime')?.style.setProperty('--remaining',Math.max(0,100*left*1000/(current.end-current.start))+'%')
  if(office&&!updating&&!dlg.open&&((left<=0&&!current.closed)||(!current.printable&&now()>=current.start+3600000))){update(true);return}
  if(left<=0&&!office){
   ++serial;current=null;chosen=null
   if(dlg.open)dlg.close()
   box().innerHTML=`<h2>${label}</h2><p>${L('انتهى الاختبار وأُغلق التسجيل تلقائيًا.','The exam has ended and attendance is closed.')}</p>${refresh()}`
  }else if($('#rollTime')){
   $('#rollTime').textContent=left<=0?L('مغلق','Closed'):[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(x=>String(x).padStart(2,'0')).join(':')
  }
 }
 const back=()=>btn('backRoll',L('كل الجلسات','All sessions'),'light')
 function list(){
  if(!allowed())return
  current=null;chosen=null;query='';filterBy=''
  const top=`<div class="row spread"><h2>${office?L('متابعة الأمانة ومحاضر الحضور','Office & attendance reports'):label}</h2>${refresh()}</div>`
  const empty=office?L('لا توجد جلسات حضور بدأت بعد.','No attendance session has started yet.'):L('لا توجد حراسة معتمدة.','No approved duties.')
  box().innerHTML=top+(office?`<div class="row">${btn('tab',L('سجل أمانة الاختبارات','Secretariat log'),'light','live')}<small>${L('تحديث كل 15 ثانية · التوقيت المحلي للجزائر','Refreshes every 15 seconds · Algiers time')}</small></div>`:'')+`<div class="regCards">${collection.map((s,i)=>`<article>${heading(s)}${office?times(s)+stat(s):''}${btn('chooseRoll',office?L('فتح المحضر','Open register'):label,'primary',i)}</article>`).join('')||'<p>'+empty+'</p>'}</div>`
 }
 async function update(background=false){
  if(!allowed()||updating)return
  const target=box(),n=++serial
  updating=true
  if(!background)target.setAttribute('aria-busy','true')
  try{
   if(!chosen){
    const values=office?await api('registers'):me.mine.map(e=>({exam:e,room:e.room,revision:me.rev}))
    if(n!==serial||target!==box()||!ready())return
    if(!background||JSON.stringify(values)!==JSON.stringify(collection)){collection=values;list()}
    return
   }
   const data=await api(office?'inspectRoll':'roll',{...refs(chosen),rev:chosen.revision})
   if(n!==serial||target!==box()||!ready()||dlg.open&&background)return
   if(data.pending){
    target.innerHTML=`${heading(chosen)}<div class="row">${back()}${refresh()}${data.canStart?btn('beginRoll',L('بدء الاختبار','Start exam'),'primary'):data.missed?L('انتهت الفترة دون تسجيل بداية','Scheduled period ended without a start'):L('يتاح البدء عند حلول الموعد المبرمج.','Start becomes available at the scheduled time.')}</div>`
   }else if(!background||!current||current.version!==data.version||current.printable!==data.printable||current.closed!==data.closed){current=data;render()}
   $('#rollError')?.remove()
  }catch(e){
   if(n!==serial||target!==box())return
   if(!background||e.status){current=null;chosen=null;target.innerHTML=back()+refresh()}
   $('#rollError')?.remove()
   target.insertAdjacentHTML('afterbegin','<p id="rollError" role="alert">'+esc(e.status?e.message:unavailableLabel)+'</p>')
  }finally{target.removeAttribute('aria-busy');updating=false}
 }
 function rows(){
  if(!allowed()||!current||!$('#rollRows'))return
  const s=current
  $('#rollRows').innerHTML=s.rows.map((r,i)=>{
   if(![r.name,r.reg].join(' ').toLowerCase().includes(query.toLowerCase())||filterBy==='absent'&&r.present||filterBy==='note'&&!r.note)return ''
   const noteText=r.note?`<p><strong>${kind(r.kind)}</strong> · ${esc(r.note)} <small>${esc(r.author)} · ${when(r.noted)}</small></p>`:''
   const action=office?(r.note?btn('incidentPrint',L('طباعة البلاغ','Print note'),'light',i):''):btn('cardCheck',r.present?L('تصحيح','Correct'):L('تحقق وإثبات الحضور','Check card & mark'),'light',i)+btn('noteStudent',L('تدوين ملاحظة','Add note'),'thin',i)
   return `<article class="rollRow"><div><bdi>${i+1}. ${esc(r.name)}</bdi><small dir="ltr">${esc(r.reg)}</small></div><span class="attendanceFlag ${r.present?'yes':''}">${r.present?present:absent}</span><div>${r.by?`<small>${esc(r.by)} · ${when(r.when)}</small>`:''}${noteText}</div><div class="row">${action}</div></article>`
  }).join('')||L('لا يوجد تطابق.','No matches.')
 }
 function render(){
  const s=current
  if(!allowed()||!s)return
  const print=office?(s.printable?btn('printRegister',lineIcon('print')+L('طباعة المحضر أو حفظ PDF','Print or save PDF'),'primary'):`<small>${L('تتاح الطباعة في','Printing opens at')} ${when(Math.min(s.start+3600000,s.end))}</small>`):''
  box().innerHTML=`<div class="row spread">${heading(s)}<div class="row">${back()}${refresh()}${print}</div></div>${times(s)}${stat(s)}
  <p>${s.closed?L('محضر نهائي','Final report'):L('الحصيلة مؤقتة. يُحتسب غير المسجل غائبًا حتى إثبات حضوره.','Provisional. Unmarked students count as absent until checked in.')}</p>
  <div class="regSearch"><input id="rollSearch" type="search" dir="auto" autocomplete="off" aria-label="${L('البحث','Search')}" placeholder="${L('الاسم أو رقم التسجيل','Name or registration number')}" value="${esc(query)}"><select id="rollFilter" aria-label="${L('التصفية','Filter')}">${options({'':L('الجميع','Everyone'),absent:L('الغياب','Absences'),note:L('الملاحظات','Notes')},filterBy)}</select></div><div id="rollRows"></div>`
  $('#rollSearch').oninput=e=>{query=e.target.value.trim();rows()}
  $('#rollFilter').onchange=e=>{filterBy=e.target.value;rows()}
  if(office&&s.audit?.length){
   const audit=document.createElement('details')
   audit.innerHTML='<summary>'+L('سجل إجراءات المراقبين','Invigilator activity')+'</summary>'+s.audit.map(e=>`<p><bdi>${when(e.at)}</bdi> · ${esc(e.by)} · ${esc(s.rows.find(r=>r.id===e.student)?.name||'')} · ${e.action==='start'?L('بدء الاختبار','Started'):e.action==='markRoll'?e.present?present:absent:kind(e.kind)} ${esc(e.reason||e.note||'')}</p>`).join('')
   box().append(audit)
  }
  rows();stamp()
 }
 async function change(action,p={}){
  if(!allowed()||!chosen||office)return
  const n=++serial,target=box()
  let data
  try{data=await api(action,{...refs(chosen),rev:chosen.revision,version:current?.version,...p})}
  catch(e){
   if(allowed()&&target===box()){
    const formEl=$('form',dlg)
    if(formEl&&!$('#pending209',formEl))formEl.insertAdjacentHTML('beforeend','<p id="pending209" role="alert">'+t('تعذّر تأكيد الحفظ. بقي الإدخال هنا. تحقّق من الاتصال وأعد المحاولة، أو حدّث المحضر بعد إغلاق النافذة.','Enregistrement non confirmé. Réessayez ou vérifiez le registre.','Save not confirmed. Retry or check the register before re-entering.')+'</p>')
   }
   throw e
  }
  if(n!==serial||target!==box()||!ready())return
  current=data;dlg.close();render();if(!office)window.dispatchEvent(new CustomEvent('dutyRecord',{detail:{id:data.exam.id,start:data.start,end:data.end,staff:data.staff}}))
  note(L('حُفظ في المحضر','Saved to the register'))
 }
 actions.refreshRoll=()=>update()
 actions.backRoll=()=>{++serial;list();return update()}
 actions.chooseRoll=i=>{if(!updating&&allowed()){chosen=collection[i];return update()}}
 actions.beginRoll=()=>{if(confirm(L('تثبيت البداية الآن؟ ستُحسب مدة الاختبار كاملة من هذه اللحظة.','Start now? The full scheduled duration will run from this moment.')))return change('beginRoll')}
 actions.cardCheck=i=>{
  const r=current.rows[i]
  const check=r.present?area('reason',L('سبب تصحيح الحضور إلى غائب','Reason for marking absent'),'','required maxlength="300"'):`<label class="verifyID"><input type="checkbox" required name="card"> ${L('تحققت من بطاقة الطالب ومن هويته في القاعة','I checked the student’s ID in the room')}</label>`
  modal(r.name,form('markStudent',r.present?L('تأكيد التصحيح','Confirm correction'):present,`<p dir="ltr">${esc(r.reg)}</p>${input('index','',i,'type="hidden"')}${check}`))
 }
 forms.markStudent=f=>{const r=current.rows[f.index];return change('markRoll',{student:r.id,present:!r.present,cardChecked:!!f.card,reason:f.reason})}
 actions.noteStudent=i=>{
  const r=current.rows[i]
  modal(r.name,form('saveNote',L('إرسال للإدارة','Submit to administration'),input('index','',i,'type="hidden"')+sel('kind',L('نوع البلاغ','Category'),{observation:kind('observation'),suspected:kind('suspected')},r.kind)+area('note',L('وثّق الوقائع المشاهدة فقط','Describe the observed facts'),r.note,'required maxlength="800"')))
 }
 forms.saveNote=f=>change('noteRoll',{student:current.rows[f.index].id,kind:f.kind,note:f.note})
 function mount(){
  if(!allowed())return
  current=chosen=null;collection=[];serial++;updating=false;box().innerHTML='<p role="status">'+pendingLabel+'</p>'
  update()
 }
 setInterval(()=>{if(!allowed()){current=chosen=null;collection=[];return}stamp()},1000)
 setInterval(()=>{if(allowed()&&!document.hidden&&!dlg.open&&!document.activeElement?.matches('#rollSearch,#rollFilter'))update(true)},15000)
 if(!office&&box())mount()
 function report(s,incident=false){
  const created=now(),e=s.exam
  const columns=['#','الاسم واللقب','رقم التسجيل','الحالة','التحقق','الملاحظة']
  const pages=[]
  if(!incident)for(let i=0;i<s.rows.length;i+=12){
   const rows=s.rows.slice(i,i+12)
   pages.push(`<table><colgroup>${[5,26,17,10,18,24].map(w=>'<col style="width:'+w+'%">').join('')}</colgroup><thead><tr>${columns.map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
   <tbody>${rows.map((r,j)=>`<tr><td>${i+j+1}</td><td><bdi>${esc(r.name)}</bdi></td><td dir="ltr">${esc(r.reg)}</td>
   <td class="${r.present?'checked':'missing'}">${r.present?'حاضر':'غائب'}</td><td>${r.by?esc(r.by)+'<br>'+when(r.when):'—'}</td>
   <td>${r.note?(r.kind==='suspected'?'اشتباه في غش · ':'')+(r.note.length<=48?esc(r.note):'انظر الملحق رقم '+(i+j+1)):'—'}</td></tr>`).join('')}</tbody></table>`)
  }
  s.rows.forEach((r,i)=>{
   if(!incident&&r.note.length<=48)return
   pages.push(`<div class="regMemo"><h2>${incident?'':'ملحق رقم '+(i+1)+' · '}${r.kind==='suspected'?'بلاغ اشتباه في غش':'ملاحظة المراقب'}</h2>
    <p>الطالب · <bdi>${esc(r.name)}</bdi> &nbsp; / &nbsp; <bdi>${esc(r.reg)}</bdi> &nbsp; — &nbsp; ${r.present?'حاضر':'غائب'}</p>
    <p>صاحب البلاغ · ${esc(r.author)} &nbsp; / &nbsp; ${when(r.noted)}</p>
    <p class="facts" dir="auto">${esc(r.note)}</p>
    <p>تُحال الوقائع إلى الإدارة للمراجعة. لا يُعدّ هذا البلاغ قرارًا تأديبيًا.</p></div>`)
  })
  return pages.map((body,i)=>`<section class="regSheet" dir="rtl" lang="ar">
   <div class="regStripe"></div><div class="regBrand"><div><strong>جامعة قاصدي مرباح ورقلة</strong><br>كلية العلوم التطبيقية · قسم الهندسة الكهربائية</div><div>السنة الجامعية <bdi>2026 / 2027</bdi><br>السداسي الأول · دورة جانفي 2027</div></div>
   <div class="regBanner"><div><strong>${incident?'محضر تبليغ فردي':'محضر حضور الطلبة'}</strong><br><bdi dir="ltr">${esc(e.m)}</bdi></div><div><bdi>${esc(room(s.room))}</bdi><br>${s.closed?'نهائي':'مؤقت · الاختبار جارٍ'}</div></div>
   <div class="regMeta"><span>${date(e.d)} 2027</span><span>المستوى والتخصص · ${e.c.map(c=>'<bdi>'+esc(levels[c]||c)+'</bdi>').join(' · ')}</span>
   <span>المبرمج · ${period(e)}</span><span>البداية الفعلية · <bdi>${when(s.start)}</bdi> &nbsp; ${s.closed?'الإغلاق':'الإغلاق المتوقع'} · <bdi>${when(s.end)}</bdi></span></div>
   ${incident?'':`<div class="counts">المسجلون <b>${s.total}</b> &nbsp; / &nbsp; الحضور <b>${s.present}</b> &nbsp; / &nbsp; الغياب <b>${s.absent}</b> · ${Math.round(100*s.present/Math.max(s.total,1))}% ${Number.isInteger(s.papers)?` · الأوراق ${s.papers}`:''} &nbsp; / &nbsp; الملاحظات <b>${s.incidents}</b></div>`}
   ${body}
   <div class="regEnd"><p>المراقبون · ${esc(s.staff.join('، '))} &nbsp; / &nbsp; سجّل البداية · ${esc(s.lead)}</p>
   <div class="regBrand"><strong>إمضاء المراقب</strong><strong>تأشيرة أمانة الاختبارات</strong><strong>رئيس القسم</strong></div>
   <div class="regRef"><span>وثيقة داخلية · توقيت الجزائر · ${new Date(created).toLocaleDateString('en-GB',{timeZone:'Africa/Algiers'})} ${when(created)}</span><bdi>R${s.revision} · ${esc(e.id)} · ${esc(s.room)} · V${s.version}</bdi><bdi>${i+1} / ${pages.length}</bdi></div></div></section>`).join('')
 }
 async function print(i){
  if(!office||!allowed()||!current)return
  const s=current,incident=i!==undefined
  const doc=await api(incident?'incidentSheet':'minutes',{...refs(s),student:incident?s.rows[i].id:undefined})
  if(!allowed()||!current||current.exam.id!==s.exam.id||current.start!==s.start)return
  const book=document.createElement('div');book.id='minuteBook';book.innerHTML=report(doc,incident)
  document.body.append(book)
  await document.fonts.ready
  const before=document.title
  document.title=(incident?'Incident':'Attendance')+'-'+doc.exam.id+'-'+doc.room
  const clear=()=>{book.remove();document.title=before}
  window.addEventListener('afterprint',clear,{once:true})
  try{window.print()}catch(err){clear();throw err}
 }
 actions.printRegister=()=>print()
 actions.incidentPrint=i=>print(+i)

 return {mount}
})()
