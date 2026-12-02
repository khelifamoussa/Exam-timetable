import { roster } from './roster.ts';
const origin='https://khelifamoussa.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
function h32(s:string){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function norm(s:string){return s.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-_.,]+/g,' ').replace(/\s+/g,' ').trim().split(' ').filter(Boolean).sort().join(' ');}
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers});}
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(req.headers.get('origin') && req.headers.get('origin')!==origin)return reply({error:'origin_denied'},403);
 try{
  const raw=await req.text();if(raw.length>50000)return reply({error:'too_large'},413);
  const b=JSON.parse(raw);
  if(typeof b.mat!=='string'||typeof b.name!=='string'||b.mat.length>64||b.name.length>200||!['start','cancel','status','complete'].includes(b.action)||! /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.token))return reply({error:'invalid_request'},400);
  const mat=b.mat.normalize('NFKC').replace(/\s+/g,'').trim();
  const hit=roster[String(h32(mat))];
  if(!hit || !hit[3].includes(h32(norm(b.name))))return reply({error:'invalid_identity'},403);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pme-2026|'+mat));
  const studentKey=Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,'0')).join('');
  // Identity is checked against the existing official roster; the random token authorizes this attempt.
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const response=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/pme_command',{method:'POST',headers:{'Content-Type':'application/json','apikey':key,'Authorization':'Bearer '+key},body:JSON.stringify({p_action:b.action,p_student_key:studentKey,p_token:b.token,p_result:b.action==='complete'?b.result:null})});
  if(!response.ok)return reply({error:'server_unavailable'},503);
  return reply(await response.json());
 }catch{return reply({error:'invalid_request'},400);}
});
