'use strict'
const roomHint=()=>me?.approved?t('راجع القاعة المخصصة لكل مقياس.','Vérifiez votre salle.','Check your room for each exam.'):waitingRooms()
const roomGuide=()=>actions.seats()
const signLabel=()=>t('الدخول إلى فضائي الشخصي','Afficher mon planning','View my schedule')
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
  programme.accept(data);studyGuide.continueLogin();form.reset();dlg.close();history.replaceState(null,'','#student');draw()
  scrollTo(0,0);$('main h1')?.focus({preventScroll:true})
  companion.welcome();note(t('مرحبًا بك، ','Bienvenue, ','Welcome, ')+me.name+t('، نتمنى لك التوفيق والنجاح.',' · Bonne réussite !',' · Best of luck!'))
 }catch(e){feedback.textContent=e.status===429?t('محاولات متكررة. أعد المحاولة بعد دقيقة.','Réessayez dans une minute.','Try again in a minute.'):unavailableLabel}
 finally{form.removeAttribute('aria-busy');submit.textContent=signLabel()}
}
function checkRevision(){return programme.fetchInfo()}
function openProgramme(){
 if(dlg.open)dlg.close()
 draw();scrollTo(0,0)
 if(!me&&programme.root()!=='home'&&!token)identify()
 else $('main h1')?.focus({preventScroll:true})
 programme.fetchInfo()
}
addEventListener('hashchange',openProgramme)
function studentShell(){
 networkView.stop()
 const target=programme.root()
 const personal=target==='student'&&!!me
 document.body.classList.toggle('inside',personal)
 document.body.classList.toggle('browsing',target==='schedule'&&!!me)
 shell(!!me)
 if(personal)return true
 if(target==='schedule'&&!!me)programme.showSchedule()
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
function drawOrbit(){
 if(!studentShell())return
 const a=filtered(),dates=[...new Set(a.map(x=>x.d))],d=selected||soon(a)?.d
 const shown=a.filter(e=>view==='week'?e.d>=d&&e.d<d+7:!selected||e.d===selected)
 const first=me.mine.find(x=>time(x,'b')>now())
 main.innerHTML=`<div class="flight">${networkView.shell()}<section class="pane next">
 <div class="row spread"><span class="session">${lineIcon('calendar')}${monthLabel}</span>${state()}</div>
 <h1 tabindex="-1">${t('جدول اختباراتي','Mes examens','My exams')}</h1>
 ${identityInfo()}${companion.count()}
 <div class="journey209" aria-hidden="true">${me.mine.map(e=>'<i class="'+(e===first?'upNext':time(e,'b')<=now()?'complete':'')+'"></i>').join('')}</div>
 <section class="nextExam209"><div class="nextFlag">${first?t("اختبارك القادم","Prochain examen","Next exam"):""}</div>
 ${first?`<div class="row spread"><strong>${date(first.d)}</strong>${period(first)}</div>${showName(first)}<div class="row"><div class="eta27" role="timer"></div>${btn('ics',t('إضافة للتقويم','Calendrier','Add to calendar'),'light',first.id)}${btn('detail',t('التفاصيل','Détails','Details'),'thin',first.id)}</div>`:''}
 </section><div class="guidance">${lineIcon('pin')}${first?.room?btn('myRoute',esc(room(first.room))+' · '+t('توجيه','Plan','Directions'),'light',first.id):first?roomHint():t('لا توجد مواعيد مطابقة.','Aucun résultat.','No matches.')}</div>
 <div class="row noprint">${btn('browse',t('عرض المواعيد','Voir les dates','See dates')+lineIcon('calendar',17),'primary')}${btn('print',lineIcon('print',17)+t('طباعة الجدول','Imprimer','Print schedule'),'light')}${btn('seats',portalWords.rooms,'light')}${btn('studyGuide',portalWords.guide,'light')}</div>
 </section></div>${companion.tools()}${dockBar()}<div class="pane roster">${selectionArea(a,shown,dates)}</div>`
 bindDock();networkView.bind(me.mine,first||me.mine[0]);companion.bind()
 if(!scheduleReady())for(const el of all('[data-i=timer]'))el.setAttribute('aria-label',t('العد التنازلي بعد الاعتماد','Après validation','Countdown after approval'))
 for(const el of all('[data-a=print]',main))el.disabled=!shown.length
 const search=$('#search')
 search.oninput=()=>{q=search.value;selected=0;view='list';let pos=search.selectionStart;draw();$('#search').focus({preventScroll:true});$('#search').setSelectionRange(pos,pos)}
 $('.tools [data-a=print]')?.setAttribute('aria-label',t('طباعة','Imprimer','Print'))
 const current=$('.days .active')
 if(current)current.parentElement.scrollLeft+=current.getBoundingClientRect().left+current.offsetWidth/2-innerWidth/2
}
actions.retry=()=>sync(true)


document.addEventListener('click',e=>{
 if(!me&&e.target.closest('a[href="#schedule"]')&&!e.ctrlKey&&!e.metaKey){
  e.preventDefault()
  closeCampusMenu()
  identify()
 }
},true)
addEventListener('pagehide',()=>{if(me){companion.reset();programme.reset();me=null;token='';main.replaceChildren();dlg.close();$('#printBook')?.remove()}})
addEventListener('pageshow',e=>{if(e.persisted)openProgramme()})
