import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { grade } from './grade.mjs';
import { checkPythonHost, runPython, validProgram } from './python.mjs';

export function startJudge({ token, rpc, host = '127.0.0.1', port = 3900, graders = 2, interactive = 6 }) {
  if (typeof token !== 'string' || token.length < 32) throw new Error('Configure a strong judge token');
  let running = 0, stopped = false;
  const recent = new Map();
  const authorized = (value) => {
    const a = Buffer.from(value || '');
    const b = Buffer.from('Bearer '+token);
    return a.length === b.length && timingSafeEqual(a,b);
  };
  const server = createServer(async (req, res) => {
    function reply(code, value) {
      res.writeHead(code, {'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(value));
    }
    if (req.method !== 'POST' || !['/run','/stop'].includes(req.url)) return reply(404, {error:'not_found'});
    if (!authorized(req.headers.authorization)) return reply(401, {error:'unauthorized'});
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 40_000) {
          req.destroy();
          return;
        }
        chunks.push(chunk);
      }
      const { code, input, attemptId } = JSON.parse(Buffer.concat(chunks));
      if (!validProgram(code,input) || typeof attemptId !== 'string' || !/^[0-9a-f-]{36}$/i.test(attemptId)) {
        return reply(400,{error:'invalid_program'});
      }
      const now = Date.now();
      for (const [key, record] of recent) if (!record.busy && record.since < now-60_000) recent.delete(key);
      const previous = recent.get(attemptId);
      if (req.url==='/stop') {
        previous?.controller.abort();
        return reply(200,{status:'stopped'});
      }
      if (running >= interactive || previous?.busy || (previous && now-previous.since < 1200)) {
        return reply(429,{error:'runner_busy'});
      }
      const record = {since:now,busy:true,controller:new AbortController()};
      running++;
      recent.set(attemptId,record);
      try {
        reply(200, await runPython(code,input,record.controller.signal));
      } finally {
        running--;
        record.busy = false;
      }
    } catch {
      if (!res.headersSent) reply(503,{error:'runner_unavailable'});
    }
  });
  server.requestTimeout = 10_000;
  server.listen(port,host);
  server.on('close', () => { stopped = true; });

  async function processQueue() {
    while (!stopped) {
      try {
        const job = await rpc('pme_claim_grade',{});
        if (!job) {
          await wait(1200);
          continue;
        }
        let result = null;
        try {
          result = await grade(job);
        } catch {
          console.error('PME grading execution could not complete');
        }
        await rpc('pme_complete_grade',{p_attempt:job.attemptId,p_lease:job.lease,p_grade:result});
      } catch {
        console.error('PME grade queue is temporarily unavailable');
        await wait(5000);
      }
    }
  }
  for (let i=0; i<graders; i++) processQueue();
  return server;
}

async function main() {
  if (process.argv.includes('--check')) {
    console.log(`Python ${await checkPythonHost()}: sandbox preflight passed.`);
    return;
  }
  const {SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PME_JUDGE_TOKEN, PME_JUDGE_PORT, PME_JUDGE_HOST} = process.env;
  if (!SUPABASE_URL?.startsWith('https://') || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('Configure Supabase credentials');
  if (!PME_JUDGE_TOKEN || PME_JUDGE_TOKEN.length<32) throw new Error('Configure a strong judge token');
  const port=Number(PME_JUDGE_PORT || 3900);
  if (!Number.isInteger(port) || port<1 || port>65535) throw new Error('Configure a valid judge port');
  await checkPythonHost();
  startJudge({
    token: PME_JUDGE_TOKEN, host: PME_JUDGE_HOST || '127.0.0.1', port,
    async rpc(name, body) {
      const res = await fetch(SUPABASE_URL+'/rest/v1/rpc/'+name,{
        method:'POST',signal:AbortSignal.timeout(8000),
        headers:{'Content-Type':'application/json',apikey:SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+SUPABASE_SERVICE_ROLE_KEY},
        body:JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Queue RPC failed');
      return res.json();
    },
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main().catch(error=>{
    console.error(error.message);
    process.exitCode=1;
  });
}
