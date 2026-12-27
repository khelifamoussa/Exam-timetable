'use strict'
const focusState={duration:1500,minutes:0,end:0,left:1500,rest:false,count:0,values:{}}
const priorPlan=actions.plan,priorStudy=forms.study
actions.plan=()=>{
 if(levelRequired(actions.plan))return
 priorPlan()
 const form=$('#study')
 if(!form)return
 for(const e of form.elements)if(e.name&&Object.hasOwn(focusState.values,e.name))e.value=focusState.values[e.name]
 form.oninput=()=>{focusState.values=Object.fromEntries(new FormData(form))}
 form.insertAdjacentHTML('beforebegin',`<div class="studyTop">${btn('progress',t('متابعة الاستعداد والمؤقت','Progression et minuteur','Progress and timer'),'light')}</div>`)
}
forms.study=f=>{focusState.values={...f};priorStudy(f)}
function focusTick(){
 if(focusState.end){
  focusState.left=Math.max(0,Math.ceil((focusState.end-Date.now())/1000))
  if(!focusState.left){
   if(!focusState.rest){focusState.count++;focusState.minutes+=focusState.duration/60;note(t('أحسنت! حان وقت الراحة.','Bravo ! Faites une pause.','Well done! Time for a break.'))}
   focusState.end=0;focusState.rest=!focusState.rest;focusState.left=focusState.rest?300:focusState.duration
   if($('#focusClock'))actions.progress()
  }
 }
 if($('#focusClock'))$('#focusClock').textContent=pad(Math.floor(focusState.left/60))+':'+pad(focusState.left%60)
}
actions.progress=()=>{
 if(levelRequired(actions.progress))return
 const exams=list().filter(e=>me||e.c.includes(filter)),p=focusState.values
 const done=e=>Math.min(100,Math.max(0,+p['p'+e.id]||0))
 const pct=Math.round(exams.reduce((x,y)=>x+done(y),0)/Math.max(1,exams.length))
 modal(toolNames().progress,`<div class="studyTop"><h3>${t('متوسط الإنجاز','Progression moyenne','Average progress')} · ${pct}%</h3><progress value="${pct}" max="100"></progress>
 <p>${focusState.rest?t('استراحة','Pause','Break'):t('وقت التركيز','Concentration','Focus')} · ${focusState.count} ${t('جلسات مكتملة','sessions terminées','sessions completed')}</p>
 <div class="row">${[25,50].map(m=>btn('cycleTime',m+' '+t('دقيقة','min','min'),focusState.duration===m*60?'active':'light',m)).join('')}${btn('zen',t('التركيز الكامل','Concentration','Focus mode'),'thin')}</div><strong id="focusClock"  dir="ltr"></strong><div class="row">${btn('startFocus',focusState.end?t('إيقاف مؤقت','Pause','Pause'):t('ابدأ','Démarrer','Start'),'primary')}${btn('resetFocus',t('إعادة','Réinitialiser','Reset'))}</div></div>
 <div class="focusCustom">${form('customFocus',t('ضبط المؤقت','Régler','Set timer'),input('minutes',t('مدة مخصصة بالدقائق','Minutes','Minutes'),focusState.duration/60,'type="number" required min="1" max="180"'))}<b>${focusState.minutes} ${t('دقيقة تركيز مكتملة','min de concentration','focused minutes')}</b></div>
 <p>${t('عدّل نسبة الإنجاز لكل مقياس. تبقى القيم خلال الجلسة الحالية.','Ajustez les progrès pour cette session.','Set progress for this session.')}</p>
 <div class="stack">${exams.map(e=>`<label><bdi>${esc(e.m)}</bdi><input type="range" min="0" max="100" value="${done(e)}" data-progress="${esc(e.id)}"><output>${done(e)}%</output></label>`).join('')}${btn('plan',toolNames().plan,'light')}</div>`)
 for(const x of all('[data-progress]',dlg))x.oninput=()=>{
  p['p'+x.dataset.progress]=x.value;x.nextElementSibling.textContent=x.value+'%'
  const n=Math.round(exams.reduce((sum,e)=>sum+done(e),0)/exams.length)
  $('progress',dlg).value=n;$('.studyTop h3').textContent=t('متوسط الإنجاز','Progression moyenne','Average progress')+' · '+n+'%'
 }
 focusTick()
}
forms.customFocus=f=>{if(+f.minutes>=1&&+f.minutes<=180)actions.cycleTime(+f.minutes)}
actions.cycleTime=m=>{focusState.duration=+m*60;focusState.rest=false;actions.resetFocus()}
actions.zen=()=>{document.body.classList.toggle('deepFocus');dlg.classList.toggle('wide',document.body.classList.contains('deepFocus'))}
actions.startFocus=()=>{focusState.end=focusState.end?0:Date.now()+focusState.left*1000;actions.progress()}
actions.resetFocus=()=>{focusState.end=0;focusState.left=focusState.rest?300:focusState.duration;actions.progress()}
const voicePage=actions.voice
actions.voice=()=>{
 if(!me&&!filter)return levelRequired(actions.voice)
 voicePage()
 $('#ask').insertAdjacentHTML('beforebegin',`<div class="sonar">${jewel('voice')}<i></i><i></i><i></i></div>${state()}<p>${me?t('اسأل عن جدولك الشخصي','Votre emploi du temps','Your schedule'):t('المواعيد تخص المستوى المحدد. القاعة الشخصية تتطلب التحقق والاعتماد.','Horaires du niveau sélectionné.','Schedule for the selected level. Personal rooms require verification and approval.')}</p>`)
}

