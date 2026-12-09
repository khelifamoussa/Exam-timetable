(function(root){
'use strict';
class AdmissionClient{
 constructor(endpoint,demoId){this.endpoint=endpoint;this.demoId=demoId;this.offset=0;this.credentials=null;this.version=0;}
 now(){return Date.now()+this.offset;}
 async request(action,event,payload={},accessToken,credentials=this.credentials){
  if(!this.endpoint)throw Error('backend_not_configured');
  const response=await fetch(this.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,event,...credentials,payload,accessToken}),keepalive:true,signal:AbortSignal.timeout(15000)});
  let r;try{r=await response.json();}catch{throw Error('connection_error');}
  if(r.error)throw Error(r.error);if(!response.ok)throw Error('connection_error');
  if(r.serverNow)this.offset=Date.parse(r.serverNow)-Date.now();return r;
 }
 identify(name,mat){this.credentials={name,mat,token:crypto.randomUUID(),demoId:this.demoId||undefined};}
 book(event,name,mat,identity){
  return this.request('book',event,identity,null,{name,mat,token:crypto.randomUUID()});
 }
 setRoom(event,room,jwt){return this.request('set_room',event,{room},jwt);}
 setVisibility(event,visible,jwt){return this.request('set_visibility',event,{visible},jwt);}
 allowOverflow(event,jwt){return this.request('allow_overflow',event,{},jwt);}
 result(event){return this.request('result',event);}
 requestReview(event){return this.request('request_review',event);}
 details(event,id,jwt){return this.request('details',event,{admissionId:id},jwt);}
 setGrade(event,id,scores,reason,jwt){return this.request('set_grade',event,{admissionId:id,scores,reason},jwt);}
 setReview(event,id,allowed,jwt){return this.request('set_review',event,{admissionId:id,allowed},jwt);}
 assignTeacher(event,email,jwt){return this.request('assign_teacher',event,{email},jwt);}
 events(){return this.request('events',null,this.demoId?{demoId:this.demoId}:{},null,null);}
 async checkin(event,name,mat,identity){await this.flush();this.credentials={name,mat,token:crypto.randomUUID(),demoId:this.demoId||undefined};this.version=0;return this.request('checkin',event,identity);}
 pending(){try{return JSON.parse(localStorage.getItem('pme_admission_outbox')||'[]');}catch{return [];}}
 persistPending(ops){try{localStorage.setItem('pme_admission_outbox',JSON.stringify(ops));}catch{/* A storage failure must not prevent network delivery. */}}
 queue(op){this.persistPending(this.pending().filter(x=>x.credentials.token!==op.credentials.token).concat(op));}
 async flush(){for(const op of this.pending()){try{await this.sendTerminal(op);}catch(e){if(!['account_in_use','attempt_closed','admission_not_found'].includes(e.message))throw e;this.persistPending(this.pending().filter(x=>x.credentials.token!==op.credentials.token));}}}
 async sendTerminal(op){const r=await this.request(op.action,op.event,op.payload,null,op.credentials);this.persistPending(this.pending().filter(x=>x.credentials.token!==op.credentials.token||x.payload.version!==op.payload.version));return r;}
 terminal(action,event,answers){const op={action,event,payload:{answers,version:++this.version},credentials:{...this.credentials}};this.queue(op);return this.sendTerminal(op);}
 leave(event,answers){return this.terminal('leave',event,answers);}
 status(event){return this.request('status',event);}
 begin(event){return this.request('begin',event);}
 save(event,answers){return this.request('save',event,{answers,version:++this.version});}
 finish(event,answers){return this.terminal('finish',event,answers);}
 staffEvents(jwt){return this.request('staff_events',null,{},jwt);}
 launchDemo(jwt){return this.request('launch_demo',null,{},jwt);}
 createEvent(payload,jwt){return this.request('manage_event',null,payload,jwt);}
 retry(event,id,jwt){return this.request('retry',event,{admissionId:id},jwt);}
 roster(event,jwt){return this.request('roster',event,{},jwt);}
 approve(event,id,jwt){return this.request('approve',event,{admissionId:id,presentConfirmed:true},jwt);}
 static phase(event,now,admission){
  const start=Date.parse(event.startsAt),end=Date.parse(event.endsAt);
  if(admission?.state==='completed')return 'completed';
  if(now>=end)return 'ended';
  if(now<start-15*60000)return 'scheduled';
  if(!admission)return 'checkin';
  if(admission.state==='left')return 'left';
  if(admission.state==='pending')return 'pending';
  if(now<start)return 'waiting';
  return admission.state==='active'?'active':'ready';
 }
}
if(typeof module!=='undefined')module.exports=AdmissionClient;else root.AdmissionClient=AdmissionClient;
})(typeof window!=='undefined'?window:globalThis);
