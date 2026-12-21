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
 const reset=t('مسح الفلاتر','Réinitialiser','Clear filters'),allLabel=t('الكل','Tous','All')
 const loading=t('جارٍ تحميل البرنامج…','Chargement du calendrier…','Loading schedule…')
 const retry=t('إعادة المحاولة','Réessayer','Try again')
 const initial=param.has('level')&&Object.hasOwn(levels,param.get('level'))?param.get('level'):''
 let criteria={level:initial.split('-')[0],track:initial.split('-')[1]||'',day:/^\d{1,2}$/.test(param.get('day'))?param.get('day'):'',search:''}
 let visibleRows=[],fetchingInfo=null,catalog=null,meta=null,failed=false,lastRead=0,timer=0
 const root=()=>location.hash==='#schedule'?'schedule':location.hash==='#student'?'student':'home'
 const scheduled=()=>meta?.status==='published'&&!failed
 const liveBadge=()=>`<span class="signal ${scheduled()?'released':''}">${failed?t('دون اتصال','Hors ligne','Offline'):!meta?pendingLabel:scheduled()?publishedLabel:meta.status==='postponed'?t('مؤجل','Reporté','Postponed'):updatingLabel}</span>`
 function notice(){
  const copy=failed?unavailableLabel:meta?.approved?t('توزيع القاعات متاح في فضاء الطالب بعد التحقق.','Consultez votre salle dans votre espace après vérification.','View your room in the student area after verification.'):meta?waitingRooms():pendingLabel
  return `<div class="roomNews">${lineIcon('pin',20)}<span>${copy}</span>${failed?btn('refreshFeed',retry,'thin'):''}</div>`
 }
 const lead=()=>`<span class="term">${lineIcon('calendar',18)} ${monthLabel} <span>·</span> <bdi>2026 / 2027</bdi></span>`
 function home(){
  showSchedule()
  const schedule=$('.schedulePage')
  schedule.classList.add('inlineSchedule')
  schedule.querySelector('[data-notice]').remove()
  schedule.querySelector('.term').remove()
  schedule.querySelector('h1').outerHTML=`<h2>${lineIcon('calendar',26)} ${n.schedule}</h2>`
  main.insertAdjacentHTML('afterbegin',`<section class="revisionHero">
   <div class="labArt"><div class="flux"><img width="1600" height="800" fetchpriority="high" src="revision-1600.webp" srcset="revision-820.webp 820w, revision-1600.webp 1600w" sizes="(max-width:800px) 100vw, 60vw" alt=""></div></div>
   <div class="revisionTitle"><h1 lang="ar" dir="rtl" tabindex="-1">اختبارات السداسي الأول <bdi>2026/2027</bdi></h1><p dir="ltr" lang="en">First-Semester Examinations 2026/2027</p>
   <small>${t('راجع مواعيدك، وتحقّق من قاعتك، واستعدّ ليوم الاختبار.','Consultez vos dates, votre salle et le guide des examens.','Check your dates, find your room and prepare for exam day.')}</small></div>
   <div class="revisionActions">
    <a href="#schedule">${lineIcon('calendar',23)} ${viewLabel} ${lineIcon(lang?'right':'left')}</a>
    ${btn('seats',lineIcon('pin',23)+t('معرفة توزيع القاعات','Trouver ma salle','Find my exam room')+lineIcon(lang?'right':'left'))}
    ${btn('studyGuide',lineIcon('book',23)+n.guide+lineIcon(lang?'right':'left'))}
    ${btn('enterStudent',lineIcon('profile',23)+t('الدخول إلى فضاء الطالب','Accès étudiant','Enter student area')+lineIcon(lang?'right':'left'))}
   </div>
   <svg class="traces" viewBox="0 0 130 370" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.3"><path d="M0 54l66 66v42M0 85l53 53v35M0 120l40 40v30M0 30l85 85v47M0 293l54-54v-37M0 258l39-39v-24M0 328l69-69v-57M0 346h32l10-26 15 46 15-64 13 45h40"/><rect x="26" y="156" width="69" height="62" rx="12" fill="white"/><rect x="33" y="163" width="55" height="48" rx="8" fill="currentColor" opacity=".25"/></g><text x="60" y="196" fill="currentColor" text-anchor="middle" style="font:bold 26px Arial">AI</text></svg>
  </section>
  <div class="alertsLine"><div data-notice role="status">${notice()}</div><div id="countdownLine" hidden></div></div>`)
  main.insertAdjacentHTML('beforeend',`<section class="levelsBand"><h2>${t('البرنامج حسب المستوى','Par niveau','Browse by level')}</h2><div>${Object.entries(podium).map(([code,label])=>btn('grade',`<b dir="ltr">${code}</b><span>${label}</span>${lineIcon(lang?'right':'left',19)}`,'grade',code)).join('')}</div></section>`)
  depthStudio.attach($('.labArt'));count()
 }
 function count(){
  clearTimeout(timer)
  const el=$('#countdownLine')
  if(!el)return
  const target=meta?.next,seconds=Math.ceil((target-now())/1000)
  el.hidden=!scheduled()||document.hidden||!Number.isFinite(seconds)||seconds<=0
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
 function showSchedule(){
  main.innerHTML=`<section class="schedulePage">
  <div class="row spread heading"><div>${lead()}<h1 tabindex="-1">${n.schedule}</h1></div>
  <div class="row"><span data-state>${liveBadge()}</span>${btn('print',lineIcon('print',17)+t('معاينة وطباعة','Aperçu et impression','Print preview'),'primary')}<a id="allPDF" class="paperLink" hidden href="EE-Exams-January-2027.pdf" download>${lineIcon('export',17)}${t('البرنامج الكامل PDF','PDF complet','Full PDF')}</a></div></div>
  <div data-notice>${notice()}</div>
  <form id="criteria"><label>${moduleLabel}<input type="search" name="search" dir="auto" value="${esc(criteria.search)}" placeholder="${t('ابحث عن مقياس…','Rechercher…','Search modules…')}"></label>
   ${dropdown('level',levelsLabel,podium)}${dropdown('track',field,tracks)}
   <label>${t('اليوم','Jour','Day')}<select name="day">${dayOptions()}</select></label>
   ${btn('clearCriteria',reset,'light')}</form>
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
  paint();verifyDownload()
 }
 function paint(){
  if(!$('#listing'))return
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
  const e=catalog?.find(e=>e.id===id)
  if(!e)return
  for(const r of all('[data-exam]'))r.classList.toggle('selected',r.dataset.exam===id)
  modal(date(e.d),`<div class="stack">${liveBadge()}${showName(e)}<strong>${period(e)} · ${when}</strong>${esc(e.c.map(c=>c.startsWith('M2')?levels[c]:podium[c]).join(' / '))}${notice()}${btn('enterStudent',n.student,'primary')}</div>`)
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
  verifyDownload()
  count()
 }
 // A different published revision must never be served with the old PDF.
 async function verifyDownload(){
  const link=$('#allPDF'),source=catalog
  if(!link)return
  if(!scheduled()&&!meta?.review||source?.length!==42||!window.crypto?.subtle){link.hidden=true;return}
  const rows=source.map(e=>[e.id,e.d,e.a,e.b,e.m,e.c])
  const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows)))
  if(source===catalog&&link.isConnected)link.hidden=Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('')!=='f42011817f2404ea510e1b3fa9cc300d27cad31b590cccde5f1e120607dadac7'
 }
 async function fetchInfo(force=false){
  const detail=root()!=='student'
  if(fetchingInfo){await fetchingInfo;if(detail&&!catalog&&!failed&&root()!=='student')return fetchInfo();return}
  if(!force&&meta&&!failed&&Date.now()-lastRead<60000&&(!detail||catalog))return
  failed=false
  fetchingInfo=(async()=>{
   try{
    const info=await api(detail?'catalog':'public')
    if(!['published','updating','postponed'].includes(info.status))throw Error('version')
    if(meta&&(meta.rev!==info.rev||meta.status!==info.status)){catalog=null;dlg.close();actions.stop()}
    if(detail)catalog=info.exams.map(({id,d,a,b,c,m,ar})=>({id,d,a,b,c,m,ar}))
    meta=info;lastRead=Date.now()
    if(me?.preview&&me.rev!==info.rev){forget();note(t('تغيّر الجدول. أعد الدخول.','Reconnectez-vous.','The schedule changed. Sign in again.'))}
    if(!token){online=true;if(me?.preview&&$('#sync'))$('#sync').textContent=stamp()}
   }catch{failed=true;catalog=null;meta=null;if(!token){online=false;if(me?.preview&&$('#sync'))$('#sync').textContent=stamp()}}
   finally{fetchingInfo=null;refresh()}
  })()
  return fetchingInfo
 }
 actions.refreshFeed=()=>{failed=false;catalog=null;meta=null;refresh();return fetchInfo(true)}
 return {notice,approved:()=>meta?.approved===true&&!failed,root,home,showSchedule,fetchInfo,count,forPaper:()=>({rows:failed?[]:visibleRows,plans:!!meta?.approved,status:scheduled()?publishedLabel:updatingLabel})}
})()
