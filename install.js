'use strict'
if('serviceWorker' in navigator&&!window.trial27){
 addEventListener('load',()=>navigator.serviceWorker.register('./campus-worker.js',{scope:'./'}).catch(()=>{}))
}
