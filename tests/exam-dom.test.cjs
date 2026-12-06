const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {JSDOM}=require('jsdom');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const source=file=>fs.readFileSync('python-mastery-exam/'+file,'utf8');
async function fixture(questions=[{title:'A',p:8,prompt:'Write Python'},{title:'B',p:12,prompt:'Write Python'}]) {
  const event={id:randomUUID(),title:'Demo',room:'210',demo:true,startsAt:new Date(Date.now()-1000).toISOString(),
    endsAt:new Date(Date.now()+1800000).toISOString(),checkinAt:new Date(Date.now()-60_000).toISOString()};
  let state='pending';
  const calls=[];
  const dom=new JSDOM(source('index.html'),{url:'https://exam.example.test/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window;
  w.crypto.randomUUID=randomUUID;w.AbortSignal=AbortSignal;w.TextEncoder=TextEncoder;
  w.fetch=async(url,options)=>{
    const call=JSON.parse(options.body);calls.push(call);
    if(call.action==='begin'&&state==='approved')state='active';
    if(call.action==='leave')state='left';
    const data=call.action==='events'?{events:[event]}:{id:'attempt',attempt:1,state,released:false,
      questions:call.action==='begin'?questions:null,endsAt:event.endsAt,startedAt:event.startsAt,
      releaseAt:event.endsAt,assessment:{},savedAt:call.action==='save'?new Date().toISOString():null,serverNow:new Date().toISOString()};
    return {ok:true,json:async()=>data};
  };
  for(const file of ['session-config.js','admission-client.js','exam-guard.js','lab.js','student.js'])w.eval(source(file));
  const $=id=>w.document.getElementById(id);
  $('studentBtn').click();await wait(5);
  $('nm').value='طالب';$('surname').value='تجريبي';$('mt').value='DEMO001';
  $('go').click();await wait(5);
  return {dom,w,$,calls,approve:()=>{state='approved';}};
}
test('waiting visibility preserves the attempt, official approval leads to automatic start',async()=>{
  const f=await fixture();
  try {
    assert.equal(f.$('beginActual').hidden,true);
    f.w.dispatchEvent(new f.w.Event('pagehide'));
    assert.equal(f.calls.filter(call=>call.action==='leave').length,0);
    f.approve();
    const limit=Date.now()+3000;
    while(!f.$('timer')&&Date.now()<limit)await wait(25);
    assert.ok(f.$('timer'));
    assert.equal(f.calls.filter(call=>call.action==='begin').length,1);
  } finally{f.dom.window.close();}
});
test('active page exit seals the attempt once and sends its latest answers',async()=>{
  const f=await fixture();
  try {
    f.approve();
    const limit=Date.now()+3000;
    while(!f.$('ans')&&Date.now()<limit)await wait(25);
    assert.ok(f.$('ans'));
    f.$('ans').value='print(42)';
    f.$('ans').dispatchEvent(new f.w.Event('input'));
    f.w.dispatchEvent(new f.w.Event('pagehide'));
    f.w.dispatchEvent(new f.w.Event('pagehide'));
    await wait(15);
    const terminal=f.calls.filter(call=>call.action==='leave');
    assert.equal(terminal.length,1);
    assert.equal(terminal[0].payload.answers[0],'print(42)');
    assert.ok(f.$('confirmedResult'));
  } finally{f.dom.window.close();}
});

test('autosave sends a second edit after the previous version was acknowledged',async()=>{
  const f=await fixture();
  const until=async(fn)=>{
    const deadline=Date.now()+3500;
    while(!fn()&&Date.now()<deadline)await wait(25);
    assert.ok(fn());
  };
  try {
    f.approve();
    await until(()=>f.$('ans'));
    for(const [index,source] of ['print(1)','print(2)'].entries()) {
      f.$('ans').value=source;
      f.$('ans').dispatchEvent(new f.w.Event('input'));
      await until(()=>f.calls.some(call=>call.action==='save'&&call.payload.answers[0]===source));
      await until(()=>f.w.document.querySelector('.lab-saved').textContent.includes('Server saved'));
      assert.equal(f.calls.filter(call=>call.action==='save').at(-1).payload.version,index+1);
    }
  } finally{f.dom.window.close();}
});

test('the lab displays both languages and keeps each exercise draft and save status distinct',async()=>{
  const {generateLab}=await import('../python-mastery-exam/server/exercises.mjs');
  const questions=generateLab({exercises:['linear','measurements'],marks:[8,12]},'classroom',1)
    .map(({tests,solution,...question})=>question);
  const f=await fixture(questions);
  const {document,Event}=f.w;
  const input=(id,value)=>{
    f.$(id).value=value;
    f.$(id).dispatchEvent(new Event('input'));
  };
  try {
    f.approve();
    const deadline=Date.now()+3000;
    while(!f.$('ans')&&Date.now()<deadline)await wait(25);
    const problem=document.querySelector('.lab-problem');
    assert.match(problem.querySelector('[lang="ar"][dir="rtl"]').textContent,/معادلة من الدرجة الأولى[\s\S]*المعطيات[\s\S]*المطلوب برمجيًا/);
    assert.match(problem.querySelector('[lang="en"][dir="ltr"]').textContent,/Linear equation[\s\S]*Given data[\s\S]*Programming task/);
    assert.equal(problem.querySelectorAll('details').length,0);
    assert.match(problem.querySelector('header').textContent,/1\/2\s+8 marks/);
    f.$('sampleInput').click();
    assert.equal(f.$('stdin').value,questions[0].example.input);
    input('ans','print("first")');
    const tabs=document.querySelectorAll('.lab-tabs button');
    f.$('saveCode').click();
    for(let tries=0;tries<40&&!tabs[0].textContent.includes('Saved');tries++)await wait(25);
    assert.match(tabs[0].textContent,/Saved/);
    f.$('next').click();
    assert.equal(document.activeElement,tabs[1]);
    assert.match(document.querySelector('.lab-kicker').textContent,/2\/2\s+12 marks/);
    assert.equal(f.$('ans').value,'');
    assert.equal(f.$('stdin').value,'');
    input('ans','print("second")');
    input('stdin','3');
    assert.match(tabs[0].textContent,/Saved/);
    assert.match(tabs[1].textContent,/Draft/);
    f.$('prev').click();
    assert.equal(f.$('ans').value,'print("first")');
    assert.equal(f.$('stdin').value,questions[0].example.input);
    tabs[1].click();
    assert.equal(f.$('ans').value,'print("second")');
    assert.equal(f.$('stdin').value,'3');
  } finally{f.dom.window.close();}
});
