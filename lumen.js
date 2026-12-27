'use strict'
// Shared dialog transitions. The originating element stays local to the current view.
;(()=>{
 const personal=role==='student',ledger=role==='admin'
 let opener,anchor,closing,delay
 const icons={enterStudent:'profile',studyGuide:'plan',seats:'rooms',myRoute:'rooms',messages:'alerts',reminderEntry:'alerts',planEntry:'plan',plan:'plan',progress:'timer',focusEntry:'timer',print:'export',printRegister:'export',assistant:'voice',askEntry:'voice',daily:'progress',newStudent:'profile',room:'rooms',cardCheck:'secretariat',noteStudent:'secretariat'}
 const permitted=()=>!quiet&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 document.addEventListener('click',e=>{
  if(dlg.open)return
  const b=e.target.closest('button,a')
  if(!b)return
  opener=b
  const box=b.getBoundingClientRect()
  anchor=[box.x+box.width/2,box.y+box.height/2]
  clearTimeout(delay);delay=setTimeout(()=>{if(!dlg.open)anchor=null},1000)
  if(icons[b.dataset.a])originIcon=icons[b.dataset.a]
  if(!b.classList.contains('spatial'))shiftFrom=null
 },true)
 const show=modal
 const colors={profile:'#6059c7',voice:'#6f4ed7',rooms:'#008069',alerts:'#ad5a0b',plan:'#a5571c',timer:'#6651be',day:'#007674',export:'#275ab2'}
 modal=(h,html)=>{
  closing?.cancel()
  const nested=dlg.open
  const key=html.includes('id="identify"')?'profile':html.includes('id="study"')?'plan':html.includes('id="focusClock"')?'timer':html.includes('class="pressTools"')?'export':html.includes('class="routeCard"')?'rooms':html.includes('id="consult"')?'voice':icons[opener?.dataset.a]||originIcon
  originIcon=spectrums[key]?key:'day'
  shiftFrom=null
  show(h,html)
  dlg.style.setProperty('--glow',colors[originIcon]||colors.day)
  dlg.dataset.surface=originIcon
  if(ledger){dlg.setAttribute('aria-label',h);$('button.close',dlg)?.setAttribute('aria-label',t('إغلاق','Fermer','Close'))}
  if(!permitted())return
  const box=dlg.getBoundingClientRect()
  const dx=nested||!anchor?0:(anchor[0]-box.x-box.width/2)*.32
  const dy=nested||!anchor?14:(anchor[1]-box.y-box.height/2)*.32
  dlg.animate([{opacity:.16,transform:`perspective(960px) translate(${dx}px,${dy}px) scale(${nested?.96:.72}) rotateX(9deg)`},{opacity:1,transform:'none'}],{duration:nested?165:288,easing:'cubic-bezier(.16,1,.32,1)'})
 }
 actions.close=()=>{
  if(!dlg.open)return
  if(!permitted()||!anchor)return dlg.close()
  const a=dlg.getBoundingClientRect(),dx=(anchor[0]-a.x-a.width/2)*.24,dy=(anchor[1]-a.y-a.height/2)*.24
  if(closing?.playState==='running')return
  closing=dlg.animate([{opacity:1,transform:'none'},{opacity:0,transform:`translate(${dx}px,${dy}px) scale(.78)`}],{duration:165,easing:'ease-in'})
  closing.onfinish=()=>dlg.close()
 }
 // Escape uses the browser's immediate native dismissal, also during an opening animation.
 dlg.addEventListener('close',()=>{
  closing?.cancel()
  if(dlg.open)return
  if(opener?.isConnected)opener.focus({preventScroll:true})
  opener=null;anchor=null
 })
 if(!personal)return
 const original=actions.detail
 actions.detail=id=>{
  if(!me)return
  const e=me.mine.find(z=>z.id===id)
  if(!e)return
  originIcon='day';original(id)
  const mins=Math.round((time(e,'b')-time(e))/60000)
  const mark=t('دقيقة','min','min')
  $('.stack',dlg)?.insertAdjacentHTML('beforeend',`<div class="dayActions208"><strong>${mins} ${mark} · ${esc(me.track||levels[me.c])}</strong>
  <div class="row">${time(e)>now()?btn('prepareExam',t('أضف إلى خطة المراجعة','Ajouter aux révisions','Add to study plan'),'primary',id):''}
  ${btn('printExam',lineIcon('print')+t('طباعة الموعد','Imprimer','Print date'),'light',id)}</div></div>`)
 }
 actions.prepareExam=id=>{
  const e=me?.mine.find(x=>x.id===id)
  if(!e)return
  focusState.values['w'+id]=Math.max(2,Number(focusState.values['w'+id])||0)
  actions.plan()
  const el=$('#study')?.elements.namedItem('w'+id)
  if(el){el.closest('details').open=true;el.scrollIntoView({block:'nearest'})}
 }
 const plan=actions.plan
 actions.plan=()=>{
  plan()
  const el=$('#study')
  if(!el)return
  const hint=t('تُرتّب الجلسات حسب قرب الاختبار والصعوبة والتقدّم.','Les séances tiennent compte des dates, de la difficulté et du progrès.','Sessions account for deadlines, difficulty and progress.')
  el.insertAdjacentHTML('afterbegin','<small>'+hint+'</small>')
  if(focusState.values.span&&focusState.values.start)forms.study(Object.fromEntries(new FormData(el)))
 }
 const runFocus=actions.progress
 actions.progress=()=>{
  runFocus()
  const timer=$('#focusClock')
  if(!timer)return
  timer.setAttribute('role','timer')
  const pct=$('progress',dlg)
  timer.style.setProperty('--fill',pct.value+'%')
  timer.closest('.studyTop')?.parentElement.addEventListener('input',()=>timer.style.setProperty('--fill',pct.value+'%'))
 }
 // End a private view on inactivity, even if the screen was left in the background.
 let expiry=0
 const reset=()=>{expiry=Date.now()+15*60*1000}
 const check=()=>{
  if(inLab||!me||!expiry||Date.now()<expiry)return
  // An open study clock is intentional use. A paused or closed clock never extends access.
  if(dlg.open&&$('#focusClock',dlg)&&focusState.end>Date.now())return
  forget()
  note(t('انتهت الجلسة لحماية بياناتك.','Session expirée.','Your session has expired.'))
 }
 for(const event of ['pointerdown','keydown','wheel'])document.addEventListener(event,()=>{check();reset()},{passive:true,capture:true})
 document.addEventListener('visibilitychange',check);setInterval(check,15000);reset()
})()
