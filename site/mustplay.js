'use strict';
function validRating(value){return Number.isFinite(value)&&value>=0&&value<=100;}
function ratingTuple(tuple,min=1){return Array.isArray(tuple)&&validRating(tuple[0])&&Number.isInteger(tuple[1])&&tuple[1]>=min?tuple:null;}
function steamRating(ratings,min=1){
 const s=ratings?.steam;
 if(!Array.isArray(s)||!Number.isInteger(s[1])||!Number.isInteger(s[2])||s[1]<0||s[2]<0||s[1]+s[2]<min)return null;
 return [100*s[1]/(s[1]+s[2]),s[1]+s[2]];
}
function ratingQuality(primary,ratings={},legacy=null){
 const critics=ratingTuple(ratings.igdbCritics,3), community=steamRating(ratings,25)||ratingTuple(ratings.igdbPlayers,5)||ratingTuple(legacy,5);
 const base=validRating(primary)?primary:(critics?.[0]??null);
 if(base===null)return community?.[0]??null;
 if(!community)return base;
 const weight=.25*community[1]/(community[1]+25);
 return base+(community[0]-base)*weight;
}
function mustplay(score,hours){
 if(!validRating(score)||!Number.isFinite(hours)||hours<=0)return null;
 return Math.round((score/Math.sqrt(1+hours/10))*10)/10;
}
function modernMustPlay(row,mode){return mustplay(ratingQuality(row.score,row.ratings),row[mode]);}
const ratingHeaders=['Steam positive (%)','Steam reviews','IGDB player rating (/100)','IGDB player votes','IGDB critic rating (/100)','IGDB critic count'];
function ratingColumns(row,legacy=null){
 const ratings=row.ratings||{}, steam=steamRating(ratings), p=ratingTuple(ratings.igdbPlayers)||ratingTuple(legacy), q=ratingTuple(ratings.igdbCritics);
 const rounded=value=>value==null?'':Math.round(value*100)/100;
 return [rounded(steam?.[0]),steam?.[1]??'',p?.[0]??'',p?.[1]??'',q?.[0]??'',q?.[1]??''];
}
function csvCell(value){
 let s=String(Array.isArray(value)?value.join(' / '):value??'');
 if(/^[\t\r\n]|^\s*[=+@-]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}

const profileWord=s=>String(s??'').normalize('NFKD').replace(/\p{Diacritic}|[™®]/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const classicTitles=/^(?:need for speed (?:the run|underground(?: 2)?|most wanted|carbon|undercover|payback|heat|unbound)|burnout paradise|the crew(?: 2)?|the crew motorfest|road trip adventure|diddy kong racing|gran turismo(?! sport)|football manager|championship manager|fifa manager|portal(?: 2)?|hades(?: ii| 2)?|sid meier s civilization|civilization|age of empires|xcom|into the breach|slay the spire|crypt of the necrodancer|super punch out|punch out|tony hawk s (?:underground|pro skater|american wasteland|project 8|proving ground))\b/;
const casualTitles=/^(?:street fighter|super street fighter|ultra street fighter|tekken|mortal kombat|super smash bros|fifa|ea sports fc|efootball|pro evolution soccer|winning eleven|nba 2k|nba jam|nhl \d+|madden nfl|rocket league|mario kart|forza motorsport|forza horizon|gran turismo sport|tetris|puyo puyo|counter strike|dota 2|league of legends|wii sports|outrun|out run|super hang on|hang on|top gear|ridge racer|daytona usa|f zero|sega rally|virtua fighter|king of fighters|the king of fighters)\b/;
const campaignGenres=/^(?:rpg|role playing(?: rpg)?|action rpg|jrpg|western rpg|role playing game|mmorpg|adventure|action adventure|linear action adventure|open world action|first person adventure|third person adventure|visual novel|strategy|4x strategy|real time strategy(?: rts)?|turn based strategy(?: tbs)?|turn based tactics|real time tactics|command rts|tactical rpg|strategy rpg|tactical|roguelike|metroidvania|platform|(?:2d |3d )?platformer|point and click|simulation management|management|soccer management)$/;
const roundBasedGenres=/^(?:(?:auto |arcade |future )?racing(?: sim(?:ulator)?)?|driving racing|fighting|2d fighting|3d fighting|sports?(?: sim(?:ulator)?)?|future sport|team sports|individual sports|combat sport|football(?: sim)?|soccer(?: sim)?|basketball(?: sim)?|baseball(?: sim)?|hockey(?: sim)?|golf(?: sim)?|tennis|boxing|wrestling|bowling|billiards|cricket|rugby|skating|skiing|surfing|pinball|party|trivia(?: quiz)?|stacking puzzle|matching puzzle|moba|board(?: game)?|card board game|dance|dancing|rhythm|music|arcade)$/;
const profileCache=new WeakMap();
function gameProfile(row){
 const cached=profileCache.get(row);if(cached)return cached;
 const title=profileWord(row.title);
 if(classicTitles.test(title)){profileCache.set(row,'classic');return 'classic';}
 if(casualTitles.test(title)){profileCache.set(row,'casual');return 'casual';}
 const genres=(Array.isArray(row.genres)?row.genres:[]).map(profileWord);
 const result=!genres.some(g=>campaignGenres.test(g))&&genres.some(g=>roundBasedGenres.test(g))?'casual':'classic';
 profileCache.set(row,result);return result;
}
const profileLabels=Object.freeze({classic:'Must Play Classic',casual:'Casual Must Play'});
function modernRankScore(row,mode){
 const quality=ratingQuality(row.score,row.ratings);
 return gameProfile(row)==='casual'?(quality===null?null:Math.round(quality*10)/10):mustplay(quality,row[mode]);
}

if(typeof module!=='undefined')module.exports={profileLabels,gameProfile,modernRankScore,validRating,ratingTuple,steamRating,ratingQuality,mustplay,modernMustPlay,ratingHeaders,ratingColumns,csvCell};
