const inLab=window!==window.top&&document.getElementById('trialPayload')!==null
const gated=role==="student"
const available=()=>me&&!me.preview&&(me.approved||inLab)
const key='ee27-'+role,student=role==='student',faculty=role==='faculty'
let pub={exams:window.januaryDraft||[],approved:false,rev:0},me=null,filter=inLab?'':levels[param.get('level')]?param.get('level'):localStorage.getItem('ee27-level')||'',q='',selected=Number(param.get('day'))>=1&&Number(param.get('day'))<=31&&Number.isInteger(+param.get('day'))?Number(param.get('day')):0,view='list',online=false,reading=false,last='',rec=null
const fold=x=>String(x).normalize('NFKC').toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g,'').trim()
const digits=v=>v.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt()&15))
const wordNum=v=>digits(fold(v)).split(/[\s،-]+/).map(x=>({'صفر':0,'واحد':1,'اثنين':2,'اثنان':2,'زوج':2,'ثلاثة':3,'اربعة':4,'خمسة':5,'ستة':6,'سبعة':7,'ثمانية':8,'تسعة':9}[x]??x)).join('')
const dayNow=()=>Math.floor((now()-Date.parse('2027-01-01T00:00:00+01:00'))/86400000)+1
const list=()=>me?me.mine:gated?[]:pub.exams
const find=id=>list().find(e=>e.id===id)
const status=()=>me||pub
const scheduleReady=()=>status().schedulePublished===true||status().approved===true
const state=()=>inLab?'<span class="tag warn">تجربة خاصة • مسودة غير معتمدة</span>':`<span class="tag ${scheduleReady()?'good':'warn'}">${scheduleReady()?approved:draft}</span>`
const rooms=e=>e.room?room(e.room):gated?'':(e.r||[]).filter(r=>!filter||!r[1]||r[1]===filter).map(([n])=>n).join(' · ')
const labels=e=>e.c.join(' / ')
const showName=e=>`<h3 dir="ltr">${esc(e.m)}</h3>${lang?'':`<div class="muted">${esc(e.ar)}</div>`}`
const matches=(e,s)=>fold([e.ar,e.m,labels(e),rooms(e)].join(' ')).includes(fold(s))
const filtered=()=>list().filter(e=>(me||!filter||e.c.includes(filter))&&matches(e,q))
const soon=es=>es.find(e=>time(e,'b')>now())||es[0]
const leads=()=>[1440,120,30].filter(n=>sessionStorage.getItem(key+'lead'+n)!=='0')
function countdown(e){
 if(gated&&(!scheduleReady()||time(e,'b')<=now()))return ""
 let sec=Math.ceil((time(e)-now())/1000)
 if(sec<=0)return time(e,'b')>now()?t('جارٍ الآن','En cours','In progress'):t('انتهى','Terminé','Ended')
 return (e.d===dayNow()?t('اليوم','Aujourd’hui','Today'):t('القادم','À venir','Upcoming'))+' · '+(sec>=86400?Math.floor(sec/86400)+t(' يوم ',' j ',' d '):'')+String(Math.floor(sec/3600)%24).padStart(2,'0')+':'+String(Math.floor(sec/60)%60).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
}
const clockBox=e=>gated&&!countdown(e)?"":`<span class="clock" data-count="${e.id}">${countdown(e)}</span>`
function stamp(){if(inLab)return 'محاكاة داخل الإدارة';return online?t('آخر مزامنة','Synchronisé','Last sync')+' '+new Date(synchronized+clock).toLocaleTimeString('en-GB',{timeZone:'Africa/Algiers'}):t('نسخة محلية • بانتظار الاتصال','Copie locale • hors ligne','Local copy • waiting for server')}
'use strict'
const pad=n=>String(n).padStart(2,'0')
function countdownRings(e){
 if(!e)return ''
 const units=[t('يوم','Jours','Days'),t('ساعة','Heures','Hours'),t('دقيقة','Min','Min'),t('ثانية','Sec','Sec')]
 return `<div class="rings" dir="ltr" data-rings="${esc(e.id)}">${units.map(u=>`<span><b>00</b><small>${u}</small></span>`).join('')}</div>`
}
function updateRings(){
 for(const d of all('[data-rings]')){
  const e=find(d.dataset.rings);if(!e)continue
  if(gated&&time(e)<=now()){d.remove();continue}
  const seconds=Math.ceil((time(e)-now())/1000),left=Math.max(0,seconds),num=[Math.floor(left/86400),Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60]
  const color=seconds<=0?(time(e,'b')>now()?'#00ac83':'#8b9eb5'):seconds<1800?'#eb5973':seconds<7200?'#fa7839':seconds<86400?'#e99d1a':seconds<259200?'#8057f5':'#1fc6ef'
  d.style.setProperty('--urgency',color)
  all('span',d).forEach((x,i)=>{
   const n=pad(num[i]),b=$('b',x)
   if(b.textContent!==n)b.textContent=n
   x.style.setProperty('--pct',Math.min(1,num[i]/[31,24,60,60][i])*360+'deg')
  })
 }
}
const monthLabel=t('جانفي 2027','Janvier 2027','January 2027')
function renderHero(first,d,flip){
 const leaf=(!first&&!selected)?`<div class="badge3">${jewel(faculty?'faculty':'day')}</div>`:`<div class="agendaBook ${flip?'flipped':''}"><span class="grip gL"></span><span class="grip gR"></span><div class="calTop">${monthLabel}</div><div class="leaf"><b>${pad(d)}</b><span>${day(d)}</span></div></div>`
 const level=`<div class="actionsLine"><label class="levelPicker">${lineIcon('cap',24)}<select id="level" aria-label="${t('اختر مستواك','Niveau','Level')}">${options({'':t('اختر مستواك الدراسي','Choisir votre niveau','Select your level'),...levels},filter)}</select></label>${btn('browse',t('عرض البرنامج','Voir le calendrier','View schedule')+lineIcon('arrow'),'primary browse')}<button type="button" class="iconBtn remember" data-a="saveLevel" aria-label="${t('تذكّر اختياري','Mémoriser','Remember level')}" title="${t('تذكّر اختياري','Mémoriser','Remember level')}">${lineIcon('bookmark')}</button></div>`
 const heading=me?esc(me.name):t('مفكّرة <em>الاختبارات</em>','Calendrier <em>des examens</em>','Exam <em>planner</em>')
 const desc=me?esc([levels[me.c]||title,me.track,me.group].filter(Boolean).join(' • ')):t('السداسي الأول','Premier semestre','First semester')+' <i>·</i> '+t('السنة الجامعية','Année universitaire','Academic year')+' <bdi dir="ltr">2026 / 2027</bdi>'
 const active=selected||filter||me
 const marker=first?(time(first,'b')<=now()?t('انتهى','Terminé','Ended'):time(first)<=now()?t('جارٍ الآن','En cours','In progress'):selected?t('حتى الاختبار المحدد','Examen sélectionné','Selected exam'):me&&faculty?'حتى الحراسة القادمة':t('حتى الاختبار القادم','Prochain examen','Next exam')):''
 return `<section class="launch"><div class="introText"><div class="mobileIdentity">${t('جامعة قاصدي مرباح ورقلة · قسم الهندسة الكهربائية','Université Kasdi Merbah Ouargla · Génie électrique','Kasdi Merbah University Ouargla · Electrical Engineering')}</div><div class="introFlags">${state()}<span class="monthFlag">${lineIcon('calendar',17)}${monthLabel}</span></div>
 <h1>${heading}</h1><p class="semester">${desc}</p>
 ${!me?level:available()?'':`<p>${t('القاعة في انتظار الاعتماد','Affectation en attente','Awaiting approval')}</p>`}
 ${active&&first?`<div class="focusLine"><strong dir="ltr">${esc(first.m)}</strong><div>${date(first.d)} · ${period(first)} ${first.room?' · '+esc(room(first.room)):''}</div></div>`:''}
 ${first?`<div class="zeroHour"><strong>${lineIcon('clock',17)} ${marker}</strong>${countdownRings(first)}</div>`:''}
 ${me?`<div class="row">${available()?btn('alerts',t('التنبيهات','Alertes','Alerts'),'light')+(faculty?btn('pdf',inLab?'معاينة الاستدعاء':t('الاستدعاء PDF','Convocation PDF','Assignment PDF'),'primary'):btn('voice',lineIcon('mic')+t('اسأل بالصوت','Parler','Voice'),'primary')):''}</div>`:''}
 </div>
 <div class="sceneHero">${glassStage('day',leaf)}<div class="stageNav">${btn('nextDate',lineIcon(lang?'left':'right',17),'prevDate','-1')}${btn('flat',quiet?'3D':'2D','modes')}${btn('nextDate',lineIcon(lang?'right':'left',17),'nextDate','1')}</div></div></section>`
}
function selectionArea(a,shown,dates){
 return `<section id="schedule"><div class="scheduleTitle"><div class="row"><h2>${me&&faculty?t('برنامج الحراسات','Surveillance','Invigilation schedule'):t('برنامج الاختبارات','Calendrier','Exam schedule')}</h2>${student?'<span class="amount">'+shown.length+'</span>':''}</div>
 <div class="row tools"><label class="searchBox">${lineIcon('search',19)}<input aria-label="${t('بحث','Recherche','Search')}" id="search" type="search" placeholder="${t('ابحث عن مقياس أو قاعة…','Module ou salle…','Find a module or room…')}" value="${esc(q)}"></label>
 ${!me?btn('share',lineIcon('share'),'iconBtn'):''}${btn('print',lineIcon('print'),'iconBtn')}</div></div>
 <div class="row spread scheduleTabs"><div class="row">${btn('day',t('الكل','Tout','All'),'list'===view&&!selected?'active':'',0)}${btn('today',t('اليوم','Aujourd’hui','Today'))}${btn('week',t('أسبوع','Semaine','Week'),view==='week'?'active':'')}${inLab&&student?btn('plan',t('خطة المراجعة','Révisions','Study plan'),'light'):''}</div><small>${t('توقيت الجزائر','Heure d’Alger','Algiers time')} · <span id="sync">${stamp()}</span></small></div>
 <div class="days">${dates.map(n=>btn('day',`<span>${day(n)}</span><b>${n}</b>${jan}`,n===selected?'active':'',n)).join('')}</div>
 <div class="grid">${shown.map(card).join('')||`<p class="panel">${t('لا توجد اختبارات مطابقة','Aucun examen','No matching exams')}</p>`}</div></section>`
}
function bindWorkspace(a,d,dates){
 const level=$('#level')
 if(level)level.onchange=()=>{filter=level.value;selected=0;q='';view='list';change()}
 const search=$('#search')
 if(search)search.oninput=()=>{q=search.value;selected=0;view='list';const pos=search.selectionStart;draw();$('#search').focus({preventScroll:true});$('#search').setSelectionRange(pos,pos)}
 let x=0
 const scene=$('.sceneHero')
 actions.nextDate=n=>{const i=dates.indexOf(d),v=dates[(i+ +n+dates.length)%dates.length];if(v)actions.day(v)}
 scene.ontouchstart=e=>x=e.touches[0].clientX
 scene.ontouchend=e=>{let dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>45)actions.nextDate(Math.sign(dx)*(lang?-1:1))}
 $('button.prevDate').setAttribute('aria-label',t('التاريخ السابق','Date précédente','Previous date'))
 $('button.nextDate').setAttribute('aria-label',t('التاريخ التالي','Date suivante','Next date'))
 for(const [id,txt] of [['share',t('مشاركة','Partager','Share')],['print',t('طباعة','Imprimer','Print')]]){const b=$('.tools [data-a='+id+']');if(b)b.setAttribute('aria-label',txt)}
 if(!dates.length)for(const b of all('[data-a=nextDate]'))b.disabled=true
 const act=$('.days .active');if(act)act.parentElement.scrollLeft+=act.getBoundingClientRect().left+act.offsetWidth/2-innerWidth/2
 bindDock();updateRings();mountOptics()
}
actions.browse=()=>$('#schedule')?.scrollIntoView({behavior:quiet?'instant':'smooth'})
function levelRequired(next){
 if(me||filter)return false
 modal(t('اختر مستواك الدراسي','Choisissez votre niveau','Choose your level'),`<div class="stack">${Object.entries(levels).map(([id,v])=>btn('pickLevel',esc(v),'light',id)).join('')}</div>`)
 actions.pickLevel=id=>{filter=id;selected=0;view='list';q='';change();next()}
 return true
}
function selectModule(k){
 const es=filtered()
 if(!es.length)return note(t('لا يوجد موعد مطابق','Aucun examen','No matching exam'))
 const name=toolNames()[k]
 modal(name,state()+`<div class="miniList">${es.map(e=>`<button type="button" data-a="detail" data-i="${esc(e.id)}"><span>${date(e.d)} · ${period(e)}</span><b dir="ltr">${esc(e.m)}</b>${k==='rooms'?`<small>${e.room?'':t('قاعات المستوى • ','Salles • ','Group rooms • ')}<bdi>${esc(rooms(e))}</bdi></small>`:''}</button>`).join('')}</div>`)
}
actions.tool=k=>{
 if(gated&&k==="rooms"&&!available())return roomGuide()
 if(gated&&k==='timer'&&(!scheduleReady()||!me.mine.some(x=>time(x)>now())))return modal(toolNames().timer,scheduleReady()?t('لا يوجد موعد قادم.','Aucun examen à venir.','No upcoming exam.'):t('يظهر العد التنازلي بعد اعتماد المواعيد.','Après validation.','Available after approval.'))
 const title=toolNames()[k],es=filtered(),e=(selected?soon(es.filter(item=>item.d===selected)):null)||soon(es)
 if(k==='settings')return actions.prefs()
 if(k==='profile')return me?modal(title,`<h3>${esc(me.name)}</h3><p>${esc([me.reg,levels[me.c],me.track,me.group].filter(Boolean).join(' • '))}</p>${state()}`):actions.login()
 if(k==='export')return modal(title,state()+`<div class="stack"><p>${t('احفظ الجدول المعروض بصيغة PDF من قائمة الطباعة.','Utilisez Imprimer pour enregistrer un PDF.','Choose Save as PDF in the print dialog.')}</p>${btn('makePDF',lineIcon('print')+t('طباعة أو حفظ PDF','Imprimer / PDF','Print / PDF'),'primary')}${!me?btn('share',lineIcon('share')+t('مشاركة الرابط العام','Partager le lien public','Share public link')):''}${me&&faculty&&me.approved?btn('pdf','استدعائي الموقّع'):''}</div>`)
 if(k==='progress')return actions.progress()
 if(k==='alerts')return available()?actions.alerts():modal(title,state()+`<p>${t('تتاح التذكيرات الشخصية بعد اعتماد البرنامج وتفعيل حسابك.','Les rappels seront disponibles après validation du calendrier et activation du compte.','Personal reminders become available after schedule approval and account activation.')}</p>${me?'':btn('login',t('جدولي الشخصي','Mon planning','My schedule'),'primary')}`)
 if(k==='voice')return actions.voice()
 if(k==='timer'){
  if(!e)return note(t('لا يوجد موعد مطابق','Aucun examen','No matching exam'))
  modal(title,`<div class="timerDial">${state()}${showName(e)}<p>${date(e.d)} · ${period(e)}</p>${countdownRings(e)}${clockBox(e)}<div class="row">${btn('detail',t('التفاصيل','Détails','Details'),'primary',e.id)}${btn('speak',lineIcon('speaker')+t('اسمع الموعد','Écouter','Listen'),'',e.id)}</div></div>`)
  return updateRings()
 }
 if(k==='rooms'&&available()&&e)return actions.detail(e.id)
 if(k==='rooms'&&!me&&!filter)return levelRequired(()=>selectModule(k))
 if(k==='day'||k==='rooms')return selectModule(k)
}
actions.makePDF=()=>{dlg.close();setTimeout(()=>window.print(),150)}
function draw(flip=false){
 if(gated)return drawOrbit()
 if(!inLab)shell(!!me)
 if(!student&&!me){main.innerHTML=`<section class="login"><span class="tag">${monthLabel}</span><h1>${title}</h1>${access()}</section>`;return}
 if(me&&!student&&typeof duties209!=='undefined')return duties209.show()
 if(me&&role==='secretariat'){secretary();return}
 const a=filtered(),first=soon(selected?a.filter(e=>e.d===selected):a)||soon(a),d=selected||first?.d||5,dates=[...new Set(a.map(x=>x.d))]
 const shown=a.filter(e=>view==='week'?e.d>=d&&e.d<d+7:!selected||e.d===selected)
 main.innerHTML=`<div class="paper">جامعة قاصدي مرباح ورقلة • كلية العلوم التطبيقية • الهندسة الكهربائية • ${esc(levels[filter])}</div>${renderHero(first,d,flip)}
 ${me&&!available()?'<p class="panel">'+t('لم تُعتمد التعيينات الشخصية بعد.','Affectations non validées.','Personal assignments are pending approval.')+'</p>':(inLab?'':dockBar())+selectionArea(a,shown,dates)}`
 if(faculty&&me&&!inLab&&available()){
  main.insertAdjacentHTML('afterbegin','<section id="registers" class="panel noprint"></section>')
  if(typeof registers!=='undefined')registers.mount()
 }
 bindWorkspace(a,d,dates)
}

