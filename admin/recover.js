'use strict'
// Admin-only recovery. The email link returns a single-use authorization code.
// Only the short-lived PKCE verifier crosses browser tabs. No session is persisted.
;(()=>{
 if(role!=='admin'||$('#trialPayload')||window.top!==window)return
 const key='ee27-owner-pkce-v1',callback='https://khelifamoussa.github.io/Exam-timetable/admin/'
 const back=t('العودة لتسجيل الدخول','Retour à la connexion','Back to sign-in')
 const forgot=t('نسيت كلمة المرور؟','Mot de passe oublié ?','Forgot password?')
 const again=t('طلب رابط جديد','Demander un nouveau lien','Request a new link')
 const same=t('افتح رابط الرسالة في المتصفح نفسه وعلى الجهاز الذي طلبت منه الاستعادة.','Ouvrez le lien dans le même navigateur, sur le même appareil.','Open the email link in the same browser on this device.')
 const expired=t('انتهت صلاحية الرابط أو استُخدم من قبل. اطلب رابطًا جديدًا.','Lien expiré ou déjà utilisé. Demandez un nouveau lien.','This link has expired or was already used. Request a new link.')
 const offline=t('تعذّر الاتصال بخدمة الاستعادة. تحقق من اتصالك وأعد المحاولة.','Connexion impossible. Réessayez.','Cannot reach the recovery service. Please try again.')
 const rate=t('محاولات كثيرة. انتظر قليلًا قبل إعادة المحاولة.','Trop de tentatives. Patientez avant de réessayer.','Too many requests. Wait before retrying.')
 const start=t('استعادة كلمة المرور','Réinitialiser le mot de passe','Reset password')
 const loginURL='./?v=330'+(lang?'&lang='+langs[lang]:'')
 const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
 const isCode=v=>typeof v==='string'&&/^[a-z0-9_-]{16,256}$/i.test(v)
 let access='',factorId='',verified=false,busy=false,version=0
 const forget=()=>{access='';factorId='';verified=false}
 const clear=()=>{try{localStorage.removeItem(key)}catch{}}
 function pending(){
  try{
   const p=JSON.parse(localStorage.getItem(key))
   if(p&&/^[a-zA-Z0-9_-]{64}$/.test(p.verifier)&&p.until>Date.now())return p
   clear()
  }catch{}
 }
 function page(title,body){
  main.innerHTML='<section class="login"><span class="tag">'+t('حساب المالك','Compte propriétaire','Owner account')+'</span><h1>'+title+'</h1>'+body+errorBox+'<div class="row" style="margin-top:14px">'+btn('recoverBack',back,'thin')+'</div></section>'
 }
 function error(msg){
  const el=$('#loginMessage')
  if(el){el.hidden=false;el.textContent=msg}
 }
 async function lock(fn){
  if(busy)return
  busy=true
  const round=version
  try{await fn()}catch(e){
   if(round!==version)return
   if(e.status===429)return error(rate)
   if(e.code==='weak_password'||e.code==='same_password')return error(t('اختر كلمة مرور أقوى ومختلفة عن السابقة.','Choisissez un mot de passe plus fort et différent.','Choose a stronger password different from your last one.'))
   if(e.code==='otp_expired'||e.code==='flow_state_expired'||e.code==='flow_state_not_found'||e.status===401||e.status===403)return restart(expired)
   error(e.status?t('تعذّرت الاستعادة. تحقق من البريد وإعدادات الإرسال ثم حاول مجددًا.','Échec de la demande. Vérifiez la messagerie.','Recovery failed. Check your email and mail settings.'):offline)
  }finally{busy=false}
 }
 async function call(path,body,method='POST',session=''){
  const endpoint=path==='eligible'?'/functions/v1/ee-january-27':'/auth/v1/'+path
  const r=await fetch(service+endpoint,{method,cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',
   headers:{apikey:publishKey,'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session}:{})},
   ...(body?{body:JSON.stringify(body)}:{})})
  const obj=r.status===204?{}:await r.json().catch(()=>({}))
  if(!r.ok||obj.error)throw Object.assign(new Error('Request failed'),{status:r.status,code:obj.error_code})
  return obj
 }
 function restart(message){
  forget()
  page(start,'<p role="alert">'+esc(message)+'</p>'+btn('forgot',again,'primary'))
 }
 actions.recoverBack=()=>{version++;forget();location.replace(loginURL)}
 actions.forgot=()=>{
  if(busy)return
  const value=$('#signin input[type=email]')?.value||''
  forget()
  const field=input('email',t('البريد المسجّل في المنصة','Adresse e-mail enregistrée','Registered email'),value,'type="email" dir="ltr" required autocomplete="email" spellcheck="false" autocapitalize="none"')
  page(start,'<p>'+same+'</p>'+form('recoverMail',t('إرسال رابط الاستعادة','Envoyer le lien','Send reset link'),field)+(pending()?btn('recoverPending',t('لديّ رسالة استعادة','J’ai reçu le message','I have a recovery email'),'light'):''))
 }
 actions.recoverPending=()=>{
  if(!pending())return restart(same)
  const guide=t('إذا كان البريد مسجّلًا، تفقد الوارد والبريد غير المرغوب فيه. استخدم آخر رسالة فقط.','Si cette adresse est enregistrée, consultez votre boîte de réception et vos spams. Utilisez le dernier message.','If this email is registered, check your inbox and spam. Use the most recent message.')
  const help=t('إذا لم تعد تلقائيًا إلى المنصة','Si le retour échoue','If the redirect fails')
  const tip=t('بعد فتح الرسالة، إن انتهيت في صفحة أخرى يظهر في عنوانها ‎?code=‎، أدخل هنا القيمة التي تليها فقط. لا تشاركها مع أحد.','Après ouverture du lien, copiez uniquement la valeur après ?code= de la page finale. Gardez-la privée.','After opening the email link, enter only the value following ?code= in the final address. Keep it private.')
  page(t('تحقّق من بريدك','Consultez vos e-mails','Check your email'),'<p role="status">'+guide+'</p><p>'+same+'</p><details><summary>'+help+'</summary><p>'+tip+'</p>'+form('recoverCode',t('متابعة','Continuer','Continue'),input('code','code','','type="password" autocomplete="off" dir="ltr" maxlength="256" required'))+'</details>'+btn('forgot',again,'light'))
 }
 forms.recoverMail=(f,el)=>lock(async()=>{
  const verifier=b64(crypto.getRandomValues(new Uint8Array(48)))
  const challenge=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))
  const existing=pending()
  const save=p=>localStorage.setItem(key,JSON.stringify(p))
  try{save({verifier,until:Date.now()+3600000})}catch{return error(t('اسمح بالتخزين المحلي لهذا الموقع ثم أعد المحاولة.','Autorisez le stockage local.','Allow browser storage for this site.'))}
  try{
   await call('recover?redirect_to='+encodeURIComponent(callback),{email:f.email.trim(),code_challenge:challenge,code_challenge_method:'s256'})
  }catch(e){
   if(pending()?.verifier===verifier){if(existing)save(existing);else clear()}
   throw e
  }
  el.reset()
  actions.recoverPending()
 })
 async function exchange(code){
  const p=pending()
  if(!p)return restart(same)
  if(!isCode(code))return restart(expired)
  let session
  try{session=await call('token?grant_type=pkce',{auth_code:code,code_verifier:p.verifier})}
  catch(e){if(e.status===400||e.status===422)return restart(expired);throw e}
  if(pending()?.verifier===p.verifier)clear()
  access=session.access_token
  if(!access)return restart(expired)
  const allowed=await call('eligible',{action:'eligible'},'POST',access)
  if(!allowed.result?.ok)return restart(t('الحساب غير مرتبط بإدارة المنصة.','Compte non autorisé.','This account is not an owner.'))
  const u=await call('user',null,'GET',access)
  const fac=u.factors?.find(x=>x.factor_type==='totp'&&x.status==='verified')
  if(!fac)return restart(t('تعذّر التحقق من تطبيق المصادقة المرتبط بالمالك.','Authentificateur introuvable.','Owner authenticator unavailable.'))
  factorId=encodeURIComponent(fac.id)
  page(t('التحقق الثنائي','Double authentification','Two-step verification'),'<p>'+t('أدخل الرمز الحالي من تطبيق المصادقة المرتبط بحساب الإدارة.','Entrez le code de votre application d’authentification.','Enter the current code from your authenticator app.')+'</p>'+form('recoverFactor',t('تحقق','Vérifier','Verify'),input('code',t('رمز من 6 أرقام','Code à 6 chiffres','Six-digit code'),'','required inputmode="numeric" autocomplete="one-time-code" maxlength="12" dir="ltr"')))
 }
 forms.recoverCode=(f,el)=>lock(async()=>{el.reset();await exchange(f.code.trim())})
 forms.recoverFactor=(f,el)=>lock(async()=>{
  const code=f.code.replace(/\s/g,'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15))
  el.reset()
  const invalid=t('استخدم أحدث رمز من 6 أرقام من تطبيق المصادقة.','Utilisez le dernier code à 6 chiffres.','Enter the latest six-digit authenticator code.')
  if(!/^\d{6}$/.test(code))return error(invalid)
  if(!access||!factorId)return restart(expired)
  const base='factors/'+factorId
  const challenge=await call(base+'/challenge',{},'POST',access)
  let result
  try{result=await call(base+'/verify',{challenge_id:challenge.id,code},'POST',access)}
  catch(e){if(e.code==='mfa_verification_failed'||e.status===400||e.status===422)return error(invalid);throw e}
  access=result.access_token
  if(!access)return restart(expired)
  verified=true
  const attrs='required type="password" autocomplete="new-password" dir="ltr" minlength="8"'
  page(t('تعيين كلمة مرور جديدة','Nouveau mot de passe','Choose a new password'),'<p>'+t('استخدم 8 أحرف على الأقل وكلمة مرور لا تستخدمها في أي حساب آخر.','Utilisez au moins 8 caractères et un mot de passe unique.','Use a unique password of at least 8 characters.')+'</p>'+form('recoverChange',t('حفظ كلمة المرور','Enregistrer','Save password'),input('password',t('كلمة المرور الجديدة','Nouveau mot de passe','New password'),'',attrs)+input('repeat',t('تأكيد كلمة المرور','Confirmation','Confirm password'),'',attrs)))
 })
 forms.recoverChange=(f,el)=>lock(async()=>{
  if(!access||!verified)return restart(expired)
  if(f.password!==f.repeat||f.password.length<8)return error(t('تأكد من تطابق الكلمتين ومن طول كلمة المرور.','Vérifiez la longueur et la confirmation.','Check the password length and confirmation.'))
  const u=await call('user',{password:f.password},'PUT',access)
  if(!u.id)return restart(expired)
  el.reset()
  const session=access
  forget()
  page(t('تم تغيير كلمة المرور','Mot de passe modifié','Password updated'),'<p role="status">'+t('سجّل الدخول بكلمة المرور الجديدة ورمز تطبيق المصادقة.','Connectez-vous avec le nouveau mot de passe et le code de votre application.','Sign in with the new password and your authenticator code.')+'</p>')
  await call('logout?scope=local',{},'POST',session).catch(()=>{})
 })
 addEventListener('pagehide',()=>{version++;forget()})
 addEventListener('pageshow',e=>{if(e.persisted&&$('#recoverChange, #recoverFactor'))location.replace(loginURL)})
 const code=param.get('code'),failed=param.has('error')||/^#error=/.test(location.hash)
 if(code||failed){
  history.replaceState(null,'',loginURL)
  param.delete('code')
  if(failed)restart(expired)
  else{
   page(start,'<p role="status">'+t('جارٍ التحقق من الرابط…','Vérification du lien…','Checking the link…')+'</p>'+btn('forgot',again,'light'))
   void lock(()=>exchange(code))
  }
 }else if(param.get('reset')==='1')actions.forgot()
 else pending()
})()
