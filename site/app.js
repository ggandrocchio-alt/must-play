const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let games=[],filtered=[],page=1,view='all',saved=new Set(),owned=new Set(),libraryStatus={},matchNewOwned=null;try{saved=new Set(JSON.parse(localStorage.getItem('playtime-list')||'[]'))}catch{}const size=24;const fmt=n=>n==null?'Unavailable':new Intl.NumberFormat('en-US',{maximumFractionDigits:1}).format(n);const labels={main:'Main story',extra:'Main + extras',full:'Completionist'};
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('visible');setTimeout(()=>$('#toast').classList.remove('visible'),2300)}
function saveLocal(id){saved.has(id)?saved.delete(id):saved.add(id);try{localStorage.setItem('playtime-list',JSON.stringify([...saved]))}catch{toast('Your browser does not allow local storage.')}$('#savedCount').textContent=saved.size;render();}
const cloudLibrary=typeof window==='undefined'?null:window.MustPlayLibrary;
function syncSaved(){
 if(!cloudLibrary)return;
 const list=cloudLibrary.list();
 libraryStatus=cloudLibrary.change();
 owned=new Set(Object.entries(list).filter(([id,g])=>id.startsWith('c_')&&g.owned&&g.catalogSlug).map(([,g])=>g.catalogSlug));
 saved=new Set(Object.entries(list).filter(([id,data])=>id.startsWith('c_')&&data.wanted).map(([,g])=>g.catalogSlug));
 if(matchNewOwned)for(const [id,g] of Object.entries(list)){
  if(!id.startsWith('o_')||!g.owned||g.catalogSlug)continue;
  const match=matchNewOwned(g);
  if(match?.catalogSlug?.startsWith('mc-snapshot-'))owned.add(match.catalogSlug);
 }
 $('#savedCount').textContent=saved.size;render();
}
async function save(id){
 if(!cloudLibrary){saveLocal(id);return;}
 const g=games.find(x=>x.slug===id);if(!g)return;
 const entry=window.MustPlayLibraryModel.modern(g);
 try{await cloudLibrary.mutate([{entry,set:{wanted:!cloudLibrary.wants(entry)}}]);syncSaved();}
 catch(e){toast(e?.code?'Could not save this game. Try again online.':e.message);}
}
if(cloudLibrary)window.addEventListener('mustplay-library-change',syncSaved);
function show(content){$('#modalContent').innerHTML=content;$('#modal').showModal()}

function mustplayInfo(){show(`<div class="eyebrow dark">QUALITY AND TIME</div><h2>Two Must Play rankings</h2><p><b>Casual Must Play</b> covers racing, fighting, sport and other repeatable matches or runs. <b>Must Play Classic</b> covers campaigns and progression-focused games. Genres give the default; exceptions handle games that play differently.</p><p>The quality score starts with <b>Metacritic</b>. When a game has at least 25 Steam reviews, their positive share adjusts that score. Otherwise the IGDB player average can adjust it from at least 5 votes. The more reviews, the more weight, capped at 25%. We use one player source, not both, and keep each source visible. IGDB critics are shown separately to avoid counting the same critic twice.</p><div class="formula">Casual = adjusted quality<br>Classic = adjusted quality ÷ √(1 + hours ÷ 10)</div><p>Classic follows the selected playtime and needs a verified time. Casual does not change with the playtime mode. Duration filters are still optional and independent of both rankings.</p><p><a href="https://huggingface.co/datasets/FronkonGames/steam-games-dataset/blob/f6c0d97f6f088ffd8e01c223c7d87b2bae08a3d9/games.csv" target="_blank" rel="noopener">Steam snapshot via FronkonGames</a> · <a href="https://www.igdb.com/" target="_blank" rel="noopener">Ratings via IGDB</a>. Source scores and counts are included in Export CSV.</p>`)}
function ratingDetail(g){
 const data=g.ratings||{}, steam=steamRating(data),p=ratingTuple(data.igdbPlayers),q=ratingTuple(data.igdbCritics);
 if(!steam&&!p&&!q)return '';
 return '<div class="detail-times">'+[
  steam?['Steam positive',fmt(steam[0])+'%',fmt(steam[1])+' reviews']:null,
  p?['IGDB players',fmt(p[0])+' / 100',fmt(p[1])+' votes']:null,
  q?['IGDB critics',fmt(q[0])+' / 100',fmt(q[1])+' reviews']:null
 ].filter(Boolean).map(([label,score,count])=>'<div><b>'+score+'</b>'+label+'<small class="duration-source">'+count+'</small></div>').join('')+'</div>';
}

