// Only included in an offline export. No server, account storage or authentication.
const previewLabel=t('معاينة محلية من آخر PDF · تسجيل الدخول الحقيقي معطّل','Aperçu PDF hors ligne · Connexion désactivée','Offline PDF preview · Live sign-in disabled')
const previewBar=document.createElement('div')
previewBar.id='reviewNote'
previewBar.textContent=previewLabel
$('header').after(previewBar)
const normalIdentify=identify
identify=()=>{
 normalIdentify()
 const f=$('#identify')
 $('p',f).textContent=t('هذه معاينة دون بيانات شخصية. اختر مستوى لتجربة لوحة المواعيد.','Choisissez un niveau sans saisir de données personnelles.','Choose a level to try the dashboard without any personal data.')
 $('.row',f)?.remove()
 for(const el of all('input',f)){el.disabled=true;el.placeholder='—'}
 $('.enter',f).before(document.createRange().createContextualFragment(sel('previewLevel',t('المستوى','Niveau','Level'),levels,'M1')))
 $('.enter',f).textContent=t('معاينة جدول الطالب','Aperçu du planning','Preview student schedule')
 $('select',f).focus()
}
forms.identify=f=>{
 const c=f.previewLevel
 if(!Object.hasOwn(levels,c))return
 me={name:'—',reg:'—',c,track:levels[c],mine:previewExams.filter(e=>e.c.includes(c)),approved:false,rev:1,preview:true}
 selected=0;q='';view='list';filter='';online=true;dlg.close()
 history.replaceState(null,'','#student')
 draw();scrollTo(0,0)
}
actions.login=()=>modal(portalWords.student,previewLabel)
actions.dictate=actions.askmic=()=>note(previewLabel)
const normalStudentShell=studentShell
studentShell=()=>{
 const v=normalStudentShell()
 for(const el of all('.campusBar a,.campusFoot a')){
  if(!el.getAttribute('href').startsWith('#')){el.target='_blank';el.rel='noopener noreferrer';el.textContent+=' ↗';el.title=t('المنصة الرسمية','Site officiel','Official portal')}
 }
 return v
}

