import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { generateLab } from '../python-mastery-exam/server/exercises.mjs';
import { startJudge } from '../python-mastery-exam/server/judge/service.mjs';

const token=randomBytes(32).toString('hex');
const questions=generateLab({exercises:['linear','measurements'],marks:[8,12]},'judge smoke',1);
const job={attemptId:randomUUID(),lease:randomUUID(),questions,answers:{
  0:`a=int(input())
b=int(input())
if a:
    print(f"{-b/a:.2f}")
else:
    print("NONE")`,
  1:`n=int(input())
readings=[int(input()) for _ in range(n)]
print(f"{sum(readings)/n:.2f}")
print(min(readings))
print(max(readings))`,
}};

let claimed=false;
let complete;
const graded=new Promise(resolve=>{complete=resolve;});
const judge=startJudge({token,port:0,graders:1,async rpc(name,body) {
  if (name==='pme_claim_grade' && !claimed) { claimed=true; return job; }
  if (name==='pme_claim_grade') return null;
  assert.equal(name,'pme_complete_grade');
  assert.equal(body.p_attempt,job.attemptId);
  assert.equal(body.p_lease,job.lease);
  complete(body.p_grade);
  return true;
}});

const timeout=setTimeout(()=>complete(null),120_000);
try {
  await once(judge,'listening');
  const url=`http://127.0.0.1:${judge.address().port}/run`;
  const run=(code,input='',authenticated=true)=>fetch(url,{
    method:'POST',signal:AbortSignal.timeout(30_000),
    headers:{'Content-Type':'application/json',...(authenticated?{Authorization:`Bearer ${token}`}:{})},
    body:JSON.stringify({code,input,attemptId:randomUUID()}),
  });
  assert.equal((await run('print(42)','',false)).status,401);
  const correct=await (await run('print(int(input()) * 2)','21')).json();
  assert.equal(correct.status,'ok');
  assert.equal(correct.stdout.trim(),'42');
  assert.equal(correct.version,'3.12.12');
  const error=await (await run('print(1)\nprint(1/0)')).json();
  assert.equal(error.status,'error');
  assert.equal(error.line,2);
  assert.match(error.stderr,/ZeroDivisionError/);
  const grade=await graded;
  assert.equal(grade?.method,'python');
  assert.equal(grade.score,18.4);
  assert.deepEqual(grade.items.map(item=>item.score),[6.4,12]);
  console.log('Judge HTTP authentication, CPython stdin and traceback, and grading queue: passed.');
} finally {
  clearTimeout(timeout);
  await new Promise(resolve=>judge.close(resolve));
}
