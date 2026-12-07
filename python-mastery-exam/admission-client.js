(function(root){
'use strict';

class AdmissionClient {
  constructor(endpoint) {
    this.endpoint = endpoint;
    this.clock = null;
    this.credentials = null;
    this.version = 0;
  }
  now() { return this.clock ? this.clock.server + performance.now()-this.clock.received : Date.now(); }
  async request(action,event,payload={},accessToken,credentials=this.credentials,signal) {
    if (!this.endpoint) throw Error('backend_not_configured');
    const sentAt = performance.now();
    const body = JSON.stringify({action,event,...credentials,payload,accessToken});
    const timeout = AbortSignal.timeout(['run','staff_run'].includes(action)?30000:15000);
    const response = await fetch(this.endpoint,{
      method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body,
      keepalive:['finish','leave'].includes(action) && new TextEncoder().encode(body).length<62000,
      signal:signal ? AbortSignal.any([signal,timeout]) : timeout,
    });
    let result;
    try { result = await response.json(); } catch { throw Error('connection_error'); }
    if (result.error) throw Error(result.error);
    if (!response.ok) throw Error('connection_error');
    const received = performance.now();
    if (result.serverNow && (!this.clock || sentAt>=this.clock.sentAt)) {
      this.clock={server:Date.parse(result.serverNow)+(received-sentAt)/2,received,sentAt};
    }
    return result;
  }
  identify(name,mat) { this.credentials = {name,mat,token:crypto.randomUUID()}; }
  async checkin(event,name,mat) {
    // A response can be lost after reservation. Retrying in this tab must reuse its token.
    this.flush().catch(()=>{});
    if (this.checkinEvent!==event || this.credentials?.name!==name || this.credentials?.mat!==mat) {
      this.identify(name,mat);
      this.checkinEvent=event;
      this.version=0;
    }
    const result=await this.request('checkin',event);
    this.version=Math.max(this.version,result.version||0);
    return result;
  }
  pending() {
    try {
      const saved=JSON.parse(localStorage.getItem('pme_admission_outbox')||'[]');
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  }
  persist(operations) {
    try { localStorage.setItem('pme_admission_outbox',JSON.stringify(operations)); } catch {}
  }
  queue(op) {
    this.persist(this.pending().filter(x=>x.credentials?.token!==op.credentials.token).concat(op));
  }
  async flush() {
    if (this.flushing) return this.flushing;
    this.flushing=(async()=>{
      for (const op of this.pending()) {
        try { await this.sendTerminal(op); }
        catch (error) {
          if (!['account_in_use','attempt_closed','admission_not_found','event_unavailable'].includes(error.message)) throw error;
          this.remove(op);
        }
      }
    })();
    try { return await this.flushing; } finally { this.flushing=null; }
  }
  remove(op) {
    this.persist(this.pending().filter(x=>x.credentials?.token!==op.credentials.token ||
      x.payload?.version!==op.payload.version));
  }
  async sendTerminal(op) {
    const result=await this.request(op.action,op.event,op.payload,null,op.credentials);
    this.remove(op);
    return result;
  }
  terminal(action,event,answers,runs,reason) {
    const op={action,event,payload:{answers,runs,reason,version:++this.version},credentials:{...this.credentials}};
    this.queue(op);
    return this.sendTerminal(op);
  }
  events(demoId) { return this.request('events',null,demoId?{demoId}:{},null,null); }
  status(event) { return this.request('status',event); }
  result(event) { return this.request('result',event); }
  requestReview(event) { return this.request('request_review',event); }
  begin(event) { return this.request('begin',event); }
  save(event,answers,runs) { return this.request('save',event,{answers,runs,version:++this.version}); }
  leave(event,answers,runs,reason) { return this.terminal('leave',event,answers,runs,reason); }
  finish(event,answers,runs) { return this.terminal('finish',event,answers,runs); }
  run(event,code,input,signal) { return this.request('run',event,{code,input},null,this.credentials,signal); }
  stop(event) { return this.request('stop',event); }
  analytics(event,jwt) { return this.request('analytics',event,{},jwt); }
  staffEvents(jwt) { return this.request('staff_events',null,{},jwt); }
  roster(event,jwt) { return this.request('roster',event,{},jwt); }
  createEvent(payload,jwt) { return this.request('manage_event',null,payload,jwt); }
  eventLifecycle(event,payload,jwt) { return this.request('event_lifecycle',event,payload,jwt); }
  editEvent(event,payload,jwt) { return this.request('edit_event',event,payload,jwt); }
  retry(event,id,jwt,settings) { return this.request('retry',event,{admissionId:id,...settings},jwt); }
  addTime(event,id,minutes,reason,jwt) { return this.request('add_time',event,{admissionId:id,minutes,reason},jwt); }
  approve(event,id,jwt) { return this.request('approve',event,{admissionId:id,presentConfirmed:true},jwt); }
  approveMany(event,ids,jwt) { return this.request('approve_many',event,{admissionIds:ids,presentConfirmed:true},jwt); }
  details(event,id,jwt) { return this.request('details',event,{admissionId:id},jwt); }
  staffRun(event,id,exercise,input,jwt) { return this.request('staff_run',event,{admissionId:id,exercise,input},jwt); }
  setGrade(event,id,scores,reason,jwt) { return this.request('set_grade',event,{admissionId:id,scores,reason},jwt); }
  setReview(event,id,allowed,jwt) { return this.request('set_review',event,{admissionId:id,allowed},jwt); }
  assignTeacher(event,email,jwt) { return this.request('assign_teacher',event,{email},jwt); }
  static phase(event,now,admission) {
    const start=Date.parse(event.startsAt),end=Date.parse(event.endsAt);
    if (admission?.state==='completed') return 'completed';
    if (now>=end) return 'ended';
    if (now<(Date.parse(event.checkinAt)||start-15*60000)) return 'scheduled';
    if (!admission) return 'checkin';
    if (admission.state==='left') return 'left';
    if (admission.state==='pending') return 'pending';
    if (now<start) return 'waiting';
    return admission.state==='active'?'active':'ready';
  }
}
if (typeof module!=='undefined') module.exports=AdmissionClient; else root.AdmissionClient=AdmissionClient;
})(typeof window!=='undefined'?window:globalThis);
