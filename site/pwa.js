'use strict';
if ('serviceWorker' in navigator) {
 window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}),{once:true});
}
let installRequest=null;
window.addEventListener('beforeinstallprompt',event=>{
 const button=document.getElementById('install-app');if(!button)return;
 event.preventDefault();installRequest=event;button.hidden=false;
});
const installButton=document.getElementById('install-app');
if(installButton)installButton.addEventListener('click',async()=>{
 if(!installRequest)return;const request=installRequest;installRequest=null;installButton.hidden=true;
 try{await request.prompt();}catch{}
});