function card(e){
 if(gated)return orbitCard(e)
 return `<article class="exam"><div class="row spread"><strong>${date(e.d)}</strong><b class="tag">${period(e)}</b></div>${showName(e)}<div class="row"><span class="tag" dir="ltr">${esc(labels(e))}</span>${e.c.length>1?t('مشترك','Commun','Shared'):''}${clockBox(e)}</div>${e.room?`<div class="room">${esc(room(e.room))}</div>`:`<small>${t('قاعات المستوى','Salles','Group rooms')} &nbsp; <bdi dir="ltr">${esc(rooms(e))}</bdi></small>`}<div class="row">${btn('detail',t('التفاصيل','Détails','Details'),'light',e.id)}${btn('speak',lineIcon('speaker',17)+t('اسمع الموعد','Écouter','Listen'),'thin',e.id)}${btn('stop',lineIcon('stop',15)+t('إيقاف','Stop','Stop'),'thin')}</div></article>`
}
function link(){let u=new URL('./',location.href);if(filter&&!me)u.searchParams.set('level',filter);if(selected&&!me)u.searchParams.set('day',selected);if(lang)u.searchParams.set('lang',langs[lang]);return u.href}
function change(){if(!me)history.pushState({filter,q,view,selected},'',link());draw(true)}
if(!gated)window.onpopstate=e=>{if(dlg.open)dlg.close();if(!me){let o=e.state||{};filter=o.filter||'';q=o.q||'';selected=o.selected||0;view=o.view||'list';draw()}}
if(!inLab)history.replaceState({filter,q,view,selected},'')
Object.assign(actions,{
 day:i=>{selected=+i;view='list';change()},week:()=>{view='week';selected=selected||soon(filtered())?.d||5;change()},
 today:()=>{selected=dayNow();view='list';if(selected<1||selected>31){selected=0;return note(t('اليوم خارج دورة جانفي','Hors session','Outside January session'))}change()},
 saveLevel:()=>{localStorage.setItem('ee27-level',filter);note(filter?'✓ '+levels[filter]:'✓')},
 share:async()=>{if(navigator.share)await navigator.share({title:title+' • '+(pub.approved?approved:draft),url:link()});else{await navigator.clipboard.writeText(link());note('✓ '+link())}},
 print:()=>window.print(),flat:()=>setDepth(!quiet),stop:()=>window.speechSynthesis?.cancel(),
 speak:id=>say(speech(find(id))),
 detail:id=>{let e=find(id);modal(date(e.d),`<div class="stack">${state()}${showName(e)}<h2>${period(e)}</h2>${clockBox(e)}
 ${e.room?`<strong class="room">${esc(room(e.room))}</strong>`:(gated?roomHint():`<p>${t('القاعات حسب المستوى • القاعة الشخصية في انتظار التحقق والاعتماد','Salles du niveau • attribution personnelle après validation','Group rooms • personal allocation requires verification and approval')}<br><bdi>${esc(rooms(e))}</bdi></p>`)}
 <div class="row">${btn('speak',lineIcon('speaker',17)+t('اسمع الموعد','Écouter','Listen'),'primary',id)}${btn('stop',lineIcon('stop',15)+t('إيقاف','Arrêter','Stop'))}</div>
 ${gated&&me?.preview&&e.room?btn('myRoute',t('كيف أصل إلى قاعتي؟','Accès à ma salle','Directions to my room'),'primary',id):''}${gated&&me?.preview?btn('ics',t('أضف إلى تقويمي','Ajouter au calendrier','Add to calendar'),'light',id):''}${available()?btn('map',t('أين قاعتي؟','Ma salle','Find my room'),'light',id)+btn('ics',inLab?'معاينة التقويم':t('أضف إلى تقويمي','Calendrier','Add to calendar'),'',id)+(faculty?form('request',inLab?'تجربة تسجيل التعذّر': t('إبلاغ الإدارة بالتعذر','Signaler une indisponibilité','Report unavailability'),input('exam','',id,'type="hidden"')+area('reason',t('السبب','Motif','Reason'),'','required maxlength="300"')):''):''}</div>`)},
 map:async id=>{let r=find(id).room,m=await api('map',{room:r});modal(room(r),`<p>${esc(m.text)}</p>${m.url?`<div class="map"><img src="${esc(m.url)}" alt="مخطط القاعة"><i class="pin" style="left:${+m.x}%;top:${+m.y}%"></i></div><a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">تكبير المخطط</a>`:''}`)},
 ics:id=>{const e=find(id),stamp=x=>new Date(x).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),clean=x=>x.replace(/\\/g,'\\\\').replace(/([,;])/g,'\\$1').replace(/[\r\n]+/g,'\\n')
 download(id+'.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//UKMO//EE27//AR','BEGIN:VEVENT','UID:'+role+'-'+id+'@ee.ukmo','SEQUENCE:'+me.rev,'DTSTAMP:'+stamp(now()),'DTSTART:'+stamp(time(e)),'DTEND:'+stamp(time(e,'b')),'SUMMARY:'+clean(e.m),...(e.room?['LOCATION:'+clean(room(e.room))]:[]),...leads().flatMap(n=>['BEGIN:VALARM','TRIGGER:-PT'+n+'M','ACTION:DISPLAY','DESCRIPTION:Exam','END:VALARM']),'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar')},
 pdf:async()=>{let f=await api('document',{rev:me.rev});download('EE27-'+me.name.replace(/[^a-z0-9]+/gi,'-')+'.pdf',Uint8Array.from(atob(f.pdf),c=>c.charCodeAt(0)),'application/pdf')}
})
forms.request=async f=>{await api('request',{...f,rev:me.rev});dlg.close();note(t('سُجّل الطلب','Demande enregistrée','Request received'))}
function say(v){if(!window.speechSynthesis)return note(v);actions.stop();let a=new SpeechSynthesisUtterance(v);a.lang=['ar-DZ','fr-FR','en-GB'][lang];speechSynthesis.speak(a)}
function speech(e){return [inLab?'تجربة خاصة. مسودة غير معتمدة':scheduleReady()?approved:draft,lang?e.m:e.ar,date(e.d),e.a,e.b,e.room?room(e.room):gated?roomHint():t('قاعات المستوى','Salles','Group rooms')+' '+rooms(e)].join('، ')}
function access(){return `<p>${t('استخدم رمز التفعيل الفردي الذي تسلّمته من القسم بعد التحقق من هويتك. الرمز صالح مرة واحدة.','Utilisez votre code personnel à usage unique fourni par le département.','Use the one-time code issued by the department after identity verification.')}</p>`+form('activate',t('تفعيل حسابي','Activer','Activate'),(student?input('name',t('الاسم واللقب','Nom complet','Full name'),'','autocomplete="off"')+input('reg',t('رقم التسجيل','Matricule','Registration number'),'','inputmode="numeric" dir="ltr" autocomplete="off"')+`<div class="row">${btn('dictate',t('إملاء صوتي','Dicter','Dictate'),'light')}${btn('halt',lineIcon('stop',16)+t('إيقاف','Arrêter','Stop'))}${btn('erase',t('مسح','Effacer','Clear'))}<span id="mic"></span></div>`:'')+input('code',t('رمز التفعيل','Code','Activation code'),'','required type="password" autocomplete="one-time-code" dir="ltr"')+check('trusted',t('حفظ الجلسة على جهازي الشخصي','Appareil personnel','Remember on my personal device')))+`<small>${t('إلغاء الربط أو تغيير الجهاز يتطلب رمزًا جديدًا.','Un nouveau code est nécessaire après déconnexion.','Signing out requires a new code.')}</small>`}
actions.login=()=>{
 if(gated&&!me)return actions.enterStudent()
 modal(t('تفعيل الجهاز','Activation','Device activation'),access())
 if(gated&&me){$('#activate .row')?.remove();for(const k of ['name','reg']){const el=$('#activate').elements[k];el.value=me[k];el.readOnly=true}}
}
function listen(callback){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!R)return note(t('الإملاء غير متاح. استعمل الكتابة.','Dictée indisponible','Voice input unavailable'))
 if(!confirm(t('قد يعالج مزوّد المتصفح الصوت على خوادمه. المنصة لا تحفظ التسجيل. تشغيل الميكروفون؟','Le navigateur peut transmettre votre voix pour transcription. Continuer ?','Your browser may send audio for transcription. Continue?')))return
 stopMic();rec=new R();rec.lang=['ar-DZ','fr-FR','en-GB'][lang];let m=$('#mic');m.textContent='● '+t('أستمع…','Écoute…','Listening…')
 rec.onresult=e=>callback(e.results[0][0].transcript.trim());rec.onend=()=>m.textContent='';rec.onerror=()=>note(t('تعذّر الإملاء. اكتب يدويًا.','Échec de la dictée','Please type instead'));rec.start()
 stopMic=()=>{if(rec){rec.onresult=null;rec.abort();rec=null}}
}
actions.halt=()=>stopMic()
actions.erase=()=>{stopMic();if(gated&&me)$('#activate').elements.code.value='';else $('#activate').reset()}
actions.dictate=()=>listen(v=>{let n=wordNum(v),a=$('#identify')||$('#activate');if(/^\d+$/.test(n))a.elements.reg.value=n;else if(a.elements.surname){let words=v.trim().split(/\s+/);a.elements.surname.value=words.length>1?words.pop():'';a.elements.name.value=words.join(' ')}else a.elements.name.value=v;a.dispatchEvent(new Event('input'));note(t('راجع النص قبل التفعيل','Vérifiez avant validation','Review before activation'))})
actions.voice=()=>modal(t('اسأل عن موعدك','Mon prochain examen','Ask about exams'),form('ask',t('عرض','Afficher','Show'),input('q',t('واش عندي غدوة؟ • وين نمتحن بايثون؟','Demain • Python','Tomorrow • Python'))+`<div class="row">${btn('askmic',lineIcon('mic')+t('تحدّث','Parler','Speak'))}${btn('halt',lineIcon('stop',16)+t('إيقاف','Arrêter','Stop'))}<span id="mic"></span></div>`+check('say',t('اقرأ النتيجة','Lire','Read aloud'),true))+'<div id="answer"></div>')
actions.askmic=()=>listen(v=>{$('#ask input').value=v;$('#ask').requestSubmit()})
forms.ask=f=>{
 let s=fold(f.q),a=me.mine
 if(/غدو|غدا|tomorrow|demain/.test(s))a=a.filter(e=>e.d===dayNow()+1)
 else if(/اليوم|today|aujourd/.test(s))a=a.filter(e=>e.d===dayNow())
 else if(/اسبوع|week|semaine/.test(s))a=a.filter(e=>e.d>=dayNow()&&e.d<dayNow()+7)
 else if(/باق|بقال|شحال|next|prochain|قادم/.test(s))a=a.filter(e=>time(e,'b')>now()).slice(0,1)
 else if(!/برنامج|جدول|planning|schedule/.test(s))a=a.filter(e=>s.split(/\s+/).some(w=>w.length>=3&&matches(e,w.replace(/بايثون/,'python'))))
 let msg=a.map(e=>speech(e)+' • '+countdown(e)).join('\n')||t('لا يوجد موعد مطابق','Aucun résultat','No matching appointment')
 $('#answer').innerText=msg;if(f.say)say(msg)
}
function forget(){if(gated){companion.reset();sessionStorage.removeItem("localReminder27");focusState.duration=1500;focusState.minutes=0;programme.reset();$('#printBook')?.remove();history.replaceState(null,'','#home');attempt++;view='list';if(typeof focusState!=='undefined'){focusState.values={};focusState.end=0;focusState.count=0;focusState.left=1500;focusState.rest=false}}localStorage.removeItem(key);sessionStorage.removeItem(key);sessionStorage.removeItem(key+'voice');token='';me=null;stopMic();actions.stop();dlg.close();filter='';selected=0;q='';draw()}
actions.logout=async()=>{if(gated&&!token){forget();scrollTo(0,0);return}if(!confirm(t('إلغاء ربط هذا الجهاز؟ ستحتاج رمزًا جديدًا.','Se déconnecter et révoquer cet appareil ?','Revoke this device? You will need a new code.')))return;await api('logout');forget();location.replace(base+(student?'':role+'/'))}
forms.activate=async f=>{
 let reg=digits(f.reg||'').replace(/\s/g,''),name=f.name?.trim()||''
 if(student&&(!reg||!name||!/^\d+$/.test(reg)))throw Error('تحقّق من الاسم أو رقم التسجيل')
 try{token=(await api('activate',{code:f.code.trim().toLowerCase(),name,reg})).token}
 catch(e){if(lang&&e.status)throw Error(e.status===429?t('','Réessayez dans une minute.','Try again in a minute.'):t('','Vérifiez votre code personnel.','Could not verify the activation code. Check it and try again.'));throw e}
 ;(f.trusted?localStorage:sessionStorage).setItem(key,token);dlg.close();filter='';q='';selected=0;await sync(true)
}
let fetching=false
async function sync(force=false){
 if(gated&&!token)return checkRevision()
 if(fetching&&!force)return
 fetching=true;let sent=token
 try{
  const data=await api(sent?'me':'public')
  if(sent!==token)return
  let changed=sent?(!me||data.rev!==me.rev||JSON.stringify(data.records)!==JSON.stringify(me.records)||JSON.stringify(data.activity)!==JSON.stringify(me.activity)):data.rev!==pub.rev
  let newer=me&&data.rev!==me.rev
  const initialSync=!sent&&!pub.rev
  // Public revisions can change without changes to the fields displayed in the agenda.
  if(!sent&&changed&&pub.approved===data.approved&&pub.exams.length===data.exams.length){
   changed=data.exams.some((e,i)=>{
    const a=pub.exams[i]
    return ['id','m','ar','d','a','b','room','c','r'].some(k=>JSON.stringify(e[k])!==JSON.stringify(a[k]))
   })
  }
  if(sent){
   if(gated&&data.approved!==true)data.mine=data.mine.map(({id,d,a,b,m,ar,c})=>({id,d,a,b,m,ar,c}))
   me=data
  }else pub=data
  online=true
  if(changed&&!sent&&!initialSync&&dlg.open&&pub.rev>0&&$('#answer, .timerDial, .miniList, [data-count]',dlg)){dlg.close();actions.stop()}
  if(newer){dlg.close();actions.stop();note(t('تم تحديث الجدول','Calendrier actualisé','Schedule updated'))}
  if(changed||force){const typing=document.activeElement?.id==='search';draw();if(typing)$('#search')?.focus({preventScroll:true})}
 }catch(e){
  if(sent!==token)return
  if(token&&e.message.includes('التحقق')){forget();note(e.message)}
  else{online=false;if(gated&&sent&&me?.approved){me=null;dlg.close();draw()}if(force){draw();note(t('تعذرت المزامنة. تحقّق من الاتصال.','Hors ligne','Offline'))}}
 }finally{fetching=false;if($('#sync'))$('#sync').textContent=stamp()}
}
actions.alerts=()=>modal(t('مركز التنبيهات','Rappels','Alerts'),form('subscribe',t('تفعيل إشعارات الجهاز','Activer','Enable notifications'),[1440,120,30].map((n,j)=>check('l'+n,['24 h','2 h','30 min'][j],leads().includes(n))).join('')+check('voice',t('تنبيه صوتي والصفحة مفتوحة','Audio sur cette page','Speak while open'),!!sessionStorage.getItem(key+'voice'))+`<small>${t('تظهر رسالة عامة لحماية الخصوصية. يعتمد الوصول على دعم المتصفح وإذن الجهاز.','Selon le navigateur et vos autorisations.','Delivery depends on browser support and permission.')}</small>`)+btn('off',t('إيقاف التنبيهات','Désactiver','Disable'),'danger')+me.mine.filter(e=>time(e)>now()).slice(0,3).map(e=>`<p>${esc(e.m)} · ${date(e.d)} · ${period(e)} · ${esc(room(e.room))}</p>`).join(''))
forms.subscribe=async f=>{
 for(let n of [1440,120,30])sessionStorage.setItem(key+'lead'+n,f['l'+n]?'1':'0')
 sessionStorage.setItem(key+'voice',f.voice?'1':'')
 if(!f.voice)sessionStorage.removeItem(key+'voice')
 if(!leads().length)return actions.off()
 if(f.voice)say(t('تم تفعيل الصوت','Audio activé','Audio enabled'))
 if(!('serviceWorker' in navigator)||!window.PushManager||!window.Notification||await Notification.requestPermission()!=='granted')return note(t('تعذر تفعيل إشعارات الجهاز','Notifications indisponibles','Notifications unavailable'))
 let reg=await navigator.serviceWorker.register(base+'alerts/sw.js')
 if(!reg.active)await new Promise((ok,bad)=>{let w=reg.installing||reg.waiting;w.onstatechange=()=>{if(w.state==='activated')ok();if(w.state==='redundant')bad(Error('تعثّر التفعيل'))}})
 let sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:'BPU0_mPyrNkaEf2m8NfhhoCZKWX_vFAV3QsmnYIuwpqlPE6TEnHaph8WQaGlpRyHCUVs2-lIlDx8BlHtULudSoo'})
 await api('subscribe',{sub,leads:leads(),rev:me.rev});dlg.close();note('✓')
}
actions.off=async()=>{sessionStorage.removeItem(key+'voice');actions.stop();await api('unsubscribe',{rev:me.rev});dlg.close();note('✓')}
function tick(){
 all('[data-count]').forEach(b=>{let e=find(b.dataset.count);if(e){b.textContent=countdown(e);b.hidden=!b.textContent}})
 if(inLab||!online||!me?.approved||!sessionStorage.getItem(key+'voice')||Date.now()-synchronized>45000)return
 let messages=[]
 for(let e of me.mine)for(let n of leads()){
  let x=time(e)-now()-n*60000,k=key+me.rev+e.id+n
  if(x<=0&&x>-60000&&!sessionStorage.getItem(k)){sessionStorage.setItem(k,'1');messages.push(speech(e))}
 }
 if(messages.length)say(messages.join('، '))
}
actions.plan=()=>{
 const es=(gated&&me?me.mine:filtered()).filter(e=>time(e)>now())
 if(!es.length)return note(t('لا توجد اختبارات قادمة','Aucun examen','No upcoming exams'))
 modal(t('خطة المراجعة','Révisions','Study plan'),state()+form('study',t('احسب الخطة','Calculer','Calculate'),input('hours',t('عدد الساعات المتاحة يوميًا','Heures par jour','Hours per day'),2,'type="number" min="1" max="10" required')+input('span',t('مدة الخطة بالأيام','Durée en jours','Plan length in days'),31,'type="number" min="1" max="31" required')+input('start',t('أول يوم متاح','Dès le','First available date'),new Date(now()+3600000).toISOString().slice(0,10),'type="date" required')+es.map(e=>`<details><summary>${esc(e.m)}</summary>${input('d'+e.id,t('الصعوبة 1–5','Difficulté','Difficulty'),3,'type="number" min="1" max="5"')}${input('p'+e.id,t('الإنجاز %','Progrès %','Progress %'),0,'type="number" min="0" max="100"')}${input('w'+e.id,t('المعامل','Coefficient','Weight'),1,'type="number" min="1" max="20"')}</details>`).join(''))+'<div id="studyPlan"></div>')
}
forms.study=f=>{
 let es=gated&&me?me.mine:filtered(),used={},html='',start=Math.max(Date.parse(f.start+'T00:00:00+01:00'),Math.floor((now()+3600000)/86400000)*86400000-3600000)
 for(let d=start;d<start+Math.min(31,+f.span||31)*86400000&&d<=Math.max(...es.map(e=>time(e)));d+=86400000){
  let n=0,items=[]
  for(let h=8;h<=20&&n<+f.hours;h++){
   let x=d+h*3600000
   if(x<now()||list().some(e=>(me||e.c.includes(filter))&&x<time(e,'b')+3600000&&x+3600000>time(e)-3600000))continue
   const weight=e=>f['d'+e.id]*f['w'+e.id]*(100-f['p'+e.id])/((1+(time(e)-x)/86400000)*(1+(used[e.id]||0)))
   let z=es.filter(e=>time(e)>x&&weight(e)>0).sort((a,b)=>weight(b)-weight(a))[0]
   if(!z)break
   used[z.id]=(used[z.id]||0)+1;n++;items.push(`<div><bdi>${h}:00</bdi> · ${esc(z.m)}</div>`)
  }
  if(n)html+=' <hr><b>'+new Date(d+3600000).toISOString().slice(0,10)+'</b>'+items.join('')
 }
 $('#studyPlan').innerHTML='<p>'+t('كل ساعة تشمل 20 دقيقة استرجاع و30 دقيقة تمارين و10 دقائق راحة. اترك ساعة للتنقل.','20 min rappel, 30 min exercices, 10 min pause.','20 min recall, 30 min practice, 10 min break.')+'</p>'+(html||'—');$('#studyPlan').scrollIntoView({block:'start'})
}
const stages={ready:t('جاهزة','Prête','Ready'),open:t('استلام المواضيع وفتح الجلسة','Sujets remis','Papers issued'),received:t('استلام الأوراق','Copies reçues','Scripts received'),closed:t('مغلقة','Clôturée','Closed')}
function roomSummary(e){
 const done=e.r.filter(([r])=>me.records?.['log/'+me.rev+'/'+e.id+'/'+r]?.value?.stage==='closed').length
 return `<div class="secretRow"><b>${date(e.d)} · ${period(e)}</b><div class="row"><progress aria-label="القاعات المغلقة" value="${done}" max="${Math.max(1,e.r.length)}"></progress><small>أُغلقت ${done} من ${e.r.length} قاعات</small></div></div>`
}
function secretary(){
 main.innerHTML=`<h1>${title}</h1><div class="row">${state()} ${esc(me.name)} <small id="sync">${stamp()}</small>${available()?btn('alerts','تنبيهات المناوبة'):''}</div><p>${available()?'تظهر لك كل الفترات وتُحرّر مناوباتك فقط.':'في انتظار اعتماد الجدول'}</p>`+(me.exams||[]).map(e=>`<section class="panel">${roomSummary(e)}${showName(e)}<div class="row">${e.r.map(([r,,n])=>{let z=me.records['log/'+me.rev+'/'+e.id+'/'+r]?.value;return btn('log',esc(r)+' · '+(stages[z?.stage]||'انتظار')+' · '+(z?.papers||0)+' / '+n,me.mine.some(x=>x.id===e.id)?'light':'',e.id+'/'+r)}).join('')}</div></section>`).join('')
}
actions.log=i=>{
 let [exam,r]=i.split('/'),z=me.records['log/'+me.rev+'/'+i],v=z?.value||{},e=me.exams.find(x=>x.id===exam)
 let content=`<p>${esc(e.m)} · ${period(e)} · ${e.r.find(a=>a[0]===r)[2]} ${t('طالب','étudiants','students')}</p>`
 if(!find(exam))return modal(room(r),content+esc([stages[v.stage],v.present,v.absent,v.papers,v.incident].join(' • ')))
 modal(room(r),content+form('log',inLab?t('حفظ محضر تجريبي','Simuler','Save simulation'):t('حفظ المحضر','Enregistrer','Save report'),input('key','',i,'type="hidden"')+input('version','',z?.rev||0,'type="hidden"')+sel('stage',t('سير الاختبار','Déroulement','Exam stage'),stages,v.stage)+['present','absent','papers'].map((k,j)=>input(k,[t('الحضور','Présents','Present'),t('الغياب','Absents','Absent'),t('الأوراق المستلمة','Copies reçues','Scripts received')][j],v[k]||0,'required type="number" min="0"')).join('')+area('incident',t('محضر الحوادث أو الملاحظات','Incidents ou remarques','Incidents or notes'),v.incident,'maxlength="800"')))
}
forms.log=async f=>{let [exam,r]=f.key.split('/');await api('log',{exam,room:r,rev:me.rev,version:+f.version,row:{stage:f.stage,present:+f.present,absent:+f.absent,papers:+f.papers,incident:f.incident}});dlg.close();if(inLab)draw();else await sync(true);note(t('حُفظ المحضر','Rapport enregistré','Report saved'))}
if(!inLab){
token=gated?'':sessionStorage.getItem(key)||localStorage.getItem(key)||''
if(gated&&!token&&!location.hash&&(param.get('level')||param.get('day')))history.replaceState(null,'','#schedule')
if(gated&&token&&!location.hash)history.replaceState(null,'','#student')
if(!token||gated)draw()
if(gated&&programme.root()!=='home'&&!token)identify()
if(gated&&token)programme.fetchInfo()
if(student||token)sync(!!token)
setInterval(()=>{if(!document.hidden&&me)tick()},1000)
setInterval(()=>{if(!document.hidden&&token)sync()},gated?45000:15000)
if(gated)setInterval(()=>{if(!document.hidden)programme.fetchInfo()},65000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(gated){programme.count();programme.fetchInfo()}if(token)sync()}})

}
