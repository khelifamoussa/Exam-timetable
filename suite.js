'use strict'
;(()=>{
 const admin=role==='admin'
 const economy=t('طباعة اقتصادية','Encre noire','Economy print')
 function printMode(){
  const slot=admin?$('#officeHeader'):role==='student'?$('.pressTools',dlg):$('.bar209')
  if(slot&&!$('.eco209',slot)){
   const el=document.createElement('label');el.className='eco209'
   el.innerHTML=`<input type="checkbox" ${document.body.classList.contains('economy')?'checked':''}> ${economy}`
   el.onchange=e=>document.body.classList.toggle('economy',e.target.checked)
   slot.append(el)
  }
 }
 new MutationObserver(printMode).observe(role==='student'?dlg:main,{subtree:true,childList:true})
 if(role==='student')return
 document.body.classList.add('suite209')
 const mq=matchMedia('(prefers-reduced-motion: reduce)')
 main.addEventListener('pointermove',e=>{
  const box=e.target.closest('.banner209,.gateInfo,.adminLead')
  if(!box||mq.matches||quiet||e.pointerType==='touch')return
  const b=box.getBoundingClientRect()
  box.style.setProperty('--x',((e.clientX-b.left)/b.width-.5)*9+'px')
 })
 if(!admin)return
 const tr={allocation:['التوزيع الذكي','Affectation intelligente','Smart allocation'],
 summary:['نظرة عامة','Vue générale','Overview'],calendar:['مواعيد الطلبة','Calendrier','Timetable'],minutes:['محاضر الحضور','Présences','Attendance'],exams:['المقاييس','Modules','Courses'],rooms:['القاعات','Salles','Rooms'],students:['الطلبة','Étudiants','Students'],duties:['الحراسات','Surveillances','Invigilation'],shifts:['الأمانة','Secrétariat','Secretariat'],live:['المتابعة','Suivi','Monitoring'],docs:['الاستدعاءات','Convocations','Letters'],account:['الحسابات والسجل','Comptes','Accounts'],messages:['الإعلانات','Annonces','Messages']}
 const groups=[['summary','minutes','live'],['allocation','calendar','exams','rooms','students'],['duties','shifts','docs'],['messages','account']]
 const labels=[t('الدورة','Session','Session'),t('التنظيم','Planning','Planning'),t('الطاقم','Équipe','Staff'),t('الإعدادات','Gestion','Settings')]
 const icon=['settings','calendar','book','pin']
 const prior=render
 render=()=>{
  prior()
  const el=document.createElement('div');el.className='admin209'
  const [intro,links,tools]=Array.from(main.children)
  const buttons=all('[data-a="tab"]',links)
  const rail=document.createElement('nav')
  rail.className='railNav';rail.setAttribute('aria-label',title)
  groups.forEach((group,i)=>{
   const heading=document.createElement('strong')
   heading.innerHTML=lineIcon(icon[i],17)+labels[i];rail.append(heading)
   for(const k of group){
    const b=buttons.find(v=>v.dataset.i===k)
    if(!b)continue
    b.textContent=t(...tr[k]);if(k===tab)b.setAttribute('aria-current','page');rail.append(b)
   }
  })
  for(const b of buttons)if(links.contains(b))rail.append(b)
  links.remove()
  const content=document.createElement('div');content.className='office209'
  intro.classList.add('adminLead')
  intro.querySelector('h1').textContent=t('إدارة الاختبارات','Gestion des examens','Examination office')
  intro.querySelector('h1').insertAdjacentHTML('beforebegin','<small dir="ltr">ELECTRA &nbsp;/&nbsp; '+(A.role==='owner'?'OWNER':'DEPARTMENT')+' &nbsp; · &nbsp; 2027</small>')
  tools.id='officeHeader'
  const publish=$('[data-a=publish]',tools)
  if(publish&&(tab!=='rooms'||A.role!=='owner'))publish.remove()
  const quick=document.createElement('div');quick.className='quick209'
  const s=S.plan||{}
  const stats=[['students',S.students.length],['calendar',A.referenceExams?.length??'—'],['duties',S.staff.filter(x=>x.role==='faculty').length],['shifts',S.staff.filter(x=>x.role==='secretariat').length]]
  quick.innerHTML=stats.map(([k,v])=>btn('tab',`<b>${v}</b> ${t(...tr[k])}`,'',k)).join('')
  if(tab==='summary')tools.before(quick)
  const smart=btn('adminCheck',lineIcon('settings',17)+t('فحص التنظيم','Diagnostic','Check plan'),'light')
  tools.insertAdjacentHTML('beforeend',smart)
  for(const item of Array.from(main.children))content.append(item)
  el.append(rail,content);main.append(el)
  for(const table of all('#tab table')){
   const headers=all('thead th',table).map(h=>h.textContent)
   for(const row of all('tbody tr',table))Array.from(row.cells).forEach((td,i)=>td.dataset.field=headers[i]||'')
  }
  if(rail.querySelector('.active')&&innerWidth<950)rail.scrollLeft=rail.querySelector('.active').offsetLeft-rail.offsetLeft-90
 }
 actions.adminCheck=()=>{
  const plan=S.plan||{},seen=new Map(),problems=[]
  for(const e of S.exams){
   for(const [r,,n] of e.r||[]){
    if(n>S.caps?.[r])problems.push(e.m+' · '+room(r)+' · '+n+' / '+S.caps[r])
    const staff=(plan.duties||[]).filter(d=>d.exam===e.id&&d.room===r)
    if(n&&!staff.length)problems.push(e.m+' · '+room(r)+' · '+t('دون مراقب','Sans surveillant','No invigilator'))
    for(const k of ['room:'+r,...staff.map(v=>'duty:'+v.who)]){
     const old=seen.get(k)||[]
     if(old.some(p=>p.id!==e.id&&e.d===p.d&&e.a<p.b&&p.a<e.b))problems.push(e.m+' · '+room(r)+' · '+t('تزامن يحتاج مراجعة','Chevauchement','Overlap'))
     old.push(e);seen.set(k,old)
    }
   }
  }
  modal(t('مراجعة المسودة','Diagnostic du brouillon','Draft checks'),`<div class="big209">
  <p>${t('اختلافات عن البرنامج المعتمد','Écarts de calendrier','Schedule differences')} <b>${+A.referenceChanges||0}</b></p>
  <p>${t('فجوات التوزيع','Écarts de placement','Seat gaps')} <b>${plan.gaps?.length||0}</b></p>
  ${problems.map(p=>'<p>'+esc(p)+'</p>').join('')}
  <p>${t('راجع السعات وأعد توزيع المراقبين عند التداخل. الفحص لا يحفظ ولا ينشر.','Vérifiez les capacités et les conflits. Aucune publication.','Review capacities and reassign overlapping duties. No changes saved.')}</p>
  </div>`)
 }
})()


