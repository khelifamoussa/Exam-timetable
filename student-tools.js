'use strict'
const studyGuide=(()=>{
 const steps=[
 [t('تحقّق من موعدك','Vérifiez la date','Check your exam time'),t('اختر مستواك وتخصصك. راجع اليوم والساعة بتوقيت الجزائر، ثم احفظ نسخة محدثة.','Vérifiez le niveau, la spécialité et l’heure locale.','Filter by your level and track. Save the latest times in Algerian local time.')],
 [t('خطط للوصول مبكرًا','Arrivez en avance','Plan to arrive early'),t('اترك وقتًا للطريق والعثور على القاعة قبل بدء الاختبار.','Prévoyez le trajet et la recherche de la salle.','Allow time for travel and for locating your room before the start.')],
 [t('جهّز بطاقة الطالب','Préparez votre carte','Bring your student card'),t('أحضر بطاقة الطالب أو وثيقة الهوية المطلوبة وقدّمها للأستاذ المراقب.','Présentez votre carte ou la pièce demandée au surveillant.','Show the invigilator your student card or the required identification.')],
 [t('تأكّد من القاعة','Confirmez la salle','Confirm your room'),t('بعد النشر، افتح توزيع القاعات بحسابك وتحقق من القاعة لكل مقياس.','Après publication, vérifiez votre salle pour chaque module.','After publication, check your own room for each exam in the student area.')],
 [t('تابع مستجدات القسم','Suivez les annonces','Read department updates'),t('راجع تنبيهات المنصة قبل الخروج، خصوصًا إذا كنت تعتمد على نسخة مطبوعة.','Relisez les annonces avant votre départ.','Check for changes before you leave, especially if using a printout.')]
 ]
 actions.studyGuide=()=>modal(t('دليل الطالب للاختبارات','Guide des examens','Student exam guide'),'<div class="guideSteps">'+steps.map(([h,d],i)=>`<details ${!i?'open':''}><summary><b>0${i+1}</b> ${h}</summary><p>${d}</p></details>`).join('')+'</div>')
 let pending=false
 const title=t('توزيع القاعات','Salles','Room assignments')
 actions.seats=()=>{
  if(!programme.approved())return modal(title,programme.notice())
  if(!me){pending=true;return identify()}
  if(!me.approved)return modal(title,waitingRooms())
  const choices=Object.fromEntries(me.mine.flatMap(e=>e.c).map(c=>[c.split('-')[0],c.split('-')[0]]))
  const track=me.track||levels[me.c]
  const any=t('الكل','Tous','All')
  modal(title,`<div class="roomFilter">${sel('cycle',t('المستوى','Niveau','Level'),{'':any,...choices})}${sel('specialty',t('التخصص','Spécialité','Specialisation'),{'':any,own:track})}${input('registration',t('رقم تسجيلي','Mon matricule','My registration number'),'','inputmode="numeric" autocomplete="off"')}</div><div id="myRooms" aria-live="polite"></div>`)
  const paint=()=>{
   const c=$('[name=cycle]').value,r=digits($('[name=registration]').value.trim()),own=$('[name=specialty]').value
   const list=me.mine.filter(e=>e.room&&(!r||String(me.reg)===r)&&(!c||e.c.some(x=>x.split('-')[0]===c))&&(!own||e.c.includes(me.c)))
   $('#myRooms').innerHTML=list.length?`<table><thead><tr><th>${t('المقياس','Module','Module')}</th><th>${t('الموعد','Date','Date')}</th><th>${t('القاعة','Salle','Room')}</th></tr></thead><tbody>${list.map(e=>`<tr><td dir="ltr">${esc(e.m)}</td><td>${date(e.d)}<br>${period(e)}</td><td>${esc(room(e.room))}</td></tr>`).join('')}</tbody></table>`:t('لا يوجد توزيع مطابق في جدولك.','Aucune salle correspondante.','No matching room on your schedule.')
  }
  $('.roomFilter').oninput=paint;paint()
 }
 dlg.addEventListener('close',()=>{if(!dlg.open)pending=false})
 return {continueLogin:()=>{if(pending){pending=false;setTimeout(()=>{if(me)actions.seats()},30)}}}
})()
