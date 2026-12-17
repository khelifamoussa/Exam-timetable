/* ELECTRA 3D — no new network endpoints, identity handling, or state mutations. */
(() => {
  'use strict';
  const root=document.body, agenda=typeof student!=='undefined';
  const msg=(ar,fr,en)=>t(ar,fr,en);
  const labels={
    schedule:msg('برنامج الاختبارات','Calendrier','Schedule'), countdown:msg('العد التنازلي','Compte à rebours','Countdown'),
    rooms:msg('القاعات والمدرجات','Salles','Rooms'), study:msg('برنامج المراجعة','Révisions','Study plan'),
    voice:msg('المساعد الصوتي','Assistant vocal','Voice assistant'), alerts:msg('التنبيهات','Alertes','Alerts'),
    progress:msg('متابعة الاستعداد','Préparation','Preparation'), map:msg('أين قاعتي؟','Ma salle','Find my room'),
    download:msg('تحميل البرنامج','Télécharger','Download'), profile:msg('ملفي الشخصي','Mon profil','My profile'),
    settings:msg('الإعدادات','Paramètres','Settings')
  };
  const paths={
    schedule:'<rect x="6" y="8" width="36" height="34" rx="7"/><path d="M6 18h36M15 4v9M33 4v9M14 25h5m5 0h5m5 0h3M14 32h5m5 0h5m5 0h3"/>',
    countdown:'<circle class="icon-bg" cx="24" cy="25" r="18"/><path d="M24 13v13l10 5M19 3h10M24 3v4M39 11l4-4"/>',
    rooms:'<path d="M5 18L24 6 43 18zM8 21h32M10 38h28M6 42h36M13 21v17m11-17v17m11-17v17"/>',
    study:'<path d="M24 10C17 5 11 6 4 9v30c8-3 14-2 20 2 6-4 12-5 20-2V9c-7-3-13-4-20 1zm0 0v31M10 16l7 1m-7 6 7 1m14-7 7-1m-7 8 7-1"/>',
    voice:'<rect x="17" y="5" width="14" height="25" rx="7"/><path d="M11 23v3a13 13 0 0 0 26 0v-3M24 39v5m-7 0h14M5 18v11m38-11v11"/>',
    alerts:'<path d="M10 19c0-8 5-13 14-13s14 5 14 13v9l5 7H5l5-7zM19 39a5 5 0 0 0 10 0M24 3v3"/>',
    progress:'<rect x="6" y="28" width="9" height="15" rx="2"/><rect x="20" y="19" width="9" height="24" rx="2"/><rect x="34" y="10" width="9" height="33" rx="2"/><path d="M7 19L18 10l9 2L41 2"/>',
    map:'<path d="M4 11l13-5 14 7 13-5v30l-13 5-14-7-13 5zM17 6v30m14-23v30"/><circle class="icon-bg" cx="31" cy="18" r="7"/><path d="M31 29l-6-9m6 9 6-9"/>',
    download:'<rect x="8" y="4" width="32" height="40" rx="5"/><path d="M24 12v18m-8-8 8 8 8-8m-15 15h14"/>',
    profile:'<circle class="icon-bg" cx="24" cy="14" r="9"/><path d="M5 42v-4a19 19 0 0 1 38 0v4z"/>',
    settings:'<path d="M20 4h8l2 6 6 3 6-1 4 7-4 5v6l4 5-4 7-6-1-6 3-2 4h-8l-2-4-6-3-6 1-4-7 4-5v-6l-4-5 4-7 6 1 6-3z" transform="translate(2 0) scale(.92)"/><circle cx="24" cy="24" r="8"/>',
    summary:'<rect x="5" y="5" width="16" height="16" rx="4"/><rect x="27" y="5" width="16" height="16" rx="4"/><rect x="5" y="27" width="16" height="16" rx="4"/><rect x="27" y="27" width="16" height="16" rx="4"/>'
  };
  const icon=k=>'<svg viewBox="0 0 48 48" aria-hidden="true">'+(paths[k]||paths.summary)+'</svg>';
  let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches, forcedFlat=false, ringIndex=0, dock=null, dispose=()=>{};
  let focusUntil=0, focusMinutes=25, timerId=0;
  const canUse=()=>agenda&&available(), sample=()=>agenda&&inLab;
  const group=()=>agenda&&(!me||available())?filtered():[];
  const pickNext=()=>agenda?group().filter(e=>time(e,'b')>now()).sort((a,b)=>time(a)-time(b))[0]:null;
  const draftNotice=()=>agenda?state():'';
  function moreInfo(){modal(msg('الوصول إلى الموعد الشخصي','Accès personnel','Personal access'),draftNotice()+'<p>'+msg('تتطلب هذه الوظيفة تفعيل الحساب واعتماد التعيينات. يمكنك الاطلاع على المسودة العامة دون معلومات شخصية.','Activez votre compte et attendez la validation.','Activate your account and wait for the confirmed allocation.')+'</p>'+(!me?btn('login',msg('تفعيل الحساب','Activer','Activate'),'primary'):''))}
  const gated=fn=>canUse()?fn():moreInfo();
  function clockMarkup(e){
    return draftNotice()+showName(e)+'<p>'+date(e.d)+' · '+period(e)+'</p><div data-electra-clock="'+esc(e.id)+'" aria-label="'+esc(labels.countdown)+'" class="electra-counts">'+['Days','Hours','Minutes','Seconds'].map((x,i)=>'<div class="electra-count"><b data-unit="'+i+'">00</b><small>'+msg(['أيام','ساعات','دقائق','ثوان'][i],['Jours','Heures','Minutes','Secondes'][i],x)+'</small></div>').join('')+'</div><p data-electra-clock-state></p>'+btn('detail',msg('التفاصيل','Détails','Details'),'light',e.id)
  }
  function refreshClock(){
    const el=dlg.querySelector('[data-electra-clock]');
    if(!el)return;
    const e=find(el.dataset.electraClock);if(!e)return;
    let s=Math.max(0,Math.ceil((time(e)-now())/1000));
    const untilEnd=time(e,'b')-now(), values=[Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60];
    el.querySelectorAll('[data-unit]').forEach((n,i)=>n.textContent=String(values[i]).padStart(2,'0'));
    const c=untilEnd<=0?'#a9b7c8':s<=0?'#00d9c0':s<1800?'#e88383':s<7200?'#ffab52':s<86400?'#d5a22b':s<259200?'#8964ff':'#38d9ff';
    el.style.setProperty('--timer',c);dlg.querySelector('[data-electra-clock-state]').textContent=countdown(e);
  }
  function roomsPanel(){
    const es=group();
    modal(labels.rooms,draftNotice()+'<p>'+msg('القاعات وفق البيانات المتاحة. القاعة الفردية تظهر بعد اعتماد التعيين.','Salles selon les données disponibles.','Rooms from available data. Personal rooms require approval.')+'</p><div class="electra-list">'+es.map(e=>'<article>'+showName(e)+'<small>'+date(e.d)+' · '+period(e)+'</small><bdi>'+esc(rooms(e))+'</bdi>'+btn('detail',msg('التفاصيل','Détails','Details'),'light',e.id)+'</article>').join('')+'</div>');
  }
  function focusPanel(){
    const es=group(),done=es.filter(e=>time(e,'b')<=now()).length;
    modal(labels.progress,draftNotice()+'<div class="electra-list"><article><b>'+msg('الاختبارات المنتهية','Examens terminés','Completed exam slots')+'</b><strong>'+done+' / '+es.length+'</strong><progress max="'+Math.max(1,es.length)+'" value="'+done+'"></progress><small>'+msg('مؤشر زمني فقط وليس نتيجة أو تقييمًا.','Indicateur temporel, pas une note.','Time-based indicator only, not a grade.')+'</small></article></div><div class="electra-focus"><b>'+msg('مؤقت التركيز','Minuteur','Focus timer')+'</b><p><strong id="focus-display">25:00</strong></p><div class="row">'+btn('electraFocus','25 min','light','25')+btn('electraFocus','5 min','light','5')+btn('electraPause',msg('إيقاف','Arrêter','Stop'),'thin')+'</div></div>'+btn('plan',labels.study,'primary'));
    updateFocus();
  }
  actions.electraFocus=i=>{focusMinutes=+i;focusUntil=Date.now()+focusMinutes*60000;updateFocus()};
  actions.electraPause=()=>{focusUntil=0;updateFocus()};
  function updateFocus(){const e=dlg.querySelector('#focus-display');if(!e)return;const s=focusUntil?Math.max(0,Math.ceil((focusUntil-Date.now())/1000)):focusMinutes*60;e.textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
  function settingsPanel(){
    modal(labels.settings,'<div class="stack"><p>'+msg('اختر مستوى المؤثرات وفق جهازك.','Choisissez le niveau des effets.','Choose graphics quality for your device.')+'</p>'+btn('electraQuality',forcedFlat||reduced?'3D':'2D','primary')+(!sample()?'<label>'+msg('اللغة','Langue','Language')+'<select id="electra-lang">'+options({ar:'العربية',fr:'Français',en:'English'},langs[lang])+'</select></label>':'')+'</div>');
    const langEl=dlg.querySelector('#electra-lang');
    if(langEl)langEl.onchange=()=>{const u=new URL(location.href);u.searchParams.set('lang',langEl.value);location.assign(u)};
  }
  actions.electraQuality=()=>{forcedFlat=!(forcedFlat||reduced);reduced=false;dock?.setAttribute('data-flat',String(forcedFlat));if(dock){dock.remove();dispose();refresh()}dlg.close()};
  function opening(k){
    const e=pickNext();
    switch(k){
      case 'schedule': modal(labels.schedule,draftNotice()+'<div class="electra-list">'+group().map(x=>'<article>'+showName(x)+'<small>'+date(x.d)+' · '+period(x)+'</small>'+btn('detail',msg('التفاصيل','Détails','Details'),'light',x.id)+'</article>').join('')+'</div>');break;
      case 'countdown': if(!e)return note(msg('لا يوجد اختبار قادم','Aucun examen à venir','No upcoming exam'));modal(labels.countdown,clockMarkup(e));refreshClock();break;
      case 'rooms': roomsPanel();break;
      case 'study': actions.plan();break;
      case 'voice': gated(()=>actions.voice());break;
      case 'alerts': gated(()=>actions.alerts());break;
      case 'progress': focusPanel();break;
      case 'map': gated(()=>e?actions.map(e.id):note(msg('لا توجد قاعة','Aucune salle','No room')));break;
      case 'download': if(faculty)gated(()=>actions.pdf());else if(sample())note('عرض تجريبي: لا يتم تنزيل بيانات.');else actions.print();break;
      case 'profile': if(!me)actions.login();else modal(labels.profile,draftNotice()+'<h3>'+esc(me.name)+'</h3><p>'+esc([levels[me.c],me.track,me.group].filter(Boolean).join(' · '))+'</p>'+(!sample()?btn('logout',msg('خروج','Déconnexion','Sign out'),'light'):'') );break;
      case 'settings': settingsPanel();break;
    }
  }
  // Low-cost native WebGL background: rotating field loops and luminous particles.
  function renderGeometry(host){
    if(reduced||forcedFlat||sample()||host.dataset.flat==='true')return ()=>{};
    const canvas=document.createElement('canvas');canvas.className='electra-geometry';canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
    const gl=canvas.getContext('webgl',{alpha:true,antialias:false,powerPreference:'low-power'});if(!gl){canvas.remove();return ()=>{}}
    const shader=(kind,src)=>{let s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('WebGL unavailable');return s};
    let program,buffer,frame=0,stopped=false,w=0,h=0;
    try{
      program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec3 p; uniform float t; uniform float a; void main(){float c=cos(t),s=sin(t);vec3 v=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);float k=1.0/(2.8-v.z*.72);gl_Position=vec4(v.x*k*2.0,v.y*k*a,0.,1.);gl_PointSize=2.5+2.0*k;}'));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;void main(){float r=length(gl_PointCoord-vec2(.5));gl_FragColor=vec4(.20,.65,1.,(1.-smoothstep(.09,.5,r))*.65);}'));gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL unavailable');
      gl.useProgram(program);let points=[];
      for(let j=0;j<5;j++)for(let i=0;i<112;i++){let a=i*Math.PI*2/112,r=.95+j*.2;points.push(Math.cos(a)*r,Math.sin(a)*.23+Math.sin(a*2+j)*.085,Math.sin(a)*r)}
      buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);
      const u=gl.getUniformLocation(program,'t'),aspect=gl.getUniformLocation(program,'a');
      function render(ms){if(stopped||!host.isConnected)return;frame=requestAnimationFrame(render);if(document.hidden)return;let nw=Math.min(1200,Math.max(1,host.clientWidth)),nh=Math.max(1,host.clientHeight);if(nw!==w||nh!==h){w=nw;h=nh;canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(u,ms*.00018);gl.uniform1f(aspect,Math.min(4,w/h));gl.drawArrays(gl.POINTS,0,points.length/3)}
      frame=requestAnimationFrame(render);
    }catch(e){canvas.remove();return ()=>{}}
    return ()=>{stopped=true;cancelAnimationFrame(frame);gl.deleteBuffer(buffer);gl.deleteProgram(program);canvas.remove()};
  }
  function buildDock(items,anchor,runItem){
    dispose();
    const el=document.createElement('section');el.className='electra-dock noprint electra-intro';el.setAttribute('aria-label','ELECTRA 3D');el.dataset.flat=String(reduced||forcedFlat||!!root.querySelector('.scene.flat'));
    el.innerHTML='<div class="dock-heading"><h2>'+msg('الفضاء التفاعلي','Espace interactif','Interactive space')+'</h2><small>'+msg('اسحب للتنقل بين الأدوات','Glissez pour naviguer','Drag to explore')+'</small></div><div class="electra-ring" role="group" aria-label="'+msg('أدوات المنصة','Outils','Platform tools')+'"></div><div class="dock-controls"><button type="button" class="dock-arrow" aria-label="'+msg('السابق','Précédent','Previous')+'">‹</button><div class="dock-dots"></div><button type="button" class="dock-arrow" aria-label="'+msg('التالي','Suivant','Next')+'">›</button></div>';
    anchor.after(el);dock=el;
    const ring=el.querySelector('.electra-ring'),dots=el.querySelector('.dock-dots'),arrows=el.querySelectorAll('.dock-arrow');
    let startX=0,offset=0,down=false,moved=false,start=0,lastX=0,lastTime=0,velocity=0;
    const n=items.length,wrap=x=>(x%n+n)%n,dist=(i,x)=>wrap(i-x+n/2)-n/2;
    ringIndex=wrap(ringIndex);
    const buttons=items.map((item,i)=>{
      const b=document.createElement('button');b.className='electra-tile';b.type='button';b.dataset.electra=item[0];b.innerHTML=icon(item[2]||item[0])+'<span dir="auto">'+esc(item[1])+'</span>';b.addEventListener('click',()=>{if(moved)return;ringIndex=i;position();runItem(item[0])});ring.append(b);
      const d=document.createElement('button');d.type='button';d.className='dock-dot';d.setAttribute('aria-label',item[1]);d.addEventListener('click',()=>{ringIndex=i;position()});dots.append(d);return b;
    });
    function position(){
      const width=ring.clientWidth,step=width<500?102:Math.min(165,width/7),limit=width<500?1.45:Math.min(3.5,width/(step*2));
      buttons.forEach((b,i)=>{const d=dist(i,ringIndex+offset),a=Math.abs(d),x=d*step,z=-a*58,sc=Math.max(.70,1-a*.10),visible=a<=limit+.35||el.dataset.flat==='true';b.style.transform='translateX(calc(-50% + '+x+'px)) translateZ('+z+'px) rotateY('+(-d*12)+'deg) scale('+sc+')';b.style.opacity=String(a<.45?1:Math.max(.36,.91-a*.14));b.style.visibility=visible?'visible':'hidden';b.style.pointerEvents=visible?'auto':'none';b.style.zIndex=String(10-Math.round(a*2));b.dataset.centered=String(a<.45);b.tabIndex=visible?0:-1;dots.children[i].classList.toggle('active',a<.45);dots.children[i].setAttribute('aria-current',a<.45?'true':'false')});
    }
    function slide(nudge){ringIndex=wrap(Math.round(ringIndex+nudge));offset=0;position()}
    arrows[0].onclick=()=>slide(-1);arrows[1].onclick=()=>slide(1);
    ring.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();slide(e.key==='ArrowLeft'?-1:1);buttons[ringIndex].focus({preventScroll:true})}});
    ring.addEventListener('pointerdown',e=>{if(el.dataset.flat==='true'||e.button!==0)return;down=true;moved=false;startX=lastX=e.clientX;start=lastTime=performance.now();velocity=0});
    ring.addEventListener('pointermove',e=>{if(!down)return;let dx=e.clientX-startX;if(Math.abs(dx)>8){moved=true;ring.classList.add('dragging');try{ring.setPointerCapture(e.pointerId)}catch{};offset=-dx/(ring.clientWidth<500?102:155);let now=performance.now();velocity=(e.clientX-lastX)/Math.max(1,now-lastTime);lastX=e.clientX;lastTime=now;position()}});
    function end(e){if(!down)return;down=false;ring.classList.remove('dragging');if(moved){let v=performance.now()-lastTime<120?velocity:0;slide(offset-Math.max(-1.2,Math.min(1.2,v*.6)));setTimeout(()=>moved=false,80)}offset=0;position()}
    ring.addEventListener('pointerup',end);ring.addEventListener('pointercancel',end);ring.addEventListener('pointerleave',e=>{if(down&&!ring.hasPointerCapture(e.pointerId))end(e)});
    const ro=new ResizeObserver(position);ro.observe(ring);position();const stop=renderGeometry(el);dispose=()=>{ro.disconnect();stop()};
  }
  function refresh(){
    const name=$('header .brand div');if(name&&!name.querySelector('.electra-mark')){const b=document.createElement('b');b.className='electra-mark';b.dir='ltr';b.textContent='ELECTRA 3D';name.prepend(b)}
    const login=main.querySelector(':scope > .login');
    if(login&&!main.querySelector('.electra-auth')){
      dispose();const wrap=document.createElement('div');wrap.className='electra-auth';const art=document.createElement('section');art.className='electra-auth-art';art.innerHTML='<h2 dir="ltr">ELECTRA 3D</h2><p>'+msg('منصة الاختبارات الذكية · جامعة قاصدي مرباح ورقلة','Plateforme intelligente des examens · UKMO','Smart examination platform · Kasdi Merbah University')+'</p>';login.before(wrap);wrap.append(art,login);return;
    }
    if(main.querySelector('.electra-dock'))return;
    const hero=main.querySelector('.hero');
    if(agenda&&hero){const items=student?Object.entries(labels):[['schedule',labels.schedule],['countdown',labels.countdown],['rooms',labels.rooms],['alerts',labels.alerts],['download',msg('الاستدعاء','Convocation','Convocation')],['profile',labels.profile],['settings',labels.settings]];
      buildDock(items,hero,k=>run(null,()=>opening(k)));return;
    }
    if(role==='admin'&&main.querySelector('#tab')){const nav=main.querySelector('[data-a="tab"]')?.parentElement;if(nav){nav.classList.add('electra-admin-tabs');buildDock(Object.entries(tabs).map(([k,v])=>[k,v,({exams:'schedule',rooms:'rooms',students:'profile',duties:'study',shifts:'countdown',live:'progress',docs:'download',account:'settings'})[k]||'summary']),nav,k=>run(null,()=>actions.tab(k)));return}}
    if(agenda&&role==='secretariat'&&me&&main.querySelector(':scope>h1')){const anchor=main.querySelector(':scope>h1');buildDock([['schedule',msg('الفترات','Créneaux','Sessions')],['alerts',labels.alerts],['profile',labels.profile],['settings',labels.settings]],anchor,k=>k==='schedule'?main.querySelector('.panel')?.scrollIntoView({behavior:'smooth'}):run(null,()=>opening(k)))}
  }
  const observer=new MutationObserver(()=>refresh());observer.observe(main,{childList:true});observer.observe($('header'),{childList:true,subtree:true});
  // Preserve native dialog focus management; the underlying 3D world remains visible through the glass.
  new MutationObserver(()=>root.classList.toggle('electra-layer',dlg.open)).observe(dlg,{attributes:true,attributeFilter:['open']});
  timerId=setInterval(()=>{if(dlg.open){refreshClock();updateFocus()}},1000);
  window.addEventListener('pagehide',()=>{dispose();clearInterval(timerId);observer.disconnect()},{once:true});
  refresh();
})();
