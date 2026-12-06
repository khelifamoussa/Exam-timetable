import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const url=process.env.PME_TEST_ORIGIN||'http://127.0.0.1:3000';
assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname),'Use an isolated loopback test environment');
async function command(action,data={}) {
  const result=await fetch(url+'/functions/v1/pme-admission',{method:'POST',headers:{'Content-Type':'text/plain'},
    signal:AbortSignal.timeout(20000),body:JSON.stringify({action,...data})});
  return result.json();
}
const res=await fetch(url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json',apikey:process.env.PME_LOCAL_ANON||'local-development-key'},body:JSON.stringify({
  email:process.env.PME_LOCAL_STAFF||'faculty@example.test',password:process.env.PME_LOCAL_PASSWORD||'TrainingOnly!2026',
})});
const {access_token:accessToken}=await res.json();
assert.ok(accessToken);
const startsAt=new Date(Date.now()+5000).toISOString();
const assessment={duration:8,checkin:10,attempts:1,releaseDelay:2,exercises:['linear','power'],marks:[8,12]};
const e=await command('manage_event',{accessToken,payload:{title:'Concurrent isolated load test',room:'Load',demo:true,startsAt,assessment}});
assert.ok(e.id,JSON.stringify(e));
const users=Array.from({length:150},(_,i)=>({event:e.id,name:'طالب تجريبي',mat:'DEMO'+String(i+100),token:randomUUID()}));
function stats(values){
  values.sort((a,b)=>a-b);
  return {p50:Math.round(values[74]),p95:Math.round(values[142]),max:Math.round(values[149])};
}
async function wave(action,get,verify) {
  const start=performance.now();
  const times=[];
  const output=await Promise.all(users.map(async (user,i)=>{
    const then=performance.now(),r=await command(action,get(user,i));
    times.push(performance.now()-then);
    assert.ok(verify(r),JSON.stringify(r));
    return r;
  }));
  console.log(JSON.stringify({action,success:output.length,ms:stats(times),totalMs:Math.round(performance.now()-start)}));
  return output;
}
const admissions=await wave('checkin',u=>u,r=>r.state==='pending');
const approved=await command('approve_many',{event:e.id,accessToken,payload:{admissionIds:admissions.map(r=>r.id),presentConfirmed:true}});
assert.equal(approved.count,150);
await new Promise(resolve=>setTimeout(resolve,Math.max(0,Date.parse(startsAt)+100-Date.now())));
await wave('begin',u=>u,r=>r.state==='active'&&r.questions.length===2&&r.questions.every(q=>!q.tests));
await wave('save',u=>({...u,payload:{answers:{0:'print(2)'},version:2}}),r=>r.version===2);
await wave('save',u=>({...u,payload:{answers:{0:'print(1)'},version:1}}),r=>r.version===2);
const roster=await command('roster',{event:e.id,accessToken});
assert.equal(roster.students.filter(s=>s.state==='active').length,150);
console.log('150 approved and active; all stale operations ignored');
