(function(root){
'use strict';
const $=id=>document.getElementById(id);
const api=new AdmissionClient(root.PME_ADMISSION_ENDPOINT);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options={calculator:'آلة حاسبة / Calculator',linear:'معادلة خطية / Linear equation',
  quadratic:'معادلة تربيعية / Quadratic equation',measurements:'قياسات مخبرية / Measurements',
  power:'الاستطاعة الكهربائية / Active power',ohm:'قانون أوم والطاقة / Ohm and energy'};
const states={pending:'ينتظر / Pending',approved:'مقبول / Approved',active:'يجتاز / Active',
  left:'غادر / Left',completed:'مكتمل / Completed',expired:'انتهت المدة / Expired'};
const terminal=new Set(['left','completed','expired']);
const ts=value=>value?new Date(value).toLocaleString('en-GB',{timeZone:'Africa/Algiers'}):'—';
const notice=message=>{$('notice').textContent=message;};
const mark=value=>Number(value).toFixed(2);
const activeEvent=()=>$('event').value;
let eventMode='scheduled',requestId,demoRequestId;
let jwt,owner=false,events=[],rows=[],permission={},timer,heartbeat,stopRealtime=()=>{};
const pageSize=12;
let page=0, rosterSignature=null;
let viewRevision=0,detailRevision=0,refreshing=false,queued=false,selected=new Set(),editId=null,currentDetail,caseAction;
for (const [id,label] of Object.entries(options)) {
  $('exercise1').append(new Option(label,id));$('exercise2').append(new Option(label,id));
}
for (const [id,label] of Object.entries(states)) $('filterState').append(new Option(label,id));

function action(parent,label,handler,options={}) {
  const button=document.createElement('button');
  button.className=options.primary?'landing-primary':'landing-secondary';
  button.textContent=label;
  button.onclick=async()=>{
    button.disabled=true;
    try {await handler();}
    catch (error) {notice('تعذر التنفيذ / Request failed ['+error.message+']');}
    finally {button.disabled=false;}
  };
  parent.append(button);
  return button;
}
function metrics() {
  const count=state=>rows.filter(row=>row.state===state).length;
  const labels=[
    ['المسجلون / Checked in',rows.length],['ينتظرون / Pending',count('pending')],
    ['مقبولون / Approved',count('approved')],['يجتازون / Active',count('active')],
    ['سلّموا / Submitted',count('completed')],['غادروا / Left',count('left')],['انتهى الوقت / Expired',count('expired')],
  ];
  const filters=['','pending','approved','active','completed','left','expired'];
  $('metrics').innerHTML=labels.map(([label,n],i)=>`<button type="button" data-filter="${filters[i]}"
    aria-pressed="${$('filterState').value===filters[i]}"><strong dir="ltr">${n}</strong><span>${label}</span></button>`).join('');
  for (const button of $('metrics').querySelectorAll('button')) button.onclick=()=>{
    const filter=button.dataset.filter;
    if ($('filterState').value!==filter) {
      $('filterState').value=filter;
      page=0;
      draw();
      metrics();
      $('metrics').querySelector(`[data-filter="${filter}"]`)?.focus({preventScroll:true});
    }
  };
}
function filterOptions(id,values,label) {
  const select=$(id),before=select.value;
  select.replaceChildren(new Option(label,''),...Array.from(new Set(values.filter(Boolean))).sort().map(x=>new Option(x,x)));
  if (Array.from(select.options).some(o=>o.value===before)) select.value=before;
}
function visibleRows() {
  const term=$('filter').value.toLocaleLowerCase().trim();
  return rows.filter(row=>(row.name+' '+row.registration).toLocaleLowerCase().includes(term)&&
    (!$('filterState').value||row.state===$('filterState').value)&&
    (!$('filterGroup').value||row.cohort?.group===$('filterGroup').value)&&
    (!$('filterSpecialty').value||row.cohort?.specialty===$('filterSpecialty').value));
}
function draw() {
  const event=activeEvent(),token=jwt;
  $('students').replaceChildren();
  const filtered=visibleRows();
  const totalPages=Math.max(1,Math.ceil(filtered.length/pageSize));
  page=Math.min(page,totalPages-1);
  $('approveMany').hidden=!filtered.some(r=>r.state==='pending')&&!selected.size;
  $('approveMany').textContent='تأكيد المحددين / Approve selected'+(selected.size?' · '+selected.size:'');
  $('rosterCount').textContent=`${filtered.length} / ${rows.length}`;
  $('emptyRoster').hidden=!!filtered.length;
  $('emptyRoster').textContent=rows.length?'لا توجد نتائج مطابقة / No matching students':'لا توجد طلبات حضور بعد / No check-ins yet';
  $('pages').hidden=totalPages<2;
  $('pageStatus').textContent=`${page+1} / ${totalPages}`;
  $('prevPage').disabled=page===0;
  $('nextPage').disabled=page+1>=totalPages;
  const columns=Array.from($('students').closest('table').querySelectorAll('th')).map(th=>th.textContent);
  for (const row of filtered.slice(page*pageSize,(page+1)*pageSize)) {
    const tr=$('students').insertRow();
    const values=[row.name,row.registration,[row.cohort?.specialty,row.cohort?.group].filter(Boolean).join(' · ')||'—',
      row.attempt,states[row.state]||row.state,row.deadline&&row.state==='active'?'':row.mayLeave?'يمكن الخروج / May leave':'—',
      ts(row.savedAt),row.score==null?(row.grading==='pending'?'جارٍ التصحيح / Grading':'—'):mark(row.score)+' / '+(row.max||15)+(row.reviewed?' ✓':'')];
    for (const [index,value] of values.entries()) {
      const cell=tr.insertCell();
      cell.dataset.label=columns[index];
      cell.textContent=value;
      if ([1,3,6,7].includes(index)) cell.dir='ltr';
    }
    tr.cells[0].className='roster-person';
    const status=document.createElement('span');
    status.className='roster-status status-'+row.state;
    status.textContent=values[4];
    tr.cells[4].replaceChildren(status);
    if (row.deadline&&row.state==='active') {
      tr.cells[5].dataset.deadline=row.deadline;
      tr.cells[5].dir='ltr';
    }
    const commands=tr.insertCell();
    commands.dataset.label=columns[8];
    commands.className='faculty-table-actions';
    if (row.state==='pending') {
      const check=document.createElement('input');
      check.type='checkbox';check.checked=selected.has(row.id);
      check.setAttribute('aria-label','تحديد '+row.name);
      check.onchange=()=>{
        if(check.checked) selected.add(row.id);else selected.delete(row.id);
        $('approveMany').textContent='تأكيد المحددين / Approve selected'+(selected.size?' · '+selected.size:'');
      };
      tr.cells[0].prepend(check);
      action(commands,'تأكيد / Approve',async()=>{
        if (confirm('هل تحقّقت من هوية وحضور '+row.name+'؟')) {await api.approve(event,row.id,token);await refresh();}
      });
    }
    if (permission.canGrade&&['pending','approved','active'].includes(row.state)) {
      action(commands,'وقت إضافي / Add time',()=>openCase(row,'time'));
    }
    if (permission.canRetry&&terminal.has(row.state)&&(permission.assessment||row.attempt<2)) {
      action(commands,'محاولة جديدة / Retry',async()=>{
        if (permission.assessment) openCase(row,'retry');
        else if (confirm('السماح بمحاولة أخيرة؟')) {await api.retry(event,row.id,token);await refresh();}
      });
    }
    if (permission.canGrade&&terminal.has(row.state)) action(commands,(row.reviewRequested?'● ':'')+'الإجابات / Review',()=>detail(row.id));
  }
  updateClocks();
}
function updateClocks() {
  for (const cell of document.querySelectorAll('[data-deadline]')) {
    const remain=Math.max(0,Math.ceil((Date.parse(cell.dataset.deadline)-api.now())/1000));
    cell.textContent=Math.floor(remain/60)+':'+String(remain%60).padStart(2,'0');
  }
}
function analytics() {
  const box=$('stats');
  $('analytics').hidden=$('analyticsLink').hidden=!permission.canGrade;
  if (!permission.canGrade) {box.replaceChildren();return;}
  const graded=rows.filter(row=>row.score!=null);
  if (!graded.length) {box.textContent='لا توجد علامات بعد / No marks yet';return;}
  const ratios=graded.map(row=>Number(row.score)/(row.max||15));
  const avg=ratios.reduce((a,b)=>a+b,0)/ratios.length;
  const percent=n=>Math.round(n*100)+'%';
  const finished=rows.filter(row=>terminal.has(row.state)&&row.startedAt&&row.finishedAt);
  const durations=finished.map(row=>(Date.parse(row.finishedAt)-Date.parse(row.startedAt))/60000);
  const averageDuration=durations.length?(durations.reduce((a,b)=>a+b,0)/durations.length).toFixed(1)+' min':'—';
  const grouped=new Map();
  for(const row of graded) {
    for(const label of [row.cohort?.specialty,row.cohort?.group&&[row.cohort?.specialty,row.cohort.group].filter(Boolean).join(' · ')].filter(Boolean)) {
      const group=grouped.get(label)||[];
      group.push(row.score/(row.max||15));grouped.set(label,group);
    }
  }
  const bins=[0,0,0,0,0];
  ratios.forEach(r=>bins[Math.min(4,Math.floor(r*5))]++);
  box.innerHTML=`<div class="faculty-metrics">${[
    ['متوسط / Mean',percent(avg)],['أعلى / High',percent(Math.max(...ratios))],['أدنى / Low',percent(Math.min(...ratios))],
    ['النجاح / Pass',percent(ratios.filter(r=>r>=.5).length/ratios.length)],
    ['الإكمال / Completion',percent(rows.filter(r=>r.state==='completed').length/rows.length)],['متوسط الزمن / Mean time',averageDuration],
  ].map(([label,n])=>`<div><strong>${n}</strong><span>${label}</span></div>`).join('')}</div>
    <div class="faculty-distribution" aria-label="توزيع الدرجات / Score distribution">
      ${bins.map((n,i)=>`<label><span>${i*20}–${(i+1)*20}%</span><meter min="0" max="${ratios.length}" value="${n}"></meter><b>${n}</b></label>`).join('')}
    </div>${Array.from(grouped,([name,group])=>`<p>${escape(name)} · ${percent(group.reduce((a,b)=>a+b,0)/group.length)}</p>`).join('')}`;
}
async function refresh() {
  const event=activeEvent(),token=jwt,revision=viewRevision;
  if (!token||!event) return;
  if (refreshing) {queued=true;return;}
  refreshing=true;
  try {
    const data=await api.roster(event,token);
    if (revision!==viewRevision) return;
    const signature=JSON.stringify([data.students,data.canGrade,data.canRetry,data.assessment]);
    if (signature===rosterSignature) {
      notice('آخر تزامن / Last sync · '+ts(data.serverNow));
      return;
    }
    rosterSignature=signature;
    rows=data.students;permission=data;
    const ready=new Set(rows.filter(r=>r.state==='pending').map(r=>r.id));
    selected=new Set(Array.from(selected).filter(id=>ready.has(id)));
    filterOptions('filterGroup',rows.map(row=>row.cohort?.group),'كل الأفواج / All groups');
    filterOptions('filterSpecialty',rows.map(row=>row.cohort?.specialty),'كل التخصصات / All specialties');
    $('printAll').hidden=!data.canGrade;
    $('editEvent').hidden=!data.canGrade||!data.assessment;
    metrics();draw();analytics();
    notice('آخر تزامن / Last sync · '+ts(data.serverNow));
  } catch (error) {
    if (revision!==viewRevision) return;
    if (error.message==='unauthorized'||error.message==='forbidden') clearView();
    notice('تعذر التزامن / Sync failed ['+error.message+']');
  } finally {
    refreshing=false;
    if (queued) {queued=false;refresh();}
  }
}
function clearView() {
  viewRevision++;
  detailRevision++;
  $('gradeAnalytics').open=false;
  $('gradeStats').replaceChildren();
  $('pme-print-sheet')?.remove();
  rows=[];page=0;rosterSignature=null;selected.clear();permission={};currentDetail=null;
  $('students').replaceChildren();$('detail').replaceChildren();$('detail').hidden=true;
  $('printAll').hidden=$('editEvent').hidden=$('approveMany').hidden=true;
  metrics();analytics();
  stopRealtime();stopRealtime=()=>{};
}
async function selectEvent() {
  clearView();
  const event=events.find(item=>item.id===activeEvent());
  $('schedule').textContent=event?`${event.room} · ${ts(event.startsAt)} · ${event.duration||30} min`:'لا توجد جلسات / No sessions';
  $('demoLink').hidden=!event?.demo||event.visibility!=='published';
  if (event?.demo) $('demoLink').href='./?demo='+encodeURIComponent(event.id);
  if (event?.staffTopic) stopRealtime=root.examSubscribe?.('pme-staff:'+event.staffTopic,refresh)||(()=>{});
  await refresh();
}

async function loadEvents(preferred=activeEvent()) {
  const token=jwt;
  const data=await api.staffEvents(token);
  if (jwt!==token) return;
  events=data.events;owner=data.isOwner;
  $('ownerTools').hidden=$('settingsLink').hidden=!owner;
  $('event').replaceChildren(...events.map(event=>new Option(event.title+(event.demo?' — Demo':''),event.id)));
  if (events.some(e=>e.id===preferred)) $('event').value=preferred;
  else if (events.some(e=>!e.demo&&e.visibility==='published')) $('event').value=events.find(e=>!e.demo&&e.visibility==='published').id;
  if (owner) drawEvents();
  await selectEvent();
}
$('signInForm').onsubmit=async e=>{
  e.preventDefault();$('signIn').disabled=true;
  try {
    const response=await fetch(root.PME_SUPABASE_URL+'/auth/v1/token?grant_type=password',{
      method:'POST',headers:{'Content-Type':'application/json',apikey:root.PME_PUBLIC_KEY},
      body:JSON.stringify({email:$('email').value.trim(),password:$('password').value}),
    });
    const login=await response.json();
    if (!response.ok||!login.access_token) throw Error('unauthorized');
    jwt=login.access_token;
    $('password').value='';
    await loadEvents();
    $('login').hidden=true;$('dashboard').hidden=false;
    clearInterval(timer);clearInterval(heartbeat);
    timer=setInterval(refresh,5000);heartbeat=setInterval(updateClocks,500);
  } catch(error) {jwt=null;clearView();notice('تعذر الدخول / Sign-in failed ['+error.message+']');}
  finally {$('signIn').disabled=false;}
};
$('signUp').onclick=async()=>{
  try {
    const response=await fetch(root.PME_SUPABASE_URL+'/auth/v1/signup',{method:'POST',
      headers:{'Content-Type':'application/json',apikey:root.PME_PUBLIC_KEY},
      body:JSON.stringify({email:$('email').value.trim(),password:$('password').value}),
    });
    if (!response.ok) throw Error('signup_failed');
    $('password').value='';
    notice('أكّد بريدك ثم سجّل الدخول / Confirm your email and sign in');
  } catch {notice('تعذر إنشاء الحساب / Could not create account');}
};

const eventLabels={
  draft:'مسودة / Draft',hidden:'مخفي / Hidden',archived:'مؤرشف / Archived',
  scheduled:'مبرمج / Scheduled',open:'مفتوح / Open',ended:'منتهٍ / Ended',
};
function displayState(event) {
  if (event.visibility&&event.visibility!=='published') return event.visibility;
  if (event.enabled===false) return 'hidden';
  const phase=AdmissionClient.phase(event,api.now());
  return phase==='checkin'?'open':phase;
}
function drawEvents() {
  const search=$('eventSearch').value.trim().toLocaleLowerCase();
  const filter=$('eventFilter').value;
  const displayed=events.filter(e=>[e.title,e.room].join(' ').toLocaleLowerCase().includes(search)&&
    (!filter||(filter==='demo'?e.demo:displayState(e)===filter)));
  const table=$('managedEvents');
  table.replaceChildren();
  const headers=Array.from(table.closest('table').querySelectorAll('th'),th=>th.textContent);
  for (const event of displayed) {
    const row=table.insertRow();
    const state=displayState(event);
    const labels=[event.title+(event.demo?' · اختبار تجريبي / Demo':''),ts(event.startsAt),eventLabels[state],event.attemptCount];
    for (const [index,value] of labels.entries()) {
      const cell=row.insertCell();
      cell.textContent=value;
      cell.dataset.label=headers[index];
    }
    const tools=row.insertCell();
    tools.className='faculty-table-actions';
    action(tools,'اختيار / Select',async()=>{$('event').value=event.id;await selectEvent();});
    function manage(label,command,payload=()=>({})) {
      const button=action(tools,label,async()=>{
        const token=jwt, args=payload();
        if (!args) return;
        $('examManagementStatus').textContent='';
        try {
          await api.eventLifecycle(event.id,{command,...args},token);
          if (token===jwt) await loadEvents();
        } catch (error) {
          $('examManagementStatus').textContent='تعذر تعديل الاختبار / Update failed ['+error.message+']';
        }
      });
      button.dataset.command=command;
    }
    manage('تعديل الاسم / Rename','rename',()=>{
      const title=prompt('الاسم الجديد للاختبار / New exam title',event.title)?.trim();
      return title?{title}:null;
    });
    if (event.visibility==='archived') {
      manage('استعادة / Restore','restore');
    } else {
      if (event.visibility==='published') manage('إخفاء / Hide','hide');
      if (event.visibility!=='draft') manage('أرشفة / Archive','archive');
      if (['hidden','draft'].includes(event.visibility)&&event.enabled&&
          Date.parse(event.visibility==='draft'?event.startsAt:event.endsAt)>api.now()) {
        manage('إظهار للطلبة / Publish','publish');
      }
    }
    if ((event.demo||event.visibility==='draft')&&event.attemptCount===0) {
      manage('حذف نهائي / Delete','delete',()=>confirm('حذف الاختبار نهائيًا / Permanently delete exam?\n\n'+event.title)
        ?{confirmedTitle:event.title}:null);
    }
  }
  $('examManagementStatus').textContent=displayed.length?'':'لا توجد اختبارات مطابقة / No matching exams';
}
$('eventSearch').oninput=drawEvents;
$('eventFilter').onchange=drawEvents;
const timezone='Africa/Algiers';
const inputDate=new Intl.DateTimeFormat('sv-SE',{
  timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',
});
function formatInput(value) {
  const fields=Object.fromEntries(inputDate.formatToParts(value).map(part=>[part.type,part.value]));
  return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}`;
}
function parseInput(value) {
  const target=Date.parse(value+'Z');
  const offset=Date.parse(formatInput(target)+'Z')-target;
  return new Date(target-offset).toISOString();
}

const defaults={duration:30,checkin:15,attempts:1,releaseDelay:120,specialty:'',group:'',
  exercises:['linear','power'],marks:[8,12]};
$('newDemo').onclick=async()=>{
  if ($('newDemo').disabled) return;
  $('newDemo').disabled=true;
  demoRequestId??=crypto.randomUUID();
  try {
    const record=await api.createEvent({title:'Python Lab · Demo',room:'قاعة تجريبية',mode:'demo',
      requestId:demoRequestId,assessment:{...defaults,releaseDelay:0}},jwt);
    await loadEvents(record.id);
    demoRequestId=null;
    notice('التجربة مفتوحة الآن. استخدم رابط الطالب التجريبي. / Demo is open. Use the demo student link.');
  } catch(error) {notice('تعذر فتح التجربة / Demo failed ['+error.message+']');}
  finally {$('newDemo').disabled=false;}
};
function openEvent(event,mode='scheduled') {
  const cfg=event?.assessment||defaults;
  editId=event?.id||null;
  eventMode=mode;
  requestId=crypto.randomUUID();
  $('eventForm').reset();
  $('eventDialogTitle').textContent=editId?'تعديل إعدادات الاختبار / Edit exam'
    :mode==='now'?'فتح اختبار الآن / Open exam now':'جدولة اختبار / Schedule exam';
  $('newTitle').value=event?.title||'';
  $('newRoom').value=event?.room||'';
  $('newStart').value=formatInput(event?Date.parse(event.startsAt):api.now()+3600000);
  $('newStartField').hidden=mode==='now';
  $('newStart').disabled=mode==='now';
  $('draftField').hidden=!!editId||mode==='now';
  for (const key of ['duration','checkin','attempts','releaseDelay','specialty','group']) $(key).value=cfg[key];
  $('exercise1').value=cfg.exercises[0];$('exercise2').value=cfg.exercises[1];$('marks').value=cfg.marks[0];
  $('showSolution').checked=cfg.showSolution===true;
  $('autocomplete').checked=cfg.autocomplete===true;
  $('newStaff').disabled=$('newTeacher').disabled=!!editId;
  $('eventError').textContent='';
  $('eventDialog').showModal();
}
$('newOfficial').onclick=()=>openEvent(null);
$('openOfficial').onclick=()=>openEvent(null,'now');
$('editEvent').onclick=()=>openEvent(events.find(e=>e.id===activeEvent()));
$('cancelEvent').onclick=()=>$('eventDialog').close();
$('eventForm').onsubmit=async e=>{
  e.preventDefault();
  const button=$('publishEvent');
  if (button.disabled) return;
  button.disabled=true;
  try {
    const assessment=Object.fromEntries(['duration','checkin','attempts','releaseDelay'].map(id=>[id,Number($(id).value)]));
    const marks=Number($('marks').value);
    Object.assign(assessment,{showSolution:$('showSolution').checked,autocomplete:$('autocomplete').checked,specialty:$('specialty').value,group:$('group').value.trim(),exercises:[$('exercise1').value,$('exercise2').value],
      marks:[marks,Math.round((20-marks)*100)/100]});
    const mode=$('saveDraft').checked?'draft':eventMode;
    const payload={title:$('newTitle').value.trim(),room:$('newRoom').value.trim(),mode,requestId,
      startsAt:mode==='now'?null:parseInput($('newStart').value),
      supervisorEmail:$('newStaff').value.trim(),teacherEmail:$('newTeacher').value.trim(),assessment};
    const result=editId?await api.editEvent(editId,payload,jwt):await api.createEvent(payload,jwt);
    await loadEvents(result.id||editId);
    $('eventDialog').close();
  } catch(error) {$('eventError').textContent='تعذر حفظ الجلسة / Save failed ['+error.message+']';}
  finally {button.disabled=false;}
};
function openCase(row,type) {
  const event=activeEvent(),token=jwt;
  $('caseTitle').textContent=type==='retry'?'السماح بمحاولة جديدة / Authorize retry':'إضافة وقت / Extra time';
  $('caseForm').reset();$('caseError').textContent='';
  $('caseMinutes').max=type==='retry'?240:60;
  $('caseMinutes').value=type==='retry'?permission.duration||30:5;
  caseAction=(minutes,reason)=>type==='retry'?api.retry(event,row.id,token,{duration:minutes,reason}):
    api.addTime(event,row.id,minutes,reason,token);
  $('caseDialog').showModal();
}
$('cancelCase').onclick=()=>$('caseDialog').close();
$('caseForm').onsubmit=async e=>{
  e.preventDefault();
  e.submitter.disabled=true;
  try {await caseAction(Number($('caseMinutes').value),$('caseReason').value.trim());$('caseDialog').close();await refresh();}
  catch(error) {$('caseError').textContent='تعذر التنفيذ / Failed ['+error.message+']';}
  finally {e.submitter.disabled=false;}
};
$('approveMany').onclick=async()=>{
  if (!selected.size||!confirm('هل تحقّقت من هوية وحضور كل الطلبة المحددين؟')) return;
  try {await api.approveMany(activeEvent(),Array.from(selected),jwt);await refresh();}
  catch(error) {notice(error.message);}
};
$('assignTeacher').onclick=async()=>{
  try {await api.assignTeacher(activeEvent(),$('teacherEmail').value.trim(),jwt);notice('تم تعيين الأستاذ / Teacher assigned');}
  catch(error) {notice(error.message);}
};
async function detail(id) {
  const token=jwt,event=activeEvent(),seen=++detailRevision;
  const data=await api.details(event,id,token);
  if (seen!==detailRevision||token!==jwt||event!==activeEvent()) return;
  currentDetail=data;
  const box=$('detail');
  box.hidden=false;
  box.innerHTML=`<div class="faculty-toolbar"><h2>${escape(data.name)} · ${escape(data.registration)}</h2>
    <button id="closeDetail" class="landing-secondary">إغلاق / Close</button>
    <button id="printDetail" class="landing-primary">ورقة PDF / Print PDF</button></div>
    <p>${data.grade?.reviewed?'راجعه الأستاذ / Teacher reviewed':'تصحيح أولي / Provisional grade'} · ${ts(data.releaseAt)}</p>
    ${data.questions.map((q,i)=>`<section class="faculty-review"><h3>${i+1}. ${escape(q.title?.ar||q.title)} / ${escape(q.title?.en||'')}</h3>
      ${q.title?.en?root.PMELab.displayQuestion(q,'ar'):`<p>${escape(q.prompt)}</p>`}
      <pre dir="ltr">${escape(data.answers[i]||'')}</pre>
      <details><summary>حالات التصحيح / Test cases</summary><ul>${(data.grade?.items?.[i]?.criteria||[]).map(item=>
        `<li>${escape(item.label?.ar||item.label)} · ${item.earned}/${item.max} · ${escape(item.verdict||'')}${item.input!=null?
          `<pre dir="ltr">stdin: ${escape(item.input)}\nexpected: ${escape(item.expected)}\nactual: ${escape(item.actual)}\n${escape(item.error)}</pre>`:''}</li>`).join('')}</ul></details>
      <div class="faculty-toolbar"><label>النقطة / Mark <input class="gradeInput" type="number" min="0" max="${q.p}" step=".01"
        value="${data.grade?.items?.[i]?.score??''}"></label><span>/ ${q.p}</span></div>
      <details><summary>تشغيل الكود المسلّم / Run submitted code</summary><label>stdin <textarea class="staffInput" dir="ltr"></textarea></label>
        <button class="staffRun landing-secondary" data-index="${i}">تشغيل / Run</button><pre class="staffOutput" dir="ltr"></pre></details></section>`).join('')}
    <label>ملاحظات وسبب المراجعة / Notes and reason <textarea id="gradeReason" maxlength="1000">${escape(data.gradeNote)}</textarea></label>
    <div class="faculty-toolbar"><button id="saveGrade" class="landing-primary">حفظ التنقيط / Save marks</button>
      <button id="grantReview" class="landing-secondary">${data.reviewAllowed?'إيقاف المعاينة / Revoke':'السماح بالمعاينة / Allow review'}</button></div>
    <p id="detailNotice" role="status"></p>
    <details><summary>سجل التدقيق والمحاولات / Audit history</summary>${data.history.map(h=>`<p>${escape(h.action)} · ${ts(h.at)} · ${escape(h.snapshot?.reason||'')}</p>
      ${h.snapshot?.answers?`<details><summary>إجابات المحاولة السابقة / Previous answers</summary><pre dir="ltr">${escape(JSON.stringify(h.snapshot.answers,null,2))}</pre></details>`:''}`).join('')}</details>`;
  $('closeDetail').onclick=()=>{detailRevision++;currentDetail=null;box.replaceChildren();box.hidden=true;};
  $('printDetail').onclick=()=>root.PMEReport.print(data,true);
  $('grantReview').disabled=!data.reviewAllowed&&Date.parse(data.serverNow)<Date.parse(data.releaseAt);
  $('saveGrade').disabled=!data.questions.length;
  $('saveGrade').onclick=async()=>{
    const inputs=Array.from(box.querySelectorAll('.gradeInput'));
    const reason=$('gradeReason').value.trim();
    if (reason.length<3||inputs.some(input=>input.value===''||!input.checkValidity())) {
      $('detailNotice').textContent='أدخل النقاط وسبب المراجعة / Enter valid marks and a reason';return;
    }
    try {await api.setGrade(event,id,inputs.map(input=>Number(input.value)),reason,token);if(seen===detailRevision)await detail(id);await refresh();}
    catch(error) {if(seen===detailRevision)$('detailNotice').textContent=error.message;}
  };
  $('grantReview').onclick=async()=>{
    try {await api.setReview(event,id,!data.reviewAllowed,token);if(seen===detailRevision)await detail(id);}
    catch(error) {if(seen===detailRevision)$('detailNotice').textContent=error.message;}
  };
  for (const button of box.querySelectorAll('.staffRun')) button.onclick=async()=>{
    button.disabled=true;
    const panel=button.parentNode,out=panel.querySelector('.staffOutput');
    try {
      const value=await api.staffRun(event,id,Number(button.dataset.index),panel.querySelector('.staffInput').value,token);
      out.textContent=`Python ${value.version} · ${value.status} · ${value.elapsedMs} ms\n${value.stdout}${value.stderr}`;
    } catch(error) {out.textContent=error.message;}
    finally {button.disabled=false;}
  };
  box.scrollIntoView?.({behavior:'smooth'});
}
$('printAll').onclick=async()=>{
  const selectedRows=visibleRows().filter(row=>terminal.has(row.state));
  if (!selectedRows.length) return;
  const quote=activeEvent(),token=jwt,seen=viewRevision,reports=[];
  $('printAll').disabled=true;
  try {
    for(let i=0;i<selectedRows.length;i+=6) {
      if (seen!==viewRevision) return;
      reports.push(...await Promise.all(selectedRows.slice(i,i+6).map(row=>api.details(quote,row.id,token))));
    }
    if (seen===viewRevision) root.PMEReport.print(reports,true);
  } catch(error) {notice(error.message);}
  finally {$('printAll').disabled=false;}
};
$('exportCsv').onclick=()=>{
  if (!rows.length) return;
  const safe=value=>{
    let text=String(value??'');
    if (/^[\s]*(?:[=+@-]|[\t\r\n])/.test(text)) text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  const data=[['Name','Registration','Specialty','Group','Attempt','Status','Score','Maximum','Review'],...visibleRows().map(r=>
    [r.name,r.registration,r.cohort?.specialty,r.cohort?.group,r.attempt,r.state,r.score,r.max||15,r.reviewed])];
  const url=URL.createObjectURL(new Blob(['\ufeff'+data.map(row=>row.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download='Python_Mastery_Results.csv';anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('gradeAnalytics').ontoggle=async()=>{
  if (!$('gradeAnalytics').open||!permission.canGrade) return;
  const revision=viewRevision;
  try {
    const data=await api.analytics(activeEvent(),jwt);
    if (revision!==viewRevision) return;
    $('gradeStats').innerHTML=data.exercises.map(row=>`<p>تمرين / Exercise ${Number(row.i)} · ${Number(row.average)}% · ${Number(row.graded)}</p>`).join('')+
      data.errors.map(row=>`<p>${escape(row.verdict)} · ${Number(row.count)}</p>`).join('');
  } catch(error) {if(revision===viewRevision)$('gradeStats').textContent=error.message;}
};
function applyFilters() {page=0;draw();metrics();}
$('filter').oninput=applyFilters;
for (const id of ['filterState','filterSpecialty','filterGroup']) $(id).onchange=applyFilters;
$('prevPage').onclick=()=>{page=Math.max(0,page-1);draw();};
$('nextPage').onclick=()=>{page++;draw();};
$('event').onchange=selectEvent;
$('refresh').onclick=refresh;
$('logout').onclick=()=>{
  jwt=null;clearInterval(timer);clearInterval(heartbeat);clearView();
  $('dashboard').hidden=true;$('login').hidden=false;
  for (const id of ['eventDialog','caseDialog']) if ($(id).open) $(id).close();
  notice('تم تسجيل الخروج / Signed out');
};
if (location.hash.includes('access_token')) history.replaceState(null,'',location.pathname+location.search);
})(window);
