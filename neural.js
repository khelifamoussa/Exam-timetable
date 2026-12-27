'use strict'
// A perspective-projected neural mesh. Rotations, edges and orbiting lights are computed in 3D.
const networkView=(()=>{
 let dispose=()=>{},paused=false
 const label=t('استكشف الاختبارات','Explorer les examens','Explore exams')
 const prev=t('الاختبار السابق','Examen précédent','Previous exam'),next=t('الاختبار التالي','Examen suivant','Next exam')
 const stop=t('إيقاف الحركة','Pause','Pause motion'),play=t('تشغيل الحركة','Animer','Play motion')
 const shell=()=>`<section class="neuralSpace noprint" aria-label="${label}">
   <div class="neuralStage"><canvas aria-hidden="true"></canvas>
   <div class="coreCount"><bdi></bdi><small>${t('اختبار','Examens','Exams')}</small></div>
   <button class="motionKey" type="button"></button></div>
   <div class="explorer" dir="ltr"><button type="button" class="stepN" data-step="-1" aria-label="${prev}">${lineIcon('left')}</button>
   <button type="button" class="targetN" aria-live="polite"><b></b><span></span></button>
   <button type="button" class="stepN" data-step="1" aria-label="${next}">${lineIcon('right')}</button></div>
  </section>`
 function bind(list,first){
  dispose()
  const host=$('.neuralSpace'),canvas=$('canvas',host),stage=$('.neuralStage',host)
  const ctx=canvas.getContext('2d'),toggle=$('.motionKey',host)
  const current=$('.targetN',host),counter=$('.coreCount bdi',host)
  counter.textContent=String(list.length).padStart(2,'0')
  let index=Math.max(0,list.indexOf(first)),frame=0,tick=0,last=0,pan=.3,tilt=-.1,spin=.3,pitch=-.1,drag,rendered=false,visible=true,burst=0
  // Each real exam is a keyboard-accessible point on the orbit.
  const pointsLayer=document.createElement('div')
  pointsLayer.className='signals208'
  stage.append(pointsLayer)
  const nodes=list.map((e,i)=>{
   const b=document.createElement('button'),a=2*Math.PI*i/list.length-Math.PI/2
   b.type='button';b.textContent=pad(i+1);b.title=e.m+' · '+date(e.d)+' · '+e.a
   b.setAttribute('aria-label',b.title);b.style.left=50+Math.cos(a)*38+'%';b.style.top=50+Math.sin(a)*37+'%'
   b.onfocus=()=>pick(i-index);b.onpointerenter=()=>pick(i-index)
   b.onclick=()=>actions.detail(e.id)
   pointsLayer.append(b);return b
  })
  const total=innerWidth>780?186:112
  const points=Array.from({length:total},(_,i)=>{
   const v=(i+.5)*2/total-1,a=i*2.399963,r=Math.sqrt(1-v*v)
   return [Math.cos(a)*r,v,Math.sin(a)*r]
  })
  const edges=[]
  for(let i=0;i<total;i++)for(let j=i+1;j<total;j++){
   if(points[i].reduce((s,x,k)=>s+x*points[j][k],0)>1-11.5/total)edges.push([i,j])
  }
  function pick(delta){
   if(!list.length){$('.explorer',host).hidden=true;return}
   index=(list.length+index+delta)%list.length
   const exam=list[index];nodes.forEach((b,i)=>b.classList.toggle('selected',index===i))
   $('b',current).textContent=exam.m
   $('span',current).textContent=(index+1)+' / '+list.length+'   ·   '+date(exam.d)+'   ·   '+exam.a
   current.onclick=()=>actions.detail(exam.id)
   if(delta&&!quiet&&!paused){spin+=delta*.87;burst=1;start()}
  }
  for(const b of all('.stepN',host)){b.onclick=()=>pick(+b.dataset.step);b.disabled=list.length<2}
  pick(0)
  const draw=()=>{
   if(!ctx)return
   const w=canvas.width,h=canvas.height,r=Math.min(w*.355,h*.355)
   ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h*.50)
   const ca=Math.cos(pan),sa=Math.sin(pan),ct=Math.cos(tilt),st=Math.sin(tilt)
   function project(x,y,z){
    const a=x*ca-z*sa,b=x*sa+z*ca
    const d=b*ct+y*st,k=3.8/(3.8-d)
    return [a*k*r,(y*ct-b*st)*k*r,d]
   }
   const pos=points.map(([x,y,z],i)=>{
    const s=1+.023*Math.sin(tick*2+i*.48)+burst*.075
    return project(s*x,s*y,s*z)
   })
   const dot=(x,y,size,fill)=>{ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
   const edge=(a,b,c,width)=>{
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineWidth=width;ctx.strokeStyle=c;ctx.stroke()
   }
   for(const [i,j] of edges){
    const a=pos[i],b=pos[j],k=.5+.25*(a[2]+b[2])
    ctx.globalAlpha=.075+.51*k
    edge(a,b,a[0]>0?'#7753dc':'#009db9',r*(.002+.004*k))
    if(j%11===0){const u=(i*.33+tick*.52)%1;ctx.globalAlpha=.9;dot(a[0]*(1-u)+b[0]*u,a[1]*(1-u)+b[1]*u,r*.011,'#fff')}
   }
   for(let i=0;i<total;i++){
    const [x,y,z]=pos[i],k=(z+1)/2,gold=i%17===0
    const color=gold?'#ff9234':x>0?'#7654f6':'#00b8bd'
    ctx.globalAlpha=.17+k*.19;dot(x,y,r*(.018+.024*k),color)
    ctx.globalAlpha=.32+.67*k;dot(x,y,r*(.006+.014*k)*(gold?1.35:1),color)
    dot(x-r*.003,y-r*.004,r*.005,'white')
   }
   for(let j=0;j<3;j++){
    const a=tick*(.37+j*.05)+j*2.1+pan
    const rot=(j-1)*.58+.12*Math.cos(tick*.29)
    const x=Math.cos(a)*r*1.34,z=Math.sin(a),y=z*r*(.42+.1*Math.sin(tilt))
    ctx.save();ctx.rotate(rot)
    ctx.globalAlpha=.55;ctx.beginPath();ctx.ellipse(0,0,r*1.34,r*(.42+.1*Math.sin(tilt)),0,0,Math.PI*2);ctx.strokeStyle=['#318fe4','#00bbce','#ad77fb'][j];ctx.lineWidth=r*.004;ctx.stroke()
    ctx.globalAlpha=1;const c=['#12babb','#ff9324','#7654ff'][j]
    const size=r*(.048+.012*z),g=ctx.createRadialGradient(x-size*.35,y-size*.4,0,x,y,size)
    g.addColorStop(0,'white');g.addColorStop(.65,c);g.addColorStop(1,'#4546ad')
    dot(x,y,size,g);ctx.restore()
   }
   ctx.restore()
  }
  function animate(ms){
   frame=0
   if(!visible||document.hidden||!host.isConnected||paused||quiet||dlg.open)return
   if(ms-last>=(innerWidth<760?32:16)){
    const dt=Math.min(.08,(ms-last)/1000);last=ms;tick+=dt
    if(!drag)spin+=dt*.235
    pan+=(spin-pan)*.14;tilt+=(pitch-tilt)*.14;burst*=.92
    draw()
   }
   start()
  }
  function start(){if(ctx&&!frame&&visible&&!paused&&!quiet&&!document.hidden&&!dlg.open)frame=requestAnimationFrame(animate)}
  function size(){
   const ratio=Math.min(1.8,devicePixelRatio||1)
   canvas.width=Math.round(stage.clientWidth*ratio);canvas.height=Math.round(stage.clientHeight*ratio)
   draw();rendered=true;start()
  }
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)start()})
  const ro=new ResizeObserver(size)
  io.observe(stage);ro.observe(stage)
  function update(){
   toggle.hidden=quiet
   toggle.title=paused?play:stop;toggle.setAttribute('aria-label',toggle.title)
   toggle.innerHTML=paused?'&#9654;':'<svg width="15" height="15" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="1" width="3" height="10" rx="1"/><rect x="7" y="1" width="3" height="10" rx="1"/></svg>'
   if(!rendered)size();else start()
  }
  toggle.onclick=()=>{paused=!paused;update()}
  canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,spin,pitch};canvas.setPointerCapture(e.pointerId)}
  canvas.onpointermove=e=>{
   if(!drag||quiet)return
   spin=drag.spin+(e.clientX-drag.x)*.014;pitch=drag.pitch+(e.clientY-drag.y)*.012
   if(paused){pan=spin;tilt=pitch;draw()}
  }
  canvas.onpointerup=e=>{if(drag&&Math.abs(e.clientX-drag.x)>48)pick(e.clientX<drag.x?1:-1);drag=null}
  canvas.onpointercancel=()=>{drag=null}
  document.addEventListener('visibilitychange',start);dlg.addEventListener('close',update);motionPref.addEventListener('change',update);update()
  dispose=()=>{cancelAnimationFrame(frame);ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',start);dlg.removeEventListener('close',update);motionPref.removeEventListener('change',update);dispose=()=>{}}
 }
 return {shell,bind,stop:()=>dispose()}
})()
