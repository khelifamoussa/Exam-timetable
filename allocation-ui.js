'use strict'
;(()=>{
 let cfg=null, revision=null, selected='', report=null
 const key=e=>[e.d,e.a,e.b].join('|')
 const keys=()=>[...new Set((A.referenceExams||S.exams).map(key))].sort((a,b)=>+a.split('|')[0]-+b.split('|')[0]||a.localeCompare(b))
 function ensure(){
  if(revision===A.rev&&cfg)return
  const early=['112','113','114','200','201','202','203','204','208'],later=['109','110','111','112','113','114','205','210','D']
  cfg=structuredClone(S.allocationAvailability||Object.fromEntries(keys().map(k=>[k,Object.fromEntries((+k.split('|')[0]<=7?early:later).filter(r=>S.caps[r]>0).map(r=>[r,S.caps[r]]))])))
  revision=A.rev;report=null;selected=keys().includes(selected)?selected:keys()[0]
 }
 const fmt=k=>{const [d,a,b]=k.split('|');return date(+d)+' · '+a+' — '+b}
 const total=row=>Object.values(row||{}).reduce((a,b)=>a+b,0)
 const count=k=>S.exams.filter(e=>key(e)===k).reduce((a,e)=>a+e.r.reduce((n,r)=>n+r[2],0),0)
 const reportHtml=x=>`<div class="allocationStats"><div><b>${x.students}</b><span>طالب</span></div><div><b>${x.exams}</b><span>مقياس</span></div><div><b>${x.assigned}</b><span>مقعد اختبار</span></div><div><b>${x.gaps}</b><span>فجوات</span></div></div><div class="allocResult">${x.periods.map(p=>`<details><summary>${esc(fmt(p.slot))} · ${p.students} / ${p.capacity}</summary>${table(['القاعة','المقياس','المستوى','التخصص','التعداد / السعة'],p.rooms.map(r=>[esc(room(r.room)),esc(r.module),esc(r.level),esc(r.specialty||'—'),r.count+' / '+r.capacity]))}</details>`).join('')}</div>`
 panels.allocation=()=>{
  ensure()
  const rows=keys(),avail=cfg[selected]||{}
  return `<section class="allocHero"><div><h2>التوزيع الذكي للطلبة</h2><p>البرنامج الرسمي ثابت. لكل قاعة تخصص واحد فقط. اختر الإتاحة والسعات ثم عاين التوزيع واحفظه في المسودة الخاصة.</p></div><div class="allocationStats"><div><b>${S.students.filter(u=>u.c!=='ING-2').length}</b><span>الطلبة</span></div><div><b>${A.referenceExams.length}</b><span>المقاييس</span></div><div><b>${rows.length}</b><span>الفترات</span></div><div><b>${S.plan.gaps.length}</b><span>فجوات محفوظة</span></div></div></section>
  <section class="panel allocPanel"><h3>إتاحة القاعات حسب اليوم والتوقيت</h3><label>الفترة<select id="allocationSlot">${rows.map(k=>`<option value="${esc(k)}" ${k===selected?'selected':''}>${esc(fmt(k))} · ${total(cfg[k])} مقعدًا</option>`).join('')}</select></label>
  <div class="allocRooms">${Object.keys(S.caps).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(r=>`<label class="allocRoom ${avail[r]?'chosen':''}"><span><input class="allocToggle" type="checkbox" data-room="${esc(r)}" ${avail[r]?'checked':''}> ${esc(room(r))}</span><small>السعة القصوى: ${S.caps[r]}</small><input class="allocCapacity" aria-label="سعة ${esc(r)}" data-room="${esc(r)}" type="number" min="1" max="${S.caps[r]}" value="${avail[r]||S.caps[r]}" ${avail[r]?'':'disabled'}></label>`).join('')}</div>
  <div class="row spread"><strong>المقاعد المتاحة: ${total(avail)} · التعداد السابق للفترة: ${count(selected)}</strong>${btn('allocCopyDay','تطبيق على باقي فترات اليوم','light')}</div>
  <div class="row">${btn('allocPreview','معاينة التوزيع','primary')}${btn('allocReset','إعادة الإتاحة المحفوظة','light')}</div><small>لا تُنشر القاعات عند الحفظ. راجع سعة كل قاعة فعليًا قبل الاعتماد، ولا سيما المدرج D.</small></section>
  <section class="panel"><h3>ملخص الفترات</h3>${table(['اليوم والتوقيت','القاعات المتاحة','السعة','التعداد المحفوظ'],rows.map(k=>[esc(fmt(k)),Object.keys(cfg[k]||{}).length,total(cfg[k]),count(k)]))}</section>`
 }
 main.addEventListener('change',e=>{
  if(tab!=='allocation'||!cfg)return
  const x=e.target
  if(x.id==='allocationSlot'){selected=x.value;render();return}
  if(!x.matches('.allocToggle,.allocCapacity'))return
  const r=x.dataset.room
  if(x.classList.contains('allocToggle')){
   if(x.checked)cfg[selected][r]=S.caps[r];else delete cfg[selected][r]
  }else{
   const v=Number(x.value);if(!Number.isInteger(v)||v<1||v>S.caps[r]){note('السعة يجب أن تكون بين 1 و '+S.caps[r]);render();return}
   cfg[selected][r]=v
  }
  report=null;render()
 })
 actions.allocCopyDay=()=>{if(!confirm('نسخ إتاحة القاعات إلى جميع فترات اليوم المحدد؟'))return;for(const k of keys())if(k.split('|')[0]===selected.split('|')[0])cfg[k]=structuredClone(cfg[selected]);report=null;render()}
 actions.allocReset=()=>{revision=null;ensure();render()}
 actions.allocPreview=async()=>{
  if(dirty||timingEdits.size)throw Error('احفظ أو ألغِ التعديلات المحلية أولًا')
  ensure()
  report=await api('previewAllocation',{rev:A.rev,live:A.live.rev,availability:cfg})
  modal('معاينة التوزيع الذكي',reportHtml(report)+btn('allocSave','حفظ التوزيع في المسودة فقط','primary'))
 }
 actions.allocSave=async()=>{
  if(!report||!confirm('حفظ التوزيع الجديد في المسودة الخاصة دون نشر القاعات؟'))return
  const result=await api('saveAllocation',{rev:A.rev,live:A.live.rev,availability:cfg,confirm:true})
  dlg.close();revision=null;tab='allocation';await refresh();note('حُفظ التوزيع في المسودة رقم '+result.rev)
 }
})()
