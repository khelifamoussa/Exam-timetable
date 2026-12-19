'use strict'
// Actual depth planes are composited by the browser. No continuous JS render loop.
const depthStudio=(()=>{
 const expand=t('توسيع النافذة','Agrandir','Expand window')
 const reduce=t('تصغير النافذة','Réduire','Restore window')
 const wideIcon=max=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="${max?'M8 3v5H3m13-5v5h5M8 21v-5H3m13 5v-5h5':'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'}"/></svg>`
 const grow=()=>{const b=$('.windowSize',dlg);if(!b)return
  const max=dlg.classList.contains('wide')
  b.innerHTML=wideIcon(max);b.setAttribute('aria-label',max?reduce:expand);b.title=max?reduce:expand;b.setAttribute('aria-pressed',String(max))
 }
 actions.expandWindow=()=>{dlg.classList.toggle('wide');grow()}
 const openWindow=modal
 modal=(title,markup)=>{
  dlg.classList.remove('wide')
  openWindow(title,markup)
  const close=$('.close',dlg)
  if(!close)return
  close.before(document.createRange().createContextualFragment(btn('expandWindow','','windowSize')))
  grow()
  if(!quiet){
   const sheet=$('.glassSheet',dlg)||dlg
   sheet.animate([{opacity:.68,transform:'perspective(900px) translateY(10px) rotateX(4deg)'},{opacity:1,transform:'none'}],{duration:235,easing:'ease-out'})
  }
 }
 dlg.addEventListener('close',()=>{if(!dlg.open)dlg.classList.remove('wide')})
 let raf=0,old
 const light=e=>{
  if(quiet||document.hidden||raf)return
  const target=e.target.closest('.glassSheet,dialog,.grade,.pane.next,.exam,.login,.schedulePage,.introCopy,.labArt')
  const scene=document.body.classList.contains('inside')&&!dlg.open&&innerWidth>850?$('.atrium'):null
  if(!target&&!old&&!scene)return
  raf=requestAnimationFrame(()=>{
   raf=0
   if(old&&old!==target)old.classList.remove('glint')
   old=target
   if(target&&target.isConnected){
    const r=target.getBoundingClientRect()
    target.style.setProperty('--glint-x',100*(e.clientX-r.left)/r.width+'%')
    target.style.setProperty('--glint-y',100*(e.clientY-r.top)/r.height+'%')
    target.classList.add('glint')
   }
   if(scene){
    scene.style.setProperty('--scene-x',((e.clientX/innerWidth)-.5)*13+'px')
    scene.style.setProperty('--scene-y',((e.clientY/innerHeight)-.5)*10+'px')
   }
  })
 }
 document.addEventListener('pointermove',light,{passive:true})
 document.addEventListener('pointerdown',light,{passive:true})
 const sceneNames=[t('مراجعة ليلية','Révisions nocturnes','Late-night study'),t('مفكرة الاختبارات','Calendrier','Exam calendar'),t('المحرّك الكهربائي','Moteur électrique','Electric motor')]
 let sceneIndex=0
 function attach(art){
  const plane=$('.flux',art),img=$('img',plane)
  const large=img.src,small=img.srcset
  const source=[{large,small},{large:'field-1100.webp',small:'field-600.webp 600w, field-1100.webp 1100w'},{large:'motor-1100.webp',small:'motor-600.webp 600w, motor-1100.webp 1100w'}]
  const nav=document.createElement('div')
  nav.className='studioSwitch'
  nav.setAttribute('role','group')
  nav.setAttribute('aria-label',t('تغيير المشهد','Changer de scène','Change scene'))
  nav.innerHTML=sceneNames.map((n,i)=>`<button type="button" title="${n}" aria-label="${n}" data-scene="${i}">${lineIcon(['clock','calendar','motor'][i],18)}</button>`).join('')
  art.append(nav)
  const pick=(i,effect=true)=>{
   sceneIndex=i
   const next=source[i]
   art.dataset.scene=i
   plane.removeAttribute('aria-hidden')
   img.alt=i===0?t('مكتب مراجعة في الواحدة والنصف ليلًا، كراس وحاسوب وهاتف بجانب نافذة تطل على شارع مضاء','Bureau de révision à 01 h 30 près d’une fenêtre sur une avenue éclairée','Study desk at 1:30 AM with a notebook, laptop and phone overlooking a lamp-lit street'):sceneNames[i]
   if(img.srcset!==next.small||!img.srcset&&img.src!==next.large){img.srcset=next.small;img.src=next.large}
   for(const button of all('button',nav))button.setAttribute('aria-pressed',String(+button.dataset.scene===i))
   if(effect&&!quiet)img.animate([{opacity:.25,transform:'translateZ(-40px) rotateY(-18deg)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.72,.2,1)'})
  }
  nav.onclick=e=>{const button=e.target.closest('[data-scene]');if(button)pick(+button.dataset.scene)}
  nav.onkeydown=e=>{
   if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return
   e.preventDefault();pick((sceneIndex+(e.key==='ArrowRight'?1:2))%3);nav.children[sceneIndex].focus()
  }
  pick(sceneIndex,false)
  let frame=0,drag=null
  function move(e){
   if(quiet||frame)return
   frame=requestAnimationFrame(()=>{
    const r=art.getBoundingClientRect();frame=0
    const tilt=(pos,size)=>Math.max(-.5,Math.min(.5,pos/size-.5))
    plane.style.setProperty('--rx',tilt(e.clientY-r.top,r.height)*-15+'deg')
    plane.style.setProperty('--ry',tilt(e.clientX-r.left,r.width)*20+'deg')
   })
  }
  const reset=()=>{cancelAnimationFrame(frame);frame=0;plane.removeAttribute('style');drag=null}
  plane.onpointermove=move
  plane.onpointerdown=e=>{drag=e.clientX;plane.setPointerCapture(e.pointerId);move(e)}
  plane.onpointerup=e=>{if(drag!==null&&Math.abs(drag-e.clientX)>42)pick((sceneIndex+(drag>e.clientX?1:2))%3);reset()}
  plane.onpointercancel=plane.onpointerleave=reset
 }
 paths.export='M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5'
 paths.motor='M13 2 4 14h7l-1 8 10-13h-8l1-7Z'
 return {attach}
})()
