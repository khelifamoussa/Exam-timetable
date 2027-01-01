'use strict'
const roomHint=()=>me?.approved?t('راجع القاعة المخصصة لكل مقياس.','Vérifiez votre salle.','Check your room for each exam.'):waitingRooms()
const roomGuide=()=>actions.seats()
const signLabel=()=>t('عرض قاعات اختباراتي','Afficher mon planning','View my schedule')
let attempt=0
function identify(){
 originIcon='profile'
 const message=t('أدخل الاسم واللقب كما في قائمة القسم، ورقم التسجيل كاملًا.','Saisissez le nom complet et le matricule figurant sur la liste.','Enter your full name as listed by the department and your complete registration number.')
 modal(portalWords.student,`<form id="identify" autocomplete="off">
  <p>${message}</p><div class="entryProgress" aria-hidden="true"><i></i><i></i><i></i></div>
  ${input('reg',t('رقم التسجيل','Matricule','Registration number'),'','required maxlength="25" inputmode="numeric" dir="ltr" autocomplete="off"')}
  <div class="identityFields">${input('name',t('الاسم','Prénom','First name'),'','required maxlength="100" dir="auto" autocomplete="off"')}
  ${input('surname',t('اللقب','Nom','Last name'),'','required maxlength="100" dir="auto" autocomplete="off"')}</div>
  <div class="row" hidden>${btn('dictate',lineIcon('mic',17)+t('إملاء صوتي','Dicter','Dictate'),'thin')}${btn('halt',lineIcon('stop',16)+t('إيقاف','Arrêter','Stop'),'thin')}<span id="mic"></span></div>
  <div role="alert" id="feedback"></div>
  <button class="primary enter">${signLabel()}${lineIcon(lang?'right':'left')}</button>
 </form>`)
 const form=$('#identify')
 const visual=document.createElement('div')
 visual.className='academy';visual.setAttribute('aria-hidden','true')
 visual.innerHTML='<img src="lumen-820.webp" alt=""><div class="beam"></div>'
 $('.glassSheet').append(visual)
 form.oninput=()=>{
  const first=!!form.elements.name.value.trim()&&!!form.elements.surname.value.trim()
  const second=/^[0-9]{4,25}$/.test(digits(form.elements.reg.value).replace(/\s/g,''))
  all('.entryProgress i',form).forEach((x,i)=>x.classList.toggle('ok',[second,!!form.elements.name.value.trim(),!!form.elements.surname.value.trim()][i]))
  visual.classList.toggle('prepared',first&&second)
  $('#feedback').textContent=''
 }
 if(matchMedia('(pointer:fine)').matches)$('#identify input').focus({preventScroll:true})
}
actions.enterStudent=()=>{
 if(me||token){
  if(dlg.open)dlg.close()
  if(programme.root()!=='student')location.hash='student'
  else if(!me)sync(true)
  else window.scrollTo(0,0)
 }else identify()
}
forms.identify=async(f,form)=>{
 if(form.getAttribute('aria-busy')==='true')return
 const reg=digits(f.reg).replace(/\s/g,''),name=(f.name.trim()+' '+f.surname.trim()).trim(),feedback=$('#feedback'),submit=$('.enter',form)
 if(!/^\d{4,25}$/.test(reg)||!f.name.trim()||!f.surname.trim()||name.length>160){feedback.textContent=t('أدخل الاسم الكامل ورقم التسجيل بالأرقام.','Vérifiez vos informations.','Enter a full name and a numeric registration number.');return}
 const id=++attempt
 form.setAttribute('aria-busy','true');feedback.textContent='';submit.textContent=pendingLabel
 try{
  const data=await api('lookup',{name:f.name.trim(),surname:f.surname.trim(),reg})
  if(!form.isConnected||!dlg.open||id!==attempt||token)return
  if(data.status!=='ok'||data.reg!==reg||!data.name||!Object.hasOwn(levels,data.c)){
   feedback.textContent=t('تعذّر التحقق. راجع تهجئة الاسم واللقب ورقم التسجيل، ثم أعد المحاولة.','Vérifiez le nom complet et le matricule.','Could not verify those details. Check your full name and registration number.')
   return
  }
  filter='';selected=0;view='list';q='';online=true
  me={schedulePublished:data.schedulePublished===true,approved:data.approved===true,rev:data.rev,group:data.group,notices:data.notices||[],changes:data.changes||[],bulletinRev:data.bulletinRev,updated:data.updated,preview:true,directions:data.approved===true?data.directions||{}:{},name:data.name,reg:data.reg,c:data.c,track:data.track,mine:data.mine.map(({id,m,ar,a,b,d,c,room})=>({id,m,ar,a,b,d,c,...(data.approved===true&&room?{room}:{})}))}
  programme.accept(data);form.reset();dlg.close();history.replaceState(null,'','#student');draw()
  scrollTo(0,0);$('main h1')?.focus({preventScroll:true})
  companion.welcome();note(t('مرحبًا بك، ','Bienvenue, ','Welcome, ')+me.name+t('، نتمنى لك التوفيق والنجاح.',' · Bonne réussite !',' · Best of luck!'))
 }catch(e){feedback.textContent=e.status===429?t('محاولات متكررة. أعد المحاولة بعد دقيقة.','Réessayez dans une minute.','Try again in a minute.'):unavailableLabel}
 finally{form.removeAttribute('aria-busy');submit.textContent=signLabel()}
}
function checkRevision(){return programme.fetchInfo()}
function openProgramme(){
 if(dlg.open)dlg.close()
 draw();scrollTo(0,0)
 $('main h1')?.focus({preventScroll:true})
 programme.fetchInfo()
}
addEventListener('hashchange',openProgramme)
function studentShell(){
 networkView.stop()
 const target=programme.root()
 const personal=target==='student'&&!!me
 document.body.classList.toggle('inside',personal)
 document.body.classList.toggle('browsing',target==='schedule')
 shell(!!me)
 if(personal)return true
 if(target==='schedule'||target==='student'&&!me&&!token)programme.showSchedule()
 else if(target==='student'&&token)main.innerHTML=`<div class="noResults" role="status">${online?pendingLabel:t('مزامنة الحساب','Synchronisation','Syncing account')} ${btn('retry',t('إعادة المحاولة','Réessayer','Retry'),'light')}</div>`
 else programme.home()
 return false
}
function identityInfo(){
 return `<div class="myRecord">${[[t('الاسم واللقب','Nom complet','Full name'),me.name],[t('رقم التسجيل','Matricule','Registration number'),me.reg],[t('المستوى','Niveau','Level'),me.c.split('-')[0]],[t('التخصص','Spécialité','Specialisation'),me.track||levels[me.c]]].map(([l,v])=>`<div><small>${l}</small><bdi>${esc(v)}</bdi></div>`).join('')}</div>`
}
function orbitCard(e){
 return `<article class="exam"><div class="row spread"><strong>${date(e.d)}</strong><b class="tag">${period(e)}</b></div>${showName(e)}
 ${e.room?`${btn('myRoute',lineIcon('pin')+esc(room(e.room))+' · '+t('توجيه','Plan','Directions'),'ownRoom light',e.id)}`:''}
 <div class="row noprint">${btn('detail',t('التفاصيل','Détails','Details'),'light',e.id)}${btn('speak',lineIcon('speaker',17)+t('استماع','Écouter','Listen'),'thin',e.id)}${btn('stop',lineIcon('stop',15)+t('إيقاف','Arrêter','Stop'),'thin')}</div></article>`
}
// Personal results use only the identity-verified response, never the public catalogue.
function verifiedChanges(){
 const byId=new Map(me.mine.map(e=>[e.id,e]))
 return (Array.isArray(me.changes)?me.changes:[]).flatMap(change=>{
  if(!change||!change.before||!byId.has(change.id))return []
  const e=byId.get(change.id),b=change.before
  if(!Number.isInteger(+b.d)||+b.d<1||+b.d>31||!/^\d{2}:\d{2}$/.test(b.a)||!/^\d{2}:\d{2}$/.test(b.b)||slot(e)===slot(b))return []
  return [{e,b}]
 })
}
function changedExams(){
 const changes=verifiedChanges()
 if(!changes.length)return ''
 return `<section class="personalChanges" role="status" aria-label="${t('تعديل مواعيد اختباراتك','Modifications de vos examens','Your exam changes')}">
 <div class="changeHeading"><span class="changeSignal" aria-hidden="true">${lineIcon('calendar',23)}</span><div><h2>${t('تنبيه مهم: تغيير موعد الامتحان','Important : horaire modifié','Important: exam time changed')}</h2><p>${t('اعتمد الموعد الجديد بدل الموعد السابق.','Respectez le nouvel horaire.','Use the new time instead of the original time.')}</p></div></div>
 ${changes.map(({e,b})=>`<article class="changeExam"><strong><bdi>${esc(e.m)}</bdi></strong><div class="changeCompare"><div class="oldAppointment"><small>${t('الموعد السابق','Ancien horaire','Previous time')}</small><del>${date(+b.d)} · ${period(b)}</del></div><span class="changeArrow" aria-hidden="true">${lang?'→':'←'}</span><div class="newAppointment"><small>${t('الموعد الجديد المعتمد','Nouvel horaire','New official time')}</small><b>${date(+e.d)} · ${period(e)}</b></div></div></article>`).join('')}
 </section>`
}
function personalRooms(){
 const rows=[...me.mine].sort((a,b)=>time(a)-time(b)||a.id.localeCompare(b.id))
 const count=me.approved?rows.filter(e=>e.room).length:0
 const changed=new Set(verifiedChanges().map(x=>x.e.id))
 const label=t('توزيع قاعات اختباراتي','Mes salles d’examen','My exam rooms')
 return `<section class="personalRooms" id="room-board" tabindex="-1" aria-label="${label}">
 <div class="roomBoardHead"><div><h2>${label}</h2><p>${me.approved?t('هذه القاعات تخصك وحدك.','Ces salles vous sont attribuées personnellement.','These are your personal room assignments.'):waitingRooms()}</p></div><div class="roomBoardMetric"><b>${count}/${rows.length}</b><span>${t('قاعات مُسندة','Salles affectées','Assigned exams')}</span></div></div>
 <div class="personalRoomGrid">${rows.map(e=>`<article class="personalRoomCard${changed.has(e.id)?' revised':''}"><div class="personalExamTime"><b>${date(e.d)}</b><span>${period(e)}</span></div><h3><bdi>${esc(e.m)}</bdi></h3>${e.ar?'<p dir="rtl">'+esc(e.ar)+'</p>':''}
 ${changed.has(e.id)?'<span class="changedTag">'+t('موعد معدّل','Horaire modifié','Changed time')+'</span>':''}
 <div class="personalRoomNumber${me.approved&&e.room?'':' pending'}">${lineIcon('pin',25)}<div><small>${t('مكان الاختبار','Lieu de l’examen','Exam room')}</small><strong><bdi>${esc(me.approved&&e.room?room(e.room):t('لم تُنشر بعد','Non publiée','Not published'))}</bdi></strong></div></div>
 <div class="row noprint">${me.approved&&e.room?btn('myRoute',t('التوجيه','Itinéraire','Directions'),'light',e.id):''}${btn('detail',t('التفاصيل','Détails','Details'),'thin',e.id)}</div></article>`).join('')||'<p>'+t('لا توجد اختبارات مخصصة لهذا الحساب.','Aucun examen affecté.','No exams assigned.')+'</p>'}</div></section>`
}
actions.roomBoard=()=>{
 if(!me)return identify()
 if(programme.root()!=='student'){location.hash='student';return}
 const target=$('#room-board')
 if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
}
function drawOrbit(){
 if(!studentShell())return
 const hadDetails=$('.advancedSchedule')?.open===true
 const a=filtered(),dates=[...new Set(a.map(x=>x.d))],d=selected||soon(a)?.d
 const shown=a.filter(e=>view==='week'?e.d>=d&&e.d<d+7:!selected||e.d===selected)
 const first=me.mine.find(x=>time(x,'b')>now())
 main.innerHTML=`${changedExams()}<div class="flight">${networkView.shell()}<section class="pane next">
 <div class="row spread"><span class="session">${lineIcon('calendar')}${monthLabel}</span>${state()}</div>
 <h1 tabindex="-1">${t('جدول اختباراتي','Mes examens','My exams')}</h1>
 ${identityInfo()}${companion.count()}
 <div class="journey209" aria-hidden="true">${me.mine.map(e=>'<i class="'+(e===first?'upNext':time(e,'b')<=now()?'complete':'')+'"></i>').join('')}</div>
 <section class="nextExam209"><div class="nextFlag">${first?t("اختبارك القادم","Prochain examen","Next exam"):""}</div>
 ${first?`<div class="row spread"><strong>${date(first.d)}</strong>${period(first)}</div>${showName(first)}<div class="row"><div class="eta27" role="timer"></div>${btn('ics',t('إضافة للتقويم','Calendrier','Add to calendar'),'light',first.id)}${btn('detail',t('التفاصيل','Détails','Details'),'thin',first.id)}</div>`:''}
 </section><div class="guidance">${lineIcon('pin')}${me.approved&&first?.room?`<div class="nextRoomLabel"><small>${t('قاعة اختبارك القادم','Salle du prochain examen','Your next exam room')}</small><strong><bdi>${esc(room(first.room))}</bdi></strong></div>${btn('myRoute',t('توجيه','Plan','Directions'),'light',first.id)}`:first?roomHint():t('لا توجد مواعيد مطابقة.','Aucun résultat.','No matches.')}</div>
 <div class="row noprint">${btn('browse',t('عرض المواعيد','Voir les dates','See dates')+lineIcon('calendar',17),'primary')}${btn('print',lineIcon('print',17)+t('طباعة الجدول','Imprimer','Print schedule'),'light')}${btn('seats',portalWords.rooms,'light')}${btn('studyGuide',portalWords.guide,'light')}</div>
 </section></div>${personalRooms()}${companion.tools()}${dockBar()}<details class="pane roster advancedSchedule"><summary>${t('عرض الجدول بالتفصيل والفلاتر','Calendrier détaillé et filtres','Detailed schedule and filters')}</summary>${selectionArea(a,shown,dates)}</details>`
 if(hadDetails)$('.advancedSchedule').open=true
 bindDock();networkView.bind(me.mine,first||me.mine[0]);companion.bind()
 if(!scheduleReady())for(const el of all('[data-i=timer]'))el.setAttribute('aria-label',t('العد التنازلي بعد الاعتماد','Après validation','Countdown after approval'))
 for(const el of all('[data-a=print]',main))el.disabled=!shown.length
 const search=$('#search')
 if(search)search.oninput=()=>{q=search.value;selected=0;view='list';let pos=search.selectionStart;draw();$('.advancedSchedule').open=true;$('#search').focus({preventScroll:true});$('#search').setSelectionRange(pos,pos)}
 $('.tools [data-a=print]')?.setAttribute('aria-label',t('طباعة','Imprimer','Print'))
 const current=$('.days .active')
 if(current)current.parentElement.scrollLeft+=current.getBoundingClientRect().left+current.offsetWidth/2-innerWidth/2
}
actions.retry=()=>sync(true)


addEventListener('pagehide',()=>{if(me){companion.reset();programme.reset();me=null;token='';main.replaceChildren();dlg.close();$('#printBook')?.remove()}})
addEventListener('pageshow',e=>{if(e.persisted)openProgramme()})


