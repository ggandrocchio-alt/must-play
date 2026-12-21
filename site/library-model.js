(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.MustPlayLibraryModel=api;})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const key=s=>String(s??'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const text=(s,n)=>String(s??'').replace(/[\x00-\x1f\x7f]+/g,' ').trim().slice(0,n);
const modern = g=>({id:'c_'+g.slug,title:text(g.title,300),catalogSlug:g.slug,platform:'',store:''});
const consoleNames={gb:'Game Boy',gbc:'Game Boy Color',nes:'NES',snes:'SNES',md:'Mega Drive',sms:'Master System'};
const retro=g=>({id:'r_'+g.id+'_'+g.platform,title:text(g.title,300),catalogSlug:'retro:'+g.id+':'+g.platform,platform:consoleNames[g.platform]||'',store:''});
const platformKey=s=>{const k=key(s);return ({windows:'pc','microsoft windows':'pc',genesis:'mega drive','sega genesis':'mega drive','sega mega drive':'mega drive','sega master system':'master system','nintendo switch':'switch','nintendo entertainment system':'nes','super nintendo entertainment system':'snes','super famicom':'snes','gameboy':'game boy','gameboy color':'game boy color',ps4:'playstation 4',ps5:'playstation 5'})[k]||k;};
function delimiter(line){
 let quoted=false;const counts={',':0,';':0,'\t':0};
 for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"')i++;else quoted=!quoted;}else if(!quoted){if(c==='\n'||c==='\r')break;if(c in counts)counts[c]++;}}
 return Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
}
function csvRows(input,limit=3002) {
 const s=String(input).replace(/^\uFEFF/,'');const sep=delimiter(s);const rows=[];let row=[],cell='',quote=false,closed=false;
 function field(){row.push(cell);cell='';closed=false;}
 function finish(){field();if(row.some(x=>x.trim()))rows.push(row);row=[];if(rows.length>limit)throw Error('CSV exceeds 3,000 game rows. Split it into smaller files.');}
 for(let i=0;i<s.length;i++){
  const ch=s[i];
  if(quote){if(ch==='"'){if(s[i+1]==='"'){cell+='"';i++;}else{quote=false;closed=true;}}else cell+=ch;continue;}
  if(ch===sep){field();continue;}
  if(ch==='\r'||ch==='\n'){if(ch==='\r'&&s[i+1]==='\n')i++;finish();continue;}
  if(closed){if(ch===' ')continue;throw Error('Invalid character after a quoted CSV field.');}
  if(ch==='"'){if(cell.trim())throw Error('Invalid CSV quotation.');cell='';quote=true;}else cell+=ch;
 }
 if(quote)throw Error('A quoted CSV field is not closed.');
 if(row.length||cell||closed)finish();
 return rows;
}
function ownedInput(input){
 const rows=csvRows(input);if(rows.length<2)throw Error('The CSV must have a header and at least one game.');
 const aliases={title:['title','name','game','game title','game name','titolo','nome','gioco','titolo gioco','nome gioco','product name'],platform:['platform','platforms','piattaforma','piattaforme','console','system'],store:['store','launcher','provider','source','negozio','sorgente','fonte']};
 const header=rows[0].map(key),col=Object.fromEntries(Object.entries(aliases).map(([k,a])=>[k,header.findIndex(h=>a.includes(h))]));
 if(col.title<0)throw Error('The CSV needs a Title, Name, Game or Titolo column.');
 if(rows.length-1>3000)throw Error('CSV exceeds 3,000 game rows. Split it into smaller files.');
 const data=[];let skipped=0;for(const row of rows.slice(1)){
  const title=text(row[col.title],300);if(!key(title)){skipped++;continue;}
  data.push({title,platform:text(row[col.platform],120),store:text(row[col.store],120)});
 }
 return {data,skipped};
}
function matcher(modernRows,retroRows){
 const all=new Map();
 function append(entry,platforms){const k=key(entry.title.replace(/\s*\(\d{4}\)$/,''));if(!all.has(k))all.set(k,[]);all.get(k).push({entry,platforms:platforms.map(platformKey)});}
 modernRows.forEach(g=>append(modern(g),g.platforms||[]));retroRows.forEach(g=>{const e=retro(g);append(e,[e.platform]);});
 return row=>{let choices=all.get(key(row.title.replace(/\s*\(\d{4}\)$/,'')))||[];
  if(row.platform)choices=choices.filter(x=>row.platform.split(/\s+\/\s+|;/).some(p=>x.platforms.includes(platformKey(p))));
  return choices.length===1?choices[0].entry:null;};
}
function roomRecord(entry,wanted,owned){return {title:text(entry.title,300),catalogSlug:text(entry.catalogSlug,200),platform:text(entry.platform,120),store:text(entry.store,120),wanted:Boolean(wanted),owned:Boolean(owned)};}
return {key,text,modern,retro,ownedInput,matcher,roomRecord,platformKey};
});
