'use strict'
const programme=(()=>{
 const n=portalWords
 const podium={
  L2:t('السنة الثانية ليسانس','Licence 2','Second-year Licence'),
  L3:t('السنة الثالثة ليسانس','Licence 3','Third-year Licence'),
  M1:t('السنة الأولى ماستر','Master 1','First-year Master’s'),
  M2:t('السنة الثانية ماستر','Master 2','Second-year Master’s')
 }
 const tracks={I:t('إلكتروتقني صناعي','Électrotechnique industrielle','Industrial Electrotechnics'),N:t('شبكات كهربائية','Réseaux électriques','Electrical Networks'),M:t('آلات كهربائية','Machines électriques','Electrical Machines')}
 const viewLabel=t('عرض برنامج الاختبارات','Voir le calendrier','View exam schedule')
 const when=t('توقيت الجزائر','Heure d’Alger','Algiers time')
 const levelsLabel=t('المستوى','Niveau','Level'),field=t('التخصص','Spécialité','Specialisation'),moduleLabel=t('المقياس','Module','Module')
 const resetLabel=t('مسح الفلاتر','Réinitialiser','Clear filters'),allLabel=t('الكل','Tous','All')
 const loading=t('جارٍ تحميل البرنامج…','Chargement du calendrier…','Loading schedule…')
 const retry=t('إعادة المحاولة','Réessayer','Try again')
 const initial=param.has('level')&&Object.hasOwn(levels,param.get('level'))?param.get('level'):''
 let criteria={level:initial.split('-')[0],track:initial.split('-')[1]||'',day:/^\d{1,2}$/.test(param.get('day'))?param.get('day'):'',search:''}
 let visibleRows=[],fetchingInfo=null,catalog=null,meta=null,failed=false,lastRead=0,timer=0
 const root=()=>$('#trialPayload')?'student':location.hash==='#schedule'?'schedule':location.hash==='#student'?'student':'home'
 const scheduled=()=>meta?.status==='published'&&!failed
 const liveBadge=()=>`<span class="signal ${scheduled()?'released':''}">${failed?t('دون اتصال','Hors ligne','Offline'):!meta?pendingLabel:scheduled()?publishedLabel:meta.status==='postponed'?t('مؤجل','Reporté','Postponed'):updatingLabel}</span>`
 function notice(){
  const copy=failed?unavailableLabel:meta?.approved&&(!me||me.approved)?t('توزيع القاعات متاح في فضاء الطالب بعد التحقق.','Consultez votre salle dans votre espace après vérification.','View your room in the student area after verification.'):meta?waitingRooms():pendingLabel
  return `<div class="roomNews">${lineIcon('pin',20)}<span>${copy}</span>${failed?btn('refreshFeed',retry,'thin'):''}</div>`
 }
 const lead=()=>`<span class="term">${lineIcon('calendar',18)} ${monthLabel} <span>·</span> <bdi>2026 / 2027</bdi></span>`
 const phrases=[t('كل ساعة مراجعة اليوم تقرّبك من نجاح الغد.','Chaque heure de révision vous rapproche de la réussite.','Every hour of study brings success closer.'),t('كل مسألة تحلّها اليوم تبني ثقتك بالغد.','Chaque exercice renforce votre confiance.','Every problem you solve builds confidence.'),t('مهندس الغد يبدأ بخطوة اليوم.','Devenez dès aujourd’hui l’ingénieur de demain.','Your next step shapes the engineer you will become.')]
 const motto=()=>phrases[Math.floor(Date.now()/86400000)%phrases.length]
 function home(){
  main.innerHTML=`<section class="revisionHero horizon">
   <div class="labArt"><div class="flux"><img width="1600" height="900" fetchpriority="high" src="${matchMedia('(max-width: 510px)').matches?'lumen-640.webp':matchMedia('(max-width: 880px)').matches?'lumen-820.webp':'lumen-1600.webp'}" alt="">
     <svg class="lightTrail" viewBox="0 0 820 461" aria-hidden="true" preserveAspectRatio="xMaxYMin slice"><defs>
      <radialGradient id="lampGlow"><stop stop-color="#ffec94" stop-opacity=".52"/><stop offset="1" stop-color="#ffb547" stop-opacity="0"/></radialGradient></defs>
      <circle cx="208" cy="103" r="78" fill="url(#lampGlow)"/>
      <g fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round">
      <path d="M510 253q12 -11 0 -23t3 -27"/><path d="M518 253q-10 -8 1 -24t-3 -30"/></g>
     </svg>
    <svg aria-hidden="true" class="field208" viewBox="0 0 820 461" preserveAspectRatio="xMaxYMin slice">
    <path d="M214 77 Q290 33 352 97 T529 147 Q598 145 665 209"/><path d="M257 97 Q305 51 360 106 T512 170 T630 199"/>
    <circle cx="494" cy="132" r="4"/><circle cx="568" cy="111" r="3"/></svg></div></div>
   <div class="leadCopy" dir="${lang?'ltr':'rtl'}">
    <div class="word208" dir="ltr"><svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M0 13H9L14 3L20 21L25 8L30 15H45"/></svg>ELECTRA <b>2027</b></div>
    <h1 lang="ar" dir="rtl" tabindex="-1">اختبارات <span>السداسي الأول</span> <bdi>2026/2027</bdi></h1>
    <div class="headEN" lang="en" dir="ltr">First-Semester Examinations 2026/2027</div>
    <p>${motto()}</p>
    <div class="revisionActions">
     <a href="#schedule">${lineIcon('calendar',23)} ${viewLabel}</a>
     ${btn('enterStudent',lineIcon('profile',22)+t('فضاء الطالب','Mon espace','Student area'))}
     ${btn('seats',lineIcon('pin',22)+t('معرفة قاعتي','Ma salle','Find my room'))}
     ${btn('studyGuide',lineIcon('book',22)+n.guide)}
    </div>
   </div>
   <svg class="circuit" aria-hidden="true" viewBox="0 0 400 160" fill="none" stroke="currentColor"><path d="M0 12h28l36 36h42l18 18h84l50 50h136M0 25h22l40 40h38l19 19h79l53 53h116M0 82h45l22 22h90l49 49h137M0 109h40l45 45h56"/><circle cx="394" cy="116" r="4"/><circle cx="367" cy="137" r="4"/><circle cx="343" cy="153" r="4"/></svg>
  </section>
  <div class="alertsLine"><div data-notice role="status">${notice()}</div><div id="countdownLine" hidden></div></div>`
  if(me)showInline()
  else main.insertAdjacentHTML('beforeend',`<section class="prep" dir="${lang?'ltr':'rtl'}">
   <div><h2>${t('استعدّ ليوم الاختبار','Préparez votre examen','Prepare for exam day')}</h2>
   <p>${t('أدخل رقم التسجيل والاسم واللقب لعرض جدولك الشخصي وطباعته.','Saisissez votre matricule, prénom et nom pour consulter et imprimer votre calendrier.','Use your registration number, first name and surname to view and print your own schedule.')}</p></div>
   ${btn('planEntry',jewel('plan')+t('خطة المراجعة','Plan de révision','Study plan'))}
   ${btn('askEntry',jewel('voice')+t('مساعد الطالب','Assistant','Assistant'))}
   ${btn('focusEntry',jewel('timer')+t('وقت التركيز','Concentration','Focus timer'))}
   ${btn('reminderEntry',jewel('alerts')+t('التنبيهات','Rappels','Reminders'))}
  </section>`)

  depthStudio.attach($('.labArt'));count()
 }
 function count(){
  clearTimeout(timer)
  const el=$('#countdownLine')
  if(!el)return
  const target=meta?.next,seconds=Math.ceil((target-now())/1000)
  el.hidden=!me||!scheduled()||document.hidden||!Number.isFinite(seconds)||seconds<=0
  if(el.hidden)return
  if(!el.firstElementChild){
   const labels=t(['يوم','ساعة','دقيقة','ثانية'],['Jours','Heures','Min','Sec'],['Days','Hours','Min','Sec'])
   el.innerHTML=`<span>${lineIcon('clock',18)}${t('حتى الاختبار القادم','Prochain examen','Next exam in')}</span><div dir="ltr" role="timer">${labels.map(u=>'<div><b></b><small>'+u+'</small></div>').join('')}</div>`
  }
  const units=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60]
  all('b',el).forEach((el,i)=>{const v=String(units[i]).padStart(2,'0');if(el.textContent!==v)el.textContent=v})
  timer=setTimeout(count,1000)
 }
 function dayOptions(){
  const ds=[...new Set((catalog||[]).map(e=>e.d))].sort((a,b)=>a-b)
  return `<option value="">${allLabel}</option>`+options(Object.fromEntries(ds.map(d=>[d,date(d)])),criteria.day)
 }
 const dropdown=(k,label,items)=>`<label>${label}<select name="${k}"><option value="">${allLabel}</option>${options(items,criteria[k])}</select></label>`
 function showInline(){
  const hero=Array.from(main.children)
  showSchedule()
  const schedule=$('.schedulePage')
  schedule.classList.add('inlineSchedule')
  schedule.querySelector('[data-notice]').remove()
  schedule.querySelector('.term').remove()
  schedule.querySelector('h1').outerHTML=`<h2>${lineIcon('calendar',26)} ${signLabel()}</h2>`
  main.prepend(...hero)
 }
 function showSchedule(){
  if(!me)return home()
  catalog=me.mine
  main.innerHTML=`<section class="schedulePage">
  <div class="row spread heading"><div>${lead()}<h1 tabindex="-1">${n.schedule}</h1></div>
  <div class="row"><span data-state>${liveBadge()}</span>${btn('print',lineIcon('print',17)+t('طباعة أو حفظ PDF','Imprimer ou enregistrer en PDF','Print or save PDF'),'primary')}</div></div>
  <div data-notice>${notice()}</div>
  <form id="criteria"><label>${moduleLabel}<input type="search" name="search" dir="auto" value="${esc(criteria.search)}" placeholder="${t('ابحث عن مقياس…','Rechercher…','Search modules…')}"></label>
   ${dropdown('level',levelsLabel,podium)}${dropdown('track',field,tracks)}
   <label>${t('اليوم','Jour','Day')}<select name="day">${dayOptions()}</select></label>
   ${btn('clearCriteria',resetLabel,'light')}</form>
   <div class="row spread matchLine"><strong role="status" id="matches"></strong><small>${when}</small></div>
   <div id="listing"></div>
  </section>`
  const f=$('#criteria')
  $('#listing').onclick=e=>{const tr=e.target.closest('tr[data-exam]');if(tr&&!e.target.closest('button'))actions.moduleInfo(tr.dataset.exam)}
  f.onsubmit=e=>{e.preventDefault();e.stopPropagation();return false}
  f.oninput=e=>{
   const k=e.target.name
   criteria[k]=e.target.value
   if(k==='level'&&/L/.test(criteria.level))criteria.track=f.elements.track.value=''
   if(k==='track'&&criteria.track&&/L/.test(criteria.level))criteria.level=f.elements.level.value=''
   paint()
  }
  paint()
 }
 function paint(){
  if(!me||!$('#listing'))return
  const target=$('#listing'),msg=$('#matches'),print=$('.heading [data-a=print]')
  visibleRows=[]
  print.disabled=true
  if(!catalog||failed){
   msg.textContent=failed?unavailableLabel:loading
   target.replaceChildren()
   target.setAttribute('aria-busy',String(!failed))
   return
  }
  target.removeAttribute('aria-busy')
  const {level,track,day:dd,search}=criteria
  const query=fold(search)
  const rows=catalog.filter(e=>(!dd||dd==e.d)&&e.c.some(c=>(!level||c.split('-')[0]===level)&&(!track||c==='M1'||c==='M2-'+track))&&fold(e.m+' '+e.ar+' '+e.c.map(c=>levels[c]).join(' ')).includes(query))
  visibleRows=rows
  msg.textContent=t('عدد الاختبارات','Examens','Exams')+'  ·  '+rows.length
  print.disabled=!rows.length
  if(!rows.length){
   target.innerHTML=`<div class="noResults">${catalog.length?t('لا توجد نتائج مطابقة. غيّر الفلاتر أو امسحها.','Aucun résultat. Modifiez les filtres.','No matches. Change or clear the filters.'):t('لا يوجد برنامج متاح حاليًا.','Calendrier indisponible.','No schedule is available yet.')}</div>`
   return
  }
  const columns=[levelsLabel,field,moduleLabel,t('التاريخ','Date','Date'),t('التوقيت','Horaire','Time'),t('الحالة','Statut','Status')]
  target.innerHTML=`<table class="publicTable" aria-label="${n.schedule}"><thead><tr>${columns.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(e=>{
   const code=e.c[0].split('-')[0]
   const trackName=code==='M2'?e.c.map(x=>tracks[x.split('-')[1]]).join(' · '):code==='M1'?t('كل التخصصات','Toutes spécialités','All specialisations'):'—'
   return `<tr data-exam="${esc(e.id)}"><td><bdi class="levelChip">${esc(code)}</bdi> ${podium[code]}</td><td>${esc(trackName==='—'?t('الهندسة الكهربائية','Génie électrique','Electrical Engineering'):trackName)}</td><td>${btn('moduleInfo',`<bdi dir="ltr">${esc(e.m)}</bdi>`,'moduleBtn',e.id)}</td><td>${date(e.d)}</td><td>${period(e)}</td><td>${liveBadge()}</td></tr>`
  }).join('')}</tbody></table>`
 }
 actions.moduleInfo=id=>{
  const e=me&&catalog?.find(e=>e.id===id)
  if(!e)return
  for(const r of all('[data-exam]'))r.classList.toggle('selected',r.dataset.exam===id)
  modal(date(e.d),`<div class="stack">${liveBadge()}${showName(e)}<strong>${period(e)} · ${when}</strong>${esc(e.c.map(c=>c.startsWith('M2')?levels[c]:podium[c]).join(' / '))}${notice()}${btn('enterStudent',n.student,'primary')}${btn('ics',t('إضافة للتقويم','Ajouter au calendrier','Add to calendar'),'light',id)}${e.room?btn('myRoute',esc(room(e.room)),'light',id):''}</div>`)
 }
 actions.grade=level=>{criteria={level,track:'',day:'',search:''};location.hash='schedule'}
 actions.clearCriteria=()=>{
  criteria={level:'',track:'',day:'',search:''}
  for(const input of all('#criteria input,#criteria select'))input.value=''
  paint();$('#criteria input').focus()
 }
 function refresh(){
  for(const x of all('[data-state]'))x.innerHTML=liveBadge()
  for(const x of all('[data-notice]'))x.innerHTML=notice()
  if($('#criteria')){$('#criteria select[name=day]').innerHTML=dayOptions();paint()}

  count()
 }
 function reset(){
  catalog=null;visibleRows=[];criteria={level:'',track:'',day:'',search:''}
  if(meta)meta.next=null
 }
 function accept(data){
  reset()
  meta={approved:data.approved,rev:data.rev,status:'published',next:data.next}
  lastRead=Date.now();failed=false
 }
 async function fetchInfo(force=false){
  if(fetchingInfo)return fetchingInfo
  if(!force&&meta&&!failed&&Date.now()-lastRead<60000)return
  const current=me
  fetchingInfo=(async()=>{
   try{
    const info=await api('public')
    if(me!==current)return
    if(!['published','updating','postponed'].includes(info.status))throw Error('version')
    meta={rev:info.rev,status:info.status,approved:info.approved,next:me?.mine.map(e=>time(e)).find(ms=>ms>now())}
    lastRead=Date.now();failed=false
    if(me?.preview&&(me.rev!==info.rev||(me.bulletinRev||0)!==(info.bulletinRev||0))){forget();note(t('تغيّر الجدول. أعد الدخول.','Reconnectez-vous.','The schedule changed. Sign in again.'))}
    if(!token){online=true;if(me?.preview&&$('#sync'))$('#sync').textContent=stamp()}
   }catch{if(me===current){failed=true;if(!token){online=false;if(me?.preview&&$('#sync'))$('#sync').textContent=stamp()}}}
   finally{fetchingInfo=null;refresh()}
  })()
  return fetchingInfo
 }
 actions.refreshFeed=()=>fetchInfo(true)
 return {reset,accept,notice,approved:()=>meta?.approved===true&&!failed,root,home,showSchedule,fetchInfo,count,forPaper:()=>({personal:true,rows:me&&!failed?visibleRows:[],plans:!!me?.approved,status:scheduled()?publishedLabel:updatingLabel})}
})()
