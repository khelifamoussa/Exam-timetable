import { generateQuestions } from './exam-engine.mjs';
import { generateLab } from './exercises.mjs';
import { roster } from './roster.ts';

const officialOrigin = 'https://khelifamoussa.github.io';
const origins = new Set([officialOrigin, ...(Deno.env.get('PME_PREVIEW_ORIGINS') ?? '').split(',').filter(Boolean)]);
const staffActions = new Set(['roster','approve','approve_many','retry','staff_events','manage_event',
  'edit_event','event_lifecycle','add_time','details','set_grade','set_review','assign_teacher','staff_run','analytics']);
const studentActions = new Set(['checkin','status','result','request_review','begin','save','finish','leave','run','stop']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tokenUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const encode = new TextEncoder();
const references=JSON.parse(Deno.env.get('PME_REFERENCE_SOLUTIONS')||'{}');

function h32(s:string) {
  let h=2166136261;
  for (let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619);
  return h>>>0;
}
function norm(s:string) {
  return s.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا')
    .replace(/ى/g,'ي').replace(/ة/g,'ه').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[-_.,]+/g,' ').replace(/\s+/g,' ').trim().split(' ').filter(Boolean).sort().join(' ');
}

Deno.serve(async (req:Request) => {
  const origin = req.headers.get('origin');
  const headers = {
    'Access-Control-Allow-Origin': origin && origins.has(origin) ? origin : officialOrigin,
    'Access-Control-Allow-Headers':'content-type, apikey, authorization, x-client-info',
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',
  };
  const json = (data:unknown, status=200) => new Response(JSON.stringify(data),{status,headers});
  if (origin && !origins.has(origin)) return json({error:'origin_denied'},403);
  if (req.method==='OPTIONS') return new Response(null,{status:204,headers});
  if (req.method!=='POST') return json({error:'method_not_allowed'},405);

  let b;
  try {
    if (Number(req.headers.get('content-length')) > 100_000) return json({error:'too_large'},413);
    const raw = await req.text();
    if (encode.encode(raw).length > 100_000) return json({error:'too_large'},413);
    b = JSON.parse(raw);
  } catch { return json({error:'invalid_request'},400); }
  if (!b || ![...staffActions,...studentActions,'events'].includes(b.action) ||
    (!['events','staff_events','manage_event'].includes(b.action) && !uuid.test(b.event ?? ''))) {
    return json({error:'invalid_action'},400);
  }

  const base = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const privateHeaders = {'Content-Type':'application/json',apikey:key!,Authorization:'Bearer '+key};
  let actor=null, email=null, studentKey=null, token=null;
  let payload=b.payload && typeof b.payload==='object' && !Array.isArray(b.payload) ? b.payload : {};
  const rpc = async (action:string, data=payload) => {
    const response = await fetch(base+'/rest/v1/rpc/pme_admission_command',{
      method:'POST',headers:privateHeaders,signal:AbortSignal.timeout(8000),body:JSON.stringify({
        p_action:action,p_event:b.event??null,p_student_key:studentKey,p_token:token,p_actor:actor,p_payload:data,p_email:email,
      }),
    });
    if (!response.ok) {
      if (response.status===400) return {error:'invalid_request'};
      throw Error('database_unavailable');
    }
    return response.json();
  };
  try {
    if (staffActions.has(b.action)) {
      if (typeof b.accessToken!=='string' || b.accessToken.length>8192) return json({error:'unauthorized'},401);
      const auth = await fetch(base+'/auth/v1/user',{
        headers:{apikey:key!,Authorization:'Bearer '+b.accessToken},signal:AbortSignal.timeout(6000),
      });
      if (!auth.ok) return json({error:'unauthorized'},401);
      const user = await auth.json();
      if (!user.email_confirmed_at || !user.email || !uuid.test(user.id)) return json({error:'email_not_verified'},403);
      actor=user.id;
      email=user.email;
    } else if (studentActions.has(b.action)) {
      if (typeof b.mat!=='string' || typeof b.name!=='string' || b.mat.length>64 || b.name.length>200 ||
        typeof b.token!=='string' || !tokenUuid.test(b.token)) return json({error:'invalid_request'},400);
      const mat=b.mat.normalize('NFKC').replace(/\s+/g,'');
      const hit=roster[String(h32(mat))];
      const demoIdentity=norm(b.name)===norm('طالب تجريبي') && /^DEMO[0-9]{3}$/.test(mat);
      if (demoIdentity) {
        const er=await fetch(base+'/rest/v1/pme_exam_events?id=eq.'+b.event+'&select=demo',{
          headers:privateHeaders,signal:AbortSignal.timeout(5000),
        });
        if (!er.ok || (await er.json())[0]?.demo!==true) return json({error:'invalid_identity'},403);
      } else if (!hit || !hit[3].includes(h32(norm(b.name)))) {
        return json({error:'invalid_identity'},403);
      }
      studentKey=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode.encode('pme-2026|'+mat))))
        .map(v=>v.toString(16).padStart(2,'0')).join('');
      token=b.token;
      if (b.action==='checkin') payload={
        name:b.name,registration:mat,cohort:demoIdentity ? {specialty:'DEMO',group:'DEMO'} :
          {specialty:hit[0],group:String(hit[1]),section:String(hit[2])},
      };
      if (b.action==='begin') {
        const status=await rpc('status',{});
        if (status.error) return json(status);
        if (status.assessment) {
          payload={attemptId:status.attemptId,questions:generateLab(status.assessment,studentKey+'|'+b.event,status.attempt,references)};
        } else {
          payload={variants:[generateQuestions(mat,1),generateQuestions(mat,2)]};
        }
      }
      if (['save','finish','leave'].includes(b.action)) {
        if (!Number.isSafeInteger(payload.version) || payload.version<1 || payload.version>2147483647 ||
          !payload.answers || typeof payload.answers!=='object' || Array.isArray(payload.answers) ||
          Object.entries(payload.answers).some(([i,value])=>!(/^[0-7]$/.test(i)) || typeof value!=='string' ||
            encode.encode(value).length>12000 || value.includes('\0'))) return json({error:'invalid_answers'},400);
        if (payload.runs && (typeof payload.runs!=='object' || Array.isArray(payload.runs) ||
          encode.encode(JSON.stringify(payload.runs)).length>42_000)) return json({error:'invalid_runs'},400);
      }
    }

    if (b.action==='run' || b.action==='staff_run' || b.action==='stop') {
      const isStaff=b.action==='staff_run';
      const check=await rpc(isStaff?'details':'status',isStaff?{admissionId:payload.admissionId}:{});
      if (check.error) return json(check);
      if (!check.attemptId || (!isStaff && check.state!=='active')) return json({error:'attempt_closed'},409);
      const stop=b.action==='stop';
      const code=stop?'':isStaff ? check.answers?.[payload.exercise] : payload.code;
      const input=payload.input ?? '';
      if (typeof code!=='string' || typeof input!=='string' || encode.encode(code).length>12000 ||
        encode.encode(input).length>4000 || code.includes('\0')) return json({error:'invalid_program'},400);
      const runner=Deno.env.get('PME_JUDGE_URL');
      const judgeToken=Deno.env.get('PME_JUDGE_TOKEN');
      if (!runner || !judgeToken) return json({error:'runner_unavailable'},503);
      const response=await fetch(runner.replace(/\/$/,'')+(stop?'/stop':'/run'),{
        method:'POST',signal:AbortSignal.timeout(27_000),redirect:'error',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+judgeToken},
        body:JSON.stringify({code,input,attemptId:check.attemptId}),
      });
      return json(await response.json(),response.status);
    }
    return json(await rpc(b.action,payload));
  } catch {
    return json({error:'server_unavailable'},503);
  }
});
