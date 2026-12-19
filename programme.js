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
  main.innerHTML=`<section class="welcome">
   <div class="introCopy"><div class="row">${lead()}<span data-state>${liveBadge()}</span></div>
   <h1 dir="ltr" tabindex="-1">First-Semester <span>Examination <em>Schedule</em></span></h1>
   <p>${t('تابع مواعيد اختبارات قسم الهندسة الكهربائية، وابحث عن مقاييسك أو افتح جدولك الشخصي.','Consultez les examens du département de génie électrique et retrouvez votre planning personnel.','Find your modules and check your personal exam times at the Department of Electrical Engineering.')}</p>
   <div class="welcomeButtons"><a class="primary" href="#schedule">${lineIcon('calendar')}${viewLabel}${lineIcon(lang?'right':'left',17)}</a>${btn('enterStudent',lineIcon('profile')+n.student,'glassButton')}</div>
   <div data-notice>${notice()}</div><div id="countdownLine" hidden></div></div>
   <div class="labArt"><div class="flux" aria-hidden="true">
    <div class="lattice"></div><div class="corona"></div>
    <div class="trackRing farRing"></div>
    <img width="1280" height="960" fetchpriority="high" src="study-1280.webp" srcset="study-640.webp 640w, study-1280.webp 1280w" sizes="(max-width:800px) 84vw, 48vw" alt="">
    <div class="trackRing nearRing"></div><i></i><i></i><i></i>
   </div></div>
  </section>
  <section class="levelsBand"><h2>${t('البرنامج حسب المستوى','Par niveau','Browse by level')}</h2>
   <div>${Object.entries(podium).map(([code,label])=>btn('grade',`<b dir="ltr">${code}</b><span>${label}</span>${lineIcon(lang?'right':'left',19)}`,'grade',code)).join('')}</div>
  </section>`
  depthStudio.attach($('.labArt'))
  count()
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
  const rows=catalog.filter(e=>(!dd||dd==e.d)&&e.c.some(c=>(!level||c.split('-')[0]===level)&&(!track||c==='M1'||c==='M2-'+track))&&fold(e.m+' '+e.ar).includes(query))
  visibleRows=rows
  msg.textContent=t('عدد الاختبارات','Examens','Exams')+'  ·  '+rows.length
  print.disabled=!rows.length
  if(!rows.length){
   target.innerHTML=`<div class="noResults">${catalog.length?t('لا توجد نتائج مطابقة. غيّر الفلاتر أو امسحها.','Aucun résultat. Modifiez les filtres.','No matches. Change or clear the filters.'):t('لا يوجد برنامج متاح حاليًا.','Calendrier indisponible.','No schedule is available yet.')}</div>`
   return
  }
  const columns=[t('التاريخ','Date','Date'),t('التوقيت','Horaire','Time'),moduleLabel,levelsLabel,field]
  target.innerHTML=`<table class="publicTable" aria-label="${n.schedule}"><thead><tr>${columns.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(e=>{
   const code=e.c[0].split('-')[0]
   const trackName=code==='M2'?e.c.map(x=>tracks[x.split('-')[1]]).join(' · '):code==='M1'?t('كل التخصصات','Toutes spécialités','All specialisations'):'—'
   return `<tr><td>${date(e.d)}</td><td>${period(e)}</td><td>${btn('moduleInfo',`<bdi dir="ltr">${esc(e.m)}</bdi>`,'moduleBtn',e.id)}</td><td><bdi class="levelChip">${esc(code)}</bdi></td><td>${esc(trackName)}</td></tr>`
  }).join('')}</tbody></table>`
 }
 actions.moduleInfo=id=>{
  const e=catalog?.find(e=>e.id===id)
  if(!e)return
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
  if(!scheduled()||source?.length!==42||!window.crypto?.subtle){link.hidden=true;return}
  const rows=source.map(e=>[e.id,e.d,e.a,e.b,e.m,e.c])
  const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows)))
  if(source===catalog&&link.isConnected)link.hidden=Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('')!=='7170d0f9c329e3cdee33dff0a09be0526c77f85902aaac055dbaea683cac47d3'
 }
 async function fetchInfo(force=false){
  const detail=root()==='schedule'
  if(fetchingInfo){await fetchingInfo;if(detail&&!catalog&&!failed&&root()==='schedule')return fetchInfo();return}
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
 return {root,home,showSchedule,fetchInfo,count,forPaper:()=>({rows:failed?[]:visibleRows,plans:!!meta?.approved,status:scheduled()?publishedLabel:updatingLabel})}
})()
