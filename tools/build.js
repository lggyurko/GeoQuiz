const fs=require('fs'),path=require('path');
const all=require('world-countries');
const out='../';
const sel=all.filter(x=>x.unMember);
const cont=x=>x.region==='Americas'?(x.subregion==='South America'?'South America':'North America'):x.region;
const capFix={ZA:['Pretoria','Bloemfontein','Cape Town']};
const rows=sel.map(x=>({
  c:x.cca2.toLowerCase(),
  n:x.name.common,
  cap:(capFix[x.cca2]||x.capital),
  r:cont(x),
  s:x.subregion
})).sort((a,b)=>a.n.localeCompare(b.n));
fs.mkdirSync(out+'flags',{recursive:true});
let bytes=0,missing=[];
for(const r of rows){
  const f='node_modules/flag-icons/flags/4x3/'+r.c+'.svg';
  if(!fs.existsSync(f)){missing.push(r.c);continue}
  fs.copyFileSync(f,out+'flags/'+r.c+'.svg');bytes+=fs.statSync(f).size;
}
// visually similar flag groups (used for "Hard" distractors)
const byName=Object.fromEntries(rows.map(r=>[r.n,r.c]));
const groups=[['Romania','Chad','Andorra','Moldova'],['Indonesia','Monaco','Poland'],['Ireland','Ivory Coast','Italy','Mexico'],
['Australia','New Zealand','Fiji','Tuvalu'],['Netherlands','Luxembourg','Croatia','Russia'],['Mali','Guinea','Senegal','Ghana','Cameroon'],
['Venezuela','Colombia','Ecuador'],['Slovakia','Slovenia','Russia','Serbia'],['Norway','Iceland','Denmark','Sweden','Finland'],
['Sudan','Yemen','Egypt','Iraq','Syria'],['Bolivia','Lithuania','Ethiopia'],['Algeria','Pakistan','Turkey','Tunisia'],
['Bangladesh','Japan','Palau'],['Austria','Latvia','Lebanon','Peru','Canada'],['Honduras','El Salvador','Nicaragua','Argentina','Uruguay'],
['Thailand','Costa Rica','Paraguay'],['Chile','Texas','Cuba','Czechia'],['Belgium','Germany','Lithuania'],['Niger','India','Ireland'],
['Mauritius','Poland','Monaco'],['Guinea-Bissau','Ghana','Ethiopia','Benin']].map(g=>g.map(n=>byName[n]).filter(Boolean));
const data={countries:rows,similarFlags:groups};
fs.writeFileSync(out+'data.js','window.GEO_DATA='+JSON.stringify(data)+';');
console.log('countries',rows.length,'flagKB',Math.round(bytes/1024),'missing',missing);
console.log(['Africa','Asia','Europe','North America','South America','Oceania'].map(k=>k+':'+rows.filter(r=>r.r===k).length).join(' '));
console.log(rows.filter(r=>r.cap.length!==1).map(r=>r.n+':'+r.cap), rows.filter(r=>r.cap.length===0).map(r=>r.n));
