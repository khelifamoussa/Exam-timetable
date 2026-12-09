/* Only an active attempt owns these lifecycle and window listeners. */
(function(root){
'use strict';
class ExamGuard {
  constructor({onCancel, document:doc=root.document, window:win=root}) {
    this.doc=doc;this.win=win;this.onCancel=onCancel;
    this.armed=false;this.current=null;this.pending=null;
    doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='hidden')this.cancel('page_hidden');});
    win.addEventListener('pagehide',()=>this.cancel('page_left'));
    doc.addEventListener('freeze',()=>this.cancel('page_frozen'));
    doc.addEventListener('fullscreenchange',()=>{
      const wasFullscreen=this.fullscreen;
      this.fullscreen=Boolean(doc.fullscreenElement);
      if(wasFullscreen&&!this.fullscreen)this.cancel('fullscreen_left');
    });
    win.addEventListener('blur',()=>{
      if(!this.armed||!doc.hasFocus)return;
      this.clearFocusCheck();
      this.blurredAt=Date.now();
      doc.documentElement?.classList.add('exam-focus-shield');
      this.pending=win.setTimeout(()=>{
        if(!doc.hasFocus())this.cancel('window_focus_lost');
        else this.clearFocusCheck();
      },300);
    });
    win.addEventListener('focus',()=>{
      // Mobile systems can suspend timers while an overlay has focus.
      if(this.pending!=null&&Date.now()-this.blurredAt>=300)this.cancel('window_focus_lost');
      else this.clearFocusCheck();
    });
    win.addEventListener('resize',()=>{
      if(!this.armed||!this.mobile)return;
      const orientation=win.screen?.orientation?.type;
      if(orientation!==this.orientation){this.captureSize();return;}
      const editing=doc.activeElement?.matches('textarea,input,[contenteditable="true"]');
      // Keyboard/toolbar and pinch zoom often change the visual viewport alone.
      // Use a material change of the layout width or the outer window height.
      if(this.width-win.innerWidth>=Math.max(60,this.width*.18) ||
         (!editing&&this.height-win.outerHeight>=Math.max(180,this.height*.30))){
        this.cancel('window_reduced');
      }
    });
  }
  captureSize(){
    this.orientation=this.win.screen?.orientation?.type;
    this.width=this.win.innerWidth;this.height=this.win.outerHeight;
  }
  clearFocusCheck(){
    if(this.pending!=null)this.win.clearTimeout(this.pending);
    this.pending=null;
    this.doc.documentElement?.classList.remove('exam-focus-shield');
  }
  arm(current){
    if(!this.armed){
      this.captureSize();
      this.mobile=Boolean(this.win.matchMedia?.('(pointer: coarse)').matches);
    }
    this.current=current;this.fullscreen=Boolean(this.doc.fullscreenElement);this.armed=true;
  }
  disarm(){this.armed=false;this.current=null;this.fullscreen=false;this.clearFocusCheck();}
  cancel(reason){
    if(!this.armed)return;
    this.armed=false;this.clearFocusCheck();this.onCancel(reason);
  }
}
if(typeof module!=='undefined')module.exports=ExamGuard;
else root.ExamGuard=ExamGuard;
})(typeof window!=='undefined'?window:globalThis);
