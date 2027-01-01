let A,S,tab=location.hash==='#docs'?'docs':location.hash==='#allocation'?'allocation':location.hash==='#minutes'?'minutes':location.hash==='#calendar'?'calendar':['#students','#add-student'].includes(location.hash)?'students':'summary',authToken='',factor,dirty=false,proposal=null
const studentLevels={...levels,'ING-2':'مهندس سنة ثانية • خارج الدورة'}
const tabs={allocation:'التوزيع الذكي',calendar:'مواعيد الطلبة',minutes:lang?'Attendance':'محاضر الحضور',summary:'نظرة عامة',exams:'المقاييس',rooms:'القاعات',students:'الطلبة',duties:'الحراسات',shifts:'الأمانة',live:'المتابعة',docs:'الاستدعاءات',account:'الحسابات والسجل'}
const table=(head,rows)=>`<div class="scroll"><table><thead><tr>${head.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const toObj=(a,fn)=>Object.fromEntries(a.map(fn)),ex=id=>S.exams.find(e=>e.id===id),staff=id=>S.staff.find(u=>u.id===id),roomOptions=()=>toObj(Object.keys(S.caps),r=>[r,room(r)])
const examOptions=()=>toObj(S.exams,e=>[e.id,e.d+' • '+e.m])
const slots=()=>[...new Set(S.exams.map(slot))].sort((a,b)=>parseInt(a)-parseInt(b)||a.localeCompare(b))
const faculty=()=>S.staff.filter(x=>x.role==='faculty'),team=()=>S.staff.filter(x=>x.role==='secretariat')
const names=a=>toObj(a,x=>[x.id,x.name]),getArr=(s,k=',')=>s.split(k).map(x=>x.trim()).filter(Boolean)
function loginMessage(s=''){
 const target=$('#loginMessage')
 if(!target)return note(s)
 target.hidden=!s
 target.textContent=lang===2&&s&&/[ء-ي]/.test(s)?(/اتصال/.test(s)?'Connection failed. Check your network and try again.':/محاولات/.test(s)?'Please wait and try again.':/رمز|تحقق|مصادقة/.test(s)?'Check the current authentication code and try again.':'Could not sign in. Check your email, password and access rights.'):s
}
const errorBox='<div id="loginMessage" role="alert" hidden style="border-radius:12px;padding:10px 14px;background:#fff1d3;color:#81380b"></div>'
function qrSource(raw){
 const s=String(raw||'').trim()
 if(/^data:image\/(svg\+xml|png)[;,]/i.test(s))return s
 if(/^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(s))return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)
 return ''
}
async function auth(path,p,token=authToken){
 let r=await fetch(service+'/auth/v1/'+path,{method:p?'POST':'GET',headers:{apikey:publishKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:p?JSON.stringify(p):undefined})
 if(!r.ok){
  const err=await r.json().catch(()=>({}))
  if(r.status===429)throw Error('تكررت المحاولات. انتظر قليلًا ثم أعد المحاولة.')
  if(path.startsWith('token?'))throw Error(err.error_code==='email_not_confirmed'?'أكمل توثيق البريد الإلكتروني أولًا.':'تعذّر الدخول. راجع البريد المسجّل في منصة الاختبارات وكلمة مرور المنصة. قد يكون المتصفح قد ملأ بريدًا مختلفًا تلقائيًا.')
  if(path.endsWith('/verify'))throw Error('لم يُقبل الرمز. استخدم أحدث رمز من تطبيق المصادقة لهذا الحساب وتأكد من ضبط وقت الهاتف تلقائيًا.')
  if(r.status===401)throw Error('انتهت جلسة الدخول. ارجع إلى صفحة الدخول وحاول مجددًا.')
  if(path==='factors')throw Error('تعذّرت تهيئة تطبيق المصادقة. أعد الدخول وتحقق من اتصالك.')
  throw Error('تعذّر إكمال الخطوة. أعد المحاولة.')
 }
 return r.status===204?{}:r.json()
}
function login(){
 main.innerHTML=`<section class="login"><span class="tag">${t('جانفي 2027','Janvier 2027','January 2027')}</span><h1>${t('إدارة الدورة','Administration','Administration')}</h1><p>${t('لوحة تحكم خاصة بمالك المنصة فقط. سجّل الدخول بحسابك الموثّق.','Accès réservé exclusivement au propriétaire.','Exclusive access for the verified platform owner.')}</p>${form('signin',t('متابعة','Continuer','Continue'),input('email',t('البريد الإلكتروني المسجّل في المنصة','Courriel associé','Registered email'),'','required type="email" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false"')+input('password',t('كلمة مرور المنصة','Mot de passe','Password'),'','required type="password" dir="ltr" autocomplete="current-password"')+errorBox)}<div class="row" style="margin-top:12px">${btn('forgot',t('نسيت كلمة المرور؟','Mot de passe oublié ?','Forgot password?'),'light')}</div></section>`
}

forms.signin=async(f,el)=>{
 loginMessage()
 try{
  const s=await auth('token?grant_type=password',{email:f.email.trim(),password:f.password},'')
  authToken=s.access_token
  el.elements.password.value=''
  jwt=authToken
  let allowed
  try{allowed=await api('eligible')}finally{jwt=''}
  if(!allowed.ok)throw Error('هذا الحساب غير مربوط بالإدارة. استعمل حساب إدارة المنصة.')
  const user=await auth('user'),fac=user.factors?.find(x=>x.status==='verified'&&x.factor_type==='totp')
  const enrolled=fac||await auth('factors',{factor_type:'totp',friendly_name:'EE27-'+Date.now()})
  factor={id:enrolled.id}
  const qr=qrSource(enrolled.totp?.qr_code)
  const setup=lang===2?(fac?'<p>Enter the current code from your authenticator app.</p>':`<p>Scan the QR code with your authenticator app. Keep this screen and setup key private.</p>${qr?'<img id="setupQr" alt="Private authenticator QR" style="width:min(250px,100%);display:block;margin:auto">':''}<details ${qr?'':'open'}><summary>Manual setup</summary><p>Use this time-based setup key.</p><bdi>${esc(enrolled.totp.secret)}</bdi></details>`):fac?'<p>افتح تطبيق المصادقة وأدخل رمز هذا الحساب قبل أن يتغيّر.</p>':`<p>افتح تطبيق المصادقة على هاتفك، واضغط على + ثم «مسح رمز QR». امسح الرمز الحالي مرة واحدة.</p>
  ${qr?'<img id="setupQr" alt="رمز إعداد المصادقة الخاص بحسابك" style="display:block;background:white;padding:10px;margin:auto;width:min(250px,100%);height:auto">':''}
  <details ${qr?'':'open'}><summary>إعداد يدوي على الجهاز نفسه</summary><p>اختر «إدخال مفتاح الإعداد» في تطبيق المصادقة، ثم أدخل المفتاح التالي واختر النوع المستند إلى الوقت.</p><p dir="ltr" style="overflow-wrap:anywhere;user-select:all">${esc(enrolled.totp.secret)}</p></details>
  <small>لا تشارك الرمز أو المفتاح أو صورة هذه الصفحة. إذا بدأت الإعداد من جديد، استخدم المفتاح المعروض الآن فقط.</small>`
  main.innerHTML=`<section class="login"><span class="tag">${lang===2?'Step 2 of 2':'الخطوة 2 من 2'}</span><h2>${fac?(lang===2?'Two-step verification':'التحقق الثنائي'):(lang===2?'Connect authenticator':'ربط تطبيق المصادقة')}</h2>${setup}${form('verify',(lang===2?'Sign in':'دخول إلى الإدارة'),input('code',(lang===2?'Six-digit code':'الرمز المكوّن من 6 أرقام من تطبيق المصادقة'),'','required dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="12"')+errorBox)}${btn('logout',(lang===2?'Back to sign-in':'العودة إلى صفحة الدخول'),'thin')}</section>`
  const img=$('#setupQr')
  if(img){img.onerror=()=>{img.remove();$('.login details').open=true};img.src=qr}
  window.scrollTo(0,0)
 }catch(e){authToken='';factor=null;loginMessage(e instanceof TypeError?'تعذّر الاتصال بخدمة الدخول. راجع اتصالك وأعد المحاولة.':e.message)}
}
forms.verify=async(f,el)=>{
 loginMessage()
 const code=f.code.replace(/\s/g,'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15))
 if(!/^[0-9]{6}$/.test(code))return loginMessage('أدخل الأرقام الستة الظاهرة في تطبيق المصادقة.')
 try{
  const step=await auth('factors/'+factor.id+'/challenge',{})
  const r=await auth('factors/'+factor.id+'/verify',{challenge_id:step.id,code})
  jwt=r.access_token;factor=null;authToken='';main.innerHTML='جارٍ التحقق…'
  try{await refresh()}catch(e){jwt='';login();loginMessage('اكتمل التحقق وتعذر فتح لوحة الإدارة. سجل الدخول مجددًا باستخدام رمز التطبيق.')}
 }catch(e){el.elements.code.value='';loginMessage(e instanceof TypeError?'تعذّر الاتصال. أعد المحاولة برمز جديد.':e.message)}
}
actions.logout=async()=>{try{await auth('logout?scope=local',{},jwt||authToken)}finally{location.replace('./')}}
async function refresh(){
 A=await api('admin');timingEdits.clear();S=structuredClone(A.value);dirty=false;shell(true);render()
 if(location.hash==='#add-student'){history.replaceState(null,'','#students');actions.newStudent()}
 if(location.hash==='#trial'&&A.role==='owner'){history.replaceState(null,'','#review');try{await actions.lab()}catch(e){note(e.message)}}
}
function changed(){dirty=true;dlg.close();render()}
function compareReference(){
 if(!A.referenceExams)return ''
 const reference=new Map(A.referenceExams.map(e=>[e.id,e]))
 const current=new Map(S.exams.map(e=>[e.id,e]))
 const describe=e=>e?date(e.d)+' · '+period(e)+' · '+esc(e.c.join(' / ')):'—'
 const differences=[]
 for(const id of new Set([...reference.keys(),...current.keys()])){
  const x=reference.get(id),y=current.get(id)
  if(x&&y&&x.m===y.m&&slot(x)===slot(y)&&[...x.c].sort().join()===[...y.c].sort().join())continue
  differences.push(['<bdi>'+esc(x?.m||y.m)+'</bdi>',describe(x),describe(y)])
 }
 const title=t('مقارنة مسودة الإدارة ببرنامج الطلبة','Comparer au calendrier','Compare student schedule')
 return differences.length?`<details class="referenceCompare"><summary>${title} · ${differences.length}</summary>${!dirty&&!A.live.approved?btn('reviewReference','معاينة مطابقة الجدول وملف الأفواج','light'):''}${table([t('المقياس','Module','Module'),'البرنامج',t('مسودة الإدارة','Brouillon','Admin draft')],differences)}</details>`:''
}
function render(){
 main.innerHTML=`<div class="row spread"><div class="row"><h1>إدارة دورة جانفي</h1>${A.role==='owner'?btn('lab','تجربة المنصة','primary noprint'):''}</div><div class="row"><b class="tag warn">مسودة داخلية # ${A.rev} ${dirty?' • تغييرات محلية':''}</b><span class="tag">${A.schedulePublished||A.live.approved?approved:draft}</span></div></div>
 <div class="row noprint">${Object.entries(tabs).map(([k,v])=>btn('tab',v,tab===k?'active':'',k)).join('')}</div>
 <section class="panel"><div class="row">${btn('newStudent','＋ إضافة طالب','primary')}${btn('tab','التوزيع الذكي','light','allocation')}${btn('preview','فحص الحراسات وحفظ التعديلات','light')}${btn('reload','إعادة التحميل')}${!dirty?btn('publish','نشر المسودة مع توزيع القاعات','light'):''}<small>${A.role==='owner'?'المالك':'رئيس القسم'} • تظهر نتائج آخر حفظ إلى حين إعادة الفحص.</small></div></section>
 <section role="status" class="adminStatus">${A.issued?'الحراسات منشورة للطاقم · ':''}${A.live.approved?'برنامج منشور · توزيع القاعات منشور':A.schedulePublished?'برنامج رسمي متاح · توزيع القاعات غير منشور':'برنامج قيد المراجعة · توزيع القاعات غير منشور'}${!A.live.approved&&A.referenceChanges?' · مسودة الإدارة تختلف عن جدول الطلبة، راجع المواعيد قبل الاعتماد.':''}</section>${compareReference()}<section id="tab">${panels[tab]()}</section>`
 if(tab==='minutes')registers.mount()
}
actions.tab=i=>{
 if(i!==tab&&timingEdits.size){if(!confirm('مغادرة الصفحة وإلغاء تعديلات المواعيد غير المنشورة؟'))return;timingEdits.clear()}
 tab=i;render()
}
actions.reload=()=>{if(!dirty||confirm('تجاهل التعديلات المحلية؟'))return refresh()}
const loadCount=(s,u)=>s.plan.duties.filter(x=>x.who===u).length
function roomLoad(label,capacity){
 const peak=Math.max(0,...S.exams.flatMap(e=>e.r.filter(z=>z[0]===label).map(z=>z[2])))
 if(!(capacity>0))return '—'
 const pct=Math.round(100*peak/capacity)
 return `<span class="usageLine ${peak>capacity?'over':''}"><meter min="0" max="100" low="75" high="95" optimum="60" value="${Math.min(100,pct)}" aria-label="أقصى إشغال"></meter><bdi>${pct}%</bdi></span>`
}
const timingEdits=new Map()
function calendarPanel(){
 const approved=A.live.approved
 const rows=A.referenceExams||[]
 return `<section class="panel"><h2>برنامج الطلبة بعد تسجيل الدخول</h2>
 <p>${approved?'تم اعتماد القاعات. عدّل المسودة ثم تحقّق من التوزيع والحراسات قبل إعادة الاعتماد.':'يمكنك تغيير عدة مواعيد ثم نشرها معًا. لا يغيّر هذا الإجراء مسودة القاعات ولا يتيحها للطلبة.'}</p>
 ${timingEdits.size?`<div class="row"><b>تعديلات للمراجعة · ${timingEdits.size}</b>${btn('sendTimes','نشر المواعيد المعدّلة','primary')+btn('resetTimes','إلغاء التعديلات','light')}</div>`:''}
 ${table(['المقياس','المستوى','التاريخ','التوقيت',''],rows.map(e=>{
  const change=timingEdits.get(e.id),r=change||e
  return ['<bdi>'+esc(e.m)+'</bdi>',esc(e.c.join(' / ')),date(r.d),period(r)+(change?'<br><del>'+date(e.d)+' · '+period(e)+'</del>':''),approved?'':btn('moveTime','تعديل','light',e.id)]
 }))}</section>`
}
actions.moveTime=id=>{
 const e=A.referenceExams.find(e=>e.id===id),r=timingEdits.get(id)||e
 if(!e||A.live.approved)return
 if(dirty)throw Error('احفظ تعديلات المسودة أولًا')
 modal(e.m,form('moveTime','إضافة للمراجعة',input('id','',id,'type="hidden"')+input('d','اليوم من جانفي 2027',r.d,'type="number" min="1" max="31" required')+input('a','البداية بتوقيت الجزائر',r.a,'type="time" required')+input('b','النهاية',r.b,'type="time" required')))
}
forms.moveTime=({id,d,a,b})=>{
 const e=A.referenceExams.find(e=>e.id===id)
 if(a>=b)throw Error('يجب أن تكون النهاية بعد البداية')
 const move={id,d:Number(d),a,b}
 if(slot(move)===slot(e))timingEdits.delete(id)
 else timingEdits.set(id,move)
 dlg.close();render()
}
actions.resetTimes=()=>{timingEdits.clear();render()}
actions.sendTimes=async()=>{
 if(dirty||A.live.approved)throw Error('راجع مسودة القاعات أولًا')
 if(!timingEdits.size||!confirm('نشر المواعيد المحددة للطلبة بعد تسجيل الدخول؟ سيظل توزيع القاعات محجوبًا.'))return
 await api('publishTimes',{rev:A.rev,live:A.live.rev,edits:Array.from(timingEdits.values()),confirm:true})
 timingEdits.clear();await refresh();note('تم نشر التوقيت الجديد دون نشر القاعات')
}

const panels={
 calendar:calendarPanel,
 minutes:()=>'<section id="registers" class="panel" aria-live="polite"></section>',
 summary:()=>`<div class="grid">${[['المقاييس',S.exams.length],['الفترات',slots().length],['طلبة الدورة',S.students.filter(p=>p.c!=='ING-2').length],['مهندسون خارج الدورة',S.students.filter(p=>p.c==='ING-2').length],['إشغالات القاعات',S.exams.reduce((n,e)=>n+e.r.length,0)],['الحراسات',S.plan.duties.length],['مقاييس تحتاج مطابقة',S.plan.gaps.length]].map(([h,n],i)=>`<article class="exam statTile"><span class="glassSeal">${jewel(['plan','timer','profile','settings','rooms','faculty','alerts'][i])}</span><span>${h}<h2>${n}</h2></span></article>`).join('')}</div>
 <div class="panel"><h2>شروط الاعتماد</h2><p>الفرق بين المتوقع والمسجّل يظهر أسفل الصفحة لكل مقياس بعد الحفظ. لا يدخل طلبة شعبة المهندسين في هذه الدورة. سعة المدرج D تقديرية حتى تأكيدها.</p>
 ${form('policy','تطبيق على المسودة','<p>حتى 20 طالبًا حارس واحد، ومن 21 إلى 39 حارسان، ومن 40 إلى 59 ثلاثة. القاعة 205 بحارسين على الأقل.</p>'+check('ok','راجعت السعات وتوفّر الأساتذة والقوائم وقاعدة الحراسة',S.confirmed))}
 <hr>${table(['المقياس','المتوقع','المسجل','دون مقعد'],S.plan.gaps.map(g=>[esc(ex(g.exam)?.m||g.exam),g.expected,g.actual,g.unassigned]))}</div>`,
 exams:()=>`<section class="panel"><div class="row">${btn('exam','إضافة مقياس','primary')}${btn('import','استيراد المقاييس','','exams')}${btn('export','نسخة JSON','','exams')}${btn('alternative','تجربة بديل المدرج D ليوم 14')}</div>
 ${table(['المرجع','اليوم','الفترة','المقياس','المستوى','القاعات • التعداد',''],S.exams.map(e=>[esc(e.id),e.d,period(e),esc(e.m),esc(e.c.join(' / ')),e.r.map(r=>esc(r[0])+' × '+esc(r[2])).join('، '),btn('exam','تعديل','',e.id)]))}</section>`,
 rooms:()=>`<section class="panel">${btn('room','قاعة جديدة','primary')}${table(['القاعة','السعة','أقصى إشغال','المخطط',''],Object.entries(S.caps).map(([r,n])=>[esc(r),n,roomLoad(r,n),S.maps[r]?'✓':'—',btn('room','تعديل','',r)]))}</section>`,
 students:()=>`<div class="panel"><div class="row">${btn('fit','اقتراح مطابقة الأعداد في المسودة','light')+btn('student','إضافة متقدمة للمسودة','light')}${btn('import','استيراد القوائم','','students')}${btn('export','تصدير خاص','','students')}<input id="studentSearch" oninput="filterRows(this)" placeholder="الاسم أو الرقم"></div>${table(['رقم التسجيل','الاسم','الفئة والفوج','مقاعد مقترحة',''],S.students.map(p=>[esc(p.reg)+(p.reg.length!==12?'<br><small>راجع الطول</small>':''),esc(p.name)+(p.addedByOffice&&!Object.keys(S.plan.seats[p.id]||{}).length?'<br><small>بانتظار تعيين مقعد</small>':'')+'<br><small>'+esc(p.alias)+'</small>',esc([p.c,p.group,p.track].filter(Boolean).join(' • ')),p.c==='ING-2'?'خارج الدورة':btn('seats','عرض المقاعد','thin',p.reg),btn('student','تعديل','',p.reg)+issueBtn(p)]))}</div>`,
 duties:()=>`<div class="panel">${btn('lock','تثبيت حراسة','primary')} ${btn('export','تصدير خاص','','plan')}<p>يشمل الفحص التغطية والتعارضات وعدم التوفر. استعمل «التوفر» لمنع الحراسة في فترة محددة وإعادة توزيعها.</p><details><summary>الحراسات المثبّتة (${S.locks.length})</summary>${S.locks.map((l,i)=>btn('unlock','× '+esc(staff(l.who)?.name)+' '+esc(l.exam)+' '+esc(l.room)+(l.support?' • دعم':''),'danger',i)).join('')}</details>
 ${table(['الأستاذ','الحراسات','الساعات','الأيام','أول وآخر يوم','متتالية',''],faculty().map(u=>{
 const a=S.plan.duties.filter(x=>x.who===u.id).map(x=>ex(x.exam)).filter(Boolean).sort((a,b)=>time(a)-time(b))
 return [esc(u.name),a.length,a.reduce((n,e)=>n+(time(e,'b')-time(e))/3600000,0).toFixed(1),new Set(a.map(e=>e.d)).size,(a[0]?.d||'')+' • '+(a.at(-1)?.d||''),a.filter((e,i)=>i&&time(e)-time(a[i-1],'b')<=1800000).length,btn('availability','التوفر','',u.id)+btn('individual','عرض','',u.id)+issueBtn(u)]}))}</div>`,
 shifts:()=>`<section class="panel">${table(['الاسم','الفترات',''],team().map(u=>[esc(u.name),S.plan.shifts.filter(z=>z.who===u.id).length,btn('availability','التوفر','',u.id)+issueBtn(u)]))}${table(['الفترة','المناوبون',''],slots().map(k=>[esc(k),S.plan.shifts.filter(z=>z.slot===k).map(z=>esc(staff(z.who).name)).join('، '),btn('shift','تخصيص','',k)]))}</section>`,
 live:()=>`<div class="panel"><h2>متابعة القاعات</h2><p>يتجدد العرض كل 15 ثانية.</p>${table(['المرجع','الحالة','حاضر','غائب','الأوراق','الحوادث'],Object.entries(A.records||{}).map(([k,{value:v}])=>[esc(k),esc(v.stage),v.present,v.absent,v.papers,esc(v.incident)]))}<h2>طلبات التعذّر</h2>${table(['الأستاذ','المقياس','الطلب'],Object.entries(A.requests||{}).map(([k,v])=>[esc(staff(k.split('/')[2])?.name),esc(k.split('/')[3]),esc(v.value.reason)]))}</div>`,
 docs:()=>issuedNoticePanel()+(!A.issued||dirty||A.rev!==A.issued.source?draftNoticePanel():''),
 account:()=>`<div class="panel"><strong>المالك الوحيد · التحقق الثنائي مفعل</strong><hr>${A.rev>1?form('restore','استرجاع كنسخة جديدة',input('version','إصدار سابق',A.rev-1,'type="number" min="1" max="'+(A.rev-1)+'" required')):''}${table(['الوقت','الحساب','الإجراء','المرجع'],(A.info.entries||[]).map(t=>[esc(t.at),esc(t.actor),esc(t.action),esc(t.k)]))}</div>`
}
function filterRows(f){all('tbody tr',f.closest('.panel')).forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(f.value.toLowerCase()))}
function issueBtn(u){return !dirty&&u.id&&u.c!=='ING-2'?btn('issue',A.info.activated?.[u.id]?'إعادة التفعيل':'رمز التفعيل','thin',u.id):''}
actions.issue=async id=>{let u=staff(id)||S.students.find(p=>p.id===id);if(!confirm('إصدار رمز فردي وإبطال أي جلسة سابقة لـ '+u.name+'؟'))return;let v=await api('issue',{id});modal('تسليم سري بعد التحقق من الهوية',`<p>${esc(u.name)} • يُستعمل مرة واحدة خلال عشرة أيام. سلّمه للشخص عبر قناة جامعية موثّقة فقط.</p>${input('key','الرمز',v.code,'readonly dir="ltr"')}${btn('copy','نسخ الرمز')}`)}
actions.copy=async()=>{await navigator.clipboard.writeText($('dialog input').value);note('تم النسخ')}
forms.policy=f=>{S.confirmed=!!f.ok;S.grace=f.rule==='grace';changed()}

forms.restore=async f=>{if(confirm('استرجاع النسخة مع التحقق من القيود؟')){await api('restore',{rev:A.rev,version:+f.version});await refresh()}}
actions.publish=async()=>{if(dirty||!S.confirmed||S.plan.gaps.length)throw Error('أكمل المطابقة والتأكيد واحفظ المسودة أولًا');if(A.referenceChanges&&A.live.approved&&!confirm('سيغيّر هذا مواعيد الطلبة أيضًا. هل راجعت التوقيت الجديد؟'))return;if(A.referenceChanges&&!A.live.approved)throw Error('جدول القاعات لا يطابق مرجع الاختبارات. راجع المقاييس والمواعيد أولًا');if(confirm('هل تريد نشر مسودة الإدارة وتوزيع القاعات وإتاحة التعيينات الشخصية وتفعيل التذكيرات؟')){await api('publish',{rev:A.rev,live:A.live.rev,confirm:true,changedSchedule:!!A.referenceChanges});await refresh()}}
const payload=()=>({...S,plan:undefined})
actions.preview=async()=>{
 let v=await api('preview',{value:payload(),rev:A.rev})
 const n=v.plan,old=A.value.plan
 const diff=n.duties.filter(d=>!old.duties.some(a=>a.who===d.who&&a.exam===d.exam&&a.room===d.room))
 modal('نتيجة فحص المسودة',`<p>${n.duties.length} حراسة • ${diff.length} تكليف جديد أو معدّل • ${n.gaps.length} مقياس يحتاج مطابقة.</p><p>${S.students.length} طالبًا مقابل ${A.value.students.length} في النسخة المحفوظة.</p>${table(['الأستاذ','قبل','بعد'],faculty().map(u=>[esc(u.name),loadCount(A.value,u.id),n.duties.filter(x=>x.who===u.id).length]))}${btn('commit','حفظ مسودة داخلية','primary')}`)
}
actions.commit=async()=>{await api('save',{value:payload(),rev:A.rev});dlg.close();await refresh();note('حُفظت مسودة خاصة دون نشر')}
actions.exam=id=>{
 let e=ex(id)||{id:'EE-'+Date.now(),d:5,a:'08:00',b:'10:00',r:[],c:[]}
 modal('بيانات المقياس',form('exam','تطبيق',input('id','المرجع',e.id,'readonly')+input('m','العنوان الإنجليزي',e.m,'dir="ltr" required')+input('ar','العنوان العربي',e.ar,'required')+input('d','يوم جانفي',e.d,'type="number" min="1" max="31" required')+input('a','البداية',e.a,'type="time" required')+input('b','النهاية',e.b,'type="time" required')+input('c','المستويات مفصولة بفاصلة إنجليزية',e.c.join(','),'dir="ltr" required')+area('r','سطر لكل قاعة بالترتيب رقم، تخصص اختياري، تعداد. مثال 109,,16',e.r.map(r=>r.join(',')).join('\n'),'dir="ltr" required')+check('auto','ابحث عن أقرب فترة بديلة عند التعارض',true))+(id?btn('delExam','حذف من المسودة','danger',id):''))
}
forms.exam=async f=>{
 const e={...f,d:+f.d,c:getArr(f.c),r:getArr(f.r,'\n').map(x=>{let [r,c,n]=x.split(',').map(s=>s.trim());return [r,c,+n]})};delete e.auto
 const value=payload();value.exams=S.exams.filter(x=>x.id!==e.id).concat(e)
 const v=await api('preview',{rev:A.rev,value,move:f.auto?e.id:null})
 if(v.moved){if(!confirm('الفترة متعارضة. نقل المقياس كاملاً إلى '+v.moved.join(' • ')+'؟'))return;[e.d,e.a,e.b]=v.moved}
 S.exams=value.exams.sort((a,b)=>time(a)-time(b));S.confirmed=false;changed()
}
actions.delExam=id=>{if(confirm('حذف هذا المقياس من مسودة التحرير؟')){S.exams=S.exams.filter(e=>e.id!==id);S.confirmed=false;changed()}}
actions.alternative=()=>{let e=S.exams.find(e=>e.d===14&&e.r.some(([r,,n])=>r==='D'&&n===79));if(!e)throw Error('لا ينطبق البديل');e.r=[['210','',39],['109','',20],['110','',20]];S.confirmed=false;changed();return actions.preview()}
actions.room=id=>{
 let m=S.maps[id]||{}
 modal('بيانات القاعة',form('room','تطبيق',input('room','الرمز',id,id?'readonly':'required pattern="[A-Za-z0-9\\x2d]+"')+input('capacity','السعة',S.caps[id]||20,'type="number" required min="1"')+area('text','تعليمات الوصول والطابق والمداخل الميسّرة المعتمدة',m.text)+input('url','رابط HTTPS لصورة المخطط المعتمد',m.url,'dir="ltr" type="url"')+input('image','أو اختر مخطط PNG / JPEG معتمدًا أقل من 350 كيلوبايت','','type="file" accept="image/jpeg,image/png"')+input('x','الموقع من اليسار %',m.x??50,'type="number" min="0" max="100" step="0.1"')+input('y','الموقع من الأعلى %',m.y??50,'type="number" min="0" max="100" step="0.1"')+check('remove','إزالة المخطط والتعليمات',false)))
}
const asData=file=>new Promise((resolve,reject)=>{let r=new FileReader;r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})
forms.room=async f=>{
 if(f.image.size>350000)throw Error('تجاوز حجم الصورة المسموح')
 let url=f.image.size?await asData(f.image):f.url
 if(f.remove)delete S.maps[f.room];else if(url||f.text)S.maps[f.room]={url,text:f.text,x:+f.x,y:+f.y}
 S.caps[f.room]=+f.capacity;S.confirmed=false;changed()
}
actions.newStudent=()=>{
 if(dirty||timingEdits.size)throw Error('راجع التعديلات غير المحفوظة قبل إضافة طالب')
 const modules=(A.referenceExams||[]).map(e=>check('exam_'+e.id,esc(e.c.join(' / ')+' · '+e.m),false)).join('')
 const fields=`<div class="newStudent">
 <p>يُوزَّع الطالب بحسب تخصصه في قاعة مخصصة لتخصص واحد. تبقى القاعة محجوبة حتى اعتماد تعيينه.</p>
 ${input('reg','رقم التسجيل','','dir="ltr" inputmode="numeric" maxlength="32" required autocomplete="off"')}
 <div class="pairBox">${input('first','الاسم','','dir="auto" required maxlength="100"')+input('last','اللقب','','dir="auto" required maxlength="100"')}</div>
 ${sel('c','المستوى والتخصص',{'':'اختر المستوى',...levels},'')}
 <div class="pairBox">${sel('track','التخصص',{'':'اختر التخصص','electrotechnique':'إلكتروتقني','electrotechnique industrielle':'إلكتروتقني صناعي','réseaux électriques':'شبكات كهربائية','machines électriques':'آلات كهربائية'},'')+input('group','الفوج','','dir="auto" maxlength="25"')}</div>
 <details><summary>بيانات إضافية ومقاييس الديون أو الإعادة</summary>
 ${input('alias','الاسم واللقب بالكتابة البديلة','','dir="auto" maxlength="120"')}
 ${input('rank','الترتيب داخل الفوج',0,'type="number" min="0" max="99999"')}
 <p>اترك المقاييس دون تحديد لاعتماد جميع اختبارات المستوى. عند التحديد سيظهر للطالب ما اخترته فقط.</p>
 <div class="courseChoices">${modules}</div></details>
 <div role="status" class="reviewCount"></div></div>`
 modal('إضافة طالب',form('enroll','مراجعة الإضافة وحفظها',fields))
 const f=$('#enroll')
 f.elements.c.required=true
 f.elements.track.required=true
 const tracksByLevel={L2:['electrotechnique'],L3:['electrotechnique'],M1:['electrotechnique industrielle','réseaux électriques','machines électriques'],'M2-I':['electrotechnique industrielle'],'M2-N':['réseaux électriques'],'M2-M':['machines électriques']}
 const trackChoice=()=>{
  const allowed=tracksByLevel[f.elements.c.value]||[]
  for(const o of f.elements.track.options)o.disabled=!!o.value&&!allowed.includes(o.value)
  if(allowed.length===1)f.elements.track.value=allowed[0];else if(!allowed.includes(f.elements.track.value))f.elements.track.value=''
 }
 trackChoice();f.elements.c.addEventListener('change',trackChoice)
 f.setAttribute('autocomplete','off')
 f.onchange=()=>{
  const count=all('.courseChoices input:checked',f).length
  $('.reviewCount',f).textContent=count?'المقاييس المختارة فقط · '+count:f.elements.c.value?'جميع مقاييس المستوى · '+A.referenceExams.filter(e=>e.c.includes(f.elements.c.value)).length:''
 }
}
forms.enroll=async f=>{
 const reg=f.reg.normalize('NFKC').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt()&15)).replace(/\s/g,'')
 if(!/^\d{4,25}$/.test(reg)||!f.first.trim()||!f.last.trim()||!Object.hasOwn(levels,f.c))throw Error('راجع رقم التسجيل والاسم واللقب والمستوى')
 if(S.students.some(p=>p.reg===reg))throw Error('رقم التسجيل موجود مسبقًا. ابحث عنه في قائمة الطلبة')
 if(!f.track)throw Error('حدد التخصص الصحيح لضمان فصل أوراق الاختبار')
 const only=A.referenceExams.filter(e=>f['exam_'+e.id]).map(e=>e.id)
 const student={reg,first:f.first.trim(),last:f.last.trim(),track:f.track,group:f.group,alias:f.alias,rank:+f.rank,c:f.c,only}
 if(!confirm('تأكيد إضافة '+student.first+' '+student.last+' · '+reg+' · '+levels[f.c]+'؟\n'+(only.length?'عدد المقاييس المختارة فقط · '+only.length:'جميع مقاييس المستوى')+'\nلا تتغير القاعات المنشورة أو محاضر الحضور.'))return
 const result=await api('addStudent',{rev:A.rev,live:A.live.rev,student,confirm:true})
 dlg.close();tab='students'
 try{await refresh()}catch{note('تم الحفظ. أعد تحميل الإدارة لعرض القائمة المحدّثة.');return}
 const field=$('#studentSearch')
 if(field){field.value=reg;filterRows(field)}
 note(result.allocated?'تمت الإضافة والتوزيع تلقائيًا في المسودة · '+result.count+' اختبارات.':result.warning||'تمت الإضافة في المسودة. راجع التوزيع.')
}

actions.student=reg=>{
 let p=S.students.find(z=>z.reg===reg)||{}
 modal('ملف الطالب',form('student','معاينة وحفظ في المسودة',input('reg','رقم التسجيل كنص',reg,reg?'readonly':'inputmode="numeric" required pattern="[0-9]{4,25}"')+input('name','الاسم الكامل',p.name,'required')+input('alias','الاسم الثاني للبحث',p.alias)+sel('c','المستوى',studentLevels,p.c)+input('track','التخصص',p.track)+input('group','الفوج',p.group)+input('rank','الترتيب داخل الفوج • صفر للإضافة في النهاية',p.rank||0,'type="number" min="0" max="99999"')+input('only','معرّفات المقاييس للديون أو الإعادة فقط، مثل JAN27-30',(p.only||[]).join(','),'dir="ltr"')+area('rooms','تثبيت القاعات حسب المقياس بصيغة JSON',JSON.stringify(p.rooms||{}),'dir="ltr"'))+(reg?btn('delStudent','حذف من المسودة','danger',reg):''))
}
forms.student=async f=>{if(S.students.some(x=>x.reg===f.reg)&&!$('#student [name=reg]').readOnly)throw Error('رقم مكرر');const old=S.students.find(x=>x.reg===f.reg)
 const person={...old,...f,reg:f.reg.trim(),name:f.name.trim(),rank:+f.rank,only:getArr(f.only),rooms:JSON.parse(f.rooms||'{}')}
 const value={...payload(),confirmed:false,students:S.students.filter(x=>x.reg!==f.reg).concat(person)}
 const result=await api('preview',{rev:A.rev,value})
 const excessive=result.plan.gaps.filter(x=>x.unassigned).length
 if(!confirm('تسجيل '+person.name+' • '+person.reg+' • '+person.c+' في المسودة الخاصة مع التعديلات الحالية؟ لن يتغير الجدول المنشور.'+(excessive?' يوجد نقص مقاعد في '+excessive+' مقياس. راجع المطابقة.':'')))return
 await api('save',{rev:A.rev,value});dlg.close();tab='students';await refresh();note('حُفظ الطالب داخل الإدارة دون نشر')}
actions.delStudent=reg=>{if(confirm('إزالة تسجيل الطالب من المسودة؟')){S.students=S.students.filter(p=>p.reg!==reg);S.confirmed=false;changed()}}
actions.availability=id=>{let u=staff(id);modal(u.name,form('availability','تطبيق',input('id','',id,'type="hidden"')+(u.first?sel('first','بداية الحراسة',{9:'السبت 9',10:'الأحد 10'},u.first):'')+'<strong>علّم الفترات غير المتاحة</strong>'+slots().map(k=>check(k,esc(k),u.blocked.includes(k))).join('')))}
forms.availability=f=>{let u=staff(f.id);if(u.first)u.first=+f.first;u.blocked=slots().filter(k=>f[k]);S.confirmed=false;changed()}
actions.lock=()=>modal('تثبيت يدوي',form('lock','تثبيت',sel('who','الأستاذ',names(faculty()))+sel('exam','المقياس',examOptions())+sel('room','القاعة',roomOptions())))
forms.lock=f=>{S.locks.push(f);S.confirmed=false;changed()}
actions.unlock=i=>{S.locks.splice(+i,1);S.confirmed=false;changed()}
actions.shift=k=>modal(k,form('shift','تطبيق',input('slot','',k,'type="hidden"')+'<p>حدّد عضوين للأمانة أو اترك الاختيار فارغًا للتوزيع التلقائي.</p>'+team().map(u=>check(u.id,esc(u.name),S.shiftPrefs[k]?.includes(u.id))).join('')))
forms.shift=f=>{let a=team().filter(u=>f[u.id]).map(u=>u.id);if(a.length&&a.length!==2)throw Error('اختر عضوين للأمانة');if(a.length)S.shiftPrefs[f.slot]=a;else delete S.shiftPrefs[f.slot];changed()}
function dutyTable(es){return table(['اليوم','الفترة','المقياس','المستوى','القاعة'],es.sort((a,b)=>time(a)-time(b)).map(e=>[date(e.d),period(e),esc(e.m),esc(e.c.join('/')),esc(e.room)]))}
actions.individual=id=>modal(staff(id).name,'مسودة داخلية'+dutyTable(S.plan.duties.filter(d=>d.who===id&&ex(d.exam)).map(d=>({...ex(d.exam),room:d.room}))))
actions.letter=async id=>{
 let v=await api('official'),u=v.staff.find(x=>x.id===id)
 let a=document.createElement('section');a.className='paper'
 a.innerHTML=`<h2>جامعة قاصدي مرباح ورقلة</h2><h3>كلية العلوم التطبيقية • قسم الهندسة الكهربائية</h3><hr><h2>استدعاء لحراسة اختبارات السداسي الأول • جانفي 2027</h2><p>المرجع EE27-${v.rev}-${id} • تاريخ الإصدار ${new Date(now()).toLocaleDateString('fr-DZ',{timeZone:'Africa/Algiers'})}</p><h3>الأستاذ(ة) ${esc(u.name)}</h3><p>يرجى الحضور لحراسة الاختبارات وفق البرنامج الآتي.</p>${dutyTable(u.duties)}<br><p>رئيس قسم الهندسة الكهربائية • الإمضاء والختم</p><br><br><small>مسودة غير موقعة حتى إمضاء رئيس القسم</small>`
 document.body.append(a);document.body.classList.add('printOnly');print();document.body.classList.remove('printOnly');a.remove()
}
actions.sign=id=>modal(staff(id).name,form('sign','اعتماد الملف الموقّع',input('who','',id,'type="hidden"')+input('pdf','ملف PDF الموقّع الخاص بهذا الأستاذ','','type="file" required accept="application/pdf"')))
forms.sign=async f=>{if(f.pdf.size>2000000)throw Error('حجم الملف يتجاوز 2 ميغابايت');await api('sign',{who:f.who,rev:A.live.rev,pdf:(await asData(f.pdf)).split(',')[1]});dlg.close();note('تم الاعتماد')}
actions.export=k=>download('EE27-'+k+'.json',JSON.stringify(S[k],null,2),'application/json')
function csv(data){
 const sep=data.split('\n')[0].includes(';')?';':',',rows=[];let r=[],q=false,s=''
 for(let i=0;i<data.length;i++){let c=data[i];if(c==='"'){if(q&&data[i+1]==='"'){s+='"';i++}else q=!q}
 else if(!q&&c===sep){r.push(s);s=''}else if(!q&&c==='\n'){rows.push([...r,s]);r=[];s=''}else if(c!=='\r')s+=c}
 if(q)throw Error('تأكّد من علامات الاقتباس')
 if(s||r.length)rows.push([...r,s]);return rows
}
async function excel(file){
 let b=new Uint8Array(await file.arrayBuffer()),v=new DataView(b.buffer),u=i=>v.getUint16(i,true),l=i=>v.getUint32(i,true),decode=a=>new TextDecoder().decode(a)
 let i=b.length-22;while(i>0&&l(i)!==0x06054b50)i--
 if(!i||!window.DecompressionStream)throw Error('استعمل XLSX غير مشفّر أو CSV')
 let j=l(i+16),files={}
 while(j+46<=b.length&&l(j)===0x02014b50){
  let name=decode(b.slice(j+46,j+46+u(j+28)))
  if(['xl/worksheets/sheet1.xml','xl/sharedStrings.xml'].includes(name)){
   let x=l(j+42),off=x+30+u(x+26)+u(x+28),chunk=b.slice(off,off+l(j+20))
   if(l(j+24)>8000000)throw Error('ورقة كبيرة جدًا')
   if(u(j+10)===8){
    const reader=new Blob([chunk]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
    let a=[],n=0;for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>8000000){reader.cancel();throw Error('بيانات كبيرة')}a.push(value)}chunk=new Uint8Array(await new Blob(a).arrayBuffer())
   }
   files[name]=new DOMParser().parseFromString(decode(chunk),'application/xml')
  }
  j+=46+u(j+28)+u(j+30)+u(j+32)
 }
 const strings=files['xl/sharedStrings.xml']?all('si',files['xl/sharedStrings.xml']).map(x=>x.textContent):[]
 return all('row',files['xl/worksheets/sheet1.xml']||new Document()).map(row=>{
  let a=[];for(let cell of all('c',row)){
   let i=[...cell.getAttribute('r').replace(/\d/g,'')].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1
   let type=cell.getAttribute('t'),v=$('v',cell)?.textContent
   a[i]=type==='s'?strings[+v]:type==='inlineStr'?$('is',cell)?.textContent:v||''
  }return a
 })
}
actions.import=k=>modal('استيراد خاص مع المعاينة',form('upload','معاينة',input('k','',k,'type="hidden"')+'<p>أول ورقة XLSX أو CSV بصف العناوين التالي، أو مصفوفة JSON. اجعل رقم التسجيل نصًا للحفاظ على الأصفار. انسخ بنية الحقول المركّبة من ملف التصدير.</p><p dir="ltr">'+(k==='students'?'reg, name, c, alias, only, rooms':'id, d, a, b, m, ar, c, r')+'</p>'+input('file','ملف البيانات','','type="file" required accept=".csv,.xlsx,.json"')))
forms.upload=async f=>{
 if(f.file.size>4000000)throw Error('الملف أكبر من الحد المسموح')
 let k=f.k,a
 if(/\.json$/i.test(f.file.name)){a=JSON.parse(await f.file.text());if(k==='exams'&&Array.isArray(a.slots))a=a.slots.flatMap(t=>t.exams.map(e=>({id:e.exam_id,d:+t.date.slice(-2),a:t.start,b:t.end,m:e.module_en,ar:ex(e.exam_id)?.ar||e.module_en,c:e.cohorts,r:e.rooms.map(r=>[r.room,r.track||'',r.students])})))
 a=a[k]||a}
 else{let rows=/\.xlsx$/i.test(f.file.name)?await excel(f.file):csv((await f.file.text()).replace(/^\uFEFF/,''))
 let h=rows.shift().map(x=>x.trim());a=rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(h.map((x,i)=>[x,(r[i]||'').trim()])))}
 if(!Array.isArray(a)||!a.length)throw Error('راجع البنية والعناوين')
 const array=x=>Array.isArray(x)?x:String(x||'').startsWith('[')?JSON.parse(x):getArr(x||'')
 const id=k==='students'?'reg':'id',ids=new Set()
 let rows=a.map(p=>{
 if(typeof p[id]!=='string'||ids.has(p[id]))throw Error('معرّف غير نصي أو مكرر')
 ids.add(p[id])
 return k==='students'?{reg:p.reg,name:p.name,c:p.c,track:p.track,group:p.group,rank:p.rank,alias:p.alias||'',only:array(p.only),rooms:typeof p.rooms==='string'?JSON.parse(p.rooms||'{}'):p.rooms||{}}:{id:p.id,d:+p.d,a:p.a,b:p.b,m:p.m,ar:p.ar,c:array(p.c),r:array(p.r)}
 })
 const keep=S[k].filter(x=>!ids.has(x[id])),v={...payload(),[k]:keep.concat(rows)}
 const test=await api('preview',{value:v,rev:A.rev})
 proposal={k,rows:v[k]}
 modal('نتيجة التحقق',`<p>${rows.length} سجلًا، منها ${S[k].length-keep.length} تحلّ محل سجلات سابقة. يبقى ${test.plan.gaps.length} مقياس يحتاج مطابقة. لا تُحذف السجلات الغائبة عن الملف.</p>${table(['المعرّف','قبل','بعد'],rows.map(x=>{let old=S[k].find(y=>y[id]===x[id]);return [esc(x[id]),esc(old?.name||old?.m),esc(x.name||x.m)+' '+esc(x.c)]}))}${btn('useImport','إضافة إلى التحرير دون نشر','primary')}`)
}
actions.useImport=()=>{S[proposal.k]=proposal.rows;proposal=null;S.confirmed=false;changed()}
if(!$('#trialPayload'))login()
setInterval(async()=>{if(!jwt||!A||document.hidden||tab!=='live'||dlg.open||$('#lab'))return;try{let a=await api('admin');if(a.rev!==A.rev)note('توجد نسخة أحدث. أعد التحميل.');A.records=a.records;A.requests=a.requests;$('#tab').innerHTML=panels.live()}catch(e){note(e.message)}},15000)

actions.seats=reg=>{
 const p=S.students.find(x=>x.reg===reg)
 modal(p.name,'مقاعد المسودة المحفوظة'+table(['المقياس','القاعة'],S.exams.filter(e=>p.only?.length?p.only.includes(e.id):e.c.includes(p.c)).map(e=>[esc(e.m),esc(S.plan.seats[p.id]?.[e.id]||'غير مسند')])))
}
actions.fit=async()=>{
 if(dirty)throw Error('احفظ التعديلات ثم طابق القوائم')
 const next=structuredClone(S.exams),diff=[]
 for(const g of S.plan.gaps){
  const e=next.find(x=>x.id===g.exam)
  if(!g.actual||e.r.some(x=>x[1]))continue
  let n=g.actual-g.expected
  if(!n)continue
  const reserved=r=>S.students.filter(p=>p.rooms?.[e.id]===r).length
  const change=e.r.slice().sort((a,b)=>n<0?b[2]-a[2]:S.caps[b[0]]-b[2]-S.caps[a[0]]+a[2])
  for(const r of change){
   const amt=n>0?Math.min(n,S.caps[r[0]]-r[2]):-Math.min(-n,Math.max(0,r[2]-Math.max(1,reserved(r[0]))))
   if(!amt)continue
   diff.push([esc(e.m),esc(r[0]),r[2],r[2]+amt]);r[2]+=amt;n-=amt
   if(!n)break
  }
  if(n)throw Error('السعة المتاحة غير كافية. راجع القاعات المخصصة للمقياس '+e.m)
 }
 if(!diff.length)throw Error('لا يوجد فرق قابل للمطابقة آليًا. راجع تفاصيل التخصصات والمقاعد.')
 const t=await api('preview',{rev:A.rev,value:{...payload(),exams:next,confirmed:false}})
 proposal={k:'exams',rows:next}
 modal('اقتراح خاص لا يغيّر النسخة المنشورة','<p>بعد التعديل تبقى '+t.plan.gaps.length+' مقاييس تحتاج مراجعة. عدد الحراسات المقترح '+t.plan.duties.length+'.</p>'+table(['المقياس','القاعة','قبل','بعد'],diff)+btn('useImport','تطبيق محلي ثم الفحص والحفظ','primary'))
}

actions.reviewReference=()=>{
 if(dirty)return note('احفظ تعديلاتك أو أعد التحميل قبل المعاينة')
 modal('اقتراح للمراجعة فقط',`<p>يستخدم البرنامج الأخير وورقة الأفواج الخاصة. لا يتضمن الجدول الأخير مقياس Research Methodology and Thesis Design. تبقى المسودة المحفوظة كما هي حتى تراجع الفروق وتطلب الحفظ.</p>${form('referenceCheck','فحص دون حفظ',S.caps['205']?'':input('capacity','أدخل السعة المتحقق منها للقاعة 205 الواردة في ورقة الأفواج','','type="number" required min="20" max="500"'))}`)
}
forms.referenceCheck=async f=>{
 const rev=A.rev
 const v=await api('reviewReference',{rev,capacity:Number(f.capacity||0)})
 if(rev!==A.rev||dirty||!dlg.open)return
 proposal={k:'aligned',rev,value:v}
 modal('نتيجة المعاينة',`<p>${v.students.length} طالبًا · ${v.exams.length} مقياسًا · ${v.plan.gaps.length} فروق في المقاعد</p><p>راجع تكليفات الحراسة وتوافر القاعات قبل الاعتماد. يمكنك إلغاء المعاينة بإعادة التحميل.</p>${btn('stageReference','تطبيق في المحرر فقط','primary')}`)
}
actions.stageReference=()=>{
 if(proposal?.k!=='aligned'||proposal.rev!==A.rev||dirty)return
 S=proposal.value;proposal=null;tab='summary';changed()
}


function issuedNoticePanel(){
 if(A.role!=='owner'||!jwt||!A.issued)return ''
 const team=A.issued.staff
 const count=role=>team.filter(u=>u.role===role).reduce((n,u)=>n+u.count,0)
 const rows=team.map(u=>[esc(u.name),'<bdi dir="ltr">'+esc(u.nameEn)+'</bdi>',u.role==='faculty'?'حراسة':'أمانة',u.count,u.hours,
  btn('issuedPDF','تحميل PDF','primary',u.id)+issueBtn(u)])
 return '<section class="panel"><h2>الاستدعاءات المنشورة للطاقم</h2><p>المجاميع للإدارة فقط. يظهر لكل أستاذ جدوله واستدعاؤه الشخصي. رمز التفعيل فردي ويُستخدم مرة واحدة.</p><div class="row"><b class="tag">'+count('faculty')+' حراسة</b><b class="tag">'+count('secretariat')+' مناوبة أمانة</b><b class="tag">المجموع '+(count('faculty')+count('secretariat'))+'</b></div>'+table(['الاسم','Name in English','المهمة','مجموع الحصص','الساعات','الاستدعاء والدخول'],rows)+'</section>'
}
actions.issuedPDF=async id=>{
 if(!jwt||A.role!=='owner'||!A.issued)return
 const person=A.issued.staff.find(u=>u.id===id)
 if(!person)return
 const result=await api('issuedNotice',{rev:A.issued.rev,who:id})
 if(!jwt||result.rev!==A.issued?.rev)return
 download('EE27-'+person.nameEn.replace(/[^a-z0-9]+/gi,'-')+'.pdf',Uint8Array.from(atob(result.pdf),x=>x.charCodeAt(0)),'application/pdf')
}
function draftNoticePanel(){
 if(A.role!=='owner'||!jwt)return ''
 const rows=S.staff.map(u=>[esc(u.name),'<bdi dir="ltr">'+esc(u.nameEn||'—')+'</bdi>',u.role==='faculty'?'حراسة':'أمانة',
  (u.role==='faculty'?S.plan.duties:S.plan.shifts).filter(d=>d.who===u.id).length,
  btn('changeEnglish','تعديل الاسم','light',u.id)+(dirty?'':btn('previewLetter','معاينة PDF','primary',u.id))])
 return '<section class="panel"><h2>الاستدعاءات الإنجليزية</h2><p>معاينة خاصة بالمالك • '+(dirty?'افحص التغييرات واحفظ المسودة لتحديث الملفات.':'تُولّد الملفات من آخر مسودة محفوظة. لا تظهر للطلبة.')+'</p>'+table(['الاسم','Name in English','المهمة','الحصص','الإجراءات'],rows)+'</section>'
}
actions.previewLetter=async id=>{
 if(!jwt||A.role!=='owner'||dirty)return
 const rev=A.rev,who=staff(id)
 const r=await api('previewNotice',{rev,who:id})
 if(A.rev!==rev||dirty||!jwt)return
 download('EE27-Preview-'+(who.nameEn||id).replace(/[^a-z0-9]+/gi,'-')+'.pdf',Uint8Array.from(atob(r.pdf),x=>x.charCodeAt(0)),'application/pdf')
}
actions.changeEnglish=id=>{
 if(!jwt||A.role!=='owner')return
 const u=staff(id)
 modal(esc(u.name),form('englishName','تطبيق',input('id','',id,'type="hidden"')+input('nameEn','الاسم في الاستدعاء الإنجليزي',u.nameEn,'dir="ltr" required maxlength="50"')))
}
forms.englishName=f=>{
 if(!jwt||A.role!=='owner')return
 const n=f.nameEn.trim().replace(/ +/g,' ')
 if(!/^[A-Za-z][A-Za-z .'-]{1,49}$/.test(n))throw Error('اكتب الاسم بالحروف الإنجليزية')
 staff(f.id).nameEn=n
 changed()
}

