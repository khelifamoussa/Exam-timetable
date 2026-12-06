(function(root){
'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=value=>value?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Algiers'}).format(new Date(value)):'—';
const verdicts={
  passed:'صحيح / Passed',wrong_output:'مخرجات مختلفة / Wrong output',error:'خطأ Python / Python error',
  time_limit:'انتهت مهلة التنفيذ / Time limit',resource_limit:'تجاوز حد الموارد / Resource limit',
  output_limit:'تجاوز حد المخرجات / Output limit',blank:'إجابة فارغة / Blank',
};
const title=q=>typeof q.title==='string'?esc(q.title):esc(q.title?.ar)+' / '+esc(q.title?.en);
function points(value) {
  return value==null?'—':Number(value)===0?'00':Number(value).toFixed(2);
}
function code(value,numbered=false) {
  if (!value) return '<p>—</p>';
  if (!numbered) return '<pre dir="ltr">'+esc(value)+'</pre>';
  return '<ol class="answer-code" dir="ltr">'+String(value).split('\n').map(line=>'<li><code>'+esc(line||' ')+'</code></li>').join('')+'</ol>';
}
function criterion(item,includeCases) {
  const label=typeof item.label==='string'?esc(item.label):esc(item.label?.ar)+' / '+esc(item.label?.en);
  const passed=Number(item.earned)===Number(item.max);
  return `<li class="mark-criterion"><b class="${passed?'mark-ok':'mark-no'}">${passed?'✓':'✗'}</b>
    ${label} <strong class="mark-pen" dir="ltr">${points(item.earned)} / ${item.max}</strong>
    <span>${esc(verdicts[item.verdict]||'')}${item.line?' · L'+Number(item.line):''}</span>
    ${includeCases&&('input'in item)?`<div class="case-data">
      <div>المدخلات / Input${code(item.input)}</div><div>المتوقع / Expected${code(item.expected)}</div>
      <div>الناتج / Actual${code(item.actual)}${item.error?code(item.error):''}</div></div>`:''}</li>`;
}
function sheet(data,includeCases) {
  const reviewed=data.grade?.reviewed;
  const status=reviewed?'راجعها الأستاذ / Teacher reviewed':data.grade?.score==null?'بانتظار التصحيح / Awaiting grading':'تصحيح آلي أولي / Provisional assessment';
  const meta=[
    ['الطالب / Student',data.name],['رقم التسجيل / Registration',data.registration],
    ['التخصص والفوج / Cohort',[data.cohort?.specialty,data.cohort?.group].filter(Boolean).join(' · ')],
    ['القاعة / Room',data.room],['البداية / Start',date(data.startedAt)],['النهاية / End',date(data.finishedAt)],
    ['المحاولة / Attempt',data.attempt],['الجلسة / Session',data.eventTitle],
  ];
  return `<article class="answer-sheet" dir="rtl" lang="ar">
    <header><strong>جامعة قاصدي مرباح ورقلة · Kasdi Merbah University of Ouargla</strong>
    <p>كلية العلوم التطبيقية · قسم الهندسة الكهربائية<br>Faculty of Applied Sciences · Electrical Engineering</p>
    <p>السنة الجامعية 2026–2027 · اختبار الأعمال التطبيقية في برمجة Python</p><h1>ورقة الإجابة المصححة <span>Corrected answer sheet</span></h1></header>
    <div class="sheet-meta"><dl>${meta.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value||'—')}</dd></div>`).join('')}</dl>
    <div><b class="mark-circle mark-total" dir="ltr">${points(data.grade?.score)} / ${data.grade?.max||15}</b><p>${status}</p></div></div>
    ${data.gradeNote?`<p class="teacher-note">${esc(data.gradeNote)}</p>`:''}
    ${(data.questions||[]).map((q,i)=>{
      const item=data.grade?.items?.[i];
      const run=data.runs?.[i];
      return `<section class="sheet-exercise"><h2>${i+1}. ${title(q)}
        <span class="mark-circle" dir="ltr">${points(item?.score)} / ${q.p}</span></h2>
        <div class="sheet-prompt">${q.title?.en&&root.PMELab?root.PMELab.displayQuestion(q,'ar')+root.PMELab.displayQuestion(q,'en'):`<p dir="auto">${esc(q.prompt)}</p>`}</div>
        <h3>كود الطالب / Student source</h3>${code(data.answers?.[i],true)}
        ${run?`<h3>تشغيل الطالب / Student console</h3><div class="case-data"><div>stdin${code(run.lastInput||run.input)}</div>
          <div>stdout${code(run.stdout)}</div><div>stderr${code(run.stderr)}</div></div>`:''}
        ${data.solutions?.[i]?`<h3>الحل النموذجي / Reference solution</h3>${code(data.solutions[i],true)}`:''}
        ${item?.criteria?.length?`<h3>معايير التصحيح / Assessment criteria</h3><ul class="mark-list">${item.criteria.map(c=>criterion(c,includeCases)).join('')}</ul>`:''}</section>`;
    }).join('')}
    </article>`;
}
function render(rows,includeCases) {
  return rows.map(row=>sheet(row,includeCases)).join('');
}
function mount(rows,includeCases) {
  document.getElementById('pme-print-sheet')?.remove();
  const printArea=document.createElement('section');
  printArea.id='pme-print-sheet';
  printArea.innerHTML=render(rows,includeCases);
  document.body.append(printArea);
  return printArea;
}
function print(data,includeCases) {
  const area=mount(Array.isArray(data)?data:[data],includeCases);
  const clean=()=>area.remove();
  window.addEventListener('afterprint',clean,{once:true});
  window.print();
}
root.PMEReport={print,render,mount};
})(window);
