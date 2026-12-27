'use strict'
const $=(q,c=document)=>c.querySelector(q),all=(q,c=document)=>Array.from(c.querySelectorAll(q)),main=$('main'),dlg=$('dialog'),role=document.body.dataset.role,base=role==='student'?'./':'../'
const service='https://yvxbqeavtdoerfbdjyvo.supabase.co',publishKey='sb_publishable_Gv57r9aWgFNKTtiweB94SQ_qNmpnHTV'
const esc=x=>String(x??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
const langs=['ar','fr','en'],param=new URL(location.href).searchParams
let lang=Math.max(0,$('#trialPayload')?JSON.parse($('#trialPayload').textContent).language:langs.indexOf(param.get('lang'))),t=(...v)=>v[lang]||v[0]
const title={student:t('مفكرة الاختبارات','Calendrier des examens','Exam planner'),faculty:t('حراساتي','Surveillances','Invigilation'),admin:t('إدارة الدورة','Administration','Administration'),secretariat:t('أمانة الاختبارات','Secrétariat','Secretariat')}[role]
const levels={'L2':'L2','L3':'L3','M1':t('ماستر 1 • كل التخصصات','M1 • Toutes spécialités','M1 • All tracks'),'M2-I':t('ماستر 2 • إلكتروتقني صناعي','M2 • Électrotechnique industrielle','M2 • Industrial Electrotechnics'),'M2-N':t('ماستر 2 • شبكات كهربائية','M2 • Réseaux électriques','M2 • Electrical Networks'),'M2-M':t('ماستر 2 • آلات كهربائية','M2 • Machines électriques','M2 • Electrical Machines')}
const draft=t('قيد التحديث','En révision','Updating'),approved=t('برنامج معتمد','Approuvé','Approved')
const weekdayFormat=new Intl.DateTimeFormat(['ar-DZ','fr-FR','en-GB'][lang],{timeZone:'Africa/Algiers',weekday:'long'})
const day=d=>weekdayFormat.format(Date.UTC(2027,0,d,12))
const jan=t('جانفي','janvier','January'),date=d=>day(d)+' '+d+' '+jan
const slot=e=>[e.d,e.a,e.b].join('|'),time=(e,k='a')=>Date.parse('2027-01-'+String(e.d).padStart(2,'0')+'T'+e[k]+':00+01:00')
const room=x=>x==='D'?t('المدرج D','Amphi D','Hall D'):x==='الأمانة'?x:t('قاعة ','Salle ','Room ')+x
const period=e=>`<bdi dir="ltr">${esc(e.a)} – ${esc(e.b)}</bdi>`
const btn=(a,v,c='',i='')=>`<button type="button" data-a="${a}" data-i="${esc(i)}" class="${c}">${v}</button>`
const options=(obj,v)=>Object.entries(obj).map(([k,x])=>`<option value="${esc(k)}" ${v==k?'selected':''}>${esc(x)}</option>`).join('')
const input=(name,label,value='',attr='')=>`<label>${esc(label)}<input name="${name}" value="${esc(value)}" ${attr}></label>`
const area=(name,label,v='',attr='')=>`<label>${label}<textarea name="${name}" ${attr}>${esc(v)}</textarea></label>`
const form=(name,label,content)=>`<form id="${name}">${content}<button class="primary">${label}</button></form>`
const sel=(name,label,o,v)=>`<label>${label}<select name="${name}">${options(o,v)}</select></label>`
const check=(name,label,v)=>`<label class="check"><input type="checkbox" name="${name}" ${v?'checked':''}> ${label}</label>`
const actions={},forms={}
let jwt='',token='',clock=0,synchronized=0,noticeTimer,stopMic=()=>{}
const now=()=>Date.now()+clock
function note(msg){clearTimeout(noticeTimer);let a=$('aside');(dlg.open?dlg:document.body).append(a);a.hidden=false;a.textContent=msg;noticeTimer=setTimeout(()=>a.hidden=true,6500)}
function modal(h,x){document.body.append($('aside'));$('aside').hidden=true;dlg.innerHTML=`<div class="row spread"><h2>${esc(h)}</h2>${btn('close','×','close')}</div>${x}`;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
actions.close=()=>dlg.close()
dlg.onclose=()=>{if(dlg.open)return;window.speechSynthesis?.cancel();stopMic();document.body.append($('aside'));$('aside').hidden=true;dlg.replaceChildren()}
async function run(el,fn){
 if(el){el.disabled=true;el.setAttribute('aria-busy','true')}
 try{await fn()}catch(e){note(e instanceof TypeError?t('تعذّر الاتصال. أعد المحاولة.','Connexion impossible.','Connection failed. Try again.'):e.message)}
 finally{if(el){el.disabled=false;el.removeAttribute('aria-busy')}}
}
document.onclick=e=>{let el=e.target.closest('[data-a]');if(el&&actions[el.dataset.a])run(el,()=>actions[el.dataset.a](el.dataset.i,el))}
document.onsubmit=e=>{e.preventDefault();let f=e.target;run(e.submitter,()=>forms[f.getAttribute('id')](Object.fromEntries(new FormData(f)),f))}
async function api(action,p={}){
 const shared=['catalog','public','lookup'].includes(action)
 const start=Date.now(),res=await fetch(service+'/functions/v1/ee-january-27',{method:'POST',cache:'no-store',...(['lookup','public','catalog','me'].includes(action)&&typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(14000)}:{}),headers:{'Content-Type':'application/json',...(!shared&&jwt?{Authorization:'Bearer '+jwt}:{})},body:JSON.stringify({action,role,...(!shared?{token}:{}),...(!shared&&role==='student'&&token&&me?{reg:me.reg,name:me.name}:{}),...p})})
 const r=await res.json()
 if(!res.ok||r.error){
  const error=Error(r.error||'تعذّرت المزامنة')
  error.status=res.status
  throw error
 }
 synchronized=Date.now();clock=r.now-(start+synchronized)/2
 return r.result
}
function download(filename,data,type='text/plain'){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),40000)}
const logo=`<svg width="48" height="48" viewBox="0 0 48 48" fill="none"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#05b5e4"/><stop offset=".85" stop-color="#6138db"/></linearGradient></defs><rect width="48" height="48" rx="15" fill="url(#g)"/><path d="M7 26H15L22 11L26 37L32 21L35 26H41" stroke="white" stroke-width="3" stroke-linejoin="round"/></svg>`
document.documentElement.dir=lang?'ltr':'rtl';document.documentElement.lang=langs[lang]
function shell(personal=false){
 if(typeof spatialShell==='function')spatialShell(personal);else $('header').innerHTML=`<div class="row spread"><a class="brand row" href="${base}">${logo}<div>${t('قسم الهندسة الكهربائية','Génie électrique','Electrical Engineering')}<small>${t('جامعة قاصدي مرباح ورقلة','Université Kasdi Merbah • Ouargla','Kasdi Merbah University • Ouargla')}</small></div></a><div class="row controls">${role==='student'&&!personal?`<select aria-label="Language" id="language">${options({ar:'عربي',fr:'FR',en:'EN'},langs[lang])}</select>${btn('login',t('جدولي الشخصي','Mon planning','My schedule'),'primary')}`:personal?btn('logout',t('خروج','Déconnexion','Sign out')):`<a href="../">برنامج الطلبة</a>`}</div></div>`
 if($('#language'))$('#language').onchange=e=>{let u=new URL(location.href);u.searchParams.set('lang',e.target.value);location.assign(u)}
 $('footer').innerHTML=`<div class="row spread"><small>${t('كلية العلوم التطبيقية','Faculté des sciences appliquées','Faculty of Applied Sciences')} · <bdi dir="ltr">2026 / 2027</bdi></small><nav class="row"><a href="${base}archive/2025-2026/">${t('الأرشيف','Archives','Archive')} <bdi dir="ltr">2025 / 26</bdi></a><a href="${base}faculty/">الأساتذة</a><a href="${base}secretariat/">الأمانة</a><a href="${base}admin/">الإدارة</a></nav></div>`
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
if(!document.body.classList.contains('studentPortal'))shell()
