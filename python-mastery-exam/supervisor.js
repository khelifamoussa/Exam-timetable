(function(){
'use strict';
const $=id=>document.getElementById(id),api=new AdmissionClient(window.PME_ADMISSION_ENDPOINT);let jwt=null,timer=null,events=[],lastRows=[],reportEvent=null,reportNow=null,currentDetail=null,rosterRequest=null,renderedRoster=null;
const states={pending:'ينتظر الموافقة / Pending',approved:'مقبول — ينتظر الانطلاق / Approved',active:'يجتاز الاختبار / Active',left:'مكتمل — غادر الواجهة / Closed',completed:'مكتمل / Completed',expired:'انتهى الوقت / Time ended'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function attendance(row){
 if(row.present??Boolean(row.approvedAt))return 'حاضر';
 return reportNow<Date.parse(reportEvent?.endsAt??'')?'غير مؤكّد':'غائب';
}
function attempts(row){
 return row.attemptsUsed??(row.state==='active'||row.state==='completed'||row.state==='left'?row.attempt:0);
}
function remark(row){
 const used=attempts(row);
 const state={
  active:'يجتاز الاختبار',left:'أُغلقت المحاولة عند مغادرة الواجهة',
  completed:row.finishReason==='teacher_stop'?'أوقف الأستاذ المحاولة':row.finishReason==='page_left'?'أُغلقت المحاولة عند مغادرة الواجهة':'سلّم الاختبار وطلب الخروج',
  expired:'انتهى الوقت',approved:row.attempt===2?'سُمح بفرصة ثانية':'تأكّد الحضور',
  pending:'بانتظار تأكيد الحضور',unconfirmed:'لا يوجد تسجيل حضور'
 }[row.state]||'';
 return used+' / 2'+(state?' · '+state:'');
}
function clearReport(){
 lastRows=[];reportEvent=null;reportNow=null;renderedRoster=null;
 $('exportCsv').disabled=true;$('printAttendance').disabled=true;
 $('attendanceReport').replaceChildren();
}
function notice(s){$('notice').textContent=s;}
function time(t){return t?new Date(t).toLocaleString('ar-DZ',{timeZone:'Africa/Algiers'}):'—';}
function cell(row,text,cls){const c=row.insertCell();c.textContent=text;if(cls)c.className=cls;return c;}
function actionButton(parent,text,run){
 const b=document.createElement('button');b.textContent=text;
 b.onclick=async()=>{
  if(b.disabled)return;
  b.disabled=true;b.setAttribute('aria-busy','true');
  try{await run();}catch(e){notice('تعذر التنفيذ / Request failed: '+e.message);}
  finally{b.disabled=false;b.removeAttribute('aria-busy');}
 };
 parent.append(b);
}
function refresh(force=false){
 const id=$('event').value,session=jwt;
 if(!session)return;
 if(!id){notice('لا توجد اختبارات منشورة. أنشئ تجربة أو موعدًا رسميًا.');return;}
 if(rosterRequest?.id===id&&rosterRequest.session===session){
  if(force===true)rosterRequest.pending=true;
  return rosterRequest.promise;
 }
 const request={id,session,pending:false};
 rosterRequest=request;
 request.promise=(async()=>{
  do{
   request.pending=false;
   await refreshRoster(request);
  }while(rosterRequest===request&&request.pending);
 })().finally(()=>{if(rosterRequest===request)rosterRequest=null;});
 return request.promise;
}
async function refreshRoster(request){
 const {id,session}=request;
 const isCurrent=()=>rosterRequest===request&&$('event').value===id&&jwt===session;
 try{
  const r=await api.roster(id,session);
  if(!isCurrent()||request.pending)return;
  lastRows=r.attendance??r.students;
  const slot=events.find(item=>item.id===id);
  reportEvent=slot;reportNow=Date.parse(r.serverNow);
  $('exportCsv').disabled=!lastRows.length;$('printAttendance').disabled=!lastRows.length;
  if(slot&&r.bookings){Object.assign(slot,r.bookings);showBookingActions(slot);}
  $('reschedule').hidden=!r.canGrade||api.now()>=Date.parse(slot?.startsAt);$('extendTime').hidden=!r.canGrade||api.now()>=Date.parse(slot?.endsAt);
  const snapshot=JSON.stringify([id,r.canRetry,r.canGrade,Date.parse(r.serverNow)>=Date.parse(slot?.endsAt),r.students]);
  notice('آخر تحقق / Last sync: '+time(r.serverNow));
  if(snapshot===renderedRoster)return;
  renderedRoster=snapshot;
  const rows=document.createDocumentFragment();
  $('countAll').textContent=r.students.length;$('countActive').textContent=r.students.filter(x=>x.state==='active').length;$('countDone').textContent=r.students.filter(x=>['completed','expired','left'].includes(x.state)).length;
  for(const s of r.students){const row=document.createElement('tr');cell(row,s.name);cell(row,s.registration);cell(row,s.specialty||'—');cell(row,attendance(s));cell(row,attempts(s)+' / 2');cell(row,states[s.state]||s.state);cell(row,s.score==null?'—':Number(s.score).toFixed(2)+' / 15');cell(row,s.score==null?'—':s.reviewed?'مراجع / Reviewed':'آلي أولي / Provisional');cell(row,time(s.releaseAt));const exitRequested=s.state==='completed'&&s.finishReason==='student_submit';
   cell(row,exitRequested?'سلّم الاختبار وطلب الخروج / Exit requested':
    s.mayLeave?'المحاولة مغلقة / Attempt closed':'ينتظر / Wait',s.mayLeave?'good':'hold');const action=cell(row,'');
   if(r.canGrade&&s.state==='active')actionButton(action,'إيقاف الطالب',async()=>{
    if(confirm('إغلاق محاولة '+s.name+' وحفظ الإجابات المزامنة؟')){
     await api.request('manage_event',id,{operation:'stop',admissionId:s.id},jwt);await refresh(true);
    }
   });
   if(s.state==='pending')actionButton(action,'تأكيد الحضور / Approve',async()=>{if(confirm('هل تحققت من هوية '+s.name+' ووجوده أمامك؟')){await api.approve(id,s.id,jwt);await refresh(true);}});
   if(r.canRetry&&s.attempt===1&&s.retryAvailable!==false&&['left','completed','expired'].includes(s.state))actionButton(action,'المحاولة الأخيرة / Final retry',async()=>{if(confirm('السماح بمحاولة ثانية للطالب '+s.name+' ضمن نهاية محاولته الأصلية؟')){await api.retry(id,s.id,jwt);await refresh(true);}});
   if(r.canGrade&&['left','completed','expired'].includes(s.state))actionButton(action,(s.reviewRequested?'● ':'')+'الإجابات والتنقيط / Details',()=>openDetail(s.id));
   rows.append(row);
  }
  $('students').replaceChildren(rows);
 }catch{
  if(!isCurrent())return;
  if(reportEvent?.id!==id){clearReport();$('students').replaceChildren();}
  notice('تعذر تحديث المتابعة. / Cannot refresh attendance.');
 }
}
async function openDetail(id){
 const eventId=$('event').value;const r=await api.details(eventId,id,jwt);currentDetail=r;const box=$('detail');box.hidden=false;
 let html='<div class="detail-head"><div><div class="eyebrow">ASSESSMENT REVIEW</div><h2>'+esc(r.name)+'</h2><p>'+esc(r.registration)+' · المحاولة / Attempt '+r.attempt+'</p></div><button id="closeDetail">إغلاق / Close</button></div>';
 html+='<div class="notice">'+(r.grade?.reviewed?'تنقيط مراجع من الأستاذ / Teacher reviewed':'تصحيح آلي أولي قائم على معايير؛ لا ينفذ كود Python ويحتاج مراجعة الإجابات المكافئة. / Provisional rubric assessment; code is not executed.')+'</div>';
 html+='<p>موعد إظهار النقطة / Release: <b>'+esc(time(r.releaseAt))+'</b></p>';
 r.questions.forEach((q,i)=>{const item=r.grade?.items?.[i];html+='<section class="review-question"><h3>Q'+(i+1)+' · '+esc(q.title)+'</h3><p>'+esc(q.prompt)+'</p>'+(q.code?'<pre class="codebox">'+esc(q.code)+'</pre>':'')+'<h4>إجابة الطالب / Student answer</h4><pre class="codebox">'+esc(r.answers[i]||'—')+'</pre><label>النقطة / Points <input class="gradeInput" data-index="'+i+'" type="number" min="0" max="'+q.p+'" step="0.01" value="'+(item?.score??0)+'"> / '+q.p+'</label>'+(item?.criteria?'<ul>'+item.criteria.map(c=>'<li>'+esc(c.label)+': '+Number(c.earned).toFixed(2)+' / '+Number(c.max).toFixed(2)+'</li>').join('')+'</ul>':'')+'</section>';});
 html+='<label>سبب المراجعة / Revision reason <textarea id="gradeReason" maxlength="1000"></textarea></label><div class="actions"><button id="saveGrade">حفظ التنقيط / Save marks</button><button id="grantReview">'+(r.reviewAllowed?'إيقاف المعاينة / Revoke review':'السماح بالمعاينة / Allow review')+'</button><button id="printDetail">طباعة / PDF</button></div><p id="detailNotice"></p>';
 html+='<details><summary>سجل المحاولات والتعديلات / Audit history</summary>'+r.history.map(h=>'<article><b>'+esc(h.action)+'</b> — '+esc(time(h.at))+(h.snapshot?.reason?'<p>'+esc(h.snapshot.reason)+'</p>':'')+(h.action==='final_retry_authorized'?'<details><summary>المحاولة السابقة / Previous attempt</summary><pre>'+esc(JSON.stringify({answers:h.snapshot.answers,grade:h.snapshot.grade,finished_at:h.snapshot.finished_at},null,2))+'</pre></details>':'')+'</article>').join('')+'</details>';
 box.innerHTML=html;$('closeDetail').onclick=()=>{box.hidden=true;};$('printDetail').onclick=()=>window.print();
 if(r.canPublish){
  actionButton(box,r.published?'نُشرت النقطة':'الموافقة على نشر نقطة هذا الطالب',async()=>{
   await api.request('publish_score',eventId,{admissionId:id},jwt);await openDetail(id);
  });
  box.lastChild.disabled=r.published||Date.parse(r.serverNow)<Date.parse(r.releaseAt);
 }
 $('grantReview').disabled=!r.reviewAllowed&&Date.parse(r.serverNow)<Date.parse(r.releaseAt);
 if($('grantReview').disabled)$('detailNotice').textContent='لا يمكن فتح المعاينة قبل موعد الساعتين. / Review is locked until release.';
 $('saveGrade').onclick=async()=>{try{const scores=[...box.querySelectorAll('.gradeInput')].map(x=>Number(x.value));await api.setGrade($('event').value,id,scores,$('gradeReason').value,jwt);await openDetail(id);await refresh();}catch(e){$('detailNotice').textContent='تحقق من النقاط وحدودها وسبب التعديل. / Check marks and reason. '+e.message;}};
 $('grantReview').onclick=async()=>{try{await api.setReview($('event').value,id,!r.reviewAllowed,jwt);await openDetail(id);}catch(e){$('detailNotice').textContent=e.message;}};
 box.scrollIntoView({behavior:'smooth'});
}
$('signIn').onclick=async()=>{
 if($('signIn').disabled)return;
 $('signIn').disabled=true;
 $('signIn').setAttribute('aria-busy','true');
 notice('جارٍ تسجيل الدخول… / Signing in…');
 try{const r=await fetch(window.PME_SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json',apikey:window.PME_PUBLIC_KEY},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});const body=await r.json();if(!r.ok)throw Error(body.msg||body.error_description||'Sign-in failed');jwt=body.access_token;$('password').value='';await loadStaffEvents();$('login').hidden=true;$('dashboard').hidden=false;updateSchedule();await refresh();clearInterval(timer);timer=setInterval(()=>{if(!document.hidden)refresh();},5000);
 }catch(e){notice('تعذر الدخول / Sign-in failed: '+e.message);}finally{$('signIn').disabled=false;$('signIn').removeAttribute('aria-busy');}
};
async function loadStaffEvents(){
 const data=await api.staffEvents(jwt);
 events=data.events;
 const batch=$('extraBatch'),previous=batch.value;
 const available=events.filter(e=>e.assignedSeats&&e.visible&&!e.demo&&Date.parse(e.endsAt)>api.now())
   .sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt));
 batch.replaceChildren(new Option(available.length?'اختر الدفعة':'لا توجد دفعة متاحة',''),
   ...available.map(e=>new Option(e.title+' — القاعة '+e.room+' — الحضور '+time(e.checkinAt),e.id)));
 batch.value=available.some(e=>e.id===previous)?previous:'';
 batch.disabled=!available.length;
 $('extraStudent').querySelector('button').disabled=!available.length;
 $('ownerTools').hidden=!data.isOwner;
 renderStaffEvents();
}
function renderStaffEvents(){
 const list=$('event'),previous=list.value;
 const hasVisibility=events.some(event=>event.managed);
 const visible=events.filter(event=>$('showArchive').checked||!hasVisibility||event.visible||(event.liveDemo&&Date.parse(event.endsAt)>api.now()));
 list.replaceChildren(...visible.map(event=>new Option(
   event.title+' — '+event.room+(hasVisibility&&!event.visible?' — خاص بالأستاذ':''),event.id)));
 if(visible.some(event=>event.id===previous))list.value=previous;
 else if(visible.some(event=>event.managed&&event.visible))
   list.value=visible.filter(event=>event.managed&&event.visible).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt))[0].id;
}
$('showArchive').onchange=()=>{renderStaffEvents();updateSchedule();refresh();};
function showDemoLink(event){
 const box=$('demoShare');
 box.hidden=!event?.liveDemo||Date.parse(event.endsAt)<=api.now();
 if(box.hidden)return;
 const url=new URL('./',location.href);
 url.searchParams.set('demo',event.id);
 $('demoUrl').value=url.href;
 $('openDemo').href=url.href;
}
$('copyDemo').onclick=async()=>{
 try{await navigator.clipboard.writeText($('demoUrl').value);notice('تم نسخ رابط التجربة.');}
 catch{$('demoUrl').select();notice('انسخ الرابط المحدد.');}
};
$('launchDemo').onclick=async()=>{
 const button=$('launchDemo');
 if(button.disabled)return;
 button.disabled=true;
 try{
  const event=await api.launchDemo(jwt);
  await loadStaffEvents();
  $('event').value=event.id;
  updateSchedule();
  await refresh();
  notice('التجربة مفتوحة الآن. انسخ رابطها وافتحه من الهاتف الآخر.');
 }catch(error){notice('تعذّر إطلاق التجربة: '+error.message);}
 finally{button.disabled=false;}
};

