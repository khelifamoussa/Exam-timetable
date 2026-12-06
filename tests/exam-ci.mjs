import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { startJudge } from '../python-mastery-exam/server/judge/service.mjs';

const [statusPath, deno, directory]=process.argv.slice(2);
const {API_URL:api,ANON_KEY:anon,SERVICE_ROLE_KEY:serviceKey}=JSON.parse(await readFile(statusPath,'utf8'));
assert.equal(new URL(api).origin,'http://127.0.0.1:54321','Use the disposable Supabase CLI stack');
assert.ok(anon && serviceKey);
const username='faculty@example.test';
const password='PmeTest!'+randomBytes(16).toString('hex');
const token=randomBytes(32).toString('hex');
const origin='http://127.0.0.1:3000';
const judgeURL='http://127.0.0.1:3900';
const edgeURL='http://127.0.0.1:8000';
const secretHeaders={'Content-Type':'application/json',apikey:serviceKey,Authorization:'Bearer '+serviceKey};

const publicRead=await fetch(api+'/rest/v1/pme_admissions?select=id&limit=1',{
  headers:{apikey:anon,Authorization:'Bearer '+anon},
});
assert.ok([401,403].includes(publicRead.status),`Anonymous direct admission read returned ${publicRead.status}`);
console.log('PASS Supabase denies direct admission reads to the anonymous role');

const account=await fetch(api+'/auth/v1/admin/users',{
  method:'POST',headers:secretHeaders,body:JSON.stringify({email:username,password,email_confirm:true}),
});
assert.ok(account.ok,`Could not create the isolated faculty account (${account.status})`);

const files=resolve('python-mastery-exam');
await mkdir(directory,{recursive:true});
for (const file of ['admission.ts','exam-engine.mjs','exercises.mjs']) {
  await copyFile(join(files,'server',file),join(directory,file));
}
function h32(value) {
  let hash=2166136261;
  for (const ch of value) hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  return hash>>>0;
}
const roster={[h32('LOCAL001')]:['ELT','01','01',[h32('learner local')]]};
await writeFile(join(directory,'roster.ts'),'export const roster = '+JSON.stringify(roster));
await writeFile(join(directory,'loopback.ts'),`const start=Deno.serve.bind(Deno);
Deno.serve=(handler)=>start({ hostname:'127.0.0.1', port:8000 },handler);
await import('./admission.ts');`);

const judge=startJudge({token,async rpc(name,payload) {
  const answer=await fetch(api+'/rest/v1/rpc/'+name,{
    method:'POST',headers:secretHeaders,body:JSON.stringify(payload),signal:AbortSignal.timeout(8000),
  });
  if (!answer.ok) throw Error(`Grading RPC returned ${answer.status}`);
  return answer.json();
}});
const edge=spawn(deno,['run','--no-check','--allow-env','--allow-net=127.0.0.1:54321,127.0.0.1:3900,127.0.0.1:8000',join(directory,'loopback.ts')],{
  env:{...process.env,SUPABASE_URL:api,SUPABASE_SERVICE_ROLE_KEY:serviceKey,
    PME_PREVIEW_ORIGINS:origin,PME_JUDGE_URL:judgeURL,PME_JUDGE_TOKEN:token},stdio:'inherit',
});
const prefix='/python-mastery-exam/';
const staticTypes={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript'};
const browserServer=createServer(async (req,res)=>{
  try {
    const pathname=new URL(req.url,origin).pathname;
    if (pathname===prefix+'session-config.js') {
      const config={PME_ADMISSION_ENDPOINT:origin+'/functions/v1/pme-admission',PME_SUPABASE_URL:api,PME_PUBLIC_KEY:anon};
      res.writeHead(200,{'Content-Type':'text/javascript'}).end('Object.assign(window,'+JSON.stringify(config)+');');
    } else if (pathname.startsWith(prefix)) {
      const file=pathname.slice(prefix.length)||'index.html';
      const type=/^[a-zA-Z0-9-]+\.(html|js|css)$/.exec(file)?.[1];
      if (!type) return res.writeHead(404).end();
      res.writeHead(200,{'Content-Type':staticTypes[type]}).end(await readFile(join(files,file)));
    } else if (req.method==='POST' && (req.url==='/functions/v1/pme-admission' || req.url.startsWith('/auth/v1/token?'))) {
      const parts=[];
      for await (const part of req) parts.push(part);
      const payload=Buffer.concat(parts);
      const headers={'Content-Type':req.headers['content-type']};
      if (req.headers.apikey) headers.apikey=req.headers.apikey;
      const target=req.url.startsWith('/auth/')?api+req.url:edgeURL;
      const data=await fetch(target,{method:'POST',headers,body:payload,signal:AbortSignal.timeout(29_000)});
      res.writeHead(data.status,{'Content-Type':'application/json'}).end(await data.text());
    } else res.writeHead(404).end();
  } catch {
    if (res.headersSent) res.destroy();
    else res.writeHead(502,{'Content-Type':'application/json'}).end('{"error":"isolated_service_unavailable"}');
  }
});
browserServer.listen(3000,'127.0.0.1');

async function run(file) {
  const child=spawn(process.execPath,[file],{
    env:{...process.env,PME_TEST_ORIGIN:origin,PME_LOCAL_ANON:anon,PME_LOCAL_STAFF:username,PME_LOCAL_PASSWORD:password,
      PME_TEST_ASSERT_REALTIME:'1'},
    stdio:'inherit',
  });
  const [code,signal]=await once(child,'exit');
  assert.equal(code,0,`${file} failed (${signal||code})`);
}

try {
  await once(browserServer,'listening');
  for (let attempt=0;;attempt++) {
    const response=await fetch(edgeURL).catch(()=>null);
    if (response?.status===405) break;
    assert.ok(attempt<100 && edge.exitCode===null,'The loopback admission function did not start');
    await pause(100);
  }
  await run('tests/exam-ui.cjs');
  await run('tests/exam-load.mjs');
} finally {
  edge.kill();
  judge.close();
  browserServer.close();
}
