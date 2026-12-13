const inLab=window!==window.top&&document.getElementById('trialPayload')!==null
const available=()=>me&&(me.approved||inLab)
const key='ee27-'+role,student=role==='student',faculty=role==='faculty'
let pub={exams:window.januaryDraft||[],approved:false,rev:0},me=null,filter=inLab?'':levels[param.get('level')]?param.get('level'):localStorage.getItem('ee27-level')||'',q='',selected=Number(param.get('day'))>=1&&Number(param.get('day'))<=31&&Number.isInteger(+param.get('day'))?Number(param.get('day')):0,view='list',online=false,reading=false,last='',flat=false,rec=null
const fold=x=>String(x).normalize('NFKC').toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g,'').trim()
const digits=v=>v.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt()&15))
const wordNum=v=>digits(fold(v)).split(/[\s،-]+/).map(x=>({'صفر':0,'واحد':1,'اثنين':2,'اثنان':2,'زوج':2,'ثلاثة':3,'اربعة':4,'خمسة':5,'ستة':6,'سبعة':7,'ثمانية':8,'تسعة':9}[x]??x)).join('')
const dayNow=()=>Math.floor((now()-Date.parse('2027-01-01T00:00:00+01:00'))/86400000)+1
const list=()=>me?me.mine:pub.exams
const find=id=>list().find(e=>e.id===id)
const status=()=>me||pub
const state=()=>inLab?'<span class="tag warn">تجربة خاصة • مسودة غير معتمدة</span>':`<span class="tag ${status().approved?'good':'warn'}">${status().approved?approved:draft}</span>`
const rooms=e=>e.room?room(e.room):e.r.filter(r=>!filter||!r[1]||r[1]===filter).map(([n])=>n).join(' · ')
const labels=e=>e.c.join(' / ')
const showName=e=>`<h3 dir="ltr">${esc(e.m)}</h3>${lang?'':`<div class="muted">${esc(e.ar)}</div>`}`
const matches=(e,s)=>fold([e.ar,e.m,labels(e),rooms(e)].join(' ')).includes(fold(s))
const filtered=()=>list().filter(e=>(me||!filter||e.c.includes(filter))&&matches(e,q))
const soon=es=>es.find(e=>time(e,'b')>now())||es[0]
const leads=()=>[1440,120,30].filter(n=>sessionStorage.getItem(key+'lead'+n)!=='0')
function countdown(e){
 let sec=Math.ceil((time(e)-now())/1000)
 if(sec<=0)return time(e,'b')>now()?t('جارٍ الآن','En cours','In progress'):t('انتهى','Terminé','Ended')
 return (e.d===dayNow()?t('اليوم','Aujourd’hui','Today'):t('القادم','À venir','Upcoming'))+' · '+(sec>=86400?Math.floor(sec/86400)+t(' يوم ',' j ',' d '):'')+String(Math.floor(sec/3600)%24).padStart(2,'0')+':'+String(Math.floor(sec/60)%60).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
}
const clockBox=e=>`<span class="clock" data-count="${e.id}">${countdown(e)}</span>`
function stamp(){if(inLab)return 'محاكاة داخل الإدارة';return online?t('آخر مزامنة','Synchronisé','Last sync')+' '+new Date(synchronized+clock).toLocaleTimeString('en-GB',{timeZone:'Africa/Algiers'}):t('نسخة محلية • بانتظار الاتصال','Copie locale • hors ligne','Local copy • waiting for server')}
function draw(flip=false){
 if(!inLab)shell(!!me)
 if(!student&&!me){main.innerHTML=`<section class="login"><span class="tag">جانفي 2027</span><h1>${title}</h1>${access()}</section>`;return}
 if(me&&role==='secretariat'){secretary();return}
 const a=filtered(),first=soon(selected?a.filter(e=>e.d===selected):a)||soon(a),d=selected||first?.d||5,dates=[...new Set(a.map(x=>x.d))]
 const shown=a.filter(e=>view==='week'?e.d>=d&&e.d<d+7:!selected||e.d===selected)
 const book=`<div class="scene ${flat?'flat':''}" aria-hidden="true"><i class="halo"></i><i class="spark"></i><i class="spark b"></i><div class="book ${flip?'turn':''}"><div><i></i><i></i>${jan} 2027</div><b>${String(d).padStart(2,'0')}</b><span>${day(d)}</span></div></div>`
 const intro=me?`<h1>${esc(me.name)}</h1><p>${esc([levels[me.c]||title,me.track,me.group].filter(Boolean).join(' • '))}</p>${first?`${showName(first)}<b>${date(first.d)} · ${period(first)} · ${esc(room(first.room))}</b><div>${clockBox(first)}</div>`:t('القاعة في انتظار الاعتماد','Affectation en attente','Awaiting approval')}`:`<h1>${title}</h1><p>${t('السداسي الأول','Premier semestre','First semester')} · <bdi dir="ltr">2026 / 2027</bdi> · <bdi style="white-space:nowrap">${jan} 2027</bdi></p><div class="row"><select id="level" aria-label="Level">${options({'':t('اختر مستواك','Choisir le niveau','Choose your level'),...levels},filter)}</select>${btn('saveLevel',t('تذكّر اختياري','Mémoriser','Remember'),'thin')}</div>${filter&&first?`<div class="row"><strong dir="ltr">${esc(first.m)}</strong>${period(first)} · ${date(first.d)}</div>`:`<small>${t('استعرض البرنامج العام أو ادخل لعرض قاعتك بعد الاعتماد.','Consultez le programme général.','Explore the public timetable. Sign in for confirmed rooms.')}</small>`}`
 main.innerHTML=`<div class="paper">جامعة قاصدي مرباح ورقلة • كلية العلوم التطبيقية • الهندسة الكهربائية • ${esc(levels[filter])}</div><section class="hero"><div><div class="row">${state()}<small>${t('توقيت الجزائر','Heure d’Alger','Algiers time')} · <span id="sync">${stamp()}</span></small></div>${intro}<div class="row">${!me?btn('share',t('مشاركة الرابط','Partager','Share'),'light'):''}${inLab?'':btn('print',t('طباعة','Imprimer','Print'))}${btn('flat',flat?'3D':'2D','thin')}${available()?btn('alerts',t('التنبيهات','Alertes','Alerts'),'primary')+(faculty?btn('pdf',inLab?'معاينة الاستدعاء':'الاستدعاء PDF'):btn('voice',t('اسأل بالصوت','Parler','Ask by voice'))):''}</div></div>${book}</section>
 ${me&&!available()?'<p class="panel">لم تُعتمد التعيينات الشخصية بعد.</p>':`<div class="bar row"><input id="search" type="search" placeholder="${t('بحث عن مقياس أو قاعة…','Module ou salle…','Search module or room…')}" value="${esc(q)}">
 ${btn('day',t('الكل','Tout','All'),'list'===view&&!selected?'active':'',0)}${btn('today',t('اليوم','Aujourd’hui','Today'))}${btn('week',t('أسبوع','Semaine','Week'),view==='week'?'active':'')}${btn('plan',t('خطة المراجعة','Révisions','Study plan'),'light',0).repeat(student&&!!(filter||me)?1:0)}
 <small>${shown.length} / ${a.length}</small></div>
 <div class="days">${dates.map(n=>btn('day',`${day(n)}<b>${n}</b>${jan}`,n===selected?'active':'',n)).join('')}</div>
 <div class="grid">${shown.map(card).join('')||`<p class="panel">${t('لا توجد اختبارات مطابقة','Aucun examen','No matching exams')}</p>`}</div>`}`
 if($('#level'))$('#level').onchange=e=>{filter=e.target.value;selected=0;q='';view='list';change()}
 const search=$('#search')
 if(search)search.oninput=()=>{q=search.value;selected=0;view='list';const pos=search.selectionStart;draw();$('#search').focus({preventScroll:true});$('#search').setSelectionRange(pos,pos)}
 let x=0;$('.scene').ontouchstart=e=>x=e.touches[0].clientX
 $('.scene').ontouchend=e=>{let dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>40){let n=dates[dates.indexOf(d)+Math.sign(dx)*(lang?-1:1)];if(n)actions.day(n)}}
 const act=$('.days .active');if(act)act.parentElement.scrollLeft+=act.getBoundingClientRect().left+act.offsetWidth/2-innerWidth/2
}
function card(e){
 return `<article class="exam"><div class="row spread"><strong>${date(e.d)}</strong><b class="tag">${period(e)}</b></div>${showName(e)}<div class="row"><span class="tag" dir="ltr">${esc(labels(e))}</span>${e.c.length>1?t('مشترك','Commun','Shared'):''}${clockBox(e)}</div>${e.room?`<div class="room">${esc(room(e.room))}</div>`:`<small>${t('قاعات المستوى','Salles','Group rooms')} &nbsp; <bdi dir="ltr">${esc(rooms(e))}</bdi></small>`}<div class="row">${btn('detail',t('التفاصيل','Détails','Details'),'light',e.id)}${btn('speak',t('اسمع الموعد','Écouter','Listen'),'thin',e.id)}${btn('stop','■ '+t('إيقاف','Stop','Stop'),'thin')}</div></article>`
}
function link(){let u=new URL('./',location.href);if(filter&&!me)u.searchParams.set('level',filter);if(selected&&!me)u.searchParams.set('day',selected);if(lang)u.searchParams.set('lang',langs[lang]);return u.href}
function change(){if(!me)history.pushState({filter,q,view,selected},'',link());draw(true)}
window.onpopstate=e=>{if(dlg.open)dlg.close();if(!me){let o=e.state||{};filter=o.filter||'';q=o.q||'';selected=o.selected||0;view=o.view||'list';draw()}}
if(!inLab)history.replaceState({filter,q,view,selected},'')
Object.assign(actions,{
 day:i=>{selected=+i;view='list';change()},week:()=>{view='week';selected=selected||soon(filtered())?.d||5;change()},
 today:()=>{selected=dayNow();view='list';if(selected<1||selected>31){selected=0;return note(t('اليوم خارج دورة جانفي','Hors session','Outside January session'))}change()},
 saveLevel:()=>{localStorage.setItem('ee27-level',filter);note(filter?'✓ '+levels[filter]:'✓')},
 share:async()=>{if(navigator.share)await navigator.share({title:title+' • '+(pub.approved?approved:draft),url:link()});else{await navigator.clipboard.writeText(link());note('✓ '+link())}},
 print:()=>window.print(),flat:()=>{flat=!flat;draw()},stop:()=>window.speechSynthesis?.cancel(),
 speak:id=>say(speech(find(id))),
 detail:id=>{let e=find(id);modal(date(e.d),`<div class="stack">${state()}${showName(e)}<h2>${period(e)}</h2>${clockBox(e)}
 ${e.room?`<strong class="room">${esc(room(e.room))}</strong>`:`<p>${t('القاعات حسب المستوى • القاعة الشخصية في انتظار التحقق والاعتماد','Salles du niveau • attribution personnelle après validation','Group rooms • personal allocation requires verification and approval')}<br><bdi>${esc(rooms(e))}</bdi></p>`}
 <div class="row">${btn('speak',t('اسمع الموعد','Écouter','Listen'),'primary',id)}${btn('stop','■ '+t('إيقاف','Arrêter','Stop'))}</div>
 ${available()?btn('map',t('أين قاعتي؟','Ma salle','Find my room'),'light',id)+btn('ics',inLab?'معاينة التقويم':t('أضف إلى تقويمي','Calendrier','Add to calendar'),'',id)+(faculty?form('request',inLab?'تجربة تسجيل التعذّر': 'إبلاغ الإدارة بالتعذر',input('exam','',id,'type="hidden"')+area('reason','السبب','','required maxlength="300"')):''):''}</div>`)},
 map:async id=>{let r=find(id).room,m=await api('map',{room:r});modal(room(r),`<p>${esc(m.text)}</p>${m.url?`<div class="map"><img src="${esc(m.url)}" alt="مخطط القاعة"><i class="pin" style="left:${+m.x}%;top:${+m.y}%"></i></div><a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">تكبير المخطط</a>`:''}`)},
 ics:id=>{const e=find(id),stamp=x=>new Date(x).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),clean=x=>x.replace(/\\/g,'\\\\').replace(/([,;])/g,'\\$1').replace(/[\r\n]+/g,'\\n')
 download(id+'.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//UKMO//EE27//AR','BEGIN:VEVENT','UID:'+role+'-'+id+'@ee.ukmo','SEQUENCE:'+me.rev,'DTSTAMP:'+stamp(now()),'DTSTART:'+stamp(time(e)),'DTEND:'+stamp(time(e,'b')),'SUMMARY:'+clean(e.m),'LOCATION:'+clean(room(e.room)),...leads().flatMap(n=>['BEGIN:VALARM','TRIGGER:-PT'+n+'M','ACTION:DISPLAY','DESCRIPTION:Exam','END:VALARM']),'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar')},
 pdf:async()=>{let f=await api('document',{rev:me.rev});download('Convocation-'+me.rev+'.pdf',Uint8Array.from(atob(f.pdf),c=>c.charCodeAt(0)),'application/pdf')}
})
forms.request=async f=>{await api('request',{...f,rev:me.rev});dlg.close();note('سُجّل الطلب')}
function say(v){if(!window.speechSynthesis)return note(v);actions.stop();let a=new SpeechSynthesisUtterance(v);a.lang=['ar-DZ','fr-FR','en-GB'][lang];speechSynthesis.speak(a)}
function speech(e){return [inLab?'تجربة خاصة. مسودة غير معتمدة':status().approved?approved:draft,lang?e.m:e.ar,date(e.d),e.a,e.b,e.room?room(e.room):t('قاعات المستوى','Salles','Group rooms')+' '+rooms(e)].join('، ')}
function access(){return `<p>${t('استخدم رمز التفعيل الفردي الذي تسلّمته من القسم بعد التحقق من هويتك. الرمز صالح مرة واحدة.','Utilisez votre code personnel à usage unique fourni par le département.','Use the one-time code issued by the department after identity verification.')}</p>`+form('activate',t('تفعيل حسابي','Activer','Activate'),(student?input('name',t('الاسم الكامل أو رقم التسجيل','Nom ou matricule','Full name or registration number'),'','autocomplete="off"')+input('reg',t('رقم التسجيل','Matricule','Registration number'),'','inputmode="numeric" dir="ltr" autocomplete="off"')+`<div class="row">${btn('dictate',t('إملاء صوتي','Dicter','Dictate'),'light')}${btn('halt','■')}${btn('erase',t('مسح','Effacer','Clear'))}<span id="mic"></span></div>`:'')+input('code',t('رمز التفعيل','Code','Activation code'),'','required type="password" autocomplete="one-time-code" dir="ltr"')+check('trusted',t('حفظ الجلسة على جهازي الشخصي','Appareil personnel','Remember on my personal device')))+`<small>${t('إلغاء الربط أو تغيير الجهاز يتطلب رمزًا جديدًا.','Un nouveau code est nécessaire après déconnexion.','Signing out requires a new code.')}</small>`}
actions.login=()=>modal(t('جدولي الشخصي','Mon planning','My schedule'),access())
function listen(callback){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!R)return note(t('الإملاء غير متاح. استعمل الكتابة.','Dictée indisponible','Voice input unavailable'))
 if(!confirm(t('قد يعالج مزوّد المتصفح الصوت على خوادمه. المنصة لا تحفظ التسجيل. تشغيل الميكروفون؟','Le navigateur peut transmettre votre voix pour transcription. Continuer ?','Your browser may send audio for transcription. Continue?')))return
 stopMic();rec=new R();rec.lang=['ar-DZ','fr-FR','en-GB'][lang];let m=$('#mic');m.textContent='● '+t('أستمع…','Écoute…','Listening…')
 rec.onresult=e=>callback(e.results[0][0].transcript.trim());rec.onend=()=>m.textContent='';rec.onerror=()=>note(t('تعذّر الإملاء. اكتب يدويًا.','Échec de la dictée','Please type instead'));rec.start()
 stopMic=()=>{if(rec){rec.onresult=null;rec.abort();rec=null}}
}
actions.halt=()=>stopMic()
actions.erase=()=>{stopMic();$('#activate').reset()}
actions.dictate=()=>listen(v=>{let n=wordNum(v),a=$('#activate');a.elements[/^\d+$/.test(n)?'reg':'name'].value=/^\d+$/.test(n)?n:v;note(t('راجع النص قبل التفعيل','Vérifiez avant validation','Review before activation'))})
actions.voice=()=>modal(t('اسأل عن موعدك','Mon prochain examen','Ask about exams'),form('ask',t('عرض','Afficher','Show'),input('q',t('واش عندي غدوة؟ • وين نمتحن بايثون؟','Demain • Python','Tomorrow • Python'))+`<div class="row">${btn('askmic','🎙 '+t('تحدّث','Parler','Speak'))}${btn('halt','■')}<span id="mic"></span></div>`+check('say',t('اقرأ النتيجة','Lire','Read aloud'),true))+'<div id="answer"></div>')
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
function forget(){localStorage.removeItem(key);sessionStorage.removeItem(key);sessionStorage.removeItem(key+'voice');token='';me=null;stopMic();actions.stop();dlg.close();filter='';selected=0;q='';draw()}
actions.logout=async()=>{if(!confirm(t('إلغاء ربط هذا الجهاز؟ ستحتاج رمزًا جديدًا.','Se déconnecter et révoquer cet appareil ?','Revoke this device? You will need a new code.')))return;await api('logout');forget();location.replace(base+(student?'':role+'/'))}
forms.activate=async f=>{
 let reg=digits(f.reg||'').replace(/\s/g,''),name=f.name?.trim()||''
 if(student&&(!reg&&!name||reg&&!/^\d+$/.test(reg)))throw Error('تحقّق من الاسم أو رقم التسجيل')
 token=(await api('activate',{code:f.code.trim().toLowerCase(),name,reg})).token
 ;(f.trusted?localStorage:sessionStorage).setItem(key,token);dlg.close();filter='';q='';selected=0;await sync(true)
}
let fetching=false
async function sync(force=false){
 if(fetching&&!force)return
 fetching=true;let sent=token
 try{
  const data=await api(sent?'me':'public')
  if(sent!==token)return
  let changed=sent?(!me||data.rev!==me.rev||JSON.stringify(data.records)!==JSON.stringify(me.records)):data.rev!==pub.rev
  let newer=me&&data.rev!==me.rev
  if(sent)me=data;else pub=data
  online=true
  if(newer){dlg.close();actions.stop();note('تم تحديث الجدول')}
  if(changed||force){const typing=document.activeElement?.id==='search';draw();if(typing)$('#search')?.focus({preventScroll:true})}
 }catch(e){
  if(token&&e.message.includes('التحقق')){forget();note(e.message)}
  else{online=false;if(force){draw();note(t('تعذرت المزامنة. تحقّق من الاتصال.','Hors ligne','Offline'))}}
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
 all('[data-count]').forEach(b=>{let e=find(b.dataset.count);if(e)b.textContent=countdown(e)})
 if(!online||!me?.approved||!sessionStorage.getItem(key+'voice')||Date.now()-synchronized>45000)return
 let messages=[]
 for(let e of me.mine)for(let n of leads()){
  let x=time(e)-now()-n*60000,k=key+me.rev+e.id+n
  if(x<=0&&x>-60000&&!sessionStorage.getItem(k)){sessionStorage.setItem(k,'1');messages.push(speech(e))}
 }
 if(messages.length)say(messages.join('، '))
}
actions.plan=()=>{
 const es=filtered().filter(e=>time(e)>now())
 if(!es.length)return note(t('لا توجد اختبارات قادمة','Aucun examen','No upcoming exams'))
 modal(t('خطة المراجعة','Révisions','Study plan'),state()+form('study',t('احسب الخطة','Calculer','Calculate'),input('hours',t('عدد الساعات المتاحة يوميًا','Heures par jour','Hours per day'),2,'type="number" min="1" max="10" required')+input('start',t('أول يوم متاح','Dès le','First available date'),new Date(now()+3600000).toISOString().slice(0,10),'type="date" required')+es.map(e=>`<details><summary>${esc(e.m)}</summary>${input('d'+e.id,t('الصعوبة 1–5','Difficulté','Difficulty'),3,'type="number" min="1" max="5"')}${input('p'+e.id,t('الإنجاز %','Progrès %','Progress %'),0,'type="number" min="0" max="100"')}${input('w'+e.id,t('المعامل','Coefficient','Weight'),1,'type="number" min="1" max="20"')}</details>`).join(''))+'<div id="studyPlan"></div>')
}
forms.study=f=>{
 let es=filtered(),used={},html='',start=Math.max(Date.parse(f.start+'T00:00:00+01:00'),Math.floor((now()+3600000)/86400000)*86400000-3600000)
 for(let d=start;d<=Math.max(...es.map(e=>time(e)));d+=86400000){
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
 $('#studyPlan').innerHTML='<p>'+t('كل ساعة تشمل 20 دقيقة استرجاع و30 دقيقة تمارين و10 دقائق راحة. اترك ساعة للتنقل.','20 min rappel, 30 min exercices, 10 min pause.','20 min recall, 30 min practice, 10 min break.')+'</p>'+(html||'—');$('#studyPlan').scrollIntoView()
}
const stages={ready:'جاهزة',open:'استلام المواضيع وفتح الجلسة',received:'استلام الأوراق',closed:'مغلقة'}
function secretary(){
 main.innerHTML=`<h1>${title}</h1><div class="row">${state()} ${esc(me.name)} <small id="sync">${stamp()}</small>${available()?btn('alerts','تنبيهات المناوبة'):''}</div><p>${available()?'تظهر لك كل الفترات وتُحرّر مناوباتك فقط.':'في انتظار اعتماد الجدول'}</p>`+(me.exams||[]).map(e=>`<section class="panel"><b>${date(e.d)} · ${period(e)}</b>${showName(e)}<div class="row">${e.r.map(([r,,n])=>{let z=me.records['log/'+me.rev+'/'+e.id+'/'+r]?.value;return btn('log',esc(r)+' · '+(stages[z?.stage]||'انتظار')+' · '+(z?.papers||0)+' / '+n,me.mine.some(x=>x.id===e.id)?'light':'',e.id+'/'+r)}).join('')}</div></section>`).join('')
}
actions.log=i=>{
 let [exam,r]=i.split('/'),z=me.records['log/'+me.rev+'/'+i],v=z?.value||{},e=me.exams.find(x=>x.id===exam)
 let content=`<p>${esc(e.m)} · ${period(e)} · ${e.r.find(a=>a[0]===r)[2]} طالب</p>`
 if(!find(exam))return modal(room(r),content+esc([stages[v.stage],v.present,v.absent,v.papers,v.incident].join(' • ')))
 modal(room(r),content+form('log',inLab?'حفظ محضر تجريبي':'حفظ المحضر',input('key','',i,'type="hidden"')+input('version','',z?.rev||0,'type="hidden"')+sel('stage','سير الاختبار',stages,v.stage)+['present','absent','papers'].map((k,j)=>input(k,['الحضور','الغياب','الأوراق المستلمة'][j],v[k]||0,'required type="number" min="0"')).join('')+area('incident','محضر الحوادث أو الملاحظات',v.incident,'maxlength="800"')))
}
forms.log=async f=>{let [exam,r]=f.key.split('/');await api('log',{exam,room:r,rev:me.rev,version:+f.version,row:{stage:f.stage,present:+f.present,absent:+f.absent,papers:+f.papers,incident:f.incident}});dlg.close();await sync(true)}
if(!inLab){
token=sessionStorage.getItem(key)||localStorage.getItem(key)||''
if(!token)draw()
if(student||token)sync(!!token)
setInterval(tick,1000);setInterval(()=>{if(!document.hidden&&(student||token))sync()},15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(token||student))sync()})

}