$('signUp').onclick=async()=>{try{const r=await fetch(window.PME_SUPABASE_URL+'/auth/v1/signup',{method:'POST',headers:{'Content-Type':'application/json',apikey:window.PME_PUBLIC_KEY},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});if(!r.ok)throw Error();notice('أكّد بريدك ثم سجّل الدخول / Confirm your email, then sign in.');}catch{notice('تعذر إنشاء الحساب / Could not create account.');}};
$('extraStudent').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget,button=form.querySelector('button'),slot=events.find(e=>e.id===$('extraBatch').value);
 if(button.disabled)return;
 if(!slot?.assignedSeats||Date.parse(slot.endsAt)<=api.now()){$('extraStatus').textContent='اختر دفعة رسمية مخصصة للطلبة.';return;}
 const fields=Object.fromEntries(new FormData(form));fields.registration=fields.registration.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16));
 if(!confirm('إضافة '+fields.firstName+' '+fields.lastName+' إلى '+slot.title+'، القاعة '+slot.room+'؟'))return;
 button.disabled=true;
 try{await api.request('add_student',slot.id,fields,jwt);form.reset();$('extraStatus').textContent='تمت إضافة '+fields.firstName+' '+fields.lastName+' إلى '+slot.title+'، القاعة '+slot.room+'.';await refresh(true);}
 catch(err){$('extraStatus').textContent=({already_registered:'الرقم موجود في القائمة الرسمية.',already_booked:'للطالب مقعد مخصص بالفعل.',event_unavailable:'هذه الدفعة مغلقة.',invalid_identity:'تحقق من رقم التسجيل والاسم والتخصص.'})[err.message]||'تعذرت الإضافة. '+err.message;}
 finally{button.disabled=false;}
};
function parseAlgiers(value){
 if(!value)throw Error('missing_time');
 return new Date(value+':00+01:00').toISOString();
}
$('newExamForm').onsubmit=async event=>{
 event.preventDefault();
 const button=$('newOfficial');
 if(button.disabled)return;
 button.disabled=true;
 try{
  const values={
   title:$('newTitle').value.trim(),room:$('newRoom').value.trim(),
   checkinAt:parseAlgiers($('newCheckin').value),startsAt:parseAlgiers($('newStart').value),endsAt:parseAlgiers($('newEnd').value),
   supervisorEmail:$('newStaff').value,teacherEmail:$('newTeacher').value,overflow:$('newOverflow').checked,
  };
  const result=await api.createEvent(values,jwt);
  await loadStaffEvents();$('event').value=result.id;updateSchedule();await refresh();
 }catch(error){notice('تعذر نشر الموعد. تحقق من العنوان والقاعة وترتيب الأوقات. '+error.message);}
 finally{button.disabled=false;}
};
const selectedExam=()=>events.find(event=>event.id===$('event').value);
function showBookingActions(event){
 $('changeRoom').hidden=!event?.managed||event.liveDemo||Date.parse(event.startsAt)<=api.now();
 $('changeVisibility').hidden=!event?.managed||event.liveDemo;
 $('changeVisibility').textContent=event?.visible?'إخفاء الموعد عن الطلبة':'نشر الموعد للطلبة';
 $('allowOverflow').hidden=!event?.overflow||!event.waiting||Date.parse(event.endsAt)<=api.now();
 $('allowOverflow').textContent='الموافقة على قائمة الانتظار ('+(event?.waiting||0)+')';
 $('bookingCounts').textContent=event?.managed
  ?`الحجوزات المؤكدة ${event.confirmed} · قائمة الانتظار ${event.waiting} · السعة الأساسية ${event.capacity}`:'';
}
function manage(button,run){
 button.onclick=async()=>{
  const exam=selectedExam();
  if(!exam||button.disabled)return;
  button.disabled=true;
  try{await run(exam);await loadStaffEvents();updateSchedule();await refresh();}
  catch(error){notice('تعذر التنفيذ: '+error.message);}
  finally{button.disabled=false;}
 };
}
manage($('extendTime'),async event=>{
 const minutes=prompt('عدد الدقائق الإضافية لهذه الدفعة');
 if(minutes!==null)await api.request('manage_event',event.id,{operation:'extend',minutes,expectedEnd:event.endsAt},jwt);
});
manage($('reschedule'),async event=>{
 const local=new Date(Date.parse(event.startsAt)+3600000).toISOString().slice(0,16);
 const value=prompt('موعد الانطلاق بتوقيت الجزائر YYYY-MM-DDTHH:MM',local);
 if(value===null)return;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('صيغة الوقت غير صالحة');
 await api.request('manage_event',event.id,{operation:'reschedule',startsAt:value+':00+01:00'},jwt);
});
manage($('changeRoom'),async event=>{
 const room=prompt('القاعة الجديدة',event.room)?.trim();
 if(room&&room!==event.room)await api.setRoom(event.id,room,jwt);
});
manage($('changeVisibility'),event=>api.setVisibility(event.id,!event.visible,jwt));
manage($('allowOverflow'),async event=>{
 if(confirm('الموافقة على جميع الحجوزات الإضافية المعلقة لهذه الدفعة؟ يبقى تأكيد حضور كل طالب مطلوبًا.')){
  await api.allowOverflow(event.id,jwt);
 }
});
$('assignTeacher').onclick=async()=>{try{await api.assignTeacher($('event').value,$('teacherEmail').value,jwt);notice('تم تعيين مسؤول المقياس / Teacher assigned.');}catch(e){notice(e.message);}};
function updateSchedule(){clearReport();$('students').replaceChildren();const e=events.find(x=>x.id===$('event').value);$('schedule').textContent=e?'القاعة / Room: '+e.room+' | الحضور / Check-in: '+time(e.checkinAt)+' | البداية / Start: '+time(e.startsAt)+' | الإغلاق: '+time(e.endsAt):'';$('detail').hidden=true;showBookingActions(e);showDemoLink(e);}
$('event').onchange=()=>{updateSchedule();refresh(true);};
$('refresh').onclick=()=>refresh(true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
function reportNames(row){return [row.lastName||'—',row.firstName||row.name||'—'];}
function reportFields(row){
 return [...reportNames(row),row.registration||'—',row.specialty||'—',attendance(row),
  row.score==null?'—':Number(row.score).toFixed(2),remark(row)];
}
function sortedReport(){
 return [...lastRows].sort((a,b)=>reportNames(a).join(' ').localeCompare(reportNames(b).join(' '),'ar'));
}
let reportRequest=false,reportGroups=new Map(),reportBatches=[];
const reportDialog=$('reportDialog');
$('printAttendance').onclick=async()=>{
 if(reportRequest||!reportEvent||!lastRows.length)return;
 reportRequest=true;
 const selected=reportEvent,session=jwt;
 try{
  const day=value=>new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Algiers'}).format(new Date(value));
  const slots=selected.assignedSeats?events.filter(e=>e.assignedSeats&&!e.demo&&day(e.startsAt)===day(selected.startsAt)):[selected];
  const batches=await Promise.all(slots.map(async slot=>({slot,data:await api.roster(slot.id,session)})));
  if(session!==jwt||reportEvent?.id!==selected.id)return;
  reportBatches=batches;
  const fieldset=$('reportSessions');fieldset.replaceChildren();
  const legend=document.createElement('legend');legend.textContent='جلسات يوم الاختبار المشمولة بالمحضر';fieldset.append(legend);
  for(const {slot} of batches){
   const label=document.createElement('label'),check=document.createElement('input');
   check.type='checkbox';check.checked=true;check.value=slot.id;
   check.onchange=collectSpecialties;
   label.append(check,document.createTextNode(' '+slot.title+' · '+time(slot.startsAt)+' · القاعة '+slot.room));fieldset.append(label);
  }
  collectSpecialties();
  reportDialog.returnValue='';reportDialog.showModal();
 }catch{notice('تعذّر تحميل محاضر جميع الدفعات. أعد المحاولة قبل الطباعة.');}
 finally{reportRequest=false;}
};
function collectSpecialties(){
 const chosen=new Set([...$('reportSessions').querySelectorAll('input:checked')].map(box=>box.value));
  reportGroups=new Map();
  for(const {slot,data} of reportBatches){
   if(!chosen.has(slot.id))continue;
   for(const row of data.attendance??data.students){
    const specialty=row.specialty?.trim()||'تخصص غير مسجل';
    if(!reportGroups.has(specialty))reportGroups.set(specialty,[]);
    reportGroups.get(specialty).push({row,slot,now:Date.parse(data.serverNow)});
   }
  }
  $('reportSpecialty').replaceChildren(new Option('كل التخصصات — محضر مستقل لكل تخصص',''),
    ...[...reportGroups.keys()].sort().map(name=>new Option(name,name)));
 reportDialog.querySelector('button[value="print"]').disabled=!reportGroups.size;
}
reportDialog.addEventListener('close',()=>{
 if(reportDialog.returnValue!=='print'||!jwt)return;
 const sheets=[];
 for(const [specialty,entries] of reportGroups){
  if($('reportSpecialty').value&&$('reportSpecialty').value!==specialty)continue;
  const section=document.createElement('section');section.className='attendance-sheet';
  const rows=entries.slice().sort((a,b)=>reportNames(a.row).join(' ').localeCompare(reportNames(b.row).join(' '),'ar'));
  const presence=({row,slot,now})=>(row.present??Boolean(row.approvedAt))?'حاضر':now<Date.parse(slot.endsAt)?'غير مؤكّد':'غائب';
  const present=rows.filter(entry=>presence(entry)==='حاضر').length,absent=rows.filter(entry=>presence(entry)==='غائب').length;
  section.innerHTML='<header><p>جامعة قاصدي مرباح ورقلة · كلية العلوم التطبيقية · قسم الهندسة الكهربائية</p><h1>محضر الحضور والنتائج</h1><h2>'+esc(specialty)+'</h2><p>Advanced Python Programming · السنة الأولى ماستر · السنة الجامعية 2026–2027</p></header>'+
   '<p>عدد المسجلين '+rows.length+' · حاضر '+present+' · غائب '+absent+' · غير مؤكّد '+(rows.length-absent-present)+'</p>'+
   '<table><thead><tr><th>الرقم</th><th>اللقب</th><th>الاسم</th><th>رقم التسجيل</th><th>الجلسة والقاعة</th><th>الحضور</th><th>النقطة / 15</th><th>الملاحظة</th></tr></thead><tbody></tbody></table>'+
   '<footer><span>الأستاذ المسؤول وتوقيعه</span><span>توقيع الحارس</span></footer>';
  const tbody=section.querySelector('tbody');
  rows.forEach((entry,index)=>{
   const {row,slot}=entry,tr=tbody.insertRow();
   for(const value of [index+1,...reportNames(row),row.registration||'—',slot.title+' · '+time(slot.startsAt)+' · القاعة '+slot.room,presence(entry),row.score==null?'—':Number(row.score).toFixed(2),remark(row)])cell(tr,value);
  });
  sheets.push(section);
 }
 $('attendanceReport').replaceChildren(...sheets);
 if(sheets.length){document.body.classList.add('print-attendance');window.print();}
});
window.addEventListener('afterprint',()=>document.body.classList.remove('print-attendance'));
$('exportCsv').onclick=()=>{
 if(!lastRows.length)return;
 const safe=value=>{
  let field=String(value??'');
  if(/^[\s]*[=+\-@]|^[\t\r]/.test(field))field="'"+field;
  return '"'+field.replace(/"/g,'""')+'"';
 };
 const rows=[['اللقب','الاسم','رقم التسجيل','التخصص','الحضور','النقطة / 15','الملاحظات'],...sortedReport().map(reportFields)];
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='Python_Exam_Attendance.csv';link.click();URL.revokeObjectURL(url);
};
$('logout').onclick=()=>{jwt=null;rosterRequest=null;clearInterval(timer);clearReport();$('students').replaceChildren();$('detail').hidden=true;$('dashboard').hidden=true;$('login').hidden=false;notice('تم تسجيل الخروج / Signed out.');};
if(location.hash.includes('access_token'))history.replaceState(null,'',location.pathname+location.search);
notice('حضور موثّق • تصحيح مركزي • نشر مؤجل • معاينة فردية / Verified attendance • Central grading • Timed release');
})();
