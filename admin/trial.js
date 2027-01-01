'use strict'
// Only an opaque sandbox with an owner-selected projection may initialise this preview.
if(window.top!==window&&$('#trialPayload')){
 const config=JSON.parse($('#trialPayload').textContent)
 $('#trialPayload').textContent=''
 const msg=$('.trialNote')
 msg.textContent='محاكاة معزولة • لا يُحفظ أي إجراء على المنصة الرسمية'
 clock=config.clock
 const registers209={},offline=()=>{throw Error('هذا الإجراء متاح في البوابة الرسمية فقط')}
 actions.logout=offline
 if(role==='admin'){
  jwt='';A=config.model;S=structuredClone(A.value);tab='calendar'
  api=async a=>a==='registers'?[]:offline()
  msg.textContent='محاكاة الإداري • للقراءة فقط'
  const readOnly=b=>!['tab','adminCheck','close','individual','seats','prefs','flat'].includes(b.dataset.a)
  const lock=()=>{
   for(const b of all('button[data-a]',main))if(readOnly(b)){b.disabled=true;b.title=msg.textContent}
   for(const b of all('form button, input:not([type=search]), textarea',main))b.disabled=true
  }
  new MutationObserver(lock).observe(main,{childList:true,subtree:true})
  auth=offline;render();lock()
  document.addEventListener('click',e=>{
   const b=e.target.closest('button[data-a]')
   if(b&&readOnly(b)){
    e.preventDefault();e.stopImmediatePropagation();note('وضع مشاهدة إداري فقط')
   }
  },true)
  document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true)
 }else{
  me=config.data;token='preview';me.rev=1;me.schedulePublished=true
  me.approved=!config.useReference
  if(student){
   if(config.useReference)for(const e of me.mine)delete e.room
   me.reg='—';me.directions=config.maps;me.preview=true
   programme.accept(me)
  }
  api=async(action,p={})=>{
   if(action==='me')return me
   if(action==='map')return config.maps[p.room]||{text:'لم يُضف مخطط'}
   if(action==='log'){
    const k='log/'+me.rev+'/'+p.exam+'/'+p.room
    const cap=me.exams.find(e=>e.id===p.exam)?.r.find(r=>r[0]===p.room)?.[2]
    const {present,absent,papers,stage}=p.row
    if(!find(p.exam)||present+absent>cap||papers>present||stage==='closed'&&present+absent!==cap)throw Error('تحقق من الأعداد')
    me.records[k]={rev:p.version+1,value:p.row}
    return true
   }
   if(action==='request')return true
   if(!faculty||!find(p.exam))return offline()
   const exam=find(p.exam)
   let s=registers209[p.exam]
   if(action==='roll'&&!s)return {pending:true,canStart:time(exam)<=now()&&now()<time(exam,'b'),missed:time(exam,'b')<=now()}
   if(action==='beginRoll'&&!s&&time(exam)<=now()&&now()<time(exam,'b')){
    const start=now()
    s=registers209[p.exam]={exam,start,room:p.room,end:start+time(exam,'b')-time(exam),version:1,lead:me.name,staff:[me.name],total:8,present:0,absent:8,incidents:0,rows:Array.from({length:8},(_,i)=>({id:'lab'+i,reg:'DEMO-'+(i+1),name:'طالب تجريبي '+(i+1),present:false}))}
   }
   if(!s)return offline()
   if(action==='roll'||action==='beginRoll')return structuredClone(s)
   const r=s.rows.find(x=>x.id===p.student)
   if(!r||now()>=s.end)return offline()
   if(action==='markRoll')Object.assign(r,{present:p.present,by:me.name,when:now()})
   else if(action==='noteRoll')Object.assign(r,{note:p.note,kind:p.kind,author:me.name,noted:now()})
   else return offline()
   s.present=s.rows.filter(x=>x.present).length;s.absent=s.total-s.present;s.incidents=s.rows.filter(x=>x.note).length;s.version++
   return structuredClone(s)
  }
  actions.alerts=()=>note('الإشعارات معطلة في المحاكاة')
  actions.pdf=()=>{
   if(!['faculty','secretariat'].includes(role)||!me.noticePDF)throw Error(me.noticeError||'الاستدعاء غير متاح في هذه المعاينة')
   download('EE27-Preview-'+me.name.replace(/[^a-z0-9]+/gi,'-')+'.pdf',Uint8Array.from(atob(me.noticePDF),x=>x.charCodeAt(0)),'application/pdf')
  }
  actions.ics=()=>note('محاكاة إضافة موعد')
  draw()
 }
}

