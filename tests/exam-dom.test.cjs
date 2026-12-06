const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {JSDOM}=require('jsdom');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const source=file=>fs.readFileSync('python-mastery-exam/'+file,'utf8');
async function fixture() {
  const event={id:randomUUID(),title:'Demo',room:'210',demo:true,startsAt:new Date(Date.now()-1000).toISOString(),
    endsAt:new Date(Date.now()+1800000).toISOString(),checkinAt:new Date(Date.now()-60_000).toISOString()};
  let state='pending';
  const questions=[{title:'A',p:8,prompt:'Write Python'},{title:'B',p:12,prompt:'Write Python'}];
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
