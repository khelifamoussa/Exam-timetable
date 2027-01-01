'use strict'
const motionPref=matchMedia('(prefers-reduced-motion: reduce)')
let quiet=motionPref.matches,spun=0,shiftFrom=null
try{const m=localStorage.getItem('electra-motion');if(m!==null&&!motionPref.matches)quiet=m==='off'}catch{}
document.body.classList.toggle('still',quiet)
document.body.classList.add('intro3d')
setTimeout(()=>document.body.classList.remove('intro3d'),800)
const paths={
 profile:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2Q3 12 12 22Q21 12 12 2Z',
 settings:'M3 7h6m4 0h8M3 17h12m4 0h2M9 5v4m8 6v4',
 share:'M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 11l6-4M9 13l6 4',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 bookmark:'M6 3h12v18l-6-4-6 4Z',
 arrow:'M4 12h16m-7-7 7 7-7 7',right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
 speaker:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
 stop:'M5 5h14v14H5Z',close:'M6 6l12 12M18 6 6 18',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
 pin:'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18m-14 5h3m4 0h3',
 print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6ZM17 11h1',
 mic:'M9 6a3 3 0 1 1 6 0v5a3 3 0 1 1-6 0ZM5 11a7 7 0 1 0 14 0M12 18v3M8 21h8',
 cap:'M2 9 12 4l10 5-10 5ZM6 12v5q6 5 12 0v-5M22 9v6',
 exit:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5'
}
const lineIcon=(name,n=20)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]||paths.calendar}"/></svg>`
const eMark=`<svg viewBox="0 0 50 52" width="48" height="50" aria-hidden="true"><defs><linearGradient id="bolt" x2="1" y2=".9"><stop stop-color="#00d8e6"/><stop offset=".53" stop-color="#2679ff"/><stop offset="1" stop-color="#8436ed"/></linearGradient></defs><path fill="url(#bolt)" d="M5 29 21 3h24L29 14H20l-4 7h27L13 50l8-19H4Z"/><path fill="#4236d8" d="M21 31h12L13 50Z"/><path fill="#79fcff" d="M16 21 29 14h-9Z"/></svg>`
const wordmark=`<span class="wordmark" dir="ltr">${eMark}<span>ELECTRA<sup>3D</sup></span></span>`
let stampID=0
const spectrums={day:['#6eeaff','#227fff','#3539cf'],timer:['#c8adff','#9166ff','#542ed5'],rooms:['#68f8ed','#00b9dc','#1864d2'],plan:['#ffc57e','#ff7b3f','#ec415c'],voice:['#77fcff','#2592ff','#6941eb'],alerts:['#fff281','#ffac1e','#ee6b18'],progress:['#8cffeb','#1bd3b1','#0488a1'],export:['#afbcff','#676bfa','#602cca'],profile:['#70e7ff','#497cff','#2b37bb'],settings:['#c4edff','#5385d5','#504b9e'],faculty:['#78f3ff','#3078ff','#1535ad'],admin:['#e0bdff','#9665ff','#562cac'],secretariat:['#afffed','#21c9b6','#07748b']}
function jewel(k){
 const [a,b,c]=spectrums[k]||spectrums.day,id='j'+(++stampID),g='url(#'+id+')',h='url(#'+id+'h)',f='url(#'+id+'f)'
 const fill=`fill="${g}" stroke="${c}" stroke-opacity=".25" stroke-width=".7"`
 const white=`fill="${h}" stroke="white" stroke-width="1"`
 const rect=(x,y,w,v,r,col)=>`<rect x="${x}" y="${y}" width="${w}" height="${v}" rx="${r}" fill="${col}"/>`
 const body={
 day:`${rect(12,19,55,49,11,c)}${rect(10,15,55,49,10,g)}${rect(11,29,53,34,8,h)}<path d="M24 11v10m26-10v10" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M23 10v9m26-9v9" stroke="white" stroke-width="4" stroke-linecap="round"/>${[0,1,2,3,4,5].map(i=>rect(20+(i%3)*13,36+Math.floor(i/3)*12,8,7,2,i===4?'#fe9059':g)).join('')}`,
 timer:`<ellipse cx="41" cy="42" rx="29" ry="30" fill="${c}"/><circle cx="37" cy="38" r="29" ${fill}/><circle cx="37" cy="38" r="22" ${white}/><path d="M37 22v16l12 7" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="37" cy="38" r="4" fill="${b}"/>`,
 rooms:`<ellipse cx="40" cy="64" rx="23" ry="7" fill="none" stroke="${b}" stroke-width="4"/><path d="M40 64C31 58 14 41 14 29a26 24 0 1 1 52 0C66 41 47 60 40 64Z" fill="${c}"/><path d="M38 62C29 53 12 40 12 28a25 24 0 1 1 50 0C62 42 45 58 38 62Z" ${fill}/><circle cx="37" cy="28" r="11" ${white}/>`,
 plan:`<path d="M9 31l32-11 29 10v30L40 72 9 62" fill="${c}"/><path d="M11 43l30 8 26-11v16L41 66 11 57Z" ${white}/><path d="M8 44l30 9 31-12M40 53v15" stroke="${b}" stroke-width="3"/><path d="M9 18 39 8l30 10v20L39 50 9 40Z" ${fill}/><path d="M9 18 39 28l30-10-30-10Z" fill="${a}"/><path d="M12 24 39 33l27-10v10L39 43 12 34Z" ${white}/><path d="M22 15l29 10v19l5-5 4 1V22L32 12Z" fill="${c}"/>`,
 voice:`<circle cx="40" cy="40" r="35" fill="${f}"/><circle cx="40" cy="40" r="31" stroke="white" stroke-width="1.3" fill="none"/>${[12,25,40,24,32,17,9].map((v,i)=>rect(17+i*7,40-v/2,4,v,2,'white')).join('')}`,
 alerts:`<circle cx="41" cy="61" r="10" fill="${c}"/><circle cx="39" cy="12" r="7" fill="${g}"/><path d="M10 55q10-10 9-23C19 3 61 3 61 32q-1 13 9 23Q73 65 40 65T10 55" ${fill}/><path d="M27 35q0-11 9-15M17 54Q36 60 62 54" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`,
 progress:`${rect(9,39,16,28,5,g)}${rect(31,25,16,42,5,g)}${rect(53,10,16,57,5,g)}<path d="M9 29 32 9m-10 0h10v10" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
 export:`${rect(17,9,48,62,8,c)}${rect(13,6,48,60,8,g)}<path d="M45 6v15h16L45 6" fill="${a}"/><path d="M37 23v26m-11-9 11 10 11-10M24 57h26" fill="none" stroke="white" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`,
 profile:`<path d="M17 35v19Q38 75 63 54V35" ${fill}/><path d="M3 32 40 12 77 32 40 51Z" fill="${c}"/><path d="M3 28 40 9 77 28 40 46Z" ${fill}/><path d="M40 27 69 36V55" stroke="#ffc055" stroke-width="3" fill="none"/><circle cx="69" cy="58" r="4" fill="#ffaf34"/>`,
 admin:`<path d="M40 4 71 15v23Q69 62 40 76 11 64 8 39V15Z" ${fill}/><path d="M40 10 65 19v19Q62 59 40 69 18 59 14 38V19Z" fill="none" stroke="#fff" stroke-opacity=".74" stroke-width="1.8"/><path d="M31 37v-5a9 9 0 1 1 18 0v5" fill="none" stroke="white" stroke-width="4"/>${rect(26,35,28,21,4,h)}${rect(38,40,4,11,2,c)}`,
 faculty:`${rect(9,21,62,50,9,c)}${rect(6,18,62,49,9,g)}<path d="M28 19v-8h19v8M7 36Q34 49 67 37" stroke="${a}" stroke-width="5" fill="none"/>${rect(32,37,12,13,3,h)}`,
 secretariat:`${rect(11,9,57,64,8,g)}${rect(17,15,44,52,5,h)}${rect(26,5,28,14,5,g)}<path d="M25 32h26M25 42h18m-18 9h10" stroke="${c}" stroke-width="4" stroke-linecap="round"/><circle cx="56" cy="55" r="15" fill="${g}"/><path d="M49 55l5 5 9-11" fill="none" stroke="white" stroke-width="3"/>`,
 settings:`<path d="M33 5h14l3 9 7 3 8-3 8 13-6 6v11l5 7-7 13-10-2-7 4-2 8H32l-3-9-8-4-8 2-7-13 6-7V33l-5-7 7-13 8 3 8-4Z" ${fill}/><circle cx="40" cy="39" r="17" ${white}/><circle cx="40" cy="39" r="11" fill="${g}"/>`
 }[k]
 return `<svg viewBox="0 0 80 80" aria-hidden="true" class="gem"><defs><linearGradient id="${id}" x1=".1" y1="0" x2=".8" y2="1"><stop stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><linearGradient id="${id}h" x2=".7" y2="1"><stop stop-color="white"/><stop offset=".78" stop-color="#eaf8ff"/><stop offset="1" stop-color="#b5c7ff"/></linearGradient><radialGradient id="${id}f" cx=".3" cy=".23" r=".78"><stop stop-color="white"/><stop offset=".24" stop-color="${a}"/><stop offset=".64" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient></defs><g transform="rotate(${k==='voice'?0:-7},40,40)">${body||''}</g></svg>`
}
function spatialShell(personal){
 const isUser=role==='student'
 const university=t('جامعة قاصدي مرباح ورقلة','Université Kasdi Merbah Ouargla','Kasdi Merbah University Ouargla')
 $('header').innerHTML=`<div class="barTop"><a href="${base}" class="identity">${wordmark}<span class="dept">${t('قسم الهندسة الكهربائية','Génie électrique','Electrical Engineering')}<small>${university}</small></span></a>
 <div class="row controls">${personal?btn('logout',lineIcon('exit')+t('خروج','Quitter','Sign out'),'light'):isUser?btn('login',lineIcon('profile')+t('جدولي الشخصي','Mon planning','My schedule'),'primary'):'<a class="homeLink" href="../">'+lineIcon('calendar')+'برنامج الطلبة</a>'}
 ${isUser&&!personal?`<label class="langs">${lineIcon('globe',18)}<select aria-label="Language" id="language">${options({ar:'العربية',fr:'Français',en:'English'},langs[lang])}</select></label>`:''}
 <button type="button" class="iconBtn" aria-label="${t('إعدادات العرض','Affichage','Display')}" data-a="prefs">${lineIcon('settings',22)}</button>
 </div></div>`
}
function glassStage(type,content=''){
 return `<div class="optics" aria-hidden="true"><div class="circuitGlow"></div><div class="stand"></div><div class="orbit"></div><div class="orbit twin"></div><i class="bead"></i><i class="bead small"></i>
 <div class="stageItem">${content||`<div class="badge3">${jewel(type)}</div>`}</div></div>`
}
const mountOptics=()=>{if(typeof reactor==='function')reactor($('.optics'))}
function accountStage(){
 const el=$('main>.login')
 if(!el||$('.gateway')||!['admin','faculty','secretariat'].includes(role))return
 const [label,sub]=lang===2?({admin:['Administration','Manage the exam timetable, rooms and invigilation.'],faculty:['Faculty area','View your personal schedule and download your stamped notice (PDF).'],secretariat:['Secretariat','Follow attendance and exam paper collection during your shift.']})[role]:lang===1?({admin:['Administration','Gérez les examens, les salles et les surveillances.'],faculty:['Espace enseignant','Consultez vos surveillances et téléchargez votre convocation signée (PDF).'],secretariat:['Secrétariat','Suivez les présences et la collecte des copies.']})[role]:({admin:['بوابة الإدارة','إدارة البرنامج والقاعات والحراسات ومتابعة سير الاختبارات.'],faculty:['بوابة الأساتذة','سجّل الدخول لعرض جدول حراساتك وتحميل استدعائك المختوم بصيغة PDF.'],secretariat:['بوابة الأمانة','تابع جاهزية القاعات والحضور واستلام الأوراق خلال مناوبتك.']})[role]
 const box=document.createElement('div')
 box.className='gateway'
 box.innerHTML=`<section class="gateInfo"><div class="capLabel">ELECTRA 3D &nbsp; / &nbsp; ${role.toUpperCase()}</div><h2>${label}</h2><p>${sub}</p></section>`
 main.replaceChildren(box);box.append(el);mountOptics()
}
const portalMount=new MutationObserver(()=>{accountStage()})
if(role!=='student')portalMount.observe(main,{childList:true})
function setDepth(off){
 quiet=off||motionPref.matches;off=quiet;document.body.classList.toggle('still',off)
 try{localStorage.setItem('electra-motion',off?'off':'on')}catch{}
 mountOptics()
 const b=$('[data-a="flat"]');if(b)b.textContent=off?'3D':'2D'
}
actions.prefs=()=>modal(t('إعدادات العرض','Affichage','Display settings'),`<p>${t('اختر طريقة عرض المفكرة على هذا الجهاز.','Choisissez le mode d’affichage.','Choose a display mode for this device.')}</p><div class="stack">${btn('dimension','3D · '+t('المشهد التفاعلي','Scène interactive','Interactive scene'),!quiet?'active':'','3')}${btn('dimension','2D · '+t('تقليل الحركة','Mouvement réduit','Reduced motion'),quiet?'active':'','2')}</div>`)
actions.dimension=i=>{setDepth(i==='2');dlg.close()}
motionPref.addEventListener?.('change',e=>setDepth(e.matches))
function circuits(){
 const ns='http://www.w3.org/2000/svg'
 let svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1500 760');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('class','pcb');svg.setAttribute('aria-hidden','true')
 let lines=''
 for(let i=0;i<14;i++){
  const x=50+(i*71)%135,y=i*40+38,w=25+i%4*12,h=i%2?1:-1
  lines+=`<path d="M0 ${y}H${x}l${w} ${w*h}h${w*1.2}"/><circle cx="${x+w*2.2}" cy="${y+w*h}" r="3"/>`
 }
 svg.innerHTML=`<g fill="none" stroke-width="1.3" stroke="#4d9bfc">${lines}</g><g fill="none" stroke="#8766ea" stroke-width="1" transform="translate(1500 90) scale(-.8 .85)">${lines}</g>`
 document.body.prepend(svg)
}
circuits()
const toolNames=()=>({
 day:t('البرنامج','Examens','Schedule'),timer:t('العد التنازلي','Décompte','Countdown'),rooms:t('القاعات','Salles','Rooms'),
 plan:t('المراجعة','Révisions','Study plan'),voice:t('المساعد الصوتي','Assistant vocal','Voice guide'),alerts:t('التنبيهات','Alertes','Reminders'),
 progress:t('الاستعداد','Progrès','Progress'),export:t('تحميل','Exporter','Export'),profile:t('حسابي','Mon compte','My profile'),settings:t('الإعدادات','Options','Settings')
})
function dockBar(){
 const names=toolNames(),keys=Object.keys(names).filter(k=>role==='student'||!['progress','plan'].includes(k))
 return `<nav class="arcDock noprint" aria-label="${t('أدوات الاختبارات','Outils','Exam tools')}"><button class="edge" aria-label="${t('السابق','Précédent','Previous')}" data-a="roll" data-i="-1">${lineIcon(lang?'left':'right')}</button><div class="arc">
 ${keys.map((k,i)=>`<button type="button" class="spatial" data-a="${k==='plan'?k:'tool'}" data-i="${k}" style="--tone:${spectrums[k][1]}"><span class="lens">${jewel(k)}</span><span>${names[k]}</span></button>`).join('')}</div>
 <button class="edge" aria-label="${t('التالي','Suivant','Next')}" data-a="roll" data-i="1">${lineIcon(lang?'right':'left')}</button></nav>`
}
function bindDock(){
 const arc=$('.arc')
 if(!arc)return
 const buttons=all('.spatial',arc)
 const count=buttons.length
 let startX=0,down=false,moved=false,current=0,origin=0,velocity=0,prev=0,stamp=0
 function place(offset=0){
  const step=arc.clientWidth/(arc.clientWidth<430?3.6:arc.clientWidth<800?5.8:count-.2)
  for(let i=0;i<count;i++){
   const b=buttons[i],half=count/2
   let v=((i-Math.floor(count/2)+.5-current+count*3+half+(count%2?-.5:-1))%count)-half
   if(count%2===0)v=((i-(count-1)/2-current+count*3+half)%count)-half
   let x=v*step*(lang?1:-1)+offset
   const t=x/(arc.clientWidth*.5),z=Math.abs(t)
   b.style.cssText='--tone:'+spectrums[b.dataset.i][1]+';--x:'+x+'px;--depth:'+(-85*t*t)+'px;--rise:'+(-8*t*t)+'px;--angle:'+(-t*18)+'deg;--bw:'+Math.min(step*1.04,121)+'px'
   b.style.zIndex=Math.round(50-z*20)
   b.style.opacity=z>1.15?0:1
   b.style.pointerEvents=z>1.1?'none':'auto'
  }
 }
 const stepBy=n=>{current=(current+n+count*4)%count;spun=current;place()}
 current=spun%count;place()
 actions.roll=i=>stepBy(Number(i))
 arc.onpointerdown=e=>{
  if(e.button!==0)return
  down=true;moved=false;startX=prev=e.clientX;origin=current;stamp=performance.now();velocity=0
 }
 arc.onpointermove=e=>{
  if(!down)return
  const diff=e.clientX-startX
  if(!moved&&Math.abs(diff)<7)return
  if(!moved){arc.setPointerCapture(e.pointerId);arc.classList.add('grab');moved=true}
  const ts=performance.now();velocity=(e.clientX-prev)/Math.max(8,ts-stamp);prev=e.clientX;stamp=ts
  const step=buttons[0].offsetWidth||90,n=Math.round(diff/step)
  current=(origin+(lang?-n:n)+count*20)%count;place(diff-n*step)
 }
 arc.onpointercancel=arc.onpointerup=()=>{down=false;arc.classList.remove('grab');if(moved){stepBy(Math.abs(velocity)>.42&&performance.now()-stamp<90?Math.sign(velocity)*(lang?-1:1):0);setTimeout(()=>moved=false,100)}}
 arc.addEventListener('click',e=>{if(moved){e.preventDefault();e.stopImmediatePropagation()}},true)
 arc.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();const n=(e.key==='ArrowRight'?1:-1)*(lang?1:-1);stepBy(n);buttons[(current+Math.floor(count/2))%count].focus({preventScroll:true})}}
 arc.onfocusin=e=>{const i=buttons.indexOf(e.target);if(i<0||!e.target.matches(':focus-visible'))return
  current=(i-Math.floor(count/2)+count)%count;place()}
 window.onresize=()=>{if(arc.isConnected)place()}
}
const showPanel=modal
let originIcon='day'
function panel(name,markup){
 if(role==='admin')return showPanel(name,markup)
 const id=spectrums[originIcon]?originIcon:'day'
 const allKeys=Object.keys(toolNames()),next=allKeys[(allKeys.indexOf(id)+1)%allKeys.length]
 const previous=dlg.open?$('h2',dlg)?.textContent:''
 if(dlg.open)stopMic()
 showPanel(name,markup)
 const sheet=document.createElement('section');sheet.className='glassSheet'
 while(dlg.firstChild)sheet.append(dlg.firstChild)
 const header=sheet.firstChild
 header.classList.add('dialogHead')
 header.insertAdjacentHTML('afterbegin',`<div class="glassSeal">${jewel(id)}</div>`)
 $('button.close',header).setAttribute('aria-label',t('إغلاق','Fermer','Close'))
 dlg.setAttribute('aria-label',name)
 dlg.classList.add('layered');dlg.style.setProperty('--inkTone',spectrums[id][1])
 dlg.innerHTML=`<div class="phantom p3" aria-hidden="true"></div><div class="phantom p2" aria-hidden="true">${jewel(next)}<b>${esc(previous||toolNames()[next])}</b></div><div class="phantom p1" aria-hidden="true">${jewel(id)}</div>`
 dlg.append(sheet)
 if(!quiet&&shiftFrom){
  const r=dlg.getBoundingClientRect(),o=shiftFrom
  dlg.animate([{opacity:.25,transform:'translate('+ (o.x-r.left-r.width/2)+'px,'+(o.y-r.top-r.height/2)+'px) scale(.2) rotateY(-22deg)'},{opacity:1,transform:'translate(0,0) scale(1.015)' ,offset:.8},{transform:'scale(1)'}],{duration:385,easing:'cubic-bezier(.2,.76,.26,1)'})
 }
 shiftFrom=null
 const field=$('button.close',sheet);field?.focus({preventScroll:true})
}
modal=panel
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]')
 if(!b)return
 const a=b.dataset.a
 if(!dlg.open){
  originIcon=({enterStudent:'profile',login:'profile',prefs:'settings',detail:'day',roll:'day',plan:'plan',speak:'voice',pdf:'export',flat:'settings'})[a]||b.dataset.i||a
  if(b.classList.contains('spatial')){
   const rect=b.getBoundingClientRect()
   shiftFrom={x:rect.left+rect.width/2,y:rect.top+rect.height/2}
   $('.spatial.lit')?.classList.remove('lit');b.classList.add('lit')
   setTimeout(()=>{b.classList.remove('lit');shiftFrom=null},500)
  }else shiftFrom=null
 }
},true)
dlg.addEventListener('click',e=>{if(e.target===dlg)actions.close()})
dlg.addEventListener('close',()=>{document.body.classList.remove('speaking','listening');$('.spatial.lit')?.classList.remove('lit')})

if(window===window.top&&!document.querySelector('script[src*="campus-nav"]')&&!document.body.classList.contains('studentPortal'))spatialShell(false)

const nativeClose=actions.close
actions.close=()=>{
 if(quiet||role==='admin'||!dlg.open||!dlg.classList.contains('layered')||!dlg.animate)return nativeClose()
 if(!Object.hasOwn(spectrums,originIcon))return nativeClose()
 const origin=document.querySelector('.spatial[data-i="'+originIcon+'"]')
 if(!origin||!Object.hasOwn(spectrums,originIcon))return nativeClose()
 const f=origin.getBoundingClientRect(),r=dlg.getBoundingClientRect(),sheet=dlg.firstElementChild
 const animation=dlg.animate([{transform:'none'},{transform:'translate('+(f.left+f.width/2-r.left-r.width/2)+'px,'+(f.top+f.height/2-r.top-r.height/2)+'px) scale(.14)',opacity:0}],{duration:205,easing:'ease-in'})
 animation.onfinish=()=>{if(dlg.firstElementChild===sheet&&dlg.open)nativeClose()}
}
