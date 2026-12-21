'use strict';
const RETRO = Object.freeze({gb:'Game Boy',gbc:'Game Boy Color',nes:'NES',snes:'SNES',md:'Mega Drive',sms:'Master System'});
const isTime = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
const isScore = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 100;
const MIN_VOTES = 5;
const playerVotes = row => Number.isInteger(row.igdbVotes) && row.igdbVotes > 0 ? row.igdbVotes : 0;
const playerRating = row => playerVotes(row) && isScore(row.igdbRating) ? row.igdbRating : null;
function retroScore(row,mode='main') {
  const vote=playerRating(row), hours=row[mode];
  if (vote===null || playerVotes(row)<MIN_VOTES || !isTime(hours)) return null;
  // The maximum time penalty is 15%, rather than treating long games as worse by default.
  return Math.round(vote * (1-0.15*(hours/(10+hours))) * 10)/10;
}
const lookup = s => s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
const critic = row => row.criticSource === 'MobyGames' && row.criticScope === 'platform' && isScore(row.critic) ? row.critic : null;
const safeSource = (id,url) => {
  try {
    const u = new URL(url);
    const valid = id === 'hltb' ? u.hostname === 'howlongtobeat.com' && /^\/game\/\d+$/.test(u.pathname) : u.hostname === 'www.mobygames.com' && /^\/game\/\d+\/[a-z\d/-]+\/$/.test(u.pathname);
    return u.protocol === 'https:' && !u.username && !u.password && valid ? u.href : null;
  } catch { return null; }
};
function selectGames(rows,{query='',platform='',mode='main',sort='mustplay',timed=false}={}) {
  const title = (a,b) => a.title.localeCompare(b.title) || a.platform.localeCompare(b.platform);
  return rows.filter(x => Object.hasOwn(RETRO,x.platform) && (!platform || x.platform===platform) && lookup(x.title).includes(lookup(query)) && (!timed || isTime(x[mode]))).sort((a,b)=>{
    if (sort==='mustplay') return (retroScore(b,mode)??-1)-(retroScore(a,mode)??-1) || playerVotes(b)-playerVotes(a) || title(a,b);
    if (sort==='players') return (playerRating(b)??-1)-(playerRating(a)??-1) || playerVotes(b)-playerVotes(a) || title(a,b);
    if (sort==='critic') return (critic(b)??-1)-(critic(a)??-1) || title(a,b);
    if (sort==='short') return ((isTime(a[mode])?a[mode]:Infinity)-(isTime(b[mode])?b[mode]:Infinity)) || title(a,b);
    return title(a,b);
  });
}
if (typeof module !== 'undefined') module.exports = {RETRO,selectGames,safeSource,critic,playerRating,retroScore};
if (typeof document !== 'undefined') {
  const el=id=>document.getElementById('retro-'+id);
  function node(tag,text,cls) { const n=document.createElement(tag); if (text!==null) n.textContent=text; if (cls) n.className=cls; return n; }
  const library=window.MustPlayLibrary, model=window.MustPlayLibraryModel;
  let rows=[],shown=60; const ready=()=>el('grid').dataset.ready==='true';
  for (const [k,v] of Object.entries(RETRO)) {const o=node('option',v);o.value=k;el('console').append(o);}
  function link(parent,id,url,label) { const safe=safeSource(id,url); if (safe) {const a=node('a',label);a.href=safe;a.target='_blank';a.rel='noopener noreferrer';parent.append(a);} }
  function metric(label,value) { const p=node('p',null);p.append(node('strong',value),node('span',label));return p; }
  function cover(row) {
    const wrap=node('div',null,'retro-cover');
    const fallback=node('span',null,'retro-cover-fallback');
    fallback.textContent=RETRO[row.platform];
    fallback.setAttribute('aria-hidden','true');
    wrap.append(fallback);
    if (typeof row.igdbCover==='string' && /^[a-zA-Z0-9_]{1,60}$/.test(row.igdbCover)) {
      const img=node('img',null);
      img.alt='';
      img.loading='lazy';
      img.decoding='async';
      img.referrerPolicy='no-referrer';
      img.addEventListener('error',()=>img.remove(),{once:true});
      img.src='https://images.igdb.com/igdb/image/upload/t_cover_small/'+row.igdbCover+'.jpg';
      wrap.append(img);
    }
    return wrap;
  }
  function render() {
    if (!ready()) return;
    const mode=el('mode').value;
    const selected=selectGames(rows,{query:el('search').value,platform:el('console').value,mode,sort:el('sort').value,timed:el('timed').checked});
    el('results').textContent=selected.length===1?'1 game':selected.length.toLocaleString('en')+' games';
    el('grid').replaceChildren();el('more').hidden=shown>=selected.length;
    if (!selected.length) el('grid').append(node('p','No games match these filters.','retro-empty'));
    for (const row of selected.slice(0,shown)) {
      const item=node('article',null,'retro-entry'), info=node('div',null), scores=node('div',null,'retro-metrics');
      const score=critic(row), hours=row[mode], rating=playerRating(row), mps=retroScore(row,mode);
      info.append(node('p',RETRO[row.platform],'retro-tag'),node('h3',row.title));
      link(info,'hltb',row.hltbUrl,'HowLongToBeat');
      if(library&&model){
        const e=model.retro(row),saved=library.wants(e);
        const b=node('button',saved?'Saved':'Want to play','library-list-button');
        b.type='button';b.setAttribute('aria-pressed',String(saved));
        b.setAttribute('aria-label',(saved?'Remove ':'Save ')+row.title);
        b.onclick=async()=>{b.disabled=true;try{await library.mutate([{entry:e,set:{wanted:!saved}}]);render();}catch(err){b.disabled=false;el('results').textContent=err?.code?'Could not save this game.':err.message;}};
        info.append(b);
      }
      if (score!==null) link(info,'moby',row.criticUrl,'MobyGames');
      scores.append(metric('Must Play',mps===null?'—':mps.toLocaleString('en')));
      const players=metric('IGDB players',rating===null?'—':rating.toLocaleString('en',{maximumFractionDigits:1})+'%');
      if (rating!==null) players.append(node('span',playerVotes(row).toLocaleString('en')+(playerVotes(row)===1?' vote':' votes')));
      scores.append(players, metric(el('mode').selectedOptions[0].textContent,isTime(hours)?hours.toLocaleString('en',{maximumFractionDigits:2})+' h':'—'));
      if (score!==null) scores.append(metric('MobyGames critics',score.toLocaleString('en')+'%'));

      item.append(cover(row),info,scores);el('grid').append(item);
    }
  }
  for(const name of ['search','console','sort','mode','timed']) el(name).addEventListener(name==='search'?'input':'change',()=>{shown=60;render();});
  if(library)window.addEventListener('mustplay-library-change',render);
  el('more').addEventListener('click',()=>{shown+=60;render();});
  fetch('retro-games.json').then(r=>{if(!r.ok)throw Error('catalogue unavailable');return r.json();}).then(data=>{
    rows=data.games;el('grid').dataset.ready='true';
    if (!rows.some(x=>critic(x)!==null)) { el('sort').querySelector('[value=critic]').disabled=true;
      el('source').append(' MobyGames critic scores are not imported yet.'); }
    else el('source').append(' Data by MobyGames.com for attributed critic scores.');
    render();
  }).catch(()=>{el('results').textContent='The retro catalogue could not be loaded. Please try again.';});
}
