'use strict'
const roomHint=()=>me?.approved?t('فعّل حسابك برمز القسم لعرض قاعتك فقط.','Activez votre compte pour voir votre salle.','Activate your account to see your room.'):t('ستظهر قاعتك بعد اعتماد التوزيع وتفعيل حسابك.','Votre salle sera visible après validation et activation.','Your room will appear after approval and account activation.')
const roomGuide=()=>modal(t('قاعتي','Ma salle','My room'),state()+'<p>'+roomHint()+'</p>'+(token?'':btn('login',t('استخدام رمز القسم','Code du département','Use department code'),'primary')))
let lookupMode='reg',polling=false
const enterText=()=>t('عرض جدولي','Afficher mon planning','View my schedule')
const regTitle=()=>t('رقم التسجيل','Matricule','Registration number')
const nameTitle=()=>t('الاسم واللقب','Nom et prénom','Full name')
function gate(){
 const reg=lookupMode==='reg'
 return `<section class="pane entry">
 <div class="row spread"><span class="session">${lineIcon('calendar',18)}${monthLabel}</span><span id="draftTag">${online?state():''}</span></div>
 <h1>${t('بوابة الاختبارات','Portail des examens','Exam portal')}</h1>
 <p>${t('اختر طريقة الدخول للاطّلاع على مواعيد اختباراتك.','Identifiez-vous pour consulter vos horaires.','Choose how to find your exam schedule.')}</p>
 <div class="methods">${['reg','name'].map(k=>btn('method',lineIcon(k==='reg'?'bookmark':'profile',18)+(k==='reg'?regTitle():nameTitle()),k===lookupMode?'chosen':'',k)).join('')}</div>
 <form id="identify" autocomplete="off">
 ${reg?input('reg',regTitle(),'','required dir="ltr" inputmode="numeric" maxlength="25" placeholder="••••••••••"'):input('first',t('الاسم','Prénom','First name'),'','required maxlength="72" dir="auto"')+input('last',t('اللقب','Nom','Last name'),'','required maxlength="72" dir="auto"')}
 <div id="feedback" role="alert"></div>
 <button class="primary enter">${enterText()}${lineIcon(lang?'right':'left')}</button></form>
 <div class="utility">${btn('help',t('مساعدة في الدخول','Aide','Sign-in help'),'thin')}${btn('login',t('لديّ رمز تفعيل','Code d’activation','Use activation code'),'thin')}</div>
 </section>`
}
actions.help=()=>modal(t('مساعدة في الدخول','Aide','Help'),'<p>'+t('أدخل رقم التسجيل كاملًا بما فيه الأصفار الأولى، أو اكتب اسمك ولقبك كما في قائمة القسم بالعربية أو بالحروف اللاتينية. إذا تشابهت الأسماء، استعمل رقم التسجيل.','Saisissez le matricule complet, zéros inclus, ou les nom et prénom de la liste en arabe ou en caractères latins. En cas d’homonymie, utilisez le matricule.','Enter your full registration number including leading zeros, or your first and last names as listed in Arabic or Latin script. For duplicate names, use the number.')+'</p><p>'+roomHint()+'</p>')
actions.method=k=>{lookupMode=k;draw();$('#identify input').focus({preventScroll:true})}
forms.identify=async(f,form)=>{
 const reg=lookupMode==='reg',query=reg?digits(f.reg).replace(/\s/g,''):[f.first.trim(),f.last.trim()].join(' ')
 const feedback=$('#feedback'),submit=$('.enter')
 if(reg?!/^\d{4,25}$/.test(query):(!f.first.trim()||!f.last.trim())){feedback.textContent=t('تحقق من البيانات المدخلة.','Vérifiez les champs.','Check the fields.');return}
 feedback.textContent='';submit.textContent=t('جارٍ التحقق…','Vérification…','Checking…')
 try{
  const data=await api('lookup',{query})
  if(!form.isConnected||token||dlg.open)return
  if(data.status!=='ok'){
   feedback.textContent=data.status==='pending'?t('قائمة الطلبة في انتظار التفعيل من القسم.','Liste en attente.','Student list pending.'):data.status==='ambiguous'?t('تشابه أسماء. استعمل رقم التسجيل.','Homonymes. Utilisez le matricule.','Multiple matches. Use your registration number.'):t('لم نجد تطابقًا. راجع بياناتك أو تواصل مع أمانة القسم.','Aucun résultat. Vérifiez vos données ou contactez le secrétariat.','No match. Check your details or contact the department.')
   return
  }
  online=true;filter='';q='';selected=0;view='list'
  me={approved:data.approved,rev:data.rev,preview:true,mine:data.mine.map(({id,m,ar,a,b,d,c})=>({id,m,ar,a,b,d,c}))}
  form.reset();draw();scrollTo(0,0);$('main h1').focus({preventScroll:true})
 }catch(e){feedback.textContent=e instanceof TypeError?t('تعذر الاتصال. أعد المحاولة.','Connexion impossible.','Connection failed.'):e.message}
 finally{submit.innerHTML=enterText()+lineIcon(lang?'right':'left')}
}
async function checkRevision(){
 if(polling)return
 polling=true
 try{
  const data=await api('public')
  if(token)return
  pub={approved:data.approved,rev:data.rev,exams:[]};online=true
  if($('#draftTag'))$('#draftTag').innerHTML=state()
  if(me?.preview&&data.rev>me.rev){forget();note(t('تغير البرنامج. أعد الدخول للاطلاع على النسخة الجديدة.','Planning modifié. Reconnectez-vous.','Schedule changed. Sign in again.'))}
 }catch{online=false}
 finally{polling=false;if($('#sync'))$('#sync').textContent=stamp()}
}
function orbitCard(e){
 return `<article class="exam"><div class="row spread"><strong>${date(e.d)}</strong><b class="tag">${period(e)}</b></div>${showName(e)}
 ${e.room?`<b class="ownRoom">${lineIcon('pin')}${esc(room(e.room))}</b>`:''}
 <div class="row noprint">${btn('detail',t('التفاصيل','Détails','Details'),'light',e.id)}${btn('speak',lineIcon('speaker',17)+t('استماع','Écouter','Listen'),'thin',e.id)}${btn('stop',lineIcon('stop',15)+t('إيقاف','Arrêter','Stop'),'thin')}</div></article>`
}
function drawOrbit(){
 shell(!!me)
 $('header [data-a=login]')?.remove()
 document.body.classList.toggle('inside',!!me)
 if(!me){main.innerHTML=token?`<section class="pane entry"><h1>${enterText()}</h1>${btn('retry',t('مزامنة حسابي','Synchroniser','Sync my account'),'primary')}</section>`:gate();return}
 const a=filtered(),dates=[...new Set(a.map(x=>x.d))],d=selected||soon(a)?.d
 const shown=a.filter(e=>view==='week'?e.d>=d&&e.d<d+7:!selected||e.d===selected)
 const first=soon(shown)
 main.innerHTML=`<div class="flight"><section class="pane next">
 <div class="row spread"><span class="session">${lineIcon('calendar')}${monthLabel}</span>${state()}</div>
 <h1 tabindex="-1">${t('جدول اختباراتي','Mes examens','My exams')}</h1>
 ${me.name?`<p>${esc(me.name)} · ${esc(levels[me.c])}</p>`:''}
 ${first?`<div class="row spread"><strong>${date(first.d)}</strong>${period(first)}</div>${showName(first)}<div class="row">${clockBox(first)}${btn('detail',t('التفاصيل','Détails','Details'),'thin',first.id)}</div>`:''}
 <div class="guidance">${lineIcon('pin')}${first?.room?btn('map',esc(room(first.room))+' · '+t('توجيه','Plan','Directions'),'light',first.id):first?roomHint():t('لا توجد مواعيد مطابقة.','Aucun résultat.','No matches.')}</div>
 <div class="row noprint">${btn('browse',t('عرض المواعيد','Voir les dates','See dates')+lineIcon('calendar',17),'primary')}${me.preview?btn('login',t('رمز التفعيل','Activation','Activate'),'light'):''}</div>
 </section></div>${dockBar()}<div class="pane roster">${selectionArea(a,shown,dates)}</div>`
 bindDock()
 const search=$('#search')
 search.oninput=()=>{q=search.value;selected=0;view='list';let pos=search.selectionStart;draw();$('#search').focus({preventScroll:true});$('#search').setSelectionRange(pos,pos)}
 $('.tools [data-a=print]').setAttribute('aria-label',t('طباعة','Imprimer','Print'))
 const current=$('.days .active')
 if(current)current.parentElement.scrollLeft+=current.getBoundingClientRect().left+current.offsetWidth/2-innerWidth/2
}
actions.retry=()=>sync(true)

document.addEventListener('pointermove',event=>{
 if(quiet||dlg.open||event.pointerType!=='mouse')return
 const x=event.clientX,y=event.clientY,scene=$('.atrium')
 scene.style.setProperty('--scene-x',(x/innerWidth-.5)*12+'px')
 scene.style.setProperty('--scene-y',(y/innerHeight-.5)*8+'px')
 const panel=event.target.closest('.next,.entry')
 if(panel){
  const r=panel.getBoundingClientRect()
  panel.style.setProperty('--glint-x',x-r.left+'px')
  panel.style.setProperty('--glint-y',y-r.top+'px')
 }
},{passive:true})
