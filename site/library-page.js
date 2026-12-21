'use strict';
(()=>{
const M=window.MustPlayLibraryModel,L=window.MustPlayLibrary;
const $=id=>document.getElementById(id);
let view='wanted',preview=null,shown=60,busy=false,catalogPromise;
const canonicalTitles=new Map();
const status=(s)=>{$('library-result').textContent=s;};
const make=(tag,s,cls)=>{const e=document.createElement(tag);if(s)e.textContent=s;if(cls)e.className=cls;return e;};
function account(){
 const x=L.change(),signed=x.state==='account',login=x.state==='guest'&&!!window.MUST_PLAY_FIREBASE;
 $('account-status').textContent=signed?'Signed in as '+x.email+'. Your lists sync across devices.':x.state==='loading'?'Connecting to Firebase…':login?'Continue with Google to sync your library. Your account is created the first time you sign in.':'Local library on this device.';
 $('account-warning').textContent=x.detail;$('account-warning').hidden=!x.detail;
 $('google-account').hidden=!login||!x.google;
 $('account-signout').hidden=!signed;$('local-migrate').hidden=!signed||!x.localCount;
 $('library-import-location').textContent=signed?'Imported games will sync to your private account.':'Without an account, imported games stay in this browser.';
}
function render(){
 account();const x=L.change(),rows=Object.entries(L.list());
 for(const key of ['wanted','owned']){
  $('show-'+key).classList.toggle('selected',view===key);$('show-'+key).setAttribute('aria-pressed',String(view===key));
  $(key+'-count').textContent=String(rows.filter(([,v])=>v[key]).length);
 }
 const host=$('library-list'),selected=rows.filter(([,v])=>v[view]).sort((a,b)=>a[1].title.localeCompare(b[1].title));
 host.replaceChildren();$('library-more').hidden=selected.length<=shown;
 if(!selected.length)host.append(make('p',x.state==='loading'?'Loading your library…':view==='wanted'?'Nothing queued yet. Save a game from Explore or Retro.':'Nothing owned yet. Import a CSV to get started.'));
 for(const [id,g] of selected.slice(0,shown)){
  const div=make('div',null,'library-row'),i=make('div'),b=make('strong',canonicalTitles.get(g.catalogSlug)||g.title);
  i.append(b);i.append(make('p',[g.platform,g.store].filter(Boolean).join(' · '),'library-meta'));
  const remove=make('button','Remove','library-list-button');remove.type='button';remove.setAttribute('aria-label','Remove '+g.title+' from '+(view==='wanted'?'Want to play':'Owned'));
  const flag=view;remove.onclick=async()=>{remove.disabled=true;try{await L.mutate([{entry:{...g,id},set:{[flag]:false}}]);status('Removed '+g.title+'.');}catch(e){status(error(e));remove.disabled=false;}};
  div.append(i,remove);host.append(div);
 }
}
function error(e){
 const messages={'auth/invalid-email':'Enter a valid email address.','auth/invalid-credential':'Incorrect email or password.','auth/weak-password':'Choose a password with at least six characters.','auth/email-already-in-use':'This email may already have an account. Try signing in or resetting the password.','auth/too-many-requests':'Too many attempts. Try again later.','auth/network-request-failed':'Could not reach Firebase. Check your connection.','auth/popup-closed-by-user':'Google sign-in was closed.','auth/popup-blocked':'Allow the Google sign-in pop-up and try again.','permission-denied':'Firebase did not allow the change. Try signing in again.'};
 return messages[e?.code]||(!e?.code&&e?.message)||'The change could not be saved.';
}
$('google-account').onclick=async()=>{const b=$('google-account');b.disabled=true;try{await L.google();status('Signed in.');}catch(e){status(error(e));}finally{b.disabled=false;}};
$('account-signout').onclick=async()=>{try{await L.logout();status('Signed out. Cloud games were not copied to this device.');}catch(e){status(error(e));}};
$('local-migrate').onclick=async()=>{try{await catalogs();const n=await L.copyGuest(canonicalTitles);status('Copied '+n+' local entries into your account. The local copies were kept.');}catch(e){status(error(e));}};
$('show-wanted').onclick=()=>{view='wanted';shown=60;render();};$('show-owned').onclick=()=>{view='owned';shown=60;render();};
$('library-more').onclick=()=>{shown+=60;render();};
function clear(){preview=null;$('library-destination').value='owned';$('library-preview').hidden=true;$('library-csv').value='';}
$('library-cancel').onclick=()=>{if(!busy){clear();status('Import cancelled.');}};
async function hash(value){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');}
function catalogs(){
 if(!catalogPromise)catalogPromise=Promise.all(['games.json','retro-games.json'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error('Could not load catalog data for matching.');return r.json();}))).then(([a,b])=>{a.games.forEach(g=>canonicalTitles.set(g.slug,g.title));render();return M.matcher(a.games,b.games);}).catch(()=>{catalogPromise=null;return ()=>null;});
 return catalogPromise;
}
let requestNumber=0;
$('library-csv').onchange=async e=>{
 const request=++requestNumber,file=e.target.files[0];preview=null;$('library-preview').hidden=true;if(!file)return;
 if(file.size>5*1024*1024){status('Choose a CSV no larger than 5 MB.');return;}
 try{
  const {data,skipped}=M.ownedInput(await file.text()), match=await catalogs();
  const found=new Map();let matched=0;
  for(const row of data){
   const m=match(row),id=m?.id||'o_'+await hash(M.key(row.title)+'|'+M.platformKey(row.platform));
   const entry={id,title:m?.title||row.title,catalogSlug:m?.catalogSlug||'',platform:row.platform||m?.platform||'',store:row.store};
   if(found.has(id)){const prev=found.get(id);if(row.store&&!prev.store.split(' / ').includes(row.store))prev.store=[prev.store,row.store].filter(Boolean).join(' / ').slice(0,120);continue;}
   if(m)matched++;found.set(id,entry);
  }
  if(request!==requestNumber)return;
  if(!found.size)throw Error('No valid games in this file.');
  preview=Array.from(found.values());const ul=$('library-preview-list');ul.replaceChildren();
  preview.slice(0,8).forEach(item=>ul.append(make('li',item.title+' · '+(item.catalogSlug?'matched':'outside catalogue'))));
  $('library-preview-title').textContent=preview.length+' unique games · '+matched+' matched to the catalogue'+(skipped?' · '+skipped+' empty titles skipped':'');
  $('library-preview').hidden=false;status('');
 }catch(e){if(request===requestNumber)status(error(e));}
};
$('library-confirm').onclick=async()=>{
 if(!preview||busy)return;busy=true;$('library-confirm').disabled=$('library-csv').disabled=true;
 const items=preview, destination=$('library-destination').value==='wanted'?'wanted':'owned';
 try{
  await L.mutate(items.map(entry=>({entry,set:{[destination]:true}})),(num,total)=>status('Imported '+num+' / '+total+'…'));
  clear();view=destination;shown=60;render();status('Imported '+items.length+' games into '+(destination==='wanted'?'Want to play.':'Owned.'));
 }catch(e){status(error(e));}finally{busy=false;$('library-confirm').disabled=$('library-csv').disabled=false;}
};
window.addEventListener('mustplay-library-change',render);render();void catalogs();
})();
