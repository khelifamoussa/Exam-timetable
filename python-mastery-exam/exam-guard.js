/* Only hidden/pagehide cancel: keyboard focus and in-page controls are safe. */
(function(root){
'use strict';
class ExamGuard {
  constructor({onCancel, document:doc=root.document, window:win=root}) {
    this.current=null; this.armed=false; this.onCancel=onCancel;
    doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='hidden')this.cancel('page_hidden');});
    win.addEventListener('pagehide',()=>this.cancel('page_left'));
  }
  arm(current){this.current=current;this.armed=true;}
  disarm(){this.armed=false;this.current=null;}
  cancel(reason){if(!this.armed)return;this.armed=false;this.onCancel(reason);}
}
if(typeof module!=='undefined')module.exports=ExamGuard;
else root.ExamGuard=ExamGuard;
})(typeof window!=='undefined'?window:globalThis);