function mustplayBadge(g,mode){
 const p=gameProfile(g),value=modernRankScore(g,mode);
 const context=p==='casual'?'Repeatable sessions · no playtime penalty':labels[mode]+' · campaign length';
 return '<div class="mustplay-row" title="'+context+'"><span>'+profileLabels[p]+' <small>/ 100</small></span><strong>'+(value==null?'—':fmt(value))+'</strong></div>';
}

function sources(){show(`<div class="eyebrow dark">BEHIND THE NUMBERS</div><h2>Sources and methodology</h2><p><b>Catalog:</b> ${games.length.toLocaleString('en-US')} entries rated <b>60–100</b>. The 80+ portion is the December 6 <a href="https://www.metacritic.com/browse/game/all/all/all-time/metascore/" target="_blank" rel="noopener">Metacritic snapshot</a>. The December 11 expansion covers available 70–79 ratings from the <a href="https://huggingface.co/datasets/FronkonGames/steam-games-dataset" target="_blank" rel="noopener">Fronkon Games Steam Games Dataset</a> (MIT; <a href="steam-data-license.txt" target="_blank" rel="noopener">license notice</a>) and <a href="https://www.wikidata.org/wiki/Wikidata:Licensing" target="_blank" rel="noopener">Wikidata</a> (CC0). The second batch adds cited Metascores from <a href="https://en.wikipedia.org/wiki/Template:Video_game_reviews" target="_blank" rel="noopener">Wikipedia game review tables</a> and Wikidata, with each record linked to its source. The 60–69 expansion adds scores reported in the Steam dataset plus cited console scores. An additional all-platform supplement uses the <a href="metacritic-snapshot-summary.json" target="_blank" rel="noopener">October 2025 community snapshot of Metascores</a> by <a href="https://github.com/StadynR/metacritic-reviews-dataset" target="_blank" rel="noopener">StadynR</a> (<a href="metacritic-snapshot-license.txt" target="_blank" rel="noopener">license notice</a>). Titles are deduplicated and the highest captured platform score is shown for new entries. The snapshots are not a complete or current Metacritic ranking. The <a href="metacritic-periodic-summary.json" target="_blank" rel="noopener">weekly import</a> adds up to 200 missing Steam PC titles with a reported Metascore, without replacing existing entries.</p><p><b>Scores and rank:</b> New scores are the Metascores reported in their cited sources. They can apply to a specific platform, not every edition. The ranks shown here refer only to this deduplicated catalog.</p><p><b>DLC and expansions:</b> The filter hides entries identified as add-on content. It does not remove base games, remasters, or complete editions simply because they include DLC. Unclassified entries remain visible.</p><p><b>Playtimes:</b> Values come from <a href="https://howlongtobeat.com" target="_blank" rel="noopener">HowLongToBeat</a> pages and search, the <a href="https://github.com/johagan94/hltb-dataset-plugin/tree/main/dataset" target="_blank" rel="noopener">HLTB Dataset</a> snapshot, and the <a href="https://github.com/datavizlouis/gnv-starter-kit" target="_blank" rel="noopener">GamesNightViz</a> dataset. These sources were consulted on December 6, 2026. Each playtime lists its source and capture date when available. There is no live connection to HowLongToBeat.</p><p><b>Matching:</b> Entries are matched by title, year, and alternate names listed by HLTB. Details indicate when HLTB combines editions. Playtimes from the original are not automatically assigned to a remake or DLC. If a match or submission is missing, the time stays unavailable, not zero.</p><p><b>Cover art:</b> Cover art stored with the site from Metacritic, Steam, HowLongToBeat, and <a href="https://github.com/libretro-thumbnails/libretro-thumbnails" target="_blank" rel="noopener">Libretro Thumbnails</a>. Two entries use their official Metacritic trailer still instead. Two covers still load directly from Metacritic. New Steam entries may load a cover from Steam. Entries without an available image show a fallback. If an image cannot be loaded, the title and a fallback label are shown.</p><p><b>Three estimates:</b> Main story, main story with extras, and full completion. Times are shown in hours, rounded to one decimal. Community averages are not targets.</p><p><b>Mustplay index:</b> the campaign index uses adjusted quality ÷ √(1 + hours ÷ 10); the repeatable-session index uses adjusted quality without a time penalty. Each game belongs to only one index. The quality starts with Metascore, with a limited adjustment for Steam or IGDB player ratings. It rewards high scores and shorter games with a gradual playtime penalty. It follows the selected playtime mode and is unavailable when no time is known. It is calculated by must.play, not supplied by either source.</p><p><b>My list</b> is saved on this device as a guest. Sign in from Library to sync your game lists. This site is independent and is not affiliated with Metacritic or HowLongToBeat.</p>`)}

