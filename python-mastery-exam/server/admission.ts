import { generateQuestions, generateScheduledQuestions } from './exam-engine.mjs';
import { roster } from './roster.ts';
const origin='https://khelifamoussa.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
function h32(s:string){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function norm(s:string){return s.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-_.,]+/g,' ').replace(/\s+/g,' ').trim().split(' ').filter(Boolean).sort().join(' ');}
async function identityKey(namespace:string,mat:string){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(namespace+mat)))).map(v=>v.toString(16).padStart(2,'0')).join('');
}
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers});}
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return reply({error:'origin_denied'},403);
 try{
  const raw=await req.text();if(raw.length>50000)return reply({error:'too_large'},413);
  const b=JSON.parse(raw),base=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  if(!['arrive','my_events','add_student','publish_score','events','book','checkin','status','result','request_review','begin','save','finish','leave','roster','approve','retry','staff_events','launch_demo','manage_event','set_room','set_visibility','allow_overflow','details','set_grade','set_review','assign_teacher'].includes(b.action))return reply({error:'invalid_action'},400);
  let actor=null,email=null,studentKey=null,token=null,specialty='';let payload=b.payload||{};
  if(['add_student','publish_score','roster','approve','retry','staff_events','launch_demo','manage_event','set_room','set_visibility','allow_overflow','details','set_grade','set_review','assign_teacher'].includes(b.action)){
   // Never accept a caller-provided supervisor ID: validate the session with Auth.
   if(typeof b.accessToken!=='string')return reply({error:'unauthorized'},401);
   const auth=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+b.accessToken}});
   if(!auth.ok)return reply({error:'unauthorized'},401);
   const user=await auth.json();if(!user.email_confirmed_at)return reply({error:'email_not_verified'},403);actor=user.id;email=user.email;
   if(b.action==='add_student'){
    const {registration,firstName,lastName,specialty}=payload;
    if(typeof registration!=='string'||!/^\d{1,32}$/.test(registration)||![firstName,lastName,specialty].every(v=>typeof v==='string'&&v.trim()&&v.length<=95))return reply({error:'invalid_identity'},400);
    const name=firstName.trim()+' '+lastName.trim();
    payload={onRoster:Boolean(roster[String(h32(registration))]),studentKey:await identityKey('pme-2026|',registration),normalizedName:norm(name),identity:{registration,name,firstName:firstName.trim(),lastName:lastName.trim(),specialty:specialty.trim()}};
   }
  }else if(b.action!=='events'){
   if(typeof b.mat!=='string'||typeof b.name!=='string'||b.mat.length>64||b.name.length>200||! /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.token))return reply({error:'invalid_request'},400);
   const preview=b.demoId!==undefined;
   const entered=b.mat.normalize('NFKC').trim();
   const mat=preview?entered.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16)):entered.replace(/\s+/g,'');
   if(preview&&!/^[0-9]+$/.test(mat))return reply({error:'numeric_registration_required'},400);
   const hit=roster[String(h32(mat))];
   const synthetic=preview&&mat==='900000001';
   if(preview && (b.demoId!==b.event || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.demoId))){
    return reply({error:'invalid_demo'},403);
   }
   const namespace=preview?'pme-demo|'+b.event+'|':'pme-2026|';
   studentKey=await identityKey(namespace,mat);
   let added=null;
   if(!hit&&!synthetic){
    const resp=await fetch(base+'/rest/v1/pme_added_students?student_key=eq.'+(preview?await identityKey('pme-2026|',mat):studentKey)+'&select=normalized_name,specialty',{headers:{apikey:key,Authorization:'Bearer '+key}});
    if(!resp.ok)return reply({error:'server_unavailable'},503);
    added=(await resp.json())[0];
   }
   if(preview ? !hit&&!synthetic&&!added : hit?!hit[3].includes(h32(norm(b.name))):!added||added.normalized_name!==norm(b.name)){
    return reply({error:'invalid_identity'},403);
   }
   specialty=added?.specialty||(hit?({ELT:'M1 Électrotechnique',MACH:'M1 Machines électriques',RES:'M1 Réseaux électriques'} as Record<string,string>)[hit[0]]:'');
   token=b.token;
   if(b.action==='book'||b.action==='checkin'){
    if(preview){
     payload={name:'طالب تجريبي',registration:synthetic?mat:'••••'+mat.slice(-4),
      identity:{firstName:'طالب',lastName:'تجريبي',specialty:'تجريبي'}};
    }else{
     const {firstName,lastName}=payload;
     const hasParts=typeof firstName==='string'&&typeof lastName==='string'&&
      firstName.trim().length>0&&firstName.length<=95&&lastName.trim().length>0&&lastName.length<=95&&
      norm(firstName+' '+lastName)===norm(b.name);
     payload={name:b.name,registration:mat,identity:{
      firstName:hasParts?firstName.trim():null,lastName:hasParts?lastName.trim():null,specialty
     }};
    }
   }
   if(b.action==='begin'){
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.event))return reply({error:'invalid_request'},400);
    const event=await fetch(base+'/rest/v1/pme_exam_events?id=eq.'+b.event+'&select=booking_group,starts_at,ends_at',{
      headers:{apikey:key,Authorization:'Bearer '+key},signal:AbortSignal.timeout(5000),
    });
    if(!event.ok)return reply({error:'server_unavailable'},503);
    const slot=(await event.json())[0];
    if(!slot)return reply({error:'event_unavailable'},404);
    const minutes=(Date.parse(slot.ends_at)-Date.parse(slot.starts_at))/60000;
    const questions=(attempt:number,alternate=0)=>{
     const salt=alternate?'|alternate:'+alternate:'';
     return slot.booking_group
       ?generateScheduledQuestions(studentKey!+salt,b.event,attempt,minutes)
       :generateQuestions(mat+salt,attempt);
    };
    payload={variants:[questions(1),questions(2)],
     alternativeVariants:[1,2].map(attempt=>Array.from({length:5},(_,i)=>questions(attempt,i+1)))};

   }
   if(preview)payload={...payload,demoSession:b.event};
  }
  const response=await fetch(base+'/rest/v1/rpc/pme_admission_command',{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key},body:JSON.stringify({p_action:b.action,p_event:b.action==='events'?null:b.event,p_student_key:studentKey,p_token:token,p_actor:actor,p_payload:payload,p_email:email})});
  if(!response.ok)return reply({error:'server_unavailable'},503);
  const result=await response.json();
  return reply(b.action==='my_events'?{...result,specialty}:result);
 }catch{return reply({error:'invalid_request'},400);}
});
