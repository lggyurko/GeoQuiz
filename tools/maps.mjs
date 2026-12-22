import fs from 'fs';
import {createRequire} from 'module';
import {geoPath,geoAzimuthalEqualArea,geoEqualEarth,geoCentroid,geoArea,geoDistance} from 'd3-geo';
import {feature} from 'topojson-client';
const require=createRequire(import.meta.url);
const topo=require('world-atlas/countries-50m.json');
const world=require('world-countries').filter(x=>x.unMember);
const fc=feature(topo,topo.objects.countries);
const byId=new Map(world.map(c=>[c.ccn3,c]));
const cont=x=>x.region==='Americas'?(x.subregion==='South America'?'South America':'North America'):x.region;
const R=6371, deg=180/Math.PI;
const polysOf=f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[];
const mk=coords=>({type:'Feature',geometry:{type:'Polygon',coordinates:coords}});
const drop={ // overseas parts to leave out of the single-country SHAPE (by cca2): centroid test
  FR:c=>!(c[0]>-6&&c[0]<10&&c[1]>41&&c[1]<52), US:c=>!(c[0]>-126&&c[0]<-66&&c[1]>24&&c[1]<50),
  NL:c=>c[0]<-50, NO:c=>c[1]>74||c[1]<0, ES:c=>c[0]<-10, PT:c=>c[0]<-10, CL:c=>c[0]<-80, EC:c=>c[0]<-85, DK:c=>c[0]<-20||c[0]>25 };
// ---------- shapes ----------
const shapes={};
for(const f of fc.features){
  const c=byId.get(f.id); if(!c) continue;
  let polys=polysOf(f).map(p=>{const ft=mk(p);return {p,ft,a:geoArea(ft),c:geoCentroid(ft)}});
  const rule=drop[c.cca2];
  if(rule) polys=polys.filter(q=>!rule(q.c));
  polys.sort((a,b)=>b.a-a.a);
  const main=polys[0];
  polys=polys.filter(q=>q===main||((q.a>=0.03*main.a||geoDistance(q.c,main.c)*R<1500)&&!(q.a<0.005*main.a&&geoDistance(q.c,main.c)*R>400)));
  const g={type:'MultiPolygon',coordinates:polys.map(q=>q.p)};
  const ctr=geoCentroid(g);
  const proj=geoAzimuthalEqualArea().rotate([-ctr[0],-ctr[1]]).fitExtent([[4,4],[96,96]],g);
  const d=geoPath(proj).digits(1)(g);
  shapes[c.cca2.toLowerCase()]=d;
}
// ---------- maps ----------
const W=1000;
const views={
  Africa:{ctr:[18,2],ext:[[-27,-36],[60,38]]}, Asia:{ctr:[88,38],ext:[[25,-12],[150,76]]},
  Europe:{ctr:[15,53],ext:[[-25,34],[45,72]]}, 'North America':{ctr:[-98,38],ext:[[-168,6],[-52,72]]},
  'South America':{ctr:[-60,-20],ext:[[-83,-56],[-33,13]]}, Oceania:{ctr:[152,-18],ext:[[112,-48],[192,17]]},
};
function edgePts(ext){const [[x0,y0],[x1,y1]]=ext,pts=[];const n=40;
  for(let i=0;i<=n;i++){const t=i/n;pts.push([x0+(x1-x0)*t,y0],[x0+(x1-x0)*t,y1],[x0,y0+(y1-y0)*t],[x1,y0+(y1-y0)*t]);}return pts;}
const feats=fc.features.map(f=>({f,c:byId.get(f.id)||null}));
const anchor=new Map();
for(const {f,c} of feats){ if(!c) continue;
  const ps=polysOf(f).map(p=>{const ft=mk(p);return {ft,a:geoArea(ft)}}).sort((a,b)=>b.a-a.a);
  anchor.set(c.cca2,geoCentroid(ps[0].ft)); }
const tinyArea=10000;
function build(name,proj,inScope,sizeFn){
  const maps={}; const {W:w,H:h}=sizeFn(proj);
  proj.clipExtent([[0,0],[w,h]]);
  const path=geoPath(proj).digits(1);
  const paths=[],ctx=[],tiny=[],labels=[],seen=new Set();
  for(const {f,c} of feats){
    const d=path(f); if(c&&inScope(c)){ if(d){paths.push([c.cca2.toLowerCase(),d]);seen.add(c.cca2)} } else if(d) ctx.push(d);
  }
  for(const c of world){
    if(!inScope(c)) continue;
    const fe=feats.find(x=>x.c===c); let p,hasGeom=!!(fe&&paths.find(q=>q[0]===c.cca2.toLowerCase()));
    p=fe?proj(geoCentroid(fe.f)):proj([c.latlng[1],c.latlng[0]]);
    if(!fe) p=proj([c.latlng[1],c.latlng[0]]);
    if(!p||p[0]<0||p[0]>w||p[1]<0||p[1]>h) continue;
    if(c.area<tinyArea||!fe) tiny.push([c.cca2.toLowerCase(),Math.round(p[0]*10)/10,Math.round(p[1]*10)/10,fe?0:1]);
    else if(!hasGeom) console.log('no path in',name,c.name.common);
  }
  for(const c of world){
    if(!inScope(c)) continue;
    const fe=feats.find(x=>x.c===c); const code=c.cca2.toLowerCase();
    let p=fe?proj(anchor.get(c.cca2)):proj([c.latlng[1],c.latlng[0]]);
    if(!p||p[0]<4||p[0]>w-4||p[1]<4||p[1]>h-4){
      if(!fe||!paths.find(q=>q[0]===code)) continue;
      const [[x0,y0],[x1,y1]]=path.bounds(fe.f); if(!isFinite(x0)) continue; p=[(x0+x1)/2,(y0+y1)/2];
    }
    labels.push([code,Math.round(p[0]*10)/10,Math.round(p[1]*10)/10]);
  }
  return {w,h,ctx:ctx.join(''),paths,tiny,labels};
}
const out={};
for(const [k,v] of Object.entries(views)){
  const proj=geoAzimuthalEqualArea().rotate([-v.ctr[0],-v.ctr[1]]).scale(1).translate([0,0]);
  const pts=edgePts(v.ext).map(p=>proj(p)).filter(Boolean);
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  const minx=Math.min(...xs),maxx=Math.max(...xs),miny=Math.min(...ys),maxy=Math.max(...ys);
  const s=(W-20)/(maxx-minx);
  proj.scale(s).translate([10-minx*s,10-miny*s]);
  out[k]=build(k,proj,c=>cont(c)===k,()=>({W,H:Math.ceil((maxy-miny)*s+20)}));
}
{ const proj=geoEqualEarth().fitWidth(W,{type:'Sphere'}); const [[,],[,y1]]=geoPath(proj).bounds({type:'Sphere'});
  out.Global=build('Global',proj,()=>true,()=>({W,H:Math.ceil(y1)+2})); }
const names=Object.keys(shapes).length;
fs.writeFileSync('../maps.js','window.GEO_MAPS='+JSON.stringify({shapes,maps:out})+';');
console.log('shapes',names,'maps.js KB',Math.round(fs.statSync('../maps.js').size/1024));
for(const [k,m] of Object.entries(out)) console.log(k,m.w+'x'+m.h,'paths',m.paths.length,'tiny',m.tiny.length,'KB',Math.round(JSON.stringify(m).length/1024));
