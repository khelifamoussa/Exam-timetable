const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const Guard=require('../python-mastery-exam/exam-guard.js');
function surface(){const listeners={};return {visibilityState:'visible',addEventListener(n,f){(listeners[n]??=[]).push(f);},emit(n){(listeners[n]||[]).forEach(f=>f());}};}
test('hidden plus pagehide consumes one cancellation, second attempt can be armed',()=>{const doc=surface(),win=surface();const reasons=[];const g=new Guard({document:doc,window:win,onCancel:r=>reasons.push(r)});g.arm({id:'1'});doc.visibilityState='hidden';doc.emit('visibilitychange');win.emit('pagehide');assert.deepEqual(reasons,['page_hidden']);g.arm({id:'2'});win.emit('pagehide');assert.equal(reasons.length,2);});
test('keyboard blur, visible changes and normal submission do not cancel',()=>{const doc=surface(),win=surface();let n=0;const g=new Guard({document:doc,window:win,onCancel:()=>n++});g.arm({id:'1'});win.emit('blur');doc.emit('visibilitychange');assert.equal(n,0);g.disarm();doc.visibilityState='hidden';doc.emit('visibilitychange');win.emit('pagehide');assert.equal(n,0);});
test('student and faculty entry points load valid scripts',()=>{
  for(const entry of ['index.html','supervisor.html']){
    const html=fs.readFileSync('python-mastery-exam/'+entry,'utf8');
    const scripts=Array.from(html.matchAll(/<script src="([^"?]+)(?:[^"]*)"><\/script>/g));
    assert.ok(scripts.length>=5);
    for(const [,file] of scripts)new vm.Script(fs.readFileSync('python-mastery-exam/'+file,'utf8'));
  }
});