forms.ask=f=>{
 const s=fold(f.q),data=list().filter(e=>me||e.c.includes(filter))
 if(student&&/مراجع|study|révis/.test(s)){actions.plan();return}
 let a=data,extra=''
 if(/غدو|غدا|tomorrow|demain/.test(s))a=a.filter(e=>e.d===dayNow()+1)
 else if(/اليوم|today|aujourd/.test(s))a=a.filter(e=>e.d===dayNow())
 else if(/اسبوع|week|semaine/.test(s))a=a.filter(e=>e.d>=dayNow()&&e.d<dayNow()+7)
 else if(/كم بقي|كم تبقى|how many|combien/.test(s))a=a.filter(e=>time(e,'b')>now())
 else if(/باق|بقال|شحال|next|prochain|قادم|وين|where|قاعة|où/.test(s)&&!/python|بايثون|بيثون/.test(s))a=a.filter(e=>time(e,'b')>now()).slice(0,1)
 else if(!/برنامج|جدول|planning|schedule/.test(s)){
  const terms=s.replace(/[؟?،.]/g,'').split(/\s+/).filter(w=>w.length>=3&&!/^(متى|عندي|وين|مقياس|امتحان|اختبار|نمتحن|عندي|عندي|the|when|exam|for)$/.test(w))
  a=a.filter(e=>terms.some(w=>matches(e,w.replace(/بايثون|بيثون/,'python'))))
 }
 if(/كم بقي|كم تبقى|how many|combien/.test(s))extra=t('عدد الاختبارات المتبقية','Examens restants','Remaining exams')+' '+a.length+'\n'
 const words=extra+(a.map(e=>speech(e)+' • '+countdown(e)).join('\n')||t('لا يوجد موعد مطابق','Aucun résultat','No matching appointment'))
 $('#answer').innerText=words
 if(f.say)say(words)
}
const listenTo=listen
listen=cb=>{listenTo(cb);if(rec&&rec.addEventListener){document.body.classList.add('listening');rec.addEventListener('end',()=>document.body.classList.remove('listening'),{once:true})}}
const speakText=say
say=v=>{speakText(v);if(window.speechSynthesis){document.body.classList.add('speaking');let h=setInterval(()=>{if(!speechSynthesis.speaking){clearInterval(h);document.body.classList.remove('speaking')}},250)}}
setInterval(()=>{if(!document.hidden){updateRings();focusTick()}},1000)
