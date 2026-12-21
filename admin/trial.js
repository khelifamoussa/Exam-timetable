'use strict'
// This script only runs in an opaque, network-restricted sandbox. No account tokens.
if(inLab){
 const config=JSON.parse($('#trialPayload').textContent)
 dlg.addEventListener('input',()=>{$('aside').hidden=true})
 $('#trialPayload').remove()
 me=config.data
 clock=config.clock
 const requests=new Map(),message=$('.trialNote')
 $('header').replaceChildren()
 $('footer').replaceChildren()
 if(config.useReference)message.textContent='البرنامج المنشور · التوزيع غير متاح للمحاكاة حتى مطابقة المسودة.'
 else if(config.sample)message.textContent='طالب افتراضي • القاعات أمثلة من قاعات المستوى للتجربة فقط.'
 else if(role==='secretariat')message.textContent='يمكنك فتح القاعات المميزة وتسجيل الحضور والأوراق ضمن مناوباتك. تبدأ المحاضر فارغة.'
 else message.textContent='التكليفات من المسودة الخاصة. لا تتغيّر جلسة صاحب الحساب.'
 if(!me.mine.length)message.textContent='لا توجد مواعيد مسندة في المسودة لهذا الاختيار.'
 api=async()=>{throw Error('الإرسال متوقف في وضع التجربة')}
 actions.logout=()=>{}
 actions.login=()=>{}
 actions.map=id=>{
  const r=find(id).room,m=config.maps[r]
  modal(room(r),state()+`<p>${esc(m?.text||'لا توجد تعليمات وصول لهذه القاعة في المسودة.')}</p>`+(m?.url?`<div class="map"><img src="${esc(m.url)}" alt="مخطط تجريبي"><i class="pin" style="left:${+m.x}%;top:${+m.y}%"></i></div>`:''))
 }
 actions.ics=id=>{
  const e=find(id)
  modal('معاينة حدث التقويم',state()+showName(e)+`<p>${date(e.d)} · ${period(e)} · ${esc(room(e.room))}</p><small>لم يُضف شيء إلى تقويمك.</small>`)
 }
 actions.pdf=()=>modal('معاينة استدعاء غير موقّع',state()+`<p>${esc(me.name)} • حراسات جانفي 2027</p>`+me.mine.map(e=>`<hr><b>${date(e.d)} · ${period(e)} · ${esc(room(e.room))}</b>${showName(e)}`).join('')+'<p>للتجربة فقط. لم تصدر وثيقة رسمية.</p>')
 actions.alerts=()=>{
  const e=soon(me.mine)
  if(!e)return note('لا يوجد موعد للتجربة')
  modal('تجربة التنبيهات',state()+showName(e)+`<p>${date(e.d)} · ${period(e)} · ${esc(room(e.room))}</p>`+sel('lead','جرّب التنبيه قبل الموعد',{1440:'24 ساعة',120:'ساعتين',30:'30 دقيقة'},30)+`<div class="row">${btn('tryNotice','عرض تنبيه تجريبي','primary',e.id)}${btn('speak','اسمع الموعد','',e.id)}${btn('stop','إيقاف')}</div><p id="example" role="status"></p><small>لا تُفعّل إشعارات الجهاز ولا يتلقى أي شخص رسالة.</small>`)
 }
 actions.tryNotice=id=>{
  const e=find(id)
  $('#example').textContent='تجربة • بقي '+$('select[name=lead]').selectedOptions[0].textContent+' على '+e.m+' • '+room(e.room)
 }
 forms.request=f=>{
  if(!find(f.exam)||!faculty||!f.reason.trim())throw Error('أدخل سبب التعذّر')
  requests.set(f.exam,f.reason)
  dlg.close()
  message.textContent='تمت محاكاة طلب التعذّر عن '+find(f.exam).m+' دون إرساله. عدد الطلبات التجريبية '+requests.size
  message.scrollIntoView()
 }
 forms.log=f=>{
  const [id,r]=f.key.split('/'),target=me.exams?.find(e=>e.id===id)?.r.find(x=>x[0]===r)
  if(role!=='secretariat'||!find(id)||!target)throw Error('خارج المناوبة')
  const {stage,incident}=f,present=+f.present,absent=+f.absent,papers=+f.papers
  if(!Object.hasOwn(stages,stage)||![present,absent,papers].every(x=>Number.isInteger(x)&&x>=0)||present+absent>target[2]||papers>present)throw Error('تحقق من الأعداد ومحضر الحادث')
  if(stage==='closed'&&(present+absent!==target[2]||papers!==present&&!incident.trim()))throw Error('أكمل العدد وبرّر أي نقص في الأوراق')
  me.records['log/'+me.rev+'/'+f.key]={rev:+f.version+1,value:{stage,present,absent,papers,incident}}
  dlg.close()
  draw()
  message.textContent='تم حفظ محضر تجريبي في هذه المعاينة فقط. يمكنك فتح القاعة مرة أخرى لمراجعته.'
  message.scrollIntoView()
 }
 draw()
 setInterval(tick,1000)
}
