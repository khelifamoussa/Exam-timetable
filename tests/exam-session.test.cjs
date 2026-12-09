const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const Guard=require('../python-mastery-exam/exam-guard.js');
function surface(){const listeners={};return {visibilityState:'visible',addEventListener(n,f){(listeners[n]??=[]).push(f);},emit(n){(listeners[n]||[]).forEach(f=>f());}};}
test('hidden plus pagehide consumes one cancellation, second attempt can be armed',()=>{const doc=surface(),win=surface();const reasons=[];const g=new Guard({document:doc,window:win,onCancel:r=>reasons.push(r)});g.arm({id:'1'});doc.visibilityState='hidden';doc.emit('visibilitychange');win.emit('pagehide');assert.deepEqual(reasons,['page_hidden']);g.arm({id:'2'});win.emit('pagehide');assert.equal(reasons.length,2);});
test('keyboard blur, visible changes and normal submission do not cancel',()=>{const doc=surface(),win=surface();let n=0;const g=new Guard({document:doc,window:win,onCancel:()=>n++});g.arm({id:'1'});win.emit('blur');doc.emit('visibilitychange');assert.equal(n,0);g.disarm();doc.visibilityState='hidden';doc.emit('visibilitychange');win.emit('pagehide');assert.equal(n,0);});
test('inline application script parses',()=>{const html=fs.readFileSync('python-mastery-exam/index.html','utf8');for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);});
test('fullscreen entry is allowed and leaving it closes one attempt',()=>{
 const doc=surface(),win=surface(),reasons=[];
 const guard=new Guard({document:doc,window:win,onCancel:reason=>reasons.push(reason)});
 guard.arm({id:'fullscreen'});
 doc.fullscreenElement={};
 doc.emit('fullscreenchange');
 win.emit('blur');
 assert.deepEqual(reasons,[]);
 guard.arm({id:'fullscreen',question:2});
 doc.fullscreenElement=null;
 doc.emit('fullscreenchange');
 doc.emit('freeze');
 assert.deepEqual(reasons,['fullscreen_left']);
});
test('a browser freeze closes the exam; fullscreen departure after submission does not',()=>{
 const doc=surface(),win=surface(),reasons=[];
 const guard=new Guard({document:doc,window:win,onCancel:reason=>reasons.push(reason)});
 guard.arm({id:'frozen'});
 doc.emit('freeze');
 win.emit('pagehide');
 assert.deepEqual(reasons,['page_frozen']);
 doc.fullscreenElement={};
 guard.arm({id:'submitted'});
 guard.disarm();
 doc.fullscreenElement=null;
 doc.emit('fullscreenchange');
 assert.deepEqual(reasons,['page_frozen']);
});