const matchLabel={
  'titolo e anno':'title and year','titolo':'title','titolo univoco':'unique title',
  'alias HLTB':'HLTB alias','versioni raggruppate da HLTB':'editions grouped by HLTB',
  'nome alternativo':'alternate title','nome regionale HLTB':'HLTB regional title','slug':'Metacritic URL',
};
function editionNote(note){
  if(!note)return '';
  const grouping=note.match(/^HowLongToBeat raggruppa .*? “(.+)”\.$/);
  if(grouping)return `HowLongToBeat groups this edition under “${grouping[1]}”.`;
  const years=note.match(/^La scheda HLTB è datata (\d{4}); Metacritic elenca questa uscita nel (\d{4})\./);
  if(years)return `HowLongToBeat lists ${years[1]}; Metacritic lists this release in ${years[2]}. Check the edition at the source.`;
  return 'Check the edition at the source.';
}

function observedDate(value){if(!value)return 'capture date unavailable';const d=new Date(value);return Number.isNaN(d.getTime())?'capture date unavailable':d.toLocaleDateString('en-US',{day:'numeric',month:'short',year:'numeric'})}
function durationSource(g,key){const source=g.timeSources?.[key];if(!source)return g[key]==null?'Data unavailable':'HowLongToBeat snapshot';return `${source.name} · ${observedDate(source.observedAt)}`}
function missingTimeText(g){return g.timeAvailability==='multiplayer'?'HowLongToBeat has multiplayer or co-op data, but no verified playtime for this mode.':g.timeAvailability==='no-submissions'?'HowLongToBeat has no completion time submissions for this mode yet.':'No verified playtime is available for this mode.'}

