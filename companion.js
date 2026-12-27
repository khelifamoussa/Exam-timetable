'use strict'
// Study tools are limited to the authenticated, in-memory student projection.
const companion=(()=>{
 const title=t('مساعد الطالب','Assistant étudiant','Electra Assistant')
 const news=t('التنبيهات','Notifications','Notifications')
 const planner=t('خطة المراجعة','Révisions','Study plan'),tasks=t('مهام اليوم','Tâches du jour','Today’s tasks')
 const next=()=>me?.mine.find(e=>time(e,'b')>now())
 const left=()=>me?.mine.filter(e=>time(e,'b')>now())||[]
 const ended=t('انتهت اختباراتك لهذه الدورة.','Vos examens sont terminés.','Your exams have ended.')
 let mode='list',pending='',todos=[],announced='',sent=new Set()
 function reset(){mode='list';pending='';todos=[];announced='';sent.clear();document.body.classList.remove('deepFocus')}
 function enter(k){if(me)return actions[k]();pending=k;identify()}
 actions.focusEntry=()=>enter('progress')
 actions.askEntry=()=>enter('assistant')
 actions.planEntry=()=>enter('plan')
 actions.reminderEntry=()=>enter('messages')
 dlg.addEventListener('close',()=>{if(!me&&!dlg.open)pending='';if(!dlg.open)document.body.classList.remove('deepFocus')})
 function welcome(){
  const k=pending;pending=''
  const owner=me
  setTimeout(()=>{if(me===owner&&k&&!dlg.open)actions[k]()},90)
 }
 const count=()=>`<div class="stamp27"><span>${t('المنتهية','Terminés','Completed')} · ${me.mine.length-left().length}</span><span>${t('الاختبارات','Examens','Exams')} · ${me.mine.length}</span><span>${t('المتبقية','Restants','Remaining')} · ${left().length}</span>${me.group?'<span>'+t('الفوج','Groupe','Group')+' · '+esc(me.group)+'</span>':''}</div>`
 const tools=()=>`<div class="console27 noprint">${[['assistant','voice',title],['plan','plan',planner],['progress','timer',t('التركيز','Minuteur','Focus')],['daily','progress',tasks],['messages','alerts',news+(me.notices?.length?' · '+me.notices.length:'')]].map(([k,icon,s])=>btn(k,jewel(icon)+s)).join('')}</div>`
 const modes=()=>`<div class="switch27">${['list','calendar','timeline','table'].map((x,i)=>`<button type="button" data-a="layout" data-i="${x}" aria-pressed="${mode===x}">${[t('البطاقات','Cartes','Cards'),t('التقويم','Calendrier','Calendar'),t('التسلسل الزمني','Chronologie','Timeline'),t('الجدول','Tableau','Table')][i]}</button>`).join('')}</div>`
 function calendar(){
  const days=t(['أحد','إثن','ثلا','أرب','خمي','جمع','سبت'],['Di','Lu','Ma','Me','Je','Ve','Sa'],['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])
  return `<h3>${monthLabel}</h3><div class="calendar27">${days.map(d=>'<b>'+d+'</b>').join('')}${'<i></i>'.repeat(new Date(Date.UTC(2027,0,1)).getUTCDay())}${Array.from({length:31},(_,i)=>{
   const day=i+1,a=filtered().filter(e=>e.d===day)
   return a.length?btn('day',day+'<small>'+esc(a[0].a)+(a.length>1?' +':'')+'</small>',day===selected?'active':'',day):'<span>'+day+'</span>'
  }).join('')}</div>`
 }
 actions.layout=k=>{
  if(!me)return
  if(k==='table'){location.hash='schedule';return}
  mode=k;draw();$('#schedule')?.scrollIntoView({block:'start'})
 }
 function bind(){
  const s=$('#schedule')
  if(!s)return
  s.dataset.mode=mode
  $('.scheduleTabs',s).insertAdjacentHTML('beforebegin',modes())
  if(mode==='calendar')$('.days',s).outerHTML=calendar()
  const e=next()
  announced=e?.id||''
  all('article.exam',s).forEach(a=>{const x=find($('[data-a=detail]',a)?.dataset.i)
   if(!x)return
   a.classList.toggle('finished',time(x,'b')<=now())
   a.classList.toggle('upcoming',x.id===e?.id)
   if(time(x,'b')<=now())a.insertAdjacentHTML('beforeend','<small>'+t('انتهى','Terminé','Completed')+'</small>')
  })
  update()
 }
 function update(){
  if(!me||document.hidden)return
  const e=next(),el=$('.eta27')
  if(el&&announced!==(e?.id||'')){if(!dlg.open)draw();return}
  if(el&&e){
   const secs=Math.ceil((time(e)-now())/1000)
   el.style.setProperty('--accent27',secs<=0?'#08724c':secs<=10800?'#b24f04':secs<=86400?'#7442a1':secs<=259200?'#146bb6':'#006661')
   if(secs<=0)el.textContent=t('الاختبار جارٍ الآن','Examen en cours','Exam in progress')
   else{
    const names=t(['يوم','ساعة','دقيقة','ثانية'],['Jours','Heures','Min','Sec'],['Days','Hours','Min','Sec'])
    if(!el.children.length)el.innerHTML=names.map(n=>'<span><b></b><small>'+n+'</small></span>').join('')
    const parts=[Math.floor(secs/86400),Math.floor(secs/3600)%24,Math.floor(secs/60)%60,secs%60]
    all('b',el).forEach((b,i)=>{if(b.textContent!==pad(parts[i]))b.textContent=pad(parts[i])})
   }
  }
  if(e&&!inLab&&sessionStorage.getItem('localReminder27')==='on'&&window.Notification?.permission==='granted'){
   const mins=(time(e)-now())/60000
   for(const n of leads())if(mins<=n&&mins>n-1&&!sent.has(e.id+n)){
    sent.add(e.id+n)
    navigator.serviceWorker?.ready.then(reg=>{if(me)reg.showNotification('Electra 3D',{body:t('اقترب موعد اختبارك. راجع فضاء الطالب.','Un examen approche.','An exam is coming up.'),tag:'exam'+n})})
   }
  }
 }
 setInterval(update,1000)
 const summary=e=>e?`${showName(e)}${date(e.d)} · ${period(e)}<p>${e.room?esc(room(e.room)):roomHint()}</p>`:ended
 const questions=[
  t('اختباري القادم','Prochain examen','My next exam'),t('كم بقي؟','Temps restant','Time left'),t('أين قاعتي؟','Ma salle','My room'),t('كيف أصل؟','Itinéraire','Directions'),t('هذا الأسبوع','Cette semaine','This week'),t('عدد الاختبارات المتبقية','Examens restants','Exams remaining'),t('تغييرات المواعيد','Modifications','Schedule changes'),t('تنظيم المراجعة','Organiser les révisions','Organise my study time')
 ]
 const changes=()=> (me.changes||[]).map(c=>{const e=find(c.id);return !e?'':`<div class="status27">${showName(e)}<del>${date(c.before.d)} · ${period(c.before)}</del><br>${date(e.d)} · ${period(e)}<br><small>${new Date(c.at).toLocaleString(langs[lang],{timeZone:'Africa/Algiers'})}</small></div>`}).join('')||t('لا يوجد تعديل مسجّل لمواعيدك.','Aucun changement enregistré.','No recorded changes.')
 actions.assistant=()=>{
  if(!me)return
  modal(title,`<div class="assistant27"><strong dir="ltr">ELECTRA AI · ${t("مساعد محلي","Assistant local","Local assistant")}</strong><div class="answer27" aria-live="polite"></div><div class="row">${questions.map((s,i)=>btn('response',s,'light',i)).join('')}</div>${form('consult',t('اسأل','Demander','Ask'),input('question',t('اسأل عن برنامجك','Votre question','Ask about your own schedule'),'','required maxlength="140" dir="auto"'))}</div>`)
  actions.response(0)
 }
 actions.response=i=>{
  const e=next(),box=$('.answer27')
  if(!box||!me)return
  all('[data-a=response]',dlg).forEach(b=>b.classList.toggle('active',b.dataset.i==i))
  const a=left().filter(x=>time(x)<now()+604800000)
  box.innerHTML=[
   summary(e),e?countdown(e)||t('جارٍ الآن','En cours','In progress'):ended,
   e?.room?esc(room(e.room)):e?roomHint():ended,
   e?.room?btn('myRoute',questions[3],'primary',e.id):e?roomHint():ended,
   a.map(summary).join('<hr>')||t('لا اختبار خلال الأيام السبعة المقبلة.','Aucun examen dans les sept jours.','No exams in the next seven days.'),
   count(),changes(),btn('plan',planner,'primary')+btn('progress',tasks,'light')
  ][i]||t('اختر سؤالًا أعلاه أو اكتب اسم المقياس.','Choisissez une question ou un module.','Pick a question or enter a module name.')
 }
 forms.consult=f=>{
  const s=fold(f.question).replace(/[؟?]/g,'')
  if(!s||!me)return
  const span=digits(s).match(/(\d+|خمسة|خمس|five|cinq)\s*(?:ايام|يوم|jours?|days?)/i)
  if(span&&/مراجع|خطه|خطة|دراس|study|plan|révis/.test(s)){
   focusState.values.span=String(Math.min(31,Math.max(1,+span[1]||5)))
   actions.plan()
   $('#study')?.requestSubmit()
   return
  }
  const a=me.mine.filter(e=>matches(e,s)||s.includes(fold(e.m))||e.ar&&s.includes(fold(e.ar)))
  if(a.length){$('.answer27').innerHTML=a.map(summary).join('<hr>');return}
  const keys=[/مراجع|دراس|study|révis/,/تغير|تعديل|تأج|chang|modifi/,/عدد|كم اختبار|many|combien/,/اسبوع|week|semaine/,/اصل|طريق|اتجاه|direction|itin/,/قاعة|قاعتي|salle|room/,/بقي|متبقي|left|reste|temps/,/موعد|قادم|next|prochain/]
  const idx=keys.findIndex(r=>r.test(s));actions.response(idx<0?-1:7-idx)
 }
 actions.daily=()=>{
  if(!me)return
  modal(tasks,`<div class="todo27"><progress max="${todos.length||1}" value="${todos.filter(t=>t.done).length}"></progress>
   ${todos.map((v,i)=>`<label><input type="checkbox" data-i="${i}" ${v.done?'checked':''}><span>${esc(v.s)}</span>${btn('removeTodo','×','thin',i)}</label>`).join('')}
   ${form('addTodo',t('إضافة','Ajouter','Add'),input('task',t('مهمة للجلسة الحالية','Tâche de cette session','Task for this session'),'','required maxlength="110" dir="auto"'))}
   <div class="row">${btn('progress',t('التركيز والتقدّم','Minuteur et progression','Focus and progress'),'primary')+btn('plan',planner,'light')}</div></div>`)
  for(const el of all('.todo27 input[type=checkbox]'))el.onchange=()=>{todos[+el.dataset.i].done=el.checked;$('.todo27 progress').value=todos.filter(t=>t.done).length}
 }
 forms.addTodo=f=>{if(f.task.trim()&&todos.length<100)todos.push({s:f.task.trim(),done:false});actions.daily()}
 actions.removeTodo=i=>{todos.splice(+i,1);actions.daily()}
 const tool=actions.tool
 actions.tool=k=>k==='alerts'&&me?actions.messages():tool(k)
 actions.messages=()=>{
  if(!me)return
  const lines=(me.notices||[]).map(n=>`<article class="status27"><bdi>${esc(n.text)}</bdi><br><small>${new Date(n.at).toLocaleString(langs[lang],{timeZone:'Africa/Algiers'})}</small></article>`).join('')
  modal(news,`<div class="panel27">${lines}${roomHint()}<h3>${questions[6]}</h3>${changes()}
   <small>${t('تعمل التذكيرات أثناء فتح الصفحة. أضف الاختبارات إلى تقويم الهاتف للتذكير خارجها.','Rappels pendant la consultation. Utilisez votre calendrier pour les rappels hors ligne.','Reminders work while this page is open. Use your calendar for reminders outside the app.')}</small>
   <div class="row">${!window.trial27&&!inLab&&'Notification' in window&&'serviceWorker' in navigator?btn('localAlerts',sessionStorage.getItem('localReminder27')==='on'?t('إيقاف التذكير','Désactiver','Disable reminders'):t('تفعيل التذكير','Activer','Enable reminders'),'primary'):''}${next()?btn('ics',t('إضافة القادم للتقويم','Ajouter au calendrier','Add next to calendar'),'light',next().id):''}</div></div>`)
 }
 actions.localAlerts=async()=>{
  if(sessionStorage.getItem('localReminder27')==='on')sessionStorage.removeItem('localReminder27')
  else if(await Notification.requestPermission()==='granted')sessionStorage.setItem('localReminder27','on')
  else return note(t('لم تسمح بالإشعارات.','Autorisation refusée.','Notifications not permitted.'))
  actions.messages()
 }
 return {bind,count,tools,reset,welcome}
})()
