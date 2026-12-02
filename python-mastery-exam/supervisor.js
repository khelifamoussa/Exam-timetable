(function(){
'use strict';
const $=id=>document.getElementById(id),api=new AdmissionClient(window.PME_ADMISSION_ENDPOINT);let jwt=null,timer=null,events=[];
const states={pending:'ينتظر الموافقة',approved:'مقبول — ينتظر الانطلاق',active:'يجتاز الاختبار',left:'غادر الواجهة',completed:'أكمل نهائيًا',expired:'انتهى الوقت'};
function notice(s){$('notice').textContent=s;}
function time(t){return new Date(t).toLocaleString('ar-DZ',{timeZone:'Africa/Algiers'});}
function cell(row,text,cls){const c=row.insertCell();c.textContent=text;if(cls)c.className=cls;return c;}
async function refresh(){
 if(!jwt)return;const id=$('event').value;if(!id){notice('لا توجد اختبارات منشورة.');return;}
 try{const r=await api.roster(id,jwt);$('students').replaceChildren();
  for(const s of r.students){const row=document.createElement('tr');cell(row,s.name);cell(row,s.registration);cell(row,(states[s.state]||s.state)+' — محاولة '+s.attempt);cell(row,s.mayLeave?'يمكن السماح له بالخروج':'لا يُسمح بالخروج بعد',s.mayLeave?'good':'hold');const action=cell(row,'');
   if(s.state==='pending'){const b=document.createElement('button');b.textContent='تأكيد الحضور والموافقة';b.onclick=async()=>{if(!confirm('هل تحققت من هوية '+s.name+' ووجوده أمامك داخل القاعة؟'))return;b.disabled=true;try{await api.approve(id,s.id,jwt);await refresh();}catch{notice('تعذرت الموافقة. تحقق من الصلاحيات والاتصال.');b.disabled=false;}};action.append(b);}
   if(r.isOwner&&s.attempt===1&&['left','completed','expired'].includes(s.state)){const retry=document.createElement('button');retry.textContent='السماح بالمحاولة الأخيرة';retry.onclick=async()=>{if(!confirm('تسمح للطالب '+s.name+' بمحاولة ثانية وأخيرة، بعد التأكد من وجوده؟'))return;retry.disabled=true;try{await api.retry(id,s.id,jwt);await refresh();}catch{notice('تعذر منح المحاولة الأخيرة.');retry.disabled=false;}};action.append(retry);}
   $('students').append(row);
  }notice('آخر تحقق من الخادم: '+time(r.serverNow));
 }catch{ $('students').replaceChildren();notice('تعذر تحديث المتابعة. لا تعتمد حالة إكمال غير مؤكدة؛ أعد تسجيل الدخول عند انتهاء الجلسة.');}
}
$('signIn').onclick=async()=>{
 if(!window.PME_SUPABASE_URL||!window.PME_PUBLIC_KEY||!window.PME_ADMISSION_ENDPOINT){notice('لم يتم ربط خدمة المتابعة بعد.');return;}
 $('signIn').disabled=true;
 try{const r=await fetch(window.PME_SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json',apikey:window.PME_PUBLIC_KEY},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});const body=await r.json();if(!r.ok)throw Error();jwt=body.access_token;$('password').value='';
 await loadStaffEvents();
 $('login').hidden=true;$('dashboard').hidden=false;updateSchedule();await refresh();clearInterval(timer);timer=setInterval(refresh,5000);
 }catch{notice('تعذر الدخول. تحقق من الحساب والاتصال.');}finally{$('signIn').disabled=false;}
};
async function loadStaffEvents(){const data=await api.staffEvents(jwt);events=data.events;$('ownerTools').hidden=!data.isOwner;$('event').replaceChildren();for(const e of events){const o=document.createElement('option');o.value=e.id;o.textContent=e.title+' — '+e.room+(e.demo?' — تجريبي':'');$('event').append(o);}}
$('signUp').onclick=async()=>{if(!window.PME_SUPABASE_URL)return;try{const r=await fetch(window.PME_SUPABASE_URL+'/auth/v1/signup',{method:'POST',headers:{'Content-Type':'application/json',apikey:window.PME_PUBLIC_KEY},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});if(!r.ok)throw Error();notice('تحقق من بريدك لتأكيد الحساب، ثم ارجع إلى هذه الصفحة وسجّل الدخول.');}catch{notice('تعذر إنشاء الحساب. استخدم كلمة مرور قوية وتحقق من البريد.');}};
async function create(demo){try{const starts=demo?new Date(Date.now()+120000).toISOString():new Date($('newStart').value+':00+01:00').toISOString();await api.createEvent({title:demo?'تجربة نظام الاختبار':$('newTitle').value,room:demo?'قاعة تجريبية':$('newRoom').value,startsAt:starts,supervisorEmail:demo?'':$('newStaff').value,demo},jwt);await loadStaffEvents();updateSchedule();await refresh();}catch{notice('تعذر إنشاء الجلسة. تحقق من البيانات والصلاحيات.');}}
$('newDemo').onclick=()=>create(true);$('newOfficial').onclick=()=>create(false);
function updateSchedule(){const e=events.find(x=>x.id===$('event').value);$('schedule').textContent=e?'القاعة: '+e.room+' | الحضور: '+time(e.checkinAt)+' | البداية: '+time(e.startsAt)+' | المدة: 30 دقيقة لكل طالب من بدايته':'';}
$('event').onchange=()=>{updateSchedule();refresh();};$('refresh').onclick=refresh;
$('logout').onclick=()=>{jwt=null;clearInterval(timer);$('students').replaceChildren();$('dashboard').hidden=true;$('login').hidden=false;notice('تم تسجيل الخروج.');};
notice(window.PME_ADMISSION_ENDPOINT?'سجّل الدخول بحساب حارس مخوّل لهذا الاختبار.':'التحديث قيد الإعداد: خدمة المتابعة لم تُفعّل بعد.');
})();