function detail(id){const g=games.find(x=>x.slug===id);if(!g)return;const mode=$('#mode').value;show(`<div class="eyebrow dark">#${g.rank} IN THE RANKINGS · METASCORE ${g.score}</div><h2>${esc(g.title)}</h2><p>${g.year??'Year unavailable'} · ${esc(g.platforms.join(', ')||'Platform unavailable')}<br>${esc(g.genres.join(' · '))}</p>${g.scoreSourceUrl?'<p class="edition-note">Score via <a href="'+esc(g.scoreSourceUrl)+'" target="_blank" rel="noopener">'+esc(g.scoreSource)+'</a>'+(g.scorePlatform?' · '+esc(g.scorePlatform):'')+'</p>':''}<div class="detail-times">${Object.keys(labels).map(k=>`<div><b>${g[k]==null?'Unavailable':fmt(g[k])+' h'}</b>${labels[k]}<small class="duration-source">${esc(durationSource(g,k))}</small></div>`).join('')}</div>${g.timeEditionNote?`<p class="edition-note">${esc(editionNote(g.timeEditionNote))}</p>`:''}${mustplayBadge(g,mode)}${ratingDetail(g)}<p class="mustplay-context">${gameProfile(g)==='casual'?'Repeatable sessions · no playtime penalty':labels[mode]+' · campaign length'+(g[mode]==null?' · Playtime unavailable':'')}</p><p>${g.match?`Automatically matched by ${esc(matchLabel[g.match]||'catalog metadata')}. Check the edition at the source.`:'No reliable match in the playtime data.'} ${g.samples?`Main story: ${esc(g.samples)} submissions.`:''}</p><p>${g[mode]==null?esc(missingTimeText(g)):esc(durationSource(g,mode))}. Not updated live.</p><div class="detail-links">${g.mcUrl===null?'<a target="_blank" rel="noopener" href="'+esc(g.scoreSourceUrl)+'">View score source</a>':'<a target="_blank" rel="noopener" href="'+esc(g.mcUrl||('https://www.metacritic.com/game/'+encodeURIComponent(g.slug)+'/'))+'">View on Metacritic</a>'}${g.storeUrl?'<a target="_blank" rel="noopener" href="'+esc(g.storeUrl)+'">View on Steam</a>':''}${g.hltb?`<a target="_blank" rel="noopener" href="${esc(g.hltb)}">View on HowLongToBeat</a>`:`<a target="_blank" rel="noopener" href="https://howlongtobeat.com/?q=${encodeURIComponent(g.title)}">Search HowLongToBeat</a>`}</div><p><button class="primary" id="detailSave">${saved.has(id)?'Remove from my list':'Save to my list'}</button></p>`);$('#detailSave').onclick=async()=>{await save(id);$('#detailSave').textContent=saved.has(id)?'Remove from my list':'Save to my list'}}
// More precision for typical sessions; larger steps for very long games.
const durationSteps=[...Array.from({length:49},(_,i)=>i/2),...Array.from({length:26},(_,i)=>25+i),...Array.from({length:20},(_,i)=>55+i*5),...Array.from({length:13},(_,i)=>175+i*25),600,750,1000,1500,2000,3000,4000,5000,7500,10000,15000,20000];
const noMax=durationSteps.length;
const minHandle=$('#hoursMin'),maxHandle=$('#hoursMax'),durationTrack=$('#durationTrack');
minHandle.max=maxHandle.max=String(noMax);
let minStep=0,maxStep=noMax,minHours=0,maxHours=null,rangeFrame=0;
const minEntry=$('#hoursMinEntry'),maxEntry=$('#hoursMaxEntry'),rangeError=$('#rangeError');
function durationMatches(time){
 if(minHours===0&&maxHours===null)return true;
 return Number.isFinite(time)&&time>=minHours&&(maxHours===null||time<=maxHours);
}
function closestDurationStep(value){
 return value===null?noMax:durationSteps.reduce((best,h,i)=>Math.abs(h-value)<Math.abs(durationSteps[best]-value)?i:best,0);
}
function setRangeError(message,fields=[]){
 rangeError.hidden=!message;rangeError.textContent=message;
 for(const field of [minEntry,maxEntry])field.setAttribute('aria-invalid',String(fields.includes(field)));
}
function paintRange(syncFields=true){
 minStep=closestDurationStep(minHours);maxStep=closestDurationStep(maxHours);
 minHandle.value=String(minStep);maxHandle.value=String(maxStep);
 minHandle.setAttribute('aria-valuetext',minHours+' hours');
 maxHandle.setAttribute('aria-valuetext',maxHours===null?'No limit':maxHours+' hours');
 if(syncFields){minEntry.value=String(minHours);maxEntry.value=maxHours===null?'':String(maxHours);setRangeError('');}
 durationTrack.style.setProperty('--min-pos',(minStep/noMax*100)+'%');
 durationTrack.style.setProperty('--max-pos',(maxStep/noMax*100)+'%');
 durationTrack.classList.toggle('handles-close',maxStep-minStep<=3);
}
function refreshRange(){
 page=1;
 if(!rangeFrame)rangeFrame=requestAnimationFrame(()=>{rangeFrame=0;render();});
}
function setDuration(which,pos){
 if(which===minHandle)minHours=Math.min(durationSteps[Math.min(noMax-1,pos)],maxHours??Infinity);
 else maxHours=pos===noMax?null:Math.max(durationSteps[pos],minHours);
 paintRange();refreshRange();
}
function parseHourEntry(value,empty){
 const t=value.trim();
 if(!t)return empty;
 if(!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(t))return NaN;
 const n=Number(t.replace(',','.'));
 return n<=durationSteps[noMax-1]?n:NaN;
}
function applyHourEntries(){
 const low=parseHourEntry(minEntry.value,0),high=parseHourEntry(maxEntry.value,null);
 const invalid=[...(Number.isNaN(low)?[minEntry]:[]),...(Number.isNaN(high)?[maxEntry]:[])];
 if(invalid.length){setRangeError('Enter hours between 0 and 20,000.',invalid);return;}
 if(high!==null&&low>high){setRangeError('Minimum hours cannot exceed maximum hours.',[minEntry,maxEntry]);return;}
 setRangeError('');minHours=low;maxHours=high;paintRange(false);refreshRange();
}
for(const handle of [minHandle,maxHandle])handle.addEventListener('input',()=>setDuration(handle,Number(handle.value)));
for(const field of [minEntry,maxEntry]){
 field.addEventListener('input',applyHourEntries);
 field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();field.blur();}});
}
durationTrack.addEventListener('pointerdown',e=>{
 if(e.target===minHandle||e.target===maxHandle||e.button!==0)return;
 const rail=durationTrack.querySelector('.dual-range-rail').getBoundingClientRect();
 const pos=Math.max(0,Math.min(noMax,Math.round((e.clientX-rail.left)/rail.width*noMax)));
 const handle=pos<=minStep?minHandle:pos>=maxStep?maxHandle:pos-minStep<=maxStep-pos?minHandle:maxHandle;
 handle.focus({preventScroll:true});setDuration(handle,pos);
});
paintRange();
function render(){const onlyOwned=$('#onlyOwned')?.checked===true;const hint=$('#ownedHint');if(hint)hint.hidden=!onlyOwned;const q=$('#search').value.toLocaleLowerCase('en').trim(),platform=$('#platform').value,genre=$('#genre').value,mode=$('#mode').value,band=$('#scoreBand').value,ranking=$('#rankingProfile').value;filtered=games.filter(g=>(!ranking||gameProfile(g)===ranking)&&(view!=='saved'||saved.has(g.slug))&&(!onlyOwned||owned.has(g.slug))&&(!q||g.title.toLocaleLowerCase('en').includes(q))&&(!platform||g.platforms.includes(platform))&&(!genre||g.genres.includes(genre))&&(!band||(band==='sixties'?g.score>=60&&g.score<70:band==='lower'?g.score>=70&&g.score<80:g.score>=80))&&durationMatches(g[mode])&&(!$('#onlyTimes').checked||g[mode]!=null)&&(!$('#excludeAddOns').checked||!isAddOn(g)));const sort=$('#sort').value;filtered.sort((a,b)=>sort==='mustplay'?(modernRankScore(b,mode)??-1)-(modernRankScore(a,mode)??-1)||a.rank-b.rank:sort==='title'?a.title.localeCompare(b.title):sort==='year'?b.year-a.year||a.rank-b.rank:sort==='short'?(a[mode]??Infinity)-(b[mode]??Infinity)||a.rank-b.rank:sort==='long'?(b[mode]??-Infinity)-(a[mode]??-Infinity)||a.rank-b.rank:a.rank-b.rank);const pages=Math.max(1,Math.ceil(filtered.length/size));page=Math.min(page,pages);$('#results').innerHTML=`<b>${filtered.length.toLocaleString('en-US')}</b> ${filtered.length===1?'game':'games'} ${view==='saved'?'saved':'found'} <span>· ${filtered.length?((page-1)*size+1):0}–${Math.min(page*size,filtered.length)}</span>`;$('#catalogTitle').textContent=ranking?profileLabels[ranking]:view==='saved'?'My list':'Explore the rankings';$('#grid').innerHTML=filtered.slice((page-1)*size,page*size).map(g=>`<article class="card"><div class="card-art ${g.image==='fallback.svg'?'cover-unavailable':''}" data-detail="${esc(g.slug)}" aria-label="Details for ${esc(g.title)}"><span class="art-fallback" aria-hidden="true">${esc(g.title)}</span><img src="${esc(g.image)}" alt="" loading="lazy" onerror="this.hidden=true;this.parentElement.classList.add('cover-unavailable')"><span class="cover-note" aria-hidden="true">Cover unavailable</span><span class="rank">#${g.rank}</span><button class="bookmark ${saved.has(g.slug)?'saved':''}" data-save="${esc(g.slug)}" aria-label="${saved.has(g.slug)?'Remove':'Save'} ${esc(g.title)}" aria-pressed="${saved.has(g.slug)}">${saved.has(g.slug)?'✓':'+'}</button><span class="platform-label">${esc(g.platforms.join(' / '))}</span></div><div class="card-body"><div class="title-row"><h3 class="game-title" data-detail="${esc(g.slug)}" tabindex="0" role="button">${esc(g.title.replace(/\s*\(\d{4}\)$/,''))}</h3><span class="score" title="Metascore"><small>MC</small>${g.score}</span></div><p class="meta">${g.year??'Year unavailable'} &nbsp;·&nbsp; ${esc(g.genres[0]||'Video game')}</p><div class="time-row"><span>${labels[mode]}</span>${g[mode]!=null?`<span class="time" title="${esc(durationSource(g,mode))}">${fmt(g[mode])}<small>h</small></span>`:`<span class="missing" title="${esc(missingTimeText(g))}">Unavailable</span>`}</div>${mustplayBadge(g,mode)}</div></article>`).join('')||`<div class="empty"><b>${onlyOwned&&libraryStatus.state==='loading'?'Syncing your library…':onlyOwned&&!owned.size?'No owned games in this catalog yet.':view==='saved'&&!saved.size?'Your next adventure starts here.':'No games match these filters.'}</b>${onlyOwned&&!owned.size?(libraryStatus.state==='loading'?'':libraryStatus.user?'Check or import games in <a href="library.html">Library</a>.':'Sign in or import games in <a href="library.html">Library</a>.'):view==='saved'&&!saved.size?'Use the + button on a cover to save a game.':'Try a different search or clear the filters.'}<p><button class="outline" id="reset">${view==='saved'&&!saved.size?'Explore games':'Reset filters'}</button></p></div>`;if($('#reset'))$('#reset').onclick=reset;const nums=[...new Set([1,page-1,page,page+1,pages].filter(x=>x>=1&&x<=pages))];$('#pagination').innerHTML=`<button data-page="${page-1}" ${page===1?'disabled':''}>Previous</button>`+nums.map((n,i)=>(i&&n>nums[i-1]+1?'<span>…</span>':'')+`<button data-page="${n}" class="${n===page?'active':''}" ${n===page?'aria-current="page"':''}>${n}</button>`).join('')+`<button data-page="${page+1}" ${page===pages?'disabled':''}>Next</button>`;}
function reset(){for(const id of ['search','platform','genre','scoreBand','rankingProfile'])$('#'+id).value='';if($('#onlyOwned'))$('#onlyOwned').checked=false;$('#onlyTimes').checked=false;$('#excludeAddOns').checked=false;minHours=0;maxHours=null;paintRange();page=1;view='all';$('#sort').value='rank';document.querySelectorAll('.nav[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===view));render()}
$('#grid').onclick=e=>{const b=e.target.closest('[data-save]');if(b){e.stopPropagation();save(b.dataset.save);return}const d=e.target.closest('[data-detail]');if(d)detail(d.dataset.detail)};$('#grid').onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-detail]')){e.preventDefault();detail(e.target.dataset.detail)}};$('#pagination').onclick=e=>{const b=e.target.closest('[data-page]');if(b&&!b.disabled){page=+b.dataset.page;render();$('.catalog').scrollIntoView({behavior:'smooth'})}};for(const id of ['search','platform','genre','mode','onlyTimes','excludeAddOns','scoreBand','onlyOwned'])$('#'+id)?.addEventListener(id==='search'?'input':'change',()=>{page=1;render()});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;page=1;document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x===b));render();$('.catalog').scrollIntoView({behavior:'smooth'})});$('#short').onclick=()=>{reset();maxHours=10;paintRange();$('#mode').value='main';$('#sort').value='short';render();$('.catalog').scrollIntoView({behavior:'smooth'})};$('#mustplayInfo').onclick=mustplayInfo;for(const id of ['about','sources','footerSources'])if($('#'+id))$('#'+id).onclick=sources;$('.close').onclick=()=>$('#modal').close();$('#modal').onclick=e=>{if(e.target===$('#modal')){const r=$('#modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#modal').close()}};
const rankControl=$('#rankingProfile'),sortControl=$('#sort');
rankControl.addEventListener('change',()=>{sortControl.value=rankControl.value?'mustplay':'rank';page=1;render();});
sortControl.addEventListener('change',()=>{if(sortControl.value==='mustplay'&&!rankControl.value)rankControl.value='classic';page=1;render();});
const rankFromLink=new URLSearchParams(location.search).get('ranking');
if(Object.hasOwn(profileLabels,rankFromLink)){rankControl.value=rankFromLink;sortControl.value='mustplay';}
$('#export').onclick=()=>{
  const cols=['rank','title','year','score','platforms','main','extra','full','hltb'];
  const header='Rank,Title,Year,Metascore,Platforms,Main story (hours),Main + extras (hours),Completionist (hours),HLTB URL,'+ratingHeaders.join(',')+',Must Play ranking,Casual Must Play (/100),Classic main (/100),Classic extra (/100),Classic completionist (/100)';
  const rows=filtered.map(g=>[...cols.map(k=>g[k]),...ratingColumns(g),profileLabels[gameProfile(g)],gameProfile(g)==='casual'?modernRankScore(g,'main'):'',...['main','extra','full'].map(k=>gameProfile(g)==='classic'?modernRankScore(g,k):'')].map(csvCell).join(','));
  const csv='\uFEFF'+[header,...rows].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  a.download='must.play-games.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast(`${filtered.length} ${filtered.length===1?'game':'games'} exported`)
};

(async()=>{try{const r=await fetch('games.json?v=rankings-1');if(!r.ok)throw Error(r.status);const data=await r.json();games=data.games.slice().sort((a,b)=>b.score-a.score||a.rank-b.rank).map((g,i)=>({...g,rank:i+1}));matchNewOwned=window.MustPlayLibraryModel?.matcher(games,[])||null;$('#totalStat').textContent=games.length.toLocaleString('en-US');$('#matchStat').textContent=games.filter(g=>g.main!=null).length.toLocaleString('en-US');if(cloudLibrary)syncSaved();else $('#savedCount').textContent=saved.size;for(const [id,key] of [['platform','platforms'],['genre','genres']]){[...new Set(games.flatMap(g=>g[key]))].sort().forEach(x=>{const o=document.createElement('option');o.value=o.textContent=x;$('#'+id).append(o)})}render()}catch(e){$('#error').hidden=false;$('#error').textContent='Could not load the catalog. Reload the page to try again.';$('#results').textContent='Catalog unavailable'}})();
