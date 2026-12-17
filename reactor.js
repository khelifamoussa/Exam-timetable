// A reusable WebGL stage. Units are relative to a 640 × 440 optical frame.
'use strict'
// Touch devices start with the composited 3D calendar. Engage WebGL on first interaction.
let engaged=!matchMedia('(pointer:coarse)').matches
const reactor=(()=>{
 let canvas,gl,stage,raf,observer,visible=true,theta=0,pitch=0,yaw=0,tx=0,ty=0,last=0
 const tau=2*Math.PI,cos=Math.cos,sin=Math.sin
 const vs=`attribute vec3 p,n;attribute float id;
 uniform float t,ratio;uniform vec2 aim;
 varying vec3 N,V;varying float k;
 void main(){
  k=id;float phi=(id>6.5?t*.5:0.);
  vec3 pos=p;vec3 norm=n;
  if(id>6.5&&id<8.5){
   float a=t*.66+(id-7.)*3.14159;
   vec3 base=vec3(cos(a)*252.,sin(a)*49.,sin(a)*125.);
   pos+=base;
  }
  if(id>8.5){
    float a=t*.22+id*8.317;
    pos+=vec3(cos(a)*(195.+35.*sin(id*2.)),sin(t*.5+id*2.)*132.,sin(a)*180.);
  }
  float a=aim.x, b=.278+aim.y;
  mat3 rx=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));
  mat3 ry=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));
  vec3 r=rx*ry*pos;
  N=rx*ry*norm;
  float depth=1.-r.z/1490.;
  V=normalize(vec3(0.,0.,1490.)-r);
  gl_Position=vec4(r.x/320.,r.y/220.-.012,-r.z/700.,depth);
 }`
 const fs=`precision mediump float;
 varying vec3 N,V; varying float k; uniform vec3 hue;
 void main(){
  vec3 d=normalize(N);vec3 view=normalize(V);
  vec3 light=normalize(vec3(-.42,.8,.65));
  vec3 b=normalize(vec3(.75,.5,-.3));
  float spec=pow(max(0.,dot(normalize(view+light),d)),68.);
  float diff=max(0.,dot(d,light));
  float rim=pow(1.-abs(dot(d,view)),2.6);
  vec3 ref=reflect(-view,d);
  float band=smoothstep(.15,.35,abs(sin(ref.y*7.+ref.x*2.5)));
  vec3 c=vec3(.27,.43,.85);
  if(k<1.5)c=mix(vec3(.27,.48,.9),vec3(.94,1.,1.),.35*band+.48*diff+.16*rim);
  else if(k<2.5)c=hue*.82+.23*diff+.25*band;
  else if(k<3.5)c=vec3(.05,.83,1.)+.5*diff;
  else if(k<4.5)c=vec3(.85,.98,1.);
  else if(k<5.5)c=mix(vec3(.53,.3,.99),vec3(.34,.88,1.),clamp(ref.x+.5,0.,1.));
  else if(k<6.5)c=vec3(.2,.28,.67)+.42*diff;
  else {
   vec3 color=k<7.5?vec3(.01,.65,1.):hue;
   c=mix(color*.58,vec3(.76,1.,1.),pow(diff,2.))+.29*rim+.18*max(0.,dot(d,b));
  }
  c+=spec*.98+rim*.24+.32*pow(max(dot(normalize(vec3(.6,.3,.7)),d),0.),22.);
  gl_FragColor=vec4(c,1.);
 }`
 function setup(){
  const small=innerWidth<720||(navigator.hardwareConcurrency||6)<5
  const slow=small||navigator.connection?.saveData
  if(navigator.connection?.saveData)return false
  canvas=document.createElement('canvas');canvas.className='field';canvas.setAttribute('aria-hidden','true')
  gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'})
  if(!gl)return false
  const g=gl,pr=g.createProgram()
  for(const [kind,code] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
   const s=g.createShader(kind);g.shaderSource(s,code);g.compileShader(s)
   if(!g.getShaderParameter(s,g.COMPILE_STATUS))return false
   g.attachShader(pr,s)
  }
  g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))return false
  g.useProgram(pr);g.enable(g.DEPTH_TEST)
  const vertices=[],indices=[]
  function mesh(u,v,fn,id){
   let j=vertices.length/7
   for(let x=0;x<=u;x++)for(let y=0;y<=v;y++){
    vertices.push(...fn(x/u,y/v),id)
    if(x<u&&y<v)indices.push(j,j+1,j+v+2,j,j+v+2,j+v+1)
    j++
   }
  }
  function ring(r,y,t,id,len=tau,angle=0,tilt=0,scale=1,steps=small?68:108){
   mesh(steps,small?4:6,(u,v)=>{
    const a=u*len+angle,l=v*tau,R=r+t*cos(l)
    const x=R*cos(a),h=t*sin(l),z=R*sin(a)*scale
    return [x*cos(tilt)-h*sin(tilt),y+h*cos(tilt)+x*sin(tilt),z,cos(l)*cos(a),sin(l),cos(l)*sin(a)]
   },id)
  }
  function drum(r,y,h,id){
   mesh(small?72:108,1,(u,v)=>[r*cos(u*tau),y+h*v,r*sin(u*tau),cos(u*tau),0,sin(u*tau)],id)
   mesh(small?72:108,1,(u,v)=>[r*v*cos(u*tau),y+h,r*v*sin(u*tau),0,1,0],1)
  }
  drum(169,-148,16,2);drum(179,-136,10,1);drum(157,-126,6,2)
  for(const [r,y,h,c] of [[168,-147,3,1],[174,-138,2,4],[178,-134,4,1],[180,-131,1.7,3],[177,-126,2,4],[156,-122,3,2],[153,-118,2,3],[133,-119,3,4],[118,-119,2,5],[111,-118,1.4,4],[207,-142,1.1,4],[220,-142,.9,5]])ring(r,y,h,c)
  for(let j=0;j<70;j++)ring(164,-125,1.3,j%5?4:6,.049,j*tau/70,0,1,3)
  for(let j=0;j<10;j++)ring(202,-140,1.7,j%2?3:5,.22,j*tau/10,0,1,10)
  for(let j=0;j<4;j++)ring(253-j*4,15,.95,j%2?4:5,tau,0,.24-j*.014,.68)
  ring(227,5,1.4,4,tau,0,-.34,.72)
  function ball(id,r,x=0,y=0,z=0){
   mesh(r>5?18:6,r>5?12:4,(u,v)=>{
    const a=tau*u,b=(v-.5)*Math.PI,n=[cos(a)*cos(b),sin(b),sin(a)*cos(b)]
    return [x+r*n[0],y+r*n[1],z+r*n[2],...n]
   },id)
  }
  ball(7,16);ball(8,11)
  for(let i=9;i<35;i++)ball(i,i%5===0?4:1.9)
  if(vertices.length/7>65535)return false
  const vb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,vb);g.bufferData(g.ARRAY_BUFFER,new Float32Array(vertices),g.STATIC_DRAW)
  const ib=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),g.STATIC_DRAW)
  for(const [k,size,o] of [['p',3,0],['n',3,12],['id',1,24]]){
   const a=g.getAttribLocation(pr,k);g.vertexAttribPointer(a,size,g.FLOAT,false,28,o);g.enableVertexAttribArray(a)
  }
  const u=k=>g.getUniformLocation(pr,k),ut=u('t'),ua=u('aim')
  g.uniform3fv(u('hue'),({admin:[.54,.23,.91],secretariat:[.06,.64,.58],faculty:[.08,.38,.94]})[role]||[.37,.21,.99])
  canvas.width=slow?640:1152;canvas.height=slow?440:792;g.viewport(0,0,canvas.width,canvas.height)
  let lag=0,interval=slow?32:16
  function render(ms){
   if(!stage?.isConnected||!visible||document.hidden||document.body.classList.contains('still'))return
   raf=requestAnimationFrame(render)
   if(ms-last<interval-1)return
   if(ms-last>70&&ms-last<950)lag++;else lag=Math.max(0,lag-1)
   if(lag===4)interval=62
   if(lag>=8)interval=150
   theta+=Math.min(.045,(ms-last)*.001);last=ms
   yaw+=(tx-yaw)*.085;pitch+=(ty-pitch)*.085
   g.uniform2f(ua,yaw+sin(theta*.4)*.045,pitch+sin(theta*.42)*.02);g.uniform1f(ut,theta)
   g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
   g.drawElements(g.TRIANGLES,indices.length,g.UNSIGNED_SHORT,0)
  }
  function restart(){cancelAnimationFrame(raf);last=0;render(performance.now())}
  document.addEventListener('visibilitychange',restart)
  canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(raf);canvas.remove();stage?.classList.remove('gpu')})
  observer=new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;restart()})
  return true
 }
 return function mount(el){
  observer?.disconnect();cancelAnimationFrame(raf)
  if(!engaged||!el||document.body.classList.contains('still'))return
  stage=el
  try{
   if(!canvas&&!setup())return
   if(!observer||gl.isContextLost())return
   stage.prepend(canvas);stage.classList.add('gpu');observer.observe(el)
   stage.onpointermove=e=>{
    const r=el.getBoundingClientRect();tx=((e.clientX-r.left)/r.width-.5)*.35;ty=((e.clientY-r.top)/r.height-.5)*.19
    el.style.setProperty('--yaw',tx*68+'deg');el.style.setProperty('--pitch',-ty*60+'deg')
   }
   stage.onpointerleave=()=>{tx=ty=0;el.style.setProperty('--yaw','0deg');el.style.setProperty('--pitch','0deg')}
  }catch{el.classList.remove('gpu')}
 }
})()
function engageScene(){
 engaged=true
 for(const event of ['pointerdown','keydown'])document.removeEventListener(event,engageScene,true)
 const start=()=>reactor(document.querySelector('.optics'))
 if('requestIdleCallback' in window)requestIdleCallback(start,{timeout:380})
 else requestAnimationFrame(start)
}
if(engaged)engageScene()
else for(const event of ['pointerdown','keydown'])document.addEventListener(event,engageScene,{capture:true,passive:true})
