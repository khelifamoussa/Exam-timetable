(function(root){
'use strict';
const KEY='pme_pending_operations_v2';
class ExamSession {
 constructor(endpoint){this.endpoint=endpoint;this.credential=null;this.current=null;this.offset=0;this.busy=false;}
 now(){return Date.now()+this.offset;}
 async call(body,keepalive=false){
  if(!this.endpoint)throw new Error('backend_not_configured');
  const res=await fetch(this.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body),keepalive,signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw new Error('connection_error');
  const data=await res.json();if(data.error)throw new Error(data.error);
  if(data.serverNow)this.offset=data.serverNow-Date.now();return data;
 }
 pending(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch{return [];}}
 queue(body){const q=this.pending().filter(x=>x.token!==body.token);q.push(body);localStorage.setItem(KEY,JSON.stringify(q));}
 async flush(){
  for(const b of this.pending()){
   try{await this.call(b,true);}catch(e){if(e.message!=='invalid_session')throw e;}
   // Remove only this exact operation, never a new cancellation queued during the request.
   const q=this.pending().filter(x=>JSON.stringify(x)!==JSON.stringify(b));localStorage.setItem(KEY,JSON.stringify(q));
  }
 }
 async start(name,mat){
  await this.flush();
  this.credential={name,mat,token:crypto.randomUUID()};
  const r=await this.call({...this.credential,action:'start'});
  if(r.status!=='active')throw new Error('attempts_exhausted');
  this.current=r;return r;
 }
 cancel(){
  if(!this.credential)return;
  const body={...this.credential,action:'cancel'};this.queue(body);
  // Keepalive plus durable replay covers normal navigation and offline exits.
  this.call(body,true).then(()=>{const q=this.pending().filter(x=>x.token!==body.token);localStorage.setItem(KEY,JSON.stringify(q));}).catch(()=>{});
 }
 async complete(result){
  const body={...this.credential,action:'complete',result};
  this.queue(body);const r=await this.call(body,true);
  localStorage.setItem(KEY,JSON.stringify(this.pending().filter(x=>x.token!==body.token)));
  return r;
 }
 status(){return this.call({...this.credential,action:'status'});}
}
root.ExamSession=ExamSession;
})(window);
