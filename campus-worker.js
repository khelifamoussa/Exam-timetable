// Only cache public assets. No API calls, forms, HTML, maps, reports or student data.
const version='electra-public-209'
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('electra-public-')&&k!==version).map(k=>caches.delete(k))))))
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url)
 if(r.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return
 if(!/^(?:lumen-(?:640|820|1600)\.webp|type\.css|electra(?:-192|-512)\.png|return\.svg)$/.test(u.pathname.slice(new URL(self.registration.scope).pathname.length)))return
 event.respondWith((async()=>{
  const c=await caches.open(version)
  const hit=await c.match(r)
  if(hit)return hit
  const res=await fetch(r)
  if(res.ok&&res.type==='basic')await c.put(r,res.clone())
  return res
 })())
})
self.onnotificationclick=e=>{e.notification.close();e.waitUntil(clients.openWindow(new URL('./#student',self.registration.scope).href))}
