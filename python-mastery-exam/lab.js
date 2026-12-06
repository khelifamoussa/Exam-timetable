(function(root){
'use strict';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy={
  en:{exercise:'Exercise',points:'marks',input:'Input format',output:'Output format',example:'Example',constraints:'Constraints',
    data:'Given data',task:'Programming task',exampleInput:'Example input',exampleOutput:'Expected output',width:'Exercise panel width',
    remaining:'Time remaining',saveFailed:'Save failed · local draft retained',
    source:'Python editor',console:'Python console',stdin:'Standard input · one value per line',run:'Run',stop:'Stop',
    save:'Save',clear:'Clear console',submit:'Submit exam',next:'Next',previous:'Previous',ready:'Ready',
    running:'Running…',empty:'Empty',draft:'Draft',saved:'Saved',ran:'Ran',light:'Light editor',dark:'Dark editor',
    confirm:'Submit your exam?',confirmBody:'This sends your code and closes the attempt. You will be unable to edit your answers.',
    cancel:'Keep working',confirmSubmit:'Submit final answers',stopped:'Stopped',sample:'Use example input',
    offline:'Offline',connected:'Connected',saving:'Saving…',local:'Local draft · awaiting server',server:'Server saved',
    time_limit:'Time limit reached',output_limit:'Output limit reached',resource_limit:'Resource limit reached',
    error:'Python error',ok:'Finished',runner_busy:'Runner is busy. Try again shortly.',runner_unavailable:'Runner unavailable.'},
  ar:{exercise:'التمرين',points:'نقاط',input:'صيغة المدخلات',output:'صيغة المخرجات',example:'مثال توضيحي',constraints:'القيود',
    data:'المعطيات',task:'المطلوب برمجيًا',exampleInput:'مدخلات المثال',exampleOutput:'المخرجات المتوقعة',width:'عرض لوحة التمرين',
    remaining:'الوقت المتبقي',saveFailed:'تعذّر الحفظ في الخادم · المسودة محفوظة',
    source:'محرر Python',console:'وحدة تحكم Python',stdin:'المدخلات القياسية · قيمة واحدة في كل سطر',run:'تشغيل',stop:'إيقاف',
    save:'حفظ',clear:'مسح المخرجات',submit:'إنهاء الاختبار',next:'التالي',previous:'السابق',ready:'جاهز',
    running:'جارٍ التنفيذ…',empty:'فارغ',draft:'مسودة',saved:'محفوظ',ran:'تم التشغيل',light:'محرر فاتح',dark:'محرر داكن',
    confirm:'هل تريد إنهاء الاختبار؟',confirmBody:'سيُرسل الكود وتُغلق المحاولة. لن تتمكن من تعديل الإجابات بعد الإرسال.',
    cancel:'متابعة العمل',confirmSubmit:'إرسال الإجابات النهائية',stopped:'توقف التنفيذ',sample:'استخدام مدخلات المثال',
    offline:'غير متصل',connected:'متصل',saving:'جارٍ الحفظ…',local:'مسودة محلية · بانتظار الخادم',server:'حُفظ في الخادم',
    time_limit:'انتهت مهلة التنفيذ',output_limit:'تجاوز حد المخرجات',resource_limit:'تجاوز حد الموارد',
    error:'خطأ Python',ok:'اكتمل التنفيذ',runner_busy:'محرك Python مشغول. حاول بعد قليل.',runner_unavailable:'محرك Python غير متاح.'},
};
function displayQuestion(q, language) {
  const t=copy[language];
  const text=field=>escape(field?.[language]??'');
  const fields=['data','task','input','output','constraints'].map(field=>q[field]?.[language]
    ? `<dt>${t[field]}</dt><dd>${text(q[field])}</dd>`:'').join('');
  return `<section lang="${language}" dir="${language==='ar'?'rtl':'ltr'}"><h2>${text(q.title)}</h2>
    <p>${text(q.description)}</p><dl>${fields}</dl></section>`;
}

root.PMELab = {
  displayQuestion,
  mount(options) {
    const {container,attempt,lang,save,run,stop,submit,deadline,now,student}=options;
    const t=copy[lang];
    const other=lang==='ar'?'en':'ar';
    let index=0, editor, activeRun, destroyed=false, dark=false, font=15, clock, lastSaved=null, savedEdit=-1, writing=false, saveFailed=false;
    let renderGeneration=0;
    container.innerHTML=`<div class="lab" dir="${lang==='ar'?'rtl':'ltr'}">
      <header class="lab-header">
        <div class="lab-student"><span class="landing-icon" aria-hidden="true">Py</span><div>
          <strong>${escape(student.name)}</strong><small dir="ltr">${escape(student.registration)}</small></div></div>
        <div class="lab-connection"><span class="lab-net" role="status"></span><small class="lab-saved" role="status"></small></div>
        <div class="lab-timer"><span>${t.remaining}</span><output class="lab-clock" id="timer" aria-label="${t.remaining}">--:--</output></div>
      </header>
      <div class="lab-toolbar"><nav class="lab-tabs" aria-label="${t.exercise}"></nav>
        <label class="lab-panel-width">${t.width}<input type="range" dir="ltr" min="30" max="52" value="38"></label></div>
      <main class="lab-grid"></main>
      <dialog class="lab-confirm"><form method="dialog"><h2>${t.confirm}</h2><p>${t.confirmBody}</p>
        <div class="lab-tools"><button value="cancel">${t.cancel}</button><button id="confirmSubmit" class="lab-primary" value="submit">${t.confirmSubmit}</button></div></form></dialog></div>`;
    const $=selector=>container.querySelector(selector);
    const width=$('.lab-panel-width input');
    width.oninput=()=>$('.lab-grid').style.setProperty('--question-width',width.value+'%');
    const dlg=$('.lab-confirm');
    dlg.addEventListener('close',()=>{ if (dlg.returnValue==='submit') submit(); });
    function connection() {
      const net=$('.lab-net');
      net.textContent=navigator.onLine?t.connected:t.offline;
      net.classList.toggle('offline',!navigator.onLine);
    }
    function status() {
      const label=writing?t.saving:saveFailed?t.saveFailed:lastSaved!=null&&savedEdit===attempt.changed ?
        t.server+' · '+new Date(lastSaved).toLocaleTimeString(lang==='ar'?'ar-DZ':'en-GB',{timeZone:'Africa/Algiers'}) : t.local;
      const indicator=$('.lab-saved');
      indicator.textContent=label;
      indicator.classList.toggle('save-failed',saveFailed&&!writing);
      connection();
    }
    function updateClock() {
      const left=Math.max(0,Math.ceil((deadline()-now())/1000));
      const timer=$('.lab-clock');
      timer.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
      timer.classList.toggle('urgent',left<=300);
      if (!left) submit(true);
    }
    const savedQuestions=new Map();
    const draftAt=i=>JSON.stringify([attempt.answers[i]||'',attempt.runs[i]||{}]);
    const exerciseButtons=attempt.questions.map((q,i)=>{
      const button=document.createElement('button');
      const name=document.createElement('strong');
      name.textContent=t.exercise+' '+(i+1);
      button.title=q.title?.[lang]||q.title||name.textContent;
      button.append(name,document.createElement('small'));
      button.onclick=()=>{if(index!==i){index=i;render();}};
      return button;
    });
    $('.lab-tabs').replaceChildren(...exerciseButtons);
    function tabs() {
      exerciseButtons.forEach((button,i)=>{
        const hasDraft=!!(attempt.answers[i]||attempt.runs[i]?.input);
        const status=hasDraft ? (savedQuestions.get(i)===draftAt(i)?t.saved:t.draft) : '';
        const ran=attempt.runs[i]?.status?t.ran:'';
        button.lastChild.textContent=[status,ran].filter(Boolean).join(' · ')||t.empty;
        button.setAttribute('aria-current',i===index?'step':'false');
      });
    }
    function consoleText() {
      const record=attempt.runs[index]||{};
      $('.lab-console-meta').textContent=activeRun?.index===index?t.running:
        [t[record.status]||record.status||t.ready,record.version?'Python '+record.version:'',
          record.elapsedMs!=null?record.elapsedMs+' ms':'',record.line?'L'+record.line:''].filter(Boolean).join(' · ');
      $('.lab-stdout').textContent=record.stdout||'';
      $('.lab-stderr').textContent=record.stderr||'';
      $('.lab-input-echo').textContent=record.lastInput ? 'stdin  ›  '+record.lastInput : '';
      $('#runCode').disabled=!!activeRun;
      $('#stopCode').disabled=!activeRun;
      editor?.error(record.line);
    }
    function updateFont() {
      $('.lab-editor').style.setProperty('--editor-font',font+'px');
    }
    function render() {
      editor?.destroy();
      editor=null;
      const generation=++renderGeneration;
      const current=index;
      const q=attempt.questions[current];
      tabs();
      $('.lab-grid').innerHTML=`<article class="lab-problem" tabindex="0" aria-labelledby="exercise-heading">
        <header class="lab-kicker" id="exercise-heading">${t.exercise} ${current+1}/${attempt.questions.length} <b>${escape(q.p)} ${t.points}</b></header>
        ${q.title?.en ? `<div class="lab-question-languages">${displayQuestion(q,lang)}${displayQuestion(q,other)}</div>` :
          `<h2>${escape(q.title)}</h2><p>${escape(q.prompt)}</p><pre dir="ltr">${escape(q.code)}</pre>`}
        ${q.example?`<section class="lab-example"><h3>${t.example} <span lang="${other}">${copy[other].example}</span></h3><div>
          <figure><figcaption>${t.exampleInput}<span lang="${other}">${copy[other].exampleInput}</span></figcaption><pre dir="ltr">${escape(q.example.input)}</pre></figure>
          <figure><figcaption>${t.exampleOutput}<span lang="${other}">${copy[other].exampleOutput}</span></figcaption><pre dir="ltr">${escape(q.example.expected)}</pre></figure>
          </div><button id="sampleInput">${t.sample}</button></section>`:''}</article>
        <section class="lab-workspace"><div class="lab-tools"><h2>${t.source}</h2>
          <button id="zoomOut" aria-label="Zoom out">A−</button><button id="zoomIn" aria-label="Zoom in">A+</button>
          <button id="editorTheme">${dark?t.light:t.dark}</button></div>
          <div class="lab-editor" dir="ltr"><textarea id="ans" aria-label="Python code" spellcheck="false"></textarea></div>
          <label class="lab-stdin" for="stdin">${t.stdin}</label><textarea id="stdin" dir="ltr" maxlength="4000"></textarea>
          <div class="lab-tools"><button id="runCode" class="lab-primary">${t.run}</button><button id="stopCode">${t.stop}</button>
            <button id="saveCode">${t.save}</button><button id="clearConsole">${t.clear}</button></div>
          <section class="lab-console"><h2>${t.console}</h2><div class="lab-console-meta" role="status"></div>
            <pre class="lab-input-echo" dir="ltr"></pre><pre class="lab-stdout" dir="ltr" aria-live="polite"></pre>
            <pre class="lab-stderr" dir="ltr" aria-live="polite"></pre></section>
          <div class="lab-tools lab-bottom"><button id="prev">${t.previous}</button><button id="next">${t.next}</button>
            <button id="submitExam" class="lab-primary">${t.submit}</button></div></section>`;
      const text=$('#ans');
      text.value=attempt.answers[current]||'';
      text.oninput=()=>edit(text.value);
      function edit(source) {
        attempt.answers[current]=source;
        changed();
      }
      $('#stdin').value=attempt.runs[current]?.input||'';
      $('#stdin').oninput=()=>{
        attempt.runs[current]={...attempt.runs[current],input:$('#stdin').value};
        changed();
      };
      if ($('#sampleInput')) $('#sampleInput').onclick=()=>{
        $('#stdin').value=q.example.input;
        $('#stdin').oninput();
      };
      import('./editor.js').then(module=>{
        if (destroyed||generation!==renderGeneration) return;
        const code=text.value;
        editor=module.createEditor($('.lab-editor'),code,edit,options.autocomplete);
        text.remove();
        editor.theme(dark);
        consoleText();
      }).catch(()=>{});
      $('#zoomOut').onclick=()=>{ font=Math.max(11,font-1); updateFont(); };
      $('#zoomIn').onclick=()=>{ font=Math.min(24,font+1); updateFont(); };
      $('#editorTheme').onclick=()=>{
        dark=!dark;
        $('.lab-editor').classList.toggle('light',!dark);
        editor?.theme(dark);
        $('#editorTheme').textContent=dark?t.light:t.dark;
      };
      $('.lab-editor').classList.toggle('light',!dark);
      $('#runCode').onclick=async()=>{
        if (activeRun) return;
        const execution={index:current,controller:new AbortController()};
        activeRun=execution;
        const input=$('#stdin').value;
        consoleText();
        try {
          const result=await run(attempt.answers[current]||'',input,execution.controller.signal);
          if (activeRun===execution) attempt.runs[current]={...result,
            stdout:result.stdout?.slice(0,6000)||'',stderr:result.stderr?.slice(0,4000)||'',
            input:attempt.runs[current]?.input||'',lastInput:input.slice(0,2000)};
        } catch (e) {
          if (activeRun===execution) attempt.runs[current]={...attempt.runs[current],
            status:execution.controller.signal.aborted?'stopped':e.message,stdout:'',stderr:'',line:null};
        }
        if (activeRun===execution) activeRun=null;
        if (!destroyed) { changed(); consoleText(); }
      };
      $('#stopCode').onclick=()=>{
        if (!activeRun) return;
        const execution=activeRun;
        execution.controller.abort();
        stop?.().catch(()=>{});
      };
      $('#clearConsole').onclick=()=>{
        attempt.runs[current]={input:attempt.runs[current]?.input||''};
        changed();
        consoleText();
      };
      $('#saveCode').onclick=()=>send(true);
      $('#prev').disabled=current===0;
      $('#next').disabled=current===attempt.questions.length-1;
      $('#prev').onclick=()=>{index--;render();exerciseButtons[index].focus();};
      $('#next').onclick=()=>{index++;render();exerciseButtons[index].focus();};
      $('#submitExam').onclick=()=>{dlg.returnValue='';dlg.showModal();};
      updateFont();
      consoleText();
    }
    let idle, saving, sendAgain=false;
    function changed() {
      attempt.changed++;
      options.persist();
      clearTimeout(idle);
      idle=setTimeout(()=>send(),1100);
      status();
      tabs();
    }
    async function send(force=false) {
      clearTimeout(idle);
      if (destroyed || !navigator.onLine || (!force && savedEdit===attempt.changed)) return;
      if (saving) { sendAgain=true; return; }
      writing=true;
      status();
      const versionAt=attempt.changed;
      const questionsAt=attempt.questions.map((q,i)=>draftAt(i));
      saving=Promise.resolve().then(save);
      try {
        const r=await saving;
        if (r.savedAt && r.state==='active') {
          lastSaved=Date.parse(r.savedAt);
          savedEdit=versionAt;
          questionsAt.forEach((draft,i)=>savedQuestions.set(i,draft));
          saveFailed=false;
        }
      } catch {
        saveFailed=true;
      } finally {
        writing=false;
        saving=null;
        if (!destroyed) { status();tabs();if(sendAgain){sendAgain=false;send(true);} }
      }
    }
    const reconnect=()=>{connection();send(true);};
    window.addEventListener('online',reconnect);
    window.addEventListener('offline',connection);
    render();
    status();
    clock=setInterval(updateClock,250);
    updateClock();
    return {
      destroy() {
        destroyed=true;
        clearTimeout(idle);
        clearInterval(clock);
        if (activeRun) activeRun.controller.abort();
        editor?.destroy();
        window.removeEventListener('online',reconnect);
        window.removeEventListener('offline',connection);
      },
      send,
    };
  },
};
})(window);
