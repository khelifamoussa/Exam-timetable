import base64,json,re
from pathlib import Path
root=Path('.')
def read(n):return (root/n).read_text()
def data(n,mime='image/webp'):
 return 'data:'+mime+';base64,'+base64.b64encode((root/n).read_bytes()).decode()
def style(m):
 css=read(m[1])
 for name in ['orbit.webp','atrium-800.webp','atrium-1600.webp']:
  css=css.replace('./'+name,data(name))
 return '<style>'+css+'</style>'
def script(m):
 name=m[1];s=read(name)
 if name=='portal.js':
  s=s[:s.index('const service=')]+s[s.index('const esc='):]
  s=s[:s.index('async function api(')]+"""const previewExams="""+Path('/tmp/offline-tests.json').read_text().replace('<',r'\u003c')+"""
async function api(action){
 if(!['public','catalog'].includes(action))throw Error(previewLabel)
 synchronized=Date.now()
 return {review:true,rev:1,status:'updating',source:'pdf',approved:false,exams:action==='catalog'?previewExams:[]}
}
"""+s[s.index('function download'):]
  s=s.replace("base=role==='student'?'./':'../'","base='https://khelifamoussa.github.io/Exam-timetable/'")
  s="""const memory=new Map()
const sandboxStore={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}
"""+s
 if name=='agenda.js':
  demo=Path('tests/review-mode.js').read_text().replace('من آخر PDF','للمقترح المعدّل').replace('Aperçu PDF','Proposition PDF').replace('Offline PDF preview','Proposed dates · offline').replace("const normalStudentShell=studentShell", "const normalStudentShell=studentShell")
  s=s.replace("if(!inLab){\ntoken=",demo+"\nif(!inLab){\ntoken=")
  s=s.replace("function stamp(){","function stamp(){if(gated)return 'PDF · 2027';")
 if name=='programme.js':
  s=re.sub('src="revision-1600.webp" srcset="[^"]+"','src="'+data('revision-1600.webp')+'"',s)
  s=s.replace('href="EE-Exams-January-2027.pdf" download','href="'+data('EE-Exams-January-2027.pdf','application/pdf')+'" download="EE-January-2027-Proposal.pdf"')
  s=s.replace("if(!scheduled()||source?.length", "if(meta?.review){link.hidden=false;return}\n  if(!scheduled()||source?.length")
 if name=='orbit.js':s=s.replace('revision-820.webp',data('revision-820.webp'))
 if name=='depth.js':
  for item in ['field','motor']:
   s=s.replace(f"large:'{item}-1100.webp',small:'{item}-600.webp 600w, {item}-1100.webp 1100w'","large:'"+data(item+'-1100.webp')+"',small:''")
 s=s.replace('sessionStorage','sandboxStore').replace('localStorage','sandboxStore')
 return '<script>'+s.replace('</script',r'<\/script')+'</script>'
policy="""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">"""
html=read('index.html')
html=re.sub(r'<link rel="preconnect".*?>','',html)
html=html.replace('<meta charset="utf-8">','<meta charset="utf-8">'+policy)
html=html.replace('./electra.svg',data('electra.svg','image/svg+xml'))
html=re.sub(r'<link rel="stylesheet" href="\./([-\w]+.css)[^"]*">',style,html)
html=html.replace('</head>','<style>#reviewNote{text-align:center;color:#7c420f;background:#fff3d8;padding:4px 10px;font-size:.84rem;font-weight:600}#identify input:disabled{opacity:.72}</style></head>')
html=re.sub(r'<script defer src="\./([-\w]+.js)[^"]*"></script>',script,html)
assert 'supabase.co' not in html and 'sb_publishable_' not in html and 'const previewLabel=' in html
assert '<script defer' not in html and 'field-1100.webp' not in html
Path('/tmp/EE-Student-Review.html').write_text(html)
if not Path('tests/simulator.js').exists():quit()
core=read('portal.js').split('async function api(')[0]
core=re.sub(r'const service=.*','',core)
core=core.replace('const check=', 'const checkbox=').replace('role=document.body.dataset.role','role="faculty"')
engine=Path('tests/clock-fixture.txt').read_text().split('\n',1)[1].replace('export async','async')
view=read('register.js').replace("const office=role==='admin',L=", "let office=false;const L=").replace('return {mount}',"return {mount,changeView:v=>{office=v;mount()}}")
css=''.join(read(f+'.css') for f in ['campus','type','register'])
html="""<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">"""+policy+"""<meta name="viewport" content="width=device-width,initial-scale=1"><title>مختبر الحضور · محاكاة فقط</title><style>"""+css+"""
body{font-family:'Segoe UI',Tahoma,Arial,sans-serif}main{max-width:1190px;margin:0 auto;width:94%}.demo{padding:20px 0}.demo h1{font-size:1.5rem;margin:6px 0}.demo p{margin:7px 0 15px}.demo .row{gap:10px}#demoTime{font-size:1.3rem;color:#036867}.demo button{min-height:44px}dialog{width:min(94vw,510px)}.row svg{vertical-align:middle}.demo small{color:#89370a;font-weight:bold}
@media print{.regStripe:before{content:'محاكاة فقط · بيانات افتراضية';position:absolute;top:1mm;right:13mm;color:#b34122;font-weight:bold}.regSheet{position:relative}}
</style></head><body><main><div class="demo"><small>محاكاة فقط · لا تدخل معلومات حقيقية · تُمسح البيانات عند إعادة تحميل الملف</small>
<h1>جامعة قاصدي مرباح ورقلة · تجربة محضر الحضور</h1>
<p>اختر الحضور الإلكتروني ثم ابدأ الاختبار. تحقّق من البطاقة وسجّل الحضور أو ملاحظة. انتقل إلى الإدارة لمراجعة المحضر. يمكنك تقديم الساعة التجريبية للطباعة.</p>
<div class="row"><button data-a="asTeacher" class="primary">المراقب</button><button data-a="asAdmin">الإدارة</button><button data-a="skipHour">تقديم ساعة</button><button data-a="resetDemo">إعادة التجربة</button><bdi id="demoTime"></bdi></div></div>
<section id="registers"></section></main><dialog></dialog><aside role="status" hidden></aside><script>"""+core+'\n'+Path('tests/simulator.js').read_text()+'\n' +engine.replace('Date.now()', 'simulatedNow()')+'\n'+view+"""</script></body></html>"""
assert 'supabase.co' not in html and 'sb_publishable_' not in html
Path('/tmp/EE-Attendance-Lab.html').write_text(html)
