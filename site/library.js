(function(){
'use strict';
const M=window.MustPlayLibraryModel;
const LEGACY='playtime-list', GUEST='mustplay-library-v1';
const config=window.MUST_PLAY_FIREBASE;
const sdk='https://www.gstatic.com/firebasejs/12.13.0/';
let state=config?'loading':'guest',user=null,useGoogle=false,entries={},stop=null,backend=null,detail='',generation=0;
function read(key,fallback){try{const x=JSON.parse(localStorage.getItem(key));return x??fallback;}catch{return fallback;}}
function guest(){
 const o=read(GUEST,{});
 return o&&typeof o==='object'&&!Array.isArray(o)?o:{};
}
function localSlugs(){const o=read(LEGACY,[]);return Array.isArray(o)?o.filter(s=>typeof s==='string'):[];}
function allowedId(id){return typeof id==='string'&&/^[a-zA-Z0-9_-]{1,204}$/.test(id);}
function emit(){window.dispatchEvent(new Event('mustplay-library-change'));}
function change(){return {state,user:!!user,email:user?.email||'',google:useGoogle,detail,localCount:new Set([...localSlugs(),...Object.keys(guest())]).size};}
function wants(entry){
 if(state==='account')return Boolean(entries[entry.id]?.wanted);
 if(state==='loading')return false;
 return Boolean(guest()[entry.id]?.wanted)||(entry.id.startsWith('c_')&&localSlugs().includes(entry.catalogSlug));
}
function list(){
 if(state==='account')return {...entries};if(state==='loading')return {};
 const local=guest();
 for(const slug of localSlugs()){
  const id='c_'+slug;if(!allowedId(id))continue;
  if(!local[id])local[id]=M.roomRecord({title:slug.replace(/-/g,' '),catalogSlug:slug},true,false);
 }
 return local;
}
function patch(old,row,set) {
 const base=M.roomRecord(row.entry,old?.wanted,old?.owned);
 for(const flag of ['wanted','owned'])if(typeof set[flag]==='boolean')base[flag]=set[flag];
 if(old){
  if(set.owned===true){const merge=(a,b)=>Array.from(new Set([a,b].flatMap(x=>String(x||'').split(' / ')).filter(Boolean))).join(' / ').slice(0,120);base.platform=merge(old.platform,base.platform);base.store=merge(old.store,base.store);}
  else{base.platform=old.platform||base.platform; base.store=old.store||base.store;}
 }
 return base;
}
async function mutate(rows,progress=()=>{}){
 if(state==='loading')throw Error('The library is still connecting.');
 if(rows.some(r=>!allowedId(r.entry.id)||!M.key(r.entry.title)))throw Error('Invalid game.');
 if(state!=='account'){
  const local=list();let slugs=new Set(localSlugs());
  for(const row of rows){
   const e=row.entry,k=e.id,next=patch(local[k],row,row.set);
   if(k.startsWith('c_')&&typeof row.set.wanted==='boolean'){if(row.set.wanted)slugs.add(e.catalogSlug);else slugs.delete(e.catalogSlug);}
   if(next.wanted||next.owned)local[k]=next;else delete local[k];
  }
  localStorage.setItem(GUEST,JSON.stringify(local));localStorage.setItem(LEGACY,JSON.stringify([...slugs]));
  progress(rows.length,rows.length);emit();return;
 }
 if(!navigator.onLine)throw Error('Go online to change your synced library.');
 const session=generation, uid=user.uid, db=backend.db, fs=backend.fs;
 let written=0;
 for(let i=0;i<rows.length;i+=75){
  if(generation!==session)throw Error('The account changed. Import stopped.');
  const chunk=rows.slice(i,i+75);
  try{
   await fs.runTransaction(db,async tx=>{
    const refs=chunk.map(r=>fs.doc(db,'users',uid,'mustplayGames',r.entry.id));
    const snapshots=await Promise.all(refs.map(d=>tx.get(d)));
    if(generation!==session)throw Error('The account changed.');
    chunk.forEach((row,n)=>{
     const before=snapshots[n].exists()?snapshots[n].data():null;
     const after=patch(before,row,row.set);
     if(!after.wanted&&!after.owned){if(before)tx.delete(refs[n]);}
     else tx.set(refs[n],{...after,updatedAt:fs.serverTimestamp()});
    });
   });
  }catch(error){if(written)throw Error('Saved '+written+' entries before the import stopped. Try the same CSV again to finish.');throw error;}
  written+=chunk.length;progress(written,rows.length);
 }
}
async function copyGuest(bySlug=new Map()){
 if(state!=='account')throw Error('Sign in before copying games saved on this device.');
 const local=guest();
 for(const slug of localSlugs()) {
  const id='c_'+slug;
  if(!local[id])local[id]=M.roomRecord({title:bySlug.get(slug)||slug.replace(/-/g,' '),catalogSlug:slug},true,false);
 }
 const rows=Object.entries(local).filter(([id])=>allowedId(id)).map(([id,e])=>({entry:{id,...e},set:{...(e.wanted?{wanted:true}:{}),...(e.owned?{owned:true}:{})}}));
 await mutate(rows);return rows.length;
}
async function google(){if(!backend||!useGoogle)throw Error('Google sign-in is unavailable.');return backend.authApi.signInWithPopup(backend.auth,new backend.authApi.GoogleAuthProvider());}
async function logout(){if(backend)await backend.authApi.signOut(backend.auth);}
window.MustPlayLibrary={change,list,wants,mutate,copyGuest,google,logout};
window.addEventListener('storage',e=>{if(e.key===GUEST||e.key===LEGACY)emit();});
if(!config)return;
(async()=>{
 try{
  const [app,authApi,fs]=await Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-auth.js'),import(sdk+'firebase-firestore.js')]);
  const api=app.initializeApp(config.firebase),auth=authApi.getAuth(api),db=fs.getFirestore(api);
  useGoogle=config.google===true;backend={auth,authApi,fs,db};
  authApi.onAuthStateChanged(auth,u=>{
   generation++;const current=generation;
   if(stop){stop();stop=null;}
   user=u;entries={};detail='';state=u?'account':'guest';emit();
   if(u)stop=fs.onSnapshot(fs.collection(db,'users',u.uid,'mustplayGames'),snap=>{
    if(current!==generation)return;
    const listed={};for(const d of snap.docs)if(allowedId(d.id))listed[d.id]=d.data();
    entries=listed;detail='';emit();
   },()=>{
    if(current!==generation)return;
    detail='Could not read the synced library. Check your connection and sign in again if needed.';emit();
   });
  },()=>{state='error';detail='Could not start Firebase sign-in.';emit();});
 }catch{state='error';detail='Firebase could not load. The public catalog and this device’s lists still work.';emit();}
})();
})();
