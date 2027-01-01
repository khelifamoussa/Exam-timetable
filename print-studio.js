'use strict'
// Read only the rows currently shown. Never print form values, identifiers or other accounts.
const paperStudio=(()=>{
 const n=portalWords
 const names={L2:t('السنة الثانية ليسانس','Licence 2','Second-year Licence'),L3:t('السنة الثالثة ليسانس','Licence 3','Third-year Licence'),M1:t('السنة الأولى ماستر','Master 1','First-year Master’s'),M2:t('السنة الثانية ماستر','Master 2','Second-year Master’s')}
 const fields={'M2-I':t('إلكتروتقني صناعي','Électrotechnique industrielle','Industrial Electrotechnics'),'M2-N':t('شبكات كهربائية','Réseaux électriques','Electrical Networks'),'M2-M':t('آلات كهربائية','Machines électriques','Electrical Machines')}
 const common=t('كل التخصصات','Toutes spécialités','All specialisations')
 const roleStudent=role==='student'
 let single=null
 let current=null,doc=null,at=0,observer=null
 function take(){
  if(document.body.classList.contains('workPrinting'))return null
  const pub=roleStudent&&programme.root()!=='student'
  if(single&&roleStudent&&me?.mine.some(x=>x===single))return {rows:[single],personal:true,plans:!!me.approved,status:scheduleReady()?publishedLabel:updatingLabel}
  if(pub)return programme.forPaper()
  if(!me||roleStudent&&programme.root()!=='student'||!$('.roster,#schedule'))return null
  const rows=all('#schedule article.exam [data-a=detail]').map(el=>find(el.dataset.i)).filter(Boolean)
  return {rows,personal:true,plans:!!me.approved&&!inLab,status:scheduleReady()?publishedLabel:updatingLabel}
 }
 const title=t('اختبارات السداسي الأول','Examens du premier semestre','First-Semester Examinations')
 const printText=t('طباعة أو حفظ PDF','Imprimer ou enregistrer en PDF','Print or save PDF')
 const labels=[t('التاريخ','Date','Date'),t('التوقيت','Horaire','Time'),t('المقياس','Module','Module'),t('التخصص','Spécialité','Specialisation')]
 const wave=`<svg class="wavePrint" viewBox="0 0 180 70" aria-hidden="true">${Array.from({length:9},(_,i)=>`<path d="M0 ${40+i*2} Q45 ${-34+i*5} 90 ${35+i*.5} T180 ${37-i*2}" stroke="currentColor" fill="none" />`).join('')}</svg>`
 function pages(data){
  const parts=[]
  if(!data?.rows.length)return ''
  for(const code of Object.keys(names)){
   const list=data.rows.filter(x=>x.c[0].split('-')[0]===code)
   const limit=code==='M2'?19:13
   for(let j=0;j<list.length;j+=limit)parts.push({code,rows:list.slice(j,j+limit)})
  }
  return parts.map(({code,rows},i)=>{
   const rooms=data.personal&&data.plans&&rows.some(e=>e.room)
   const tracks=code==='M2'&&!data.personal
   const cols=labels.slice(0,3)
   if(tracks)cols.push(labels[3])
   if(rooms)cols.push(t('القاعة','Salle','Room'))
   const subtitle=!roleStudent?t('الحراسة','Surveillance','Invigilation')+' · '+names[code]:names[code]+(data.personal&&fields[me?.c]?' · '+fields[me.c]:code==='M1'?' · '+common:'')
   const rowSize=rows.length<10?Math.min(20,140/rows.length):Math.min(14,140/rows.length)
   return `<section class="pressPage grade${code} ${'M2'===code&&rows.length>=10?'dense':''}" style="--line:${rowSize}mm">
    <div class="pressBrand">${eMark}<div><b>${n.uni}</b><span>${n.school}</span><strong>${n.department}</strong></div><div class="academic">${t('السنة الجامعية','Année universitaire','Academic year')}<bdi>2026 / 2027</bdi></div></div>
    <div class="pressBanner"><div><small>${monthLabel}</small><strong>${title}</strong><span>${esc(subtitle)}</span></div>${wave}<b dir="ltr">${code}</b></div>
    <div class="pressMeta"><b>${data.personal?t('جدولي الشخصي','Mon planning','Personal schedule'):n.schedule}${roleStudent?' · '+rows.length:''}</b><span>${esc(data.status)} · ${t('توقيت الجزائر','Heure d’Alger','Algiers time')}</span></div>
    <table><colgroup><col style="width:19%"><col style="width:18%"><col>${cols.length===4?'<col style="width:22%">':''}</colgroup>
    <thead><tr>${cols.map(s=>`<th scope="col">${s}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(e=>`<tr><td>${date(e.d)}</td><td>${period(e)}</td><td dir="ltr">${esc(e.m)}</td>${tracks?`<td>${esc(e.c.length>1?common:fields[e.c[0]])}</td>`:rooms?`<td>${esc(e.room?room(e.room):'—')}</td>`:''}</tr>`).join('')}</tbody></table>
    <div class="pressDays"><div>${roleStudent&&me?`<bdi>${esc(me.name)}</bdi> · <bdi>${esc(me.reg)}</bdi> · ${esc(me.group||'')}<br>`:''}
     <small>${me?.updated?t('آخر تعديل','Mise à jour','Updated')+' '+new Date(me.updated).toLocaleDateString('en-GB')+' · ':''}${t('استخراج','Édition','Generated')} ${new Date(now()).toLocaleString('en-GB',{timeZone:'Africa/Algiers'})}</small></div>
     <img src="${base}return.svg" width="76" height="76" alt="QR"></div>
    <div class="pressFoot"><b>${n.department}</b><bdi>${code} &nbsp; · &nbsp; ${i+1} / ${parts.length}</bdi></div>
    <div class="pressNote">${data.plans?'':waitingRooms()}</div>
    </section>`
  }).join('')
 }
 function fit(){
  const frame=$('.pressFrame')
  if(!frame||!dlg.open)return
  const items=all('.pressPage',frame)
  for(const [i,item] of items.entries()){
   item.hidden=at!==i
   item.style.zoom=Math.min(1,(frame.clientWidth-4)/794)
  }
  const counter=$('.pressCounter')
  counter.textContent=(at+1)+' / '+items.length
  $('[data-a=backSheet]').disabled=at===0
  $('[data-a=nextSheet]').disabled=at===items.length-1
 }
 const none=t('لا توجد مواعيد للطباعة.','Aucune date à imprimer.','No dates to print.')
 function preview(){
  const data=take(),html=pages(data)
  if(!html)return note(none)
  at=0
  const nav=`<div class="pressNav">${btn('backSheet',lineIcon(lang?'left':'right')+t('السابق','Précédent','Previous'),'light')}<bdi class="pressCounter" role="status"></bdi>${btn('nextSheet',t('التالي','Suivant','Next')+lineIcon(lang?'right':'left'),'light')}</div>`
  modal(t('معاينة الطباعة','Aperçu avant impression','Print preview'),`<div class="pressTools">${btn('doPrint',lineIcon('print')+printText,'primary')}<small>${t('النتائج المعروضة','Résultats','Current selection')} · ${data.rows.length} · A4</small></div>${nav}<div class="pressFrame">${html}</div>`)
  const option=document.createElement('label')
  option.className='eco209'
  option.innerHTML=`<input type="checkbox" ${document.body.classList.contains('economy')?'checked':''}> ${t('طباعة اقتصادية','Encre noire','Economy print')}`
  option.onchange=e=>document.body.classList.toggle('economy',e.target.checked)
  $('.pressTools',dlg).append(option)
  current=$('.pressFrame')
  observer?.disconnect();observer=new ResizeObserver(fit);observer.observe(current);fit()
 }
 function build(){
  cleanup()
  const html=pages(take());if(!html)return
  doc=document.createElement('div')
  doc.id='printBook';doc.innerHTML=html
  document.body.append(doc)
 }
 function cleanup(){doc?.remove();doc=null}
 actions.backSheet=()=>{at=Math.max(0,at-1);fit()}
 actions.nextSheet=()=>{at=Math.min(at+1,all('.pressFrame .pressPage').length-1);fit()}
 actions.doPrint=()=>{if(!current?.isConnected)return;sending=true;dlg.close();requestAnimationFrame(()=>{if(take()?.rows.length)window.print();else note(none);sending=false;single=null})}
 actions.printExam=id=>{single=me?.mine.find(e=>e.id===id);if(single)preview()}
 actions.print=actions.makePDF=()=>{single=null;preview()}
 dlg.addEventListener('close',()=>{if(!sending)single=null})
 let sending=false
 window.addEventListener('beforeprint',build)
 window.addEventListener('afterprint',cleanup)
 dlg.addEventListener('close',()=>{observer?.disconnect();current=null})
 return {preview}
})()
