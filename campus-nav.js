'use strict'
// Shared navigation. Keep the existing portal paths and language parameter.
paths.book='M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14'
paths.home='M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9'
const portalWords={
 guide:t('إرشادات الطالب','Guide','Student guide'),rooms:t('توزيع القاعات','Salles','Rooms'),home:t('الرئيسية','Accueil','Home'),schedule:t('برنامج الاختبارات','Calendrier','Exam schedule'),
 student:t('الاستعلام الشخصي','Recherche personnelle','Personal lookup'),faculty:t('فضاء الأستاذ','Enseignant','Faculty'),
 secretariat:t('الأمانة','Secrétariat','Secretariat'),admin:t('الإدارة','Administration','Administration'),
 department:t('قسم الهندسة الكهربائية','Département de génie électrique','Department of Electrical Engineering'),
 school:t('كلية العلوم التطبيقية','Faculté des sciences appliquées','Faculty of Applied Sciences'),
 uni:t('جامعة قاصدي مرباح ورقلة','Université Kasdi Merbah Ouargla','Kasdi Merbah University Ouargla'),
 login:t('تسجيل الدخول','Connexion','Sign in'),out:t('خروج','Déconnexion','Sign out')
}
const waitingRooms=()=>t('سيتم نشر توزيع الطلبة على القاعات لاحقًا.','Les affectations aux salles seront publiées ultérieurement.','Student room assignments will be published later.')
const publishedLabel=t('منشور','Publié','Published')
const updatingLabel=t('قيد التحديث','En révision','Updating')
const pendingLabel=t('جارٍ التحقق…','Vérification…','Checking…')
const unavailableLabel=t('تعذّر الاتصال. تحقّق من الشبكة وأعد المحاولة.','Connexion impossible. Réessayez.','Connection failed. Check your network and try again.')
const campusLocation=k=>role==='student'&&['home','schedule','student'].includes(k)?'#'+k:base+(['faculty','admin','secretariat'].includes(k)?k+'/':'')+(lang?'?lang='+langs[lang]:'')+(['schedule','student','home'].includes(k)?'#'+k:'')
function campusHeader(signed){
 const n=portalWords,root=role==='student',current=root?location.hash.slice(1)||'home':role
 const keys=root?['home','schedule','rooms','guide']:role==='admin'?['admin','faculty','secretariat']:[role]
 const icons={home:'home',schedule:'calendar',rooms:'pin',guide:'book',faculty:'profile',secretariat:'book',admin:'settings'}
 const nav=keys.map(k=>`<a href="${['rooms','guide'].includes(k)?'#'+k:campusLocation(k)}" ${k==='rooms'?'data-a="seats"':k==='guide'?'data-a="studyGuide"':''} ${k===current?'aria-current="page"':''}>${lineIcon(icons[k])}${n[k]}</a>`).join('')
 $('header').innerHTML=`<div class="campusBar">
 <a class="campusBrand" href="${campusLocation(root?'home':role)}">${root?'<svg viewBox="0 0 70 65" aria-hidden="true"><path fill="#009e9b" d="M10 12 36 2l27 10-27 10zM21 19v8q15 7 30 0v-8l-15 6zM58 14h3v13h-3z"/><path d="M18 27C-10 49 7 68 39 57M54 30C85 10 60 61 22 61" fill="none" stroke="#684592" stroke-width="3"/><path fill="#ed9d26" d="M33 33h12L34 43h7L23 59l7-13h-6z"/></svg>':eMark}<span><strong>${n.uni}</strong><small>${n.school}</small><small>${n.department}</small></span></a>
 <nav id="campusLinks" aria-label="${t('التنقل','Menu','Navigation')}">${nav}</nav>
 <div class="barActions"><label class="locale">${lineIcon('globe',17)}<select id="language" aria-label="Language / اللغة">${options({ar:'عربي',en:'EN',fr:'FR'},langs[lang])}</select></label>
 ${signed?btn('logout',lineIcon('exit',18)+n.out,'light'):''}
 <button type="button" class="miniMenu" data-a="menu" aria-controls="campusLinks" aria-expanded="false" aria-label="${t('القائمة','Menu','Menu')}"><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6H21M3 12H21M3 18H21"/></svg></button></div></div>`
 $('#language').onchange=e=>{
  const u=new URL(location.href);u.searchParams.set('lang',e.target.value);location.assign(u)
 }
 $('footer').innerHTML=`<div class="campusFoot"><span>${n.uni} · <bdi>2026 / 2027</bdi></span><nav>${role!=='admin'?'':`<a href="${campusLocation('faculty')}">${n.faculty}</a><a href="${campusLocation('secretariat')}">${n.secretariat}</a><a href="${campusLocation('admin')}">${n.admin}</a><a href="${base}archive/2025-2026/">${t('الأرشيف','Archives','Archive')} <bdi>2025 / 26</bdi></a>`}${btn('prefs',lineIcon('settings',16)+t('العرض','Affichage','Display'),'thin')}</nav></div>`
}
shell=campusHeader
actions.menu=()=>{
 const b=$('.miniMenu'),open=$('#campusLinks').classList.toggle('expanded')
 b.setAttribute('aria-expanded',String(open))
 if(open)$('#campusLinks a').focus()
}
function closeCampusMenu(){
 $('#campusLinks')?.classList.remove('expanded')
 $('.miniMenu')?.setAttribute('aria-expanded','false')
}
document.addEventListener('click',e=>{
 const el=e.target.closest('a[data-a]')
 if(el&&!e.ctrlKey&&!e.metaKey)e.preventDefault()
 if(!e.target.closest('.miniMenu'))closeCampusMenu()
},true)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('#campusLinks.expanded')){closeCampusMenu();$('.miniMenu').focus()}
})
$('.skip').textContent=t('انتقل إلى المحتوى','Contenu','Skip to content')
$('.skip').onclick=e=>{e.preventDefault();main.focus()}
if(role!=='student'&&!$('#trialPayload'))shell(false)
if(role==='admin'&&!$('#trialPayload')){
 const summary=document.createElement('div')
 summary.id='publication';summary.setAttribute('role','status');summary.textContent=pendingLabel
 $('header').after(summary)
 api('public').then(data=>{
  summary.textContent=portalWords.schedule+' · '+(data.status==='published'?publishedLabel:updatingLabel)+'  —  '+(data.approved?t('نُشر توزيع القاعات.','Salles publiées.','Rooms published.'):waitingRooms())
 }).catch(()=>summary.textContent=unavailableLabel)
}

