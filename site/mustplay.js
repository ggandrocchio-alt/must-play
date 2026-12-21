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
if(typeof module!=='undefined')module.exports={validRating,ratingTuple,steamRating,ratingQuality,mustplay,modernMustPlay,ratingHeaders,ratingColumns,csvCell};
