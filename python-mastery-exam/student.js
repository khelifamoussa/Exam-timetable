(function(root){
'use strict';
const $=id=>document.getElementById(id);
const app=$('app');
const api=new AdmissionClient(root.PME_ADMISSION_ENDPOINT);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const demoId=new URLSearchParams(location.search).get('demo');
const terminal=new Set(['left','expired','completed']);
const strings={
  en:{language:'العربية',university:'Kasdi Merbah University of Ouargla',student:'Student entrance',faculty:'Faculty portal',
    course:'Advanced Python Programming',facultyName:'Faculty of Applied Sciences',department:'Department of Electrical Engineering',platform:'Digital Examination Platform',cohort:'Master 1 · All specializations',academicYear:'Academic year',instructor:'Dr. Moussa Khelifa',year:'2026–2027',login:'Enter exam',event:'Exam session',surname:'Surname',name:'Given name',
    registration:'University registration number',results:'Results and review',back:'Home',noExam:'No exam currently published.',
    loading:'Loading schedule…',open:'Check-in open',scheduled:'Scheduled',closed:'Check-in closed',room:'Room',startAt:'Official start',
    waiting:'Waiting room',waitingApproval:'Waiting for the invigilator to confirm your presence.',
    approved:'Presence confirmed. The exam begins at the scheduled time.',start:'Start exam',sync:'Synchronizing…',
    checking:'Checking identity…',checkinAt:'Check-in opens',deadline:'Closing time',minutes:'minutes',
    identity:'Enter your registration number, surname and given name.',
    demo:'Demo identity: given name طالب, surname تجريبي, registration DEMO001–DEMO999.',
    invalid_identity:'The name and registration number do not match the official roster.',
    cohort_mismatch:'This session is assigned to another cohort.',
    account_in_use:'This identity is already reserved in another tab or device.',
    not_approved:'The invigilator has not yet approved your attendance.',
    not_started:'The scheduled start time has not arrived.',
    attempt_closed:'This attempt is closed. Ask the authorized teacher for another attempt.',
    checkin_not_open:'Check-in has not opened yet.',exam_ended:'Check-in is closed.',
    connection:'Connection interrupted. The application will retry.',seal:'Exam attempt closed',
    left:'The exam page was left. Your latest answers are being sent to the server.',
    submitted:'Submission confirmed',retry:'Retry synchronization',awaiting:'Awaiting server confirmation.',
    expired:'Time expired. The server closed the attempt.',request:'Request answer review',
    requested:'Review requested',notReady:'No completed result is available.',hidden:'Marks are hidden until',
    grading:'The submitted work is awaiting correction.',reviewed:'Marks reviewed by the teacher.',
    provisional:'Provisional grade. The teacher can review it.',refresh:'Refresh',report:'Answer sheet / PDF',
    nameRegistration:'Your registration number and name must match the university roster.',
    equipment:'Use this page during the exam. Switching tabs after the exam starts will close the attempt.',
  },
  ar:{language:'English',university:'جامعة قاصدي مرباح ورقلة',student:'دخول الطالب',faculty:'بوابة الأستاذ',
    course:'البرمجة المتقدمة بلغة بايثون',facultyName:'كلية العلوم التطبيقية',department:'قسم الهندسة الكهربائية',platform:'منصة الاختبارات الرقمية',cohort:'السنة الأولى ماستر · جميع التخصصات',academicYear:'السنة الجامعية',instructor:'د. موسى خليفة',year:'2026–2027',login:'الدخول إلى الاختبار',event:'جلسة الاختبار',surname:'اللقب',name:'الاسم',
    registration:'رقم التسجيل الجامعي',results:'النتيجة والمعاينة',back:'الرئيسية',noExam:'لا يوجد اختبار منشور حاليًا.',
    loading:'جارٍ تحميل المواعيد…',open:'الحضور مفتوح',scheduled:'مبرمج',closed:'انتهى استقبال الطلبة',room:'القاعة',
    startAt:'الانطلاق الرسمي',waiting:'قاعة الانتظار',waitingApproval:'بانتظار تأكيد الحارس لحضورك.',
    approved:'تم تأكيد الحضور. ينطلق الاختبار عند حلول الموعد.',start:'ابدأ الاختبار',sync:'جارٍ التزامن…',
    checking:'جارٍ التحقق من الهوية…',checkinAt:'فتح تسجيل الحضور',deadline:'وقت الإغلاق',minutes:'دقيقة',
    identity:'أدخل رقم تسجيلك الجامعي ولقبك واسمك.',
    demo:'للتجربة استعمل الاسم «طالب»، اللقب «تجريبي»، ورقمًا من DEMO001 إلى DEMO999.',
    invalid_identity:'الاسم ورقم التسجيل غير متطابقين مع القائمة الرسمية.',
    cohort_mismatch:'هذه الجلسة مخصصة لفوج أو تخصص آخر.',
    account_in_use:'رقم التسجيل محجوز في تبويب أو جهاز آخر.',
    not_approved:'لم يؤكد الحارس حضورك بعد.',not_started:'لم يحن موعد الانطلاق.',
    attempt_closed:'أُغلقت المحاولة. راجع الأستاذ المخوّل إذا احتجت إلى محاولة جديدة.',
    checkin_not_open:'لم يفتح تسجيل الحضور بعد.',exam_ended:'انتهى استقبال الطلبة.',
    connection:'انقطع الاتصال. سيحاول النظام المزامنة مجددًا.',seal:'أُغلقت محاولة الاختبار',
    left:'غادرت واجهة الاختبار. يجري إرسال أحدث إجاباتك إلى الخادم.',submitted:'تم تأكيد التسليم',
    retry:'إعادة المزامنة',awaiting:'بانتظار تأكيد الخادم.',expired:'انتهى الوقت وأغلق الخادم المحاولة.',
    request:'طلب معاينة الإجابات',requested:'طلب المعاينة قيد الانتظار',notReady:'لا توجد نتيجة مكتملة بعد.',
    hidden:'النقطة مخفية حتى',grading:'الإجابات في انتظار التصحيح.',reviewed:'راجع الأستاذ التنقيط.',
    provisional:'تنقيط أولي قابل لمراجعة الأستاذ.',refresh:'تحديث',report:'ورقة الإجابة / PDF',
    nameRegistration:'يجب أن يطابق الاسم ورقم التسجيل القائمة الجامعية.',
    equipment:'ابقَ في الصفحة أثناء الاختبار. الانتقال إلى تبويب آخر بعد الانطلاق يغلق المحاولة.',
  },
};

let language=localStorage.getItem('pme_lang')==='ar'?'ar':'en';
let events=[],event,student,admission,attempt,lab,view='login',busy=false,starting=false;
let waitTimer,activeTimer,scheduleTimer,unsubscribe=()=>{},generation=0;
const t=key=>strings[language][key]||key;
const issue=error=> (strings[language][error.message]||t('connection'))+' ['+error.message+']';
const datetime=value=>new Date(value).toLocaleString(language==='ar'?'ar-DZ':'en-GB',{timeZone:'Africa/Algiers'});
const clock=value=>{
  const seconds=Math.max(0,Math.ceil(value/1000));
  return [Math.floor(seconds/3600),Math.floor((seconds%3600)/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
};
function stopTimers() {
  clearInterval(waitTimer);clearInterval(activeTimer);clearInterval(scheduleTimer);unsubscribe();unsubscribe=()=>{};
}
function frame(name,content) {
  view=name;generation++;
  document.documentElement.lang=language;
  document.documentElement.dir=language==='ar'?'rtl':'ltr';
  app.innerHTML=`<div class="landing exam-portal"><header class="landing-header${name==='login'?' portal-campus':''}">
    <a class="landing-brand" href="#home" id="brandHome"><span class="landing-icon">Py</span><span>${t('university')}<small>${t('facultyName')} · ${t('department')}</small></span></a>
    <nav class="portal-nav">
      <a class="landing-secondary" href="supervisor.html" id="adminBtn">${t('faculty')}</a>
      <button class="landing-secondary" id="langBtn" lang="${language==='ar'?'en':'ar'}">${t('language')}</button>
    </nav></header>${content}</div>`;
  $('brandHome').onclick=e=>{e.preventDefault();if (!busy&&!starting&&!['lobby','locked'].includes(view)) home();};
  $('langBtn').onclick=()=>{
    if (busy||starting||view==='locked') return;
    language=language==='ar'?'en':'ar';
    localStorage.setItem('pme_lang',language);
    if (view==='login') login({draft:{session:$('eventSelect').value, registration:$('mt').value, given:$('nm').value, surname:$('surname').value}});
    else if (view==='lobby') lobby();
    else if (view==='result') result();
    else home();
  };
}
function eventStatus(e) {
  const phase=AdmissionClient.phase(e,api.now());
  return t(phase==='scheduled'?'scheduled':phase==='ended'?'closed':'open');
}
function home() {
  login();
}
function login({draft}={}) {
  stopTimers();
  const heading=language==='ar'
    ? '<span>البرمجة المتقدمة</span><span>بلغة <bdi>Python</bdi></span>'
    : '<span>Advanced Python</span><span>Programming</span>';
  frame('login',`<main class="portal-grid">
    <div class="portal-heading">
      <h1>${heading}</h1>
      <p class="portal-cohort">${t('cohort')}</p>
      <p class="portal-platform">${t('platform')}</p>
    </div>
    <div class="portal-hero">
      <div class="portal-art" aria-hidden="true"></div>
      <nav class="portal-tools" aria-label="${language==='ar'?'مسارات الطالب':'Student tools'}">
        <a href="#eventSelect"><span aria-hidden="true">▤</span>${t('event')}</a>
        <a href="#mt"><span aria-hidden="true">⌘</span>${language==='ar'?'دخول المختبر':'Lab access'}</a>
        <a href="#myResults"><span aria-hidden="true">▧</span>${t('results')}</a>
      </nav>
      <div class="portal-credit"><span>${t('academicYear')} <bdi>${t('year')}</bdi></span><span>${t('instructor')}</span></div>
    </div>
    <section class="landing-form portal-form" aria-labelledby="portal-login-title">
      <h2 id="portal-login-title">${t('student')}</h2>
      <p class="portal-intro">${demoId?(language==='ar'?'اختبار تجريبي':'Demo exam'):t('nameRegistration')}</p>
      <form id="checkinForm">
        <label for="eventSelect">${t('event')}</label><select id="eventSelect" required disabled></select>
        <p id="eventInfo" role="status">${t('loading')}</p>
        <label for="mt">${t('registration')}</label>
        <input id="mt" dir="ltr" maxlength="64" spellcheck="false" required>
        <div class="identity-fields">
          <label for="nm">${t('name')}<input id="nm" dir="auto" autocomplete="given-name" maxlength="95" required></label>
          <label for="surname">${t('surname')}<input id="surname" dir="auto" autocomplete="family-name" maxlength="95" required></label>
        </div>
        <div class="landing-actions">
          <button id="go" class="landing-primary" disabled>${t('login')}</button>
          <button type="button" id="myResults" class="landing-secondary" disabled>${t('results')}</button>
        </div>
        <p id="loginError" class="landing-error" role="alert"></p>
      </form>
      <p class="portal-rules">${t('equipment')}</p>
    </section></main>`);
  const seen=generation;
  const selector=$('eventSelect');
  for (const link of app.querySelectorAll('.portal-tools a')) {
    link.addEventListener('click',()=>$(link.hash.slice(1))?.focus());
  }
  if (draft) {
    $('mt').value=draft.registration;
    $('nm').value=draft.given;
    $('surname').value=draft.surname;
  }
  function update() {
    const selected=events.find(item=>item.id===selector.value);
    const info=$('eventInfo');
    const details=selected
      ? `${eventStatus(selected)} · ${t('room')} ${selected.room} · ${t('checkinAt')} ${datetime(selected.checkinAt)} · ${t('startAt')} ${datetime(selected.startsAt)} · ${selected.duration||30} ${t('minutes')}${selected.demo?' · '+t('demo'):''}`
      : t('noExam');
    if (info.textContent!==details) info.textContent=details;
  }
  let loading=false, listing='', scheduleError=false, refreshAfter=Date.now()+8000;
  async function refreshEvents() {
    if (loading||busy) return;
    loading=true;
    try {
      const data=await api.events(demoId);
      if (seen!==generation) return;
      events=data.events;
      scheduleError=false;
      const signature=JSON.stringify(events.map(({id,title,demo})=>[id,title,demo]));
      if (signature!==listing) {
        const selected=selector.value||draft?.session||event?.id;
        const upcoming=events.find(item=>Date.parse(item.endsAt)>api.now());
        selector.replaceChildren(...events.map(e=>new Option(e.title+(e.demo?' — Demo':''),e.id)));
        if (events.some(item=>item.id===selected)) selector.value=selected;
        else if (upcoming) selector.value=upcoming.id;
        selector.disabled=$('go').disabled=$('myResults').disabled=!events.length;
        listing=signature;
      }
      update();
    } catch(error) {
      scheduleError=true;
      if (seen===generation) $('eventInfo').textContent=issue(error);
    } finally {
      loading=false;
    }
  }
  refreshEvents();
  scheduleTimer=setInterval(()=>{
    if (Date.now()>=refreshAfter) {
      refreshAfter=Date.now()+8000;
      refreshEvents();
    }
    if (listing&&!scheduleError) update();
  },1000);
  selector.onchange=update;
  function identity() {
    event=events.find(item=>item.id===selector.value);
    const given=$('nm').value.trim(),surname=$('surname').value.trim();
    const registration=$('mt').value.normalize('NFKC').replace(/\s+/g,'').trim();
    if (!event||!given||!surname||!registration) {
      $('loginError').textContent=event?t('identity'):t('noExam');
      return false;
    }
    student={name:given+' '+surname,registration};
    return true;
  }
  $('myResults').onclick=()=>{
    if (!busy&&identity()) {
      api.identify(student.name,student.registration);
      api.checkinEvent=null;
      result();
    }
  };
  $('checkinForm').onsubmit=async e=>{
    e.preventDefault();
    if (busy||!identity()) return;
    busy=true;
    $('go').disabled=$('myResults').disabled=true;
    $('loginError').textContent=t('checking');
    try {
      const stored=waitingReservation();
      if (stored?.event===event.id&&stored.credentials.name===student.name&&stored.credentials.mat===student.registration) {
        api.credentials=stored.credentials;
        api.checkinEvent=event.id;
      }
      admission=await api.checkin(event.id,student.name,student.registration);
      if (!terminal.has(admission.state)) sessionStorage.setItem('pme-waiting',JSON.stringify({event:event.id,credentials:api.credentials}));
      if (terminal.has(admission.state)) result();
      else lobby();
    } catch (error) {
      $('loginError').textContent=issue(error);
    } finally {
      busy=false;
      if ($('go')) $('go').disabled=$('myResults').disabled=false;
    }
  };
}
function waitingReservation() {
  try {return JSON.parse(sessionStorage.getItem('pme-waiting')||'null');}
  catch {return null;}
}
function lobby() {
  stopTimers();
  frame('lobby',`<main class="landing-form waiting-room"><div class="waiting-orbit" aria-hidden="true"></div>
    <p class="landing-kicker">${esc(event.title)} · ${esc(event.room)}</p><h1>${t('waiting')}</h1>
    <p>${t('startAt')} · ${esc(datetime(event.startsAt))}</p><p id="approvalStatus" role="status">${t('sync')}</p>
    <output id="waitClock" dir="ltr"></output><button id="beginActual" class="landing-primary" hidden>${t('start')}</button>
    <p id="lobbyError" class="landing-error" role="alert"></p></main>`);
  const seen=generation;
  let inFlight=false,queued=false;
  const button=$('beginActual');
  async function begin() {
    if (starting||document.hidden||seen!==generation||button.hidden) return;
    starting=true;
    button.disabled=true;
    try {
      const response=await api.begin(event.id);
      if (seen!==generation) return;
      if (!Array.isArray(response.questions)||!response.questions.length||!response.startedAt) throw Error('questions_unavailable');
      launch(response);
    } catch (error) {
      if (seen===generation) $('lobbyError').textContent=issue(error);
    } finally {
      starting=false;
      if (seen===generation) button.disabled=false;
    }
  }
  function show() {
    if (terminal.has(admission.state)) {result();return;}
    const remaining=Date.parse(admission.startsAt||event.startsAt)-api.now();
    $('waitClock').textContent=clock(remaining);
    $('approvalStatus').textContent=t(admission.state==='pending'?'waitingApproval':'approved');
    button.hidden=admission.state!=='active'&&(admission.state!=='approved'||remaining>0);
  }
  async function poll() {
    if (seen!==generation||document.hidden) return;
    if (inFlight||starting) { queued=true;return; }
    inFlight=true;
    try {
      const update=await api.status(event.id);
      if (seen!==generation) return;
      admission=update;
      $('lobbyError').textContent='';
      show();
      if (seen===generation&&!button.hidden) await begin();
    } catch (error) {
      if (seen===generation) $('lobbyError').textContent=issue(error);
    } finally {
      inFlight=false;
      if (seen===generation&&queued) {queued=false;poll();}
    }
  }
  button.onclick=begin;
  const off=root.examSubscribe?.(admission.attemptId&&'pme-attempt:'+admission.attemptId,poll)||(()=>{});
  const onVisible=()=>{if (!document.hidden) poll();};
  document.addEventListener('visibilitychange',onVisible);
  window.addEventListener('online',onVisible);
  unsubscribe=()=>{off();document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('online',onVisible);};
  waitTimer=setInterval(poll,1000);
  show();
  poll();
}
function launch(remote) {
  stopTimers();
  sessionStorage.removeItem('pme-waiting');
  view='active';generation++;
  admission=remote;
  const id=remote.attemptId||remote.id+'-'+remote.attempt;
  let previous;
  try { previous=JSON.parse(sessionStorage.getItem('pme-draft:'+id)||'null'); } catch {}
  attempt={id,questions:remote.questions,answers:previous?.answers||{},runs:previous?.runs||{},changed:0};
  const persist=()=>{
    try { sessionStorage.setItem('pme-draft:'+id,JSON.stringify({answers:attempt.answers,runs:attempt.runs})); } catch {}
  };
  guard.arm(id);
  if (document.hidden) {guard.cancel('page_hidden');return;}
  if (Date.parse(remote.endsAt)<=api.now()) {seal('deadline');return;}
  lab=root.PMELab.mount({
    container:app,attempt,lang:language,student,autocomplete:remote.assessment?.autocomplete===true,now:()=>api.now(),deadline:()=>Date.parse(admission.endsAt),
    persist,save:()=>api.save(event.id,attempt.answers,attempt.runs),
    submit:auto=>seal(auto?'deadline':'finish'),
    run:(code,input,signal)=>api.run(event.id,code,input,signal),stop:()=>api.stop?.(event.id)||Promise.resolve(),
  });
  let checking=false;
  async function sync() {
    if (view!=='active'||checking) return;
    checking=true;
    try {
      const response=await api.status(event.id);
      if (view==='active') {
        admission=response;
        if (terminal.has(response.state)) seal('deadline');
      }
    } catch { /* Local drafts remain available on reconnection. */ }
    finally { checking=false; }
  }
  unsubscribe=root.examSubscribe?.(remote.attemptId&&'pme-attempt:'+remote.attemptId,sync)||(()=>{});
  activeTimer=setInterval(sync,7000);
}
const guard=new ExamGuard({onCancel:reason=>seal(reason)});
function seal(reason) {
  if (view!=='active') return;
  guard.disarm();
  lab?.destroy();
  lab=null;
  stopTimers();
  const left=reason==='page_hidden'||reason==='page_left';
  const answers=attempt.answers,runs=attempt.runs,id=attempt.id;
  frame('locked',`<main class="landing-form"><h1>${t('seal')}</h1><p>${t(left?'left':reason==='deadline'?'expired':'awaiting')}</p>
    <p id="submitStatus" role="status"></p><button id="retrySubmit" class="landing-primary">${t('retry')}</button>
    <div id="sealedActions" class="landing-actions"></div></main>`);
  let sending=false;
  async function send() {
    if (sending||view!=='locked') return;
    sending=true;
    $('retrySubmit').disabled=true;
    try {
      const response=left?await api.leave(event.id,answers,runs,reason):await api.finish(event.id,answers,runs);
      if (!terminal.has(response.state)) throw Error('awaiting');
      sessionStorage.removeItem('pme-draft:'+id);
      $('submitStatus').textContent=t('submitted');
      $('retrySubmit').hidden=true;
      const link=document.createElement('button');
      link.className='landing-primary';link.id='confirmedResult';link.textContent=t('results');
      link.onclick=()=>result();
      $('sealedActions').replaceChildren(link);
    } catch (error) {
      $('submitStatus').textContent=issue(error);
      $('retrySubmit').disabled=false;
    } finally { sending=false; }
  }
  $('retrySubmit').onclick=send;
  send();
}
async function result() {
  stopTimers();
  frame('result',`<main class="landing-form"><h1>${t('results')}</h1><div id="resultBody" role="status">${t('sync')}</div>
    <div class="landing-actions"><button class="landing-primary" id="refreshResult">${t('refresh')}</button>
    <button class="landing-secondary" id="resultHome">${t('back')}</button></div></main>`);
  const seen=generation;
  $('refreshResult').onclick=result;$('resultHome').onclick=home;
  try {
    const r=await api.result(event.id);
    if (seen!==generation) return;
    const box=$('resultBody');
    if (!terminal.has(r.state)) {box.textContent=t('notReady');return;}
    if (!r.released) {box.textContent=t('hidden')+' '+datetime(r.releaseAt);return;}
    box.innerHTML=`<p class="result-mark">${r.score==null?'—':Number(r.score).toFixed(2)} <small>/ ${r.max||15}</small></p>
      <p>${t(r.score==null?'grading':r.reviewed?'reviewed':'provisional')}</p>`;
    if (r.reviewAllowed) {
      const button=document.createElement('button');
      button.className='landing-secondary';button.textContent=t('report');button.id='printStudent';
      button.onclick=()=>root.PMEReport.print({...r,grade:{score:r.score,max:r.max,reviewed:r.reviewed,items:r.points}},false);
      box.append(button);
    } else {
      const button=document.createElement('button');
      button.className='landing-secondary';button.id='askReview';button.disabled=!!r.reviewRequested;
      button.textContent=t(r.reviewRequested?'requested':'request');
      button.onclick=async()=>{
        button.disabled=true;
        try {await api.requestReview(event.id);result();}
        catch {button.disabled=false;}
      };
      box.append(button);
    }
  } catch (error) {if(seen===generation)$('resultBody').textContent=issue(error);}
}
window.addEventListener('online',()=>{api.flush().catch(()=>{});if(view==='locked'&&!$('retrySubmit')?.hidden)$('retrySubmit')?.click();});
api.flush().catch(()=>{});
home();
})(window);
