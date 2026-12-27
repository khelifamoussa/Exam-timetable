'use strict'
;(()=>{
 const label=t('إعلانات الطلبة','Annonces','Announcements')
 const staffCode=issueBtn
 issueBtn=u=>u.role==='student'||u.c?'':staffCode(u)
 tabs.messages=label
 const audiences={all:'جميع الطلبة',level:'مستوى محدد',student:'طالب محدد'}
 panels.messages=()=>{
  if(!A.bulletins)return '<section class="panel">خدمة الإعلانات لم تُفعّل بعد.</section>'
  return `<section class="panel panel27"><h2>${label}</h2>
   ${form('announce','مراجعة ثم إرسال',sel('scope','الفئة المعنية',audiences,'all')+
   '<div id="target27"></div>'+area('text','النص الذي يظهر بعد دخول الطالب','','maxlength="480" required dir="auto"')+
   '<small>لا تضع أسماء أو أرقام تسجيل في الإعلانات العامة. يظهر الإعلان بعد تسجيل الدخول.</small>')}
   ${table(['التاريخ','المستلم','التنبيه'],A.bulletins.value.map(x=>[new Date(x.at).toLocaleString('fr-DZ',{timeZone:'Africa/Algiers'}),esc(x.to||audiences.all),esc(x.text)]))}
   </section>`
 }
 document.addEventListener('change',e=>{
  if(!e.target.matches('#announce select[name=scope]'))return
  $('#target27').innerHTML=e.target.value==='student'?input('to','رقم التسجيل','','required inputmode="numeric" pattern="[0-9]{4,25}"'):e.target.value==='level'?sel('to','المستوى',levels):''
 })
 forms.announce=async f=>{
  if(dirty||timingEdits.size)throw Error('احفظ التعديلات أولًا')
  if(!confirm(audiences[f.scope]+' '+(f.to||'')+'\n'+f.text))return
  await api('announce',{...f,live:A.live.rev,confirm:true,version:A.bulletins.rev})
  dlg.close();await refresh();note('تم حفظ الإعلان')
 }
 const previous=actions.room
 actions.room=id=>{
  previous(id)
  const m=S.maps?.[id]||{},field=$('#room [name=image]')
  field.closest('label').insertAdjacentHTML('beforebegin',input('building','المبنى',m.building,'maxlength="100"')+input('floor','الطابق',m.floor,'maxlength="100"')+input('entry','المدخل',m.entry,'maxlength="100"')+input('photo','صورة مدخل القاعة المعتمدة (رابط HTTPS اختياري)',m.photo,'type="url" maxlength="300" dir="ltr"')+input('link','رابط موقع معتمد من Google Maps أو OpenStreetMap',m.link,'type="url" dir="ltr"')+area('path','مسار الوصول على المخطط. أدخل إحداثيات النسب المئوية من اليسار والأعلى لكل نقطة في سطر مستقل مثل 10,35',(m.path||[]).map(p=>p.join(',')).join('\n'),'dir="ltr"'))
 }
 const baseRoom=forms.room
 forms.room=async f=>{
  const path=f.path.trim()?f.path.trim().split(/\n+/).map(p=>p.split(',').map(Number)):[]
  if(path.length===1||path.length>=80||path.some(p=>p.length!==2||p.some(n=>!Number.isFinite(n)||n<0||n>100)))throw Error('راجع نقاط المسار بالنسب المئوية')
  if(path.length&&!f.image.size&&!f.url)throw Error('أرفق صورة المخطط لتحديد المسار')
  if(f.photo&&!/^https:\/\/[^\s]+$/.test(f.photo))throw Error('استخدم رابط صورة آمنًا')
  if(f.link&&!/^https:\/\/(?:www\.)?(google\.com\/maps\/|maps\.app\.goo\.gl\/|openstreetmap\.org\/)/.test(f.link))throw Error('تحقق من رابط الموقع')
  await baseRoom(f)
  if(!f.remove&&(f.building||f.floor||f.entry||f.photo||f.link||path.length||S.maps[f.room])){
   S.maps[f.room]={text:f.text,url:f.url,x:+f.x,y:+f.y,...S.maps[f.room],building:f.building,floor:f.floor,entry:f.entry,photo:f.photo,link:f.link,path}
   render()
  }
 }
 const summary=panels.summary
 panels.summary=()=>{
  const duties=S.plan.duties,rooms=Object.keys(S.caps)
  const peak=rooms.map(r=>({r,c:S.caps[r],used:Math.max(0,...S.exams.map(e=>e.r.find(k=>k[0]===r)?.[2]||0))})).sort((a,b)=>b.used/b.c-a.used/a.c)
  queueMicrotask(async()=>{
   const box=$('#totals27')
   if(!box)return
   try{
    const all=await api('registers')
    if(!box.isConnected)return
    const sum=k=>all.reduce((n,x)=>n+x[k],0)
    box.innerHTML=[['جارية',all.filter(x=>!x.closed).length],['الحضور',sum('present')],['الغياب المسجّل',sum('absent')],['البلاغات والملاحظات',sum('incidents')],['جاهزة للطباعة',all.filter(x=>x.printable).length]].map(([k,n])=>`<b>${k} · ${n}</b>`).join('')+btn('tab','فتح المحاضر','primary','minutes')
   }catch{box.textContent=unavailableLabel}
  })
  return `<section class="panel ops27"><h2>متابعة الاختبارات</h2><div class="row" id="totals27">${pendingLabel}</div>
   <details><summary>ذروة الإشغال · ${rooms.length} قاعة · ${new Set(duties.map(x=>x.who)).size} أستاذًا</summary>${table(['القاعة','أقصى إشغال','السعة'],peak.map(x=>[esc(x.r),roomLoad(x.r,x.c),x.c]))}</details></section>`+summary()
 }
 if(location.hash==='#messages')tab='messages'
})()
