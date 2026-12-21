const lineIcon=()=>'',unavailableLabel='تعذّر التحميل',pendingLabel='جارٍ التحميل…'
const tab='minutes',A={role:'owner'},me={approved:true,rev:1,mine:[{id:'TEST',m:'Electrical Engineering • Simulation',room:'DEMO',c:['L3'],d:9,a:'10:00',b:'12:00'}]}
const teacher={role:'faculty',name:'مراقب تجريبي',id:'Teacher'}
const students=Array.from({length:15},(_,i)=>({id:'S'+i,reg:'DEMO-'+(100+i),name:'طالب تجريبي '+(i+1)}))
const live={rev:1,value:{approved:true,students,staff:[teacher],exams:[{...me.mine[0],r:[['DEMO','',students.length]]}],plan:{duties:[{exam:'TEST',room:'DEMO',who:'Teacher'}],seats:Object.fromEntries(students.map(s=>[s.id,{TEST:'DEMO'}]))}}}
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const docs=new Map()
const db=async(op,p)=>{
 if(op==='get')return docs.get(p.key)
 if(op==='records')return Object.fromEntries(docs)
 if(op==='set'){if((docs.get(p.key)?.rev||0)!==p.rev)return false;docs.set(p.key,{rev:p.rev+1,value:p.value});return p.rev+1}
}
const timeOfStart=time(me.mine[0])+300000
const localClock=Date.now.bind(Date)
clock=timeOfStart-localClock()
const simulatedNow=()=>localClock()+clock
const api=(action,b={})=>['registers','inspectRoll','minutes','incidentSheet'].includes(action)?office({action,...b},db,'owner'):invigilate({action,...b},live,teacher,db)
jwt=token='SIMULATION'
let officeMode=false
function switchTo(admin){
 officeMode=admin
 $('[data-a=asAdmin]').className=admin?'primary':''
 $('[data-a=asTeacher]').className=admin?'':'primary'
 registers.changeView(admin)
}
actions.asTeacher=()=>switchTo(false)
actions.asAdmin=()=>switchTo(true)
actions.skipHour=()=>{clock+=3600000;switchTo(officeMode)}
actions.resetDemo=()=>location.reload()
actions.tab=()=>modal('متابعة الأمانة','تتوفر متابعة السجل الحقيقي في الواجهة المتصلة للإدارة المخوّلة فقط.')
setInterval(()=>$('#demoTime').textContent=new Date(now()).toLocaleTimeString('en-GB',{timeZone:'Africa/Algiers'}),300)
