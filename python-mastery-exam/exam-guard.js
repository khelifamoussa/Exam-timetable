/* Close on lifecycle signals and confirmed departure from supported fullscreen. */
(function(root){
'use strict';
class ExamGuard {
  constructor({onCancel, document:doc=root.document, window:win=root}) {
    this.current=null; this.armed=false; this.onCancel=onCancel; this.doc=doc; this.fullscreen=false;
    doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='hidden')this.cancel('page_hidden');});
    win.addEventListener('pagehide',()=>this.cancel('page_left'));
    doc.addEventListener('freeze',()=>this.cancel('page_frozen'));
    doc.addEventListener('fullscreenchange',()=>{
      const wasFullscreen=this.fullscreen;
      this.fullscreen=Boolean(doc.fullscreenElement);
      if(wasFullscreen&&!this.fullscreen)this.cancel('fullscreen_left');
    });
  }
  arm(current){this.current=current;this.fullscreen=Boolean(this.doc.fullscreenElement);this.armed=true;}
  disarm(){this.armed=false;this.current=null;this.fullscreen=false;}
  cancel(reason){if(!this.armed)return;this.armed=false;this.onCancel(reason);}
}
if(typeof module!=='undefined')module.exports=ExamGuard;
else root.ExamGuard=ExamGuard;
})(typeof window!=='undefined'?window:globalThis);
