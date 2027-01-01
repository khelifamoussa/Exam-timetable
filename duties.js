'use strict'
// Staff schedules share one time model, with separate read and write controls.
const duties209=(()=>{
 const desk=role==='secretariat'
 const words={
  title:desk?t('متابعة الاختبارات','Suivi des épreuves','Exam operations'):t('برنامج حراساتي','Mes surveillances','My invigilation schedule'),
  dates:t('اليوم والتاريخ','Date','Date'),period:t('التوقيت','Horaire','Time'),module:t('المقياس','Module','Module'),level:t('المستوى','Niveau','Level'),room:t('القاعة','Salle','Room'),status:t('الحالة','État','Status'),
  list:t('الجدول','Tableau','Table'),timeline:t('التسلسل الزمني','Chronologie','Timeline'),calendar:t('التقويم','Calendrier','Calendar'),
  all:t('كل الأيام','Tous les jours','All days'),search:t('ابحث بالمقياس أو القاعة أو المستوى','Module, salle ou niveau','Module, room or level'),
  next:t('القادم','À venir','Next'),live:t('جارٍ الآن','En cours','In progress'),past:t('انتهى الموعد','Passé','Past'),later:t('مبرمج','Prévu','Scheduled'),
  stage:[t('جاهزة','Prête','Ready'),t('استلام المواضيع','Sujets remis','Papers issued'),t('استلام الإجابات','Copies reçues','Scripts received'),t('مغلقة','Clôturée','Closed')],
  today:t('اليوم','Aujourd’hui','Today'),open:t('التفاصيل','Détails','Details'),allStates:t('كل الحالات','Tous les états','All statuses'),
  mine:t('مناوباتي','Mes permanences','My shifts'),papers:t('أوراق مستلمة','Copies reçues','Scripts received'),
  note:t('ملاحظات','Notes','Notes'),closed:t('قاعات مغلقة','Salles clôturées','Rooms closed'),minutes:t('المحضر','Registre','Register')
 }
 const w=words,stages209=['ready','open','received','closed']
 let viewMode='list',text='',whichDay='',statusFilter='',own=desk,rows=[],visible=[],next=null
 const tag=(k,label)=>`<span class="flag209 ${k}">${esc(label)}</span>`
 const log=x=>me.records?.['log/'+me.rev+'/'+x.e.id+'/'+x.r]?.value
 const start=x=>x.roll?.start||time(x.e),end=x=>x.roll?.end||time(x.e,'b')
 const phase=x=>end(x)<=now()?'past':start(x)<=now()?'live':x===next?'next':'later'
 const status=x=>desk?(log(x)?.stage||'ready'):phase(x)
 const title=x=>desk?w.stage[stages209.indexOf(status(x))]:w[phase(x)]
 const filterRows=()=>rows.filter(x=>(!own||x.own)&&(!whichDay||x.e.d===+whichDay)&&(!statusFilter||status(x)===statusFilter)&&fold([x.e.m,x.e.ar,...x.e.c,x.r,room(x.r)].join(' ')).includes(fold(text)))
 const mod=e=>`<strong class="eng209" dir="ltr">${esc(e.m)}</strong>`
 const when=n=>new Date(n).toLocaleTimeString('en-GB',{timeZone:'Africa/Algiers',hour:'2-digit',minute:'2-digit'})
 function clockwork(){
  const c=$('#until209')
  if(!c||!next)return
  const diff=Math.max(0,Math.ceil(((start(next)<=now()?end(next):start(next))-now())/1000))
  c.textContent=(diff>=86400?Math.floor(diff/86400)+t(' ي ',' j ',' d '):'')+[Math.floor(diff/3600)%24,Math.floor(diff/60)%60,diff%60].map(n=>String(n).padStart(2,'0')).join(':')
 }
 function renderRows(){
  if(!$('#dutyResults'))return
  visible=filterRows()
  $('#match209').textContent=visible.length+' / '+rows.length
  const keys=['dates','period','module','level','room','status',...(desk?['papers']:[])]
  function cell(x){
   const e=x.e,info=log(x),i=rows.indexOf(x)
   const data=[`<b>${day(e.d)}</b> ${e.d} ${jan}`,period(e),mod(e),`<bdi>${esc(e.c.join(' · '))}</bdi>`,esc(room(x.r)),tag(status(x),title(x)),...(desk?[`<bdi>${info?.papers??'—'} / ${x.count}</bdi>${info?.incident?' • '+w.note:''}`]:[])]
   return `<tr class="row209 ${phase(x)}">${data.map((v,j)=>`<td data-label="${keys[j]==='module'?'':w[keys[j]]}">${v}</td>`).join('')}<td>${btn('workDetail',w.open,'light',i)}${desk&&x.own?btn('log',w.minutes,'primary',e.id+'/'+x.r):''}</td></tr>`
  }
  const table209=arr=>`<table class="dutyTable"><thead><tr>${keys.map(k=>'<th>'+w[k]+'</th>').join('')}<th>${w.open}</th></tr></thead><tbody>${arr.map(cell).join('')}</tbody></table>`
  const dates=[...new Set(visible.map(x=>x.e.d))]
  const month=`<div class="days209">${[...new Set(rows.map(x=>x.e.d))].map(d=>btn('pick209',`${day(d)} <b>${d}</b> ${jan}`,+whichDay===d?'active':'light',d)).join('')}</div>`
  const flow=dates.map(d=>`<section class="rail209"><h3>${date(d)}</h3>${visible.filter(x=>x.e.d===d).map(x=>btn('workDetail',`<b>${period(x.e)}</b>${mod(x.e)}<span>${esc(room(x.r))} · ${esc(x.e.c.join(' / '))}</span>${tag(status(x),title(x))}`,'moment209',rows.indexOf(x))).join('')}</section>`).join('')
  $('#dutyResults').innerHTML=(viewMode==='calendar'?month:'')+(visible.length?(viewMode==='timeline'?flow:table209(visible)):`<p class="none209">${t('لا توجد نتائج مطابقة','Aucun résultat','No matching sessions')} ${btn('clear209',t('إلغاء الفلاتر','Effacer','Clear filters'),'light')}</p>`)
 }
 function show(){
  if(!me)return
  const allowed=me.approved||inLab
  rows=!allowed?[]:desk?(me.exams||[]).flatMap(e=>e.r.map(([r,,count])=>({e,r,count,own:!!find(e.id),roll:me.activity?.[e.id+'/'+r]}))):me.mine.map((e,i)=>({e,r:e.room,index:i,roll:me.activity?.[e.id+'/'+e.room]}))
  rows.sort((a,b)=>time(a.e)-time(b.e)||a.e.m.localeCompare(b.e.m))
  const assigned=rows.filter(x=>!desk||x.own)
  next=assigned.find(x=>end(x)>now())||null
  const done=assigned.filter(x=>end(x)<=now()).length,hours=assigned.reduce((n,x)=>n+time(x.e,'b')-time(x.e),0)/3600000
  const stats=desk?[[w.mine,new Set(assigned.map(x=>slot(x.e))).size],[w.closed,rows.filter(x=>status(x)==='closed').length],[w.papers,rows.reduce((s,x)=>s+(log(x)?.papers||0),0)],[w.note,rows.filter(x=>log(x)?.incident).length]]:
   [[t('الحراسات','Surveillances','Duties'),assigned.length],[t('المنجزة زمنيًا','Passées','Past'),done],[t('المتبقية','Restantes','Remaining'),assigned.length-done],[t('ساعات الحراسة','Heures','Hours'),+hours.toFixed(2)]]
  const stageOptions=desk?Object.fromEntries(stages209.map((s,i)=>[s,w.stage[i]])):Object.fromEntries(['next','later','live','past'].map(k=>[k,w[k]]))
  const heading=next?`<button type="button" class="spot209" data-a="workDetail" data-i="${rows.indexOf(next)}">${tag(phase(next),w[phase(next)])} ${mod(next.e)}<span>${date(next.e.d)} · ${period(next.e)} · ${esc(room(next.r))}</span><bdi id="until209" dir="ltr"></bdi></button>`:`<p class="spot209">${allowed?t('لا توجد مناوبة قادمة','Aucune permanence à venir','No upcoming duty'):t('في انتظار اعتماد التكليفات','Affectations à valider','Assignments pending approval')}</p>`
  main.innerHTML=`<div class="work209">
    <section class="banner209"><div><small dir="ltr">ELECTRA &nbsp; / &nbsp; ${desk?'EXAM OFFICE':'FACULTY'} &nbsp; · &nbsp; 2027</small><h1>${w.title}</h1>
    <p><bdi dir="ltr">${esc(me.name)}</bdi> · ${jan} 2027</p>
    <div class="bar209">${allowed?(me.mine.length?btn('pdf',t('تحميل استدعائي PDF','Télécharger ma convocation PDF','Download my notice (PDF)'),'primary'):'')+btn('workPrint',lineIcon('print')+t('طباعة','Imprimer','Print'),'light')+btn('alerts',portalWords.alerts||t('التنبيهات','Alertes','Alerts'),'light')+btn('workHelp',t('المساعد','Assistant','Assistant'),'light'):''}</div></div>${heading}</section>
    ${allowed?`<section class="stats209">${stats.map(([name,v])=>`<div><span>${name}</span><b>${v}</b></div>`).join('')}</section>
     <section class="desk209" id="schedule"><div class="tools209">
      <div class="views209">${['list','calendar','timeline'].map(v=>btn('view209',w[v],v===viewMode?'active':'light',v)).join('')}</div>
      ${desk?btn('own209',w.mine,own?'active':'light'):btn('openRoll',t('الحضور الإلكتروني','Présences','Attendance'),'primary')}
      <span id="match209" aria-live="polite"></span></div>
      <div class="filters209"><input type="search" id="lookup209" placeholder="${w.search}" aria-label="${w.search}" value="${esc(text)}">
      <select id="date209" aria-label="${w.dates}">${options({'':w.all,...Object.fromEntries(rows.map(x=>[x.e.d,date(x.e.d)]))},whichDay)}</select>
      <select id="state209" aria-label="${w.status}">${options({'':w.allStates,...stageOptions},statusFilter)}</select></div>
      <div id="dutyResults"></div></section>
      ${desk?'':'<section id="registers" hidden class="panel noprint"></section>'}`:''}
    <small id="sync">${stamp()}</small></div>`
  if(!allowed)return
  $('#lookup209').oninput=e=>{text=e.target.value;renderRows()}
  $('#date209').onchange=e=>{whichDay=e.target.value;renderRows()}
  $('#state209').onchange=e=>{statusFilter=e.target.value;renderRows()}
  renderRows();clockwork()
  if(!desk&&typeof registers!=='undefined'){registers.mount();if(location.hash==='#attendance')actions.openRoll()}
 }
 actions.openRoll=()=>{const box=$('#registers');if(box){box.hidden=false;box.scrollIntoView({block:'start'})}}
 actions.roll209=async i=>{
  const x=rows[+i];dlg.close();actions.openRoll()
  await actions.chooseRoll(x.index)
  $('#registers')?.scrollIntoView({block:'start'})
 }
 actions.view209=v=>{viewMode=v;for(let b of all('[data-a=view209]')){b.className=b.dataset.i===v?'active':'light';b.setAttribute('aria-pressed',b.dataset.i===v)}renderRows()}
 actions.pick209=d=>{whichDay=whichDay===d?'':d;$('#date209').value=whichDay;renderRows()}
 actions.clear209=()=>{text=whichDay=statusFilter='';own=false;show()}
 actions.own209=()=>{own=!own;show()}
 actions.workDetail=i=>{
  const x=rows[+i],e=x.e,rec=log(x)
  modal(date(e.d),`<div class="big209">${tag(status(x),title(x))}${mod(e)} <p>${period(e)} · ${esc(e.c.join(' / '))} · ${esc(room(x.r))}</p>
   ${x.roll?`<p>${t('التوقيت الفعلي','Horaire réel','Actual time')} <bdi>${when(start(x))} – ${when(end(x))}</bdi> · ${esc((x.roll.staff||[]).join('، '))}</p>`:''}
   ${desk?`<p>${w.papers} <bdi>${rec?.papers??'—'} / ${x.count}</bdi></p><p>${esc(rec?.incident||'')}</p>${x.own?btn('log',w.minutes,'primary',e.id+'/'+x.r):''}`:`<div class="bar209">${btn('roll209',t('فتح سجل الحضور','Présences','Attendance'),'primary',i)}${btn('detail',t('الخريطة وطلب التعذّر','Plan et empêchement','Map and absence request'),'light',e.id)}${btn('ics',t('إضافة للتقويم','Agenda','Calendar'),'light',e.id)}</div>`}</div>`)
 }
 actions.workHelp=()=>modal(t('مساعد المناوبة','Assistant de permanence','Duty assistant'),`<div class="stack">${['next','today','all'].map(k=>btn('answer209',w[k],'light',k)).join('')}<div id="dutyAnswer" aria-live="polite"></div></div>`)
 actions.answer209=k=>{$('#dutyAnswer').innerHTML=(k==='next'?[next].filter(Boolean):rows.filter(x=>x.own!==false&&(k==='all'||dayNow()===x.e.d))).map(x=>`<p>${mod(x.e)} ${date(x.e.d)} · ${period(x.e)} · ${esc(room(x.r))}</p>`).join('')||t('لا توجد حراسة مطابقة','Aucune permanence','No matching duty')}
 actions.workPrint=()=>{
  if(!visible.length)return note(t('لا توجد نتائج للطباعة','Aucun résultat','Nothing to print'))
  const html=visible.map(x=>`<tr><td>${date(x.e.d)}</td><td>${period(x.e)}</td><td dir="ltr">${esc(x.e.m)}</td><td>${esc(x.e.c.join(' / '))}</td><td>${esc(room(x.r))}</td><td>${desk?esc(title(x))+' · '+(log(x)?.papers??'—'):esc(title(x))}</td></tr>`).join('')
  const paper=document.createElement('section')
  paper.id='dutyPaper';paper.innerHTML=`<h2>${portalWords.uni}</h2><p>${portalWords.school||'كلية العلوم التطبيقية'} · ${portalWords.department||'قسم الهندسة الكهربائية'}</p><h1>${w.title} · 2026 / 2027</h1><p>${esc(me.name)} · ${new Date(now()).toLocaleString('en-GB',{timeZone:'Africa/Algiers'})}</p><table><thead><tr>${[w.dates,w.period,w.module,w.level,w.room,w.status+(desk?' / '+w.papers:'')].map(s=>'<th>'+s+'</th>').join('')}</tr></thead><tbody>${html}</tbody></table><p>${t('إمضاء المعني','Signature','Signature')} __________________ &nbsp; ${t('ختم القسم','Visa','Department stamp')} __________________</p>`
  document.body.append(paper);document.body.classList.add('workPrinting')
  addEventListener('afterprint',()=>{paper.remove();document.body.classList.remove('workPrinting')},{once:true})
  window.print()
 }
 setInterval(()=>{if(!document.hidden&&$('#until209')){if(end(next)<=now()&&!dlg.open&&!$('#registers:not([hidden])'))show();else clockwork()}},1000)
 addEventListener('dutyRecord',({detail})=>{
  const x=rows.find(x=>x.e.id===detail.id)
  if(x){x.roll=detail;renderRows();clockwork()}
 })
 return {show}
})()

