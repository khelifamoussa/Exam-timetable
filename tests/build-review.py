"""Generate a read-only, self-contained copy of the actual portal for design review."""
import base64,json,re,sys
from pathlib import Path
root=Path(__file__).resolve().parent.parent
def read(name):return (root/name).read_text()
def data(name,mime='image/webp'):
    return 'data:'+mime+';base64,'+base64.b64encode((root/name).read_bytes()).decode()
def style(m):
    css=read(m[1]).replace('./orbit.webp',data('orbit.webp'))
    for size in (800,1600):
        asset=f'atrium-{size}.webp'
        css=css.replace('./'+asset,data(asset))
    return '<style>'+css+'</style>'
def safe_schedule(path):
    exams=json.loads(Path(path).read_text())
    return [{key:e[key] for key in ('c','id','d','a','b','m','ar')} for e in exams]
def script(m):
    name=m[1]
    s=read(name)
    official='https://khelifamoussa.github.io/Exam-timetable/'
    if name=='portal.js':
        s=s[:s.index('const service=')]+s[s.index('const esc='):]
        s=s[:s.index('async function api(')]+"""const previewExams="""+json.dumps(safe_schedule(sys.argv[1]),ensure_ascii=False).replace('<',r'\u003c')+"""
async function api(action){
 if(!['public','catalog'].includes(action))throw Error(previewLabel)
 synchronized=Date.now()
 return {rev:1,status:'updating',source:'pdf',approved:false,exams:action==='catalog'?previewExams:[]}
}
"""+s[s.index('function download'):]
        s=s.replace("base=role==='student'?'./':'../'","base='"+official+"'")
        s="""const memory=new Map()
const sandboxStore={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}
"""+s
    if name=='agenda.js':
        s=s.replace("if(!inLab){\ntoken=",read('tests/review-mode.js')+"\nif(!inLab){\ntoken=")
        s=s.replace("function stamp(){","function stamp(){if(gated)return 'PDF · 2027';")
    if name=='orbit.js':
        s=s.replace("me.preview&&me.approved?btn('login'","false?btn('login'")
    if name=='programme.js':
        s=re.sub('src="motor-1100.webp" srcset="[^"]+"','src="'+data('motor-1100.webp')+'"',s)
    if name=='depth.js':
        s=s.replace("large:'field-1100.webp',small:'field-600.webp 600w, field-1100.webp 1100w'","large:'"+data('field-1100.webp')+"',small:''").replace("if(img.srcset!==next.small)","if(img.src!==next.large)")
    s=s.replace('sessionStorage','sandboxStore').replace('localStorage','sandboxStore')
    return '<script>'+s.replace('</script',r'<\/script')+'</script>'
html=read('index.html')
html=re.sub(r'<link rel="preconnect".*?>','',html)
html=html.replace('<meta charset="utf-8">',"""<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">""")
html=html.replace('./electra.svg',data('electra.svg','image/svg+xml'))
html=re.sub(r'<link rel="stylesheet" href="\./([-\w]+.css)[^"]*">',style,html)
html=html.replace('</head>','<style>#reviewNote{text-align:center;color:#405481;background:#eef7ff;padding:5px 12px;font-size:.84rem;font-weight:600}#identify input:disabled{opacity:.72}</style></head>')
html=re.sub(r'<script defer src="\./([-\w]+.js)[^"]*"></script>',script,html)
assert 'supabase.co' not in html and 'sb_publishable_' not in html and 'const previewLabel=' in html
assert '<script defer' not in html and 'field-1100.webp' not in html
Path(sys.argv[2]).write_text(html)

