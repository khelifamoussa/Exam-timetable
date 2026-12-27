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
 const routeLabel=t('كيف أصل إلى قاعتي؟','Accès à ma salle','Directions to my room')
 actions.myRoute=async id=>{
  const owner=me,e=owner?.mine.find(x=>x.id===id)
  if(!owner?.approved||!e?.room||!programme.approved())return modal(title,programme.notice())
  const r=e.room
  let m=Object.hasOwn(owner.directions||{},r)?owner.directions[r]:null
  if(!m&&token){
   try{m=await api('map',{room:r})}catch(err){if(!err.status)throw err}
  }
  if(owner!==me||!me.approved||!programme.approved())return
  const none=t('لم يُنشر مخطط لهذه القاعة بعد. راجع لوحة التوجيه عند المدخل أو اسأل أمانة الاختبارات.','Plan indisponible. Consultez l’affichage à l’entrée ou le secrétariat.','No map has been published for this room. Check the entrance notices or ask the exam office.')
  const url=typeof m?.url==='string'&&/^(https:\/\/|data:image\/(?:jpeg|png);base64,)/i.test(m.url)?m.url:''
  const position=v=>Math.min(100,Math.max(0,Number(v)||0))
  const path=Array.isArray(m?.path)&&m.path.length>1?m.path.map(p=>position(p[0])+','+position(p[1])).join(' '):''
  const details=[m?.building,m?.floor,m?.entry].filter(Boolean).map(esc).join(' · ')
  const link=/^https:\/\/(?:www\.)?(?:google\.com\/maps\/|maps\.app\.goo\.gl\/|www\.openstreetmap\.org\/|openstreetmap\.org\/)/i.test(m?.link||'')?m.link:''
  modal(routeLabel,`<div class="routeCard"><strong>${lineIcon('pin',26)} ${esc(room(r))}</strong>${showName(e)}
    <div>${date(e.d)} · ${period(e)}</div></div>
   ${details?`<div class="path27">${details}</div>`:''}${link?`<a href="${esc(link)}" target="_blank" rel="noreferrer">${t('فتح الخريطة','Carte','Open map')}</a>`:''}
   ${m?.text?`<ol class="wayText">${m.text.split(/\r?\n/).filter(z=>z.trim()).map(z=>`<li dir="auto">${esc(z)}</li>`).join('')}</ol>`:''}
   ${/^https:\/\/[^\s]+$/.test(m?.photo||'')?`<img class="wayPhoto" loading="lazy" referrerpolicy="no-referrer" alt="${t('مدخل القاعة','Entrée de la salle','Room entrance')}" src="${esc(m.photo)}">`:''}
   ${url?`<div class="planScroll"><div role="button" tabindex="0" aria-label="${t('تكبير المخطط','Zoom','Zoom map')}" class="roomPlan"><img alt="${routeLabel}" referrerpolicy="no-referrer" src="${esc(url)}">${path?`<svg class="route27" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${path}" fill="none" stroke="#066f77" stroke-width="1.5"/></svg>`:''}<i style="left:${position(m.x)}%;top:${position(m.y)}%"></i></div></div>`:''}
   <p id="planMissing" ${url||m?.text?'hidden':''}>${none}</p>
   <div class="row">${btn('seats',title,'light')}${btn('studyGuide',portalWords.guide,'light')}</div>`)
  const img=$('.roomPlan img',dlg),msg=$('#planMissing',dlg)
  if(img){
   const holder=img.parentNode
   holder.onclick=()=>holder.classList.toggle('zoom27')
   holder.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();holder.click()}}
   const fail=()=>{img.parentNode.hidden=true;msg.hidden=false}
   img.onerror=fail
   if(img.complete&&!img.naturalWidth)fail()
  }
 }

 actions.seats=()=>{
  if(!programme.approved())return modal(title,programme.notice()+(!me?btn('enterStudent',portalWords.student,'primary'):''))

  if(!me){pending=true;return identify()}
  if(!me.approved)return modal(title,waitingRooms())
  const choices=Object.fromEntries(me.mine.flatMap(e=>e.c).map(c=>[c.split('-')[0],c.split('-')[0]]))
  const track=me.track||levels[me.c]
  const any=t('الكل','Tous','All')
  modal(title,`<div class="roomFilter">${sel('cycle',t('المستوى','Niveau','Level'),{'':any,...choices})}${sel('specialty',t('التخصص','Spécialité','Specialisation'),{'':any,own:track})}${input('registration',t('رقم تسجيلي','Mon matricule','My registration number'),'','inputmode="numeric" autocomplete="off"')}</div><div id="myRooms" aria-live="polite"></div>`)
  const paint=()=>{
   const c=$('[name=cycle]').value,r=digits($('[name=registration]').value.trim()),own=$('[name=specialty]').value
   const list=me.mine.filter(e=>e.room&&(!r||String(me.reg)===r)&&(!c||e.c.some(x=>x.split('-')[0]===c))&&(!own||e.c.includes(me.c)))
   $('#myRooms').innerHTML=list.length?`<table><thead><tr><th>${t('المقياس','Module','Module')}</th><th>${t('الموعد','Date','Date')}</th><th>${t('القاعة','Salle','Room')}</th></tr></thead><tbody>${list.map(e=>`<tr><td dir="ltr">${esc(e.m)}</td><td>${date(e.d)}<br>${period(e)}</td><td>${btn('myRoute',esc(room(e.room))+' · '+t('توجيه','Plan','Directions'),'light',e.id)}</td></tr>`).join('')}</tbody></table>`:t('لا يوجد توزيع مطابق في جدولك.','Aucune salle correspondante.','No matching room on your schedule.')
  }
  $('.roomFilter').oninput=paint;paint()
 }
 dlg.addEventListener('close',()=>{if(!dlg.open)pending=false})
 return {continueLogin:()=>{if(pending){pending=false;setTimeout(()=>{if(me)actions.seats()},30)}}}
})()
