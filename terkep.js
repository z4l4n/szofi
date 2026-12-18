'use strict';
// A csomópontok a kapott térkép síkjában. A koordinátákat csak egyszer méretezzük.
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
// Kelet-nyugati irányban a hosszú, üres szakaszok közepe kimarad, észak-déliben minden egyformán rövidül, így a Klapka utca arányai valódiak.
const cut=(v,from,to,by)=>v<=from?v:v>=to?v-by:from+(v-from)*(to-from-by)/(to-from);
const wx=x=>cut(cut(x,3050,3420,350),2220,2590,350),wy=y=>y<240?y:240+(y-240)*.806;
const point=(x,y)=>[Math.round(wx(x*5.45+26)),Math.round(wy(y*5.45+240))];
const nodes={
 bolt:[60,30],sz:[145,31],alk:[234,34],bem:[371,37],kl:[530,40],ga:[687,43],
 m1:[57,258],s1:[144,259],a1:[231,260],p:[283,263],zs:[283,231],j1:[283,318],j2:[290,325],
 b1:[368,330],k1:[524,338],g1:[682,333],mu:[523,423],g2:[680,414],g3:[675,424],g4:[660,427],
 haza:[523,444],m2:[52,508],s2:[143,508],a2:[229,509],b2:[366,513],
 bend:[504,516],k2:[518,513],k3:[522,503],g0:[634,332]
};
for(let n in nodes)nodes[n]=point(...nodes[n]);
const streets=[],paths={},cost={haza:0},succ={};
function street(name,width,list,dirt=false){
 let ids=list.split(' ');for(let i=1;i<ids.length;i++){
  const a=ids[i-1],b=ids[i],A=nodes[a],B=nodes[b],len=distance(A,B);
  const road={a,b,A,B,len,w:width,name,dirt};
  streets.push(road);paths[a+'-'+b]=road
 }
}
function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
function mix(A,B,t){return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]}
street('Köztársaság utca',132,'bolt sz alk bem kl ga');
street('Mindszenti út',142,'bolt m1 m2');
street('Szabadságharcos utca',94,'sz s1 s2',true);
street('Alkotmány utca',98,'alk a1 a2');
street('Bem József utca',98,'bem b1 b2',true);
street('Klapka utca',122,'kl k1 mu haza k3');
street('Galamb utca',93,'ga g1 g2',true);
street('Muskátli utca',98,'mu g4 g3 g2',true);
street('Puskin utca',106,'m1 s1 a1 p');
street('Játszótér',82,'zs p j1 j2 b1',true);
street('Játszótér mellett',84,'b1 k1 g0 g1',true);
street('Arany János utca',118,'m2 s2 a2 b2 bend k2 k3');
// Az irányjelző a kiválasztott útról számol újra, nem vág át a kerteken.
for(let i=0;i<Object.keys(nodes).length;i++)for(let {a,b,len,dirt} of streets){
 if(dirt)len*=1.08;
 if(cost[a]+len<(cost[b]??Infinity)){cost[b]=cost[a]+len;succ[b]=a}
 if(cost[b]+len<(cost[a]??Infinity)){cost[a]=cost[b]+len;succ[a]=b}
}
function nearest(x,y,roads=streets){
 let best={d:Infinity};
 for(let road of roads){
  const {A,B,len}=road;
  let f=clamp(((x-A[0])*(B[0]-A[0])+(y-A[1])*(B[1]-A[1]))/(len*len),0,1);
  let p=mix(A,B,f),d=Math.hypot(p[0]-x,p[1]-y);
  if(d<best.d)best={road,d,p,f}
 }return best
}
function navigation(x,y){
 const {road,d,p,f}=nearest(x,y),{a,b,len}=road;
 const weight=road.dirt?len*1.08:len;
 let id=f*weight+cost[a]<(1-f)*weight+cost[b]?a:b;
 const route=[[x,y],p];let left=d;
 while(id){let q=nodes[id];left+=distance(route.at(-1),q);route.push(q);id=succ[id]}
 return {road,route,left}
}
// A bicaj mindig előre halad. togo: mennyi van még hátra, ha az első csomópontból a másodikba érsz.
const links={},togo={};
for(const {a,b} of streets){(links[a]??=[]).push(b);(links[b]??=[]).push(a)}
const roadOf=(a,b)=>paths[a+'-'+b]||paths[b+'-'+a];
function ways(from,to){const on=links[to].filter(id=>id!==from&&links[id].length>1);return on.length?on:[from]}
const junction=id=>links[id].filter(n=>links[n].length>1).length>2;
const viaCost=(a,b)=>roadOf(a,b).len*(roadOf(a,b).dirt?1.08:1)+(togo[a+'-'+b]??Infinity);
for(let i=0;i<60;i++)for(const a in links)for(const b of links[a])togo[a+'-'+b]=b==='haza'?0:Math.min(...ways(a,b).map(n=>viaCost(b,n)));
function bestWay(from,to){return ways(from,to).reduce((p,n)=>viaCost(to,n)<viaCost(to,p)?n:p)}
// 0 le, 1 jobbra, 2 fel, 3 balra
function heading(a,b){const u=nodes[b][0]-nodes[a][0],v=nodes[b][1]-nodes[a][1];return Math.abs(u)>Math.abs(v)?(u>0?1:3):(v>0?0:2)}
function navigate(leg,turn){
 const ids=[leg.b];let from=leg.a,next=turn;
 while(ids.at(-1)!=='haza'&&ids.length<40){const at=ids.at(-1),n=next||bestWay(from,at);next=null;from=at;ids.push(n)}
 const road=roadOf(leg.a,leg.b),p=mix(nodes[leg.a],nodes[leg.b],leg.s/road.len),route=[p,p];let left=0;
 for(const id of ids){left+=distance(route.at(-1),nodes[id]);route.push(nodes[id])}
 return {road,route,left,ids}
}
function along(route,s){
 for(let i=1;i<route.length;i++){
  const len=distance(route[i-1],route[i]);
  if(len>0&&len>=s)return mix(route[i-1],route[i],s/len);
  s-=len
 }return route.at(-1)
}
const [startX,startY]=nodes.bolt,[homeX,homeY]=nodes.haza;
const places=[[302,61,'Kertész hotel'],[325,288,'Játszótér']].map(([x,y,name])=>[...point(x,y),name]);
// Utcakép a pályahatáron túl. Ezek a szakaszok nem részei a navigációs gráfnak.
const backdrop=[],exits=[];
function beyond(w,dirt,points,limit=false){
 const coords=points.map(p=>typeof p==='string'?nodes[p]:point(...p));
 for(let i=1;i<coords.length;i++){
  const A=coords[i-1],B=coords[i],len=distance(A,B);
  backdrop.push({A,B,len,w,dirt});
  if(i===1&&limit)exits.push({A,B,len,w})
 }
}
beyond(142,false,['bolt',[61,-85],[68,-189],[45,-310]],true);
beyond(142,false,['m2',[51,602],[47,840]],true);
beyond(128,false,['bolt',[-31,30],[-122,30],[-205,32]],true);
beyond(94,true,['sz',[147,-79],[139,-124]],true);
beyond(96,false,[[453,39],[462,9],[542,-130],[586,-285]],true);
beyond(96,false,['ga',[689,-49],[710,-165]],true);
beyond(124,false,['ga',[841,48],[1002,51]],true);
beyond(84,true,['g1',[774,335],[826,332],[936,334],[980,329]],true);
beyond(106,false,['m1',[-31,257],[-122,256],[-254,257]],true);
beyond(118,false,['m2',[-31,508],[-122,511],[-270,509]],true);
beyond(97,false,[[-31,-118],[-31,30],[-31,257],[-31,508]]);
beyond(102,false,[[-122,-126],[-122,30],[-122,256],[-122,511],[-124,760]]);
beyond(86,true,[[841,48],[840,332]]);
beyond(90,false,[[51,602],[230,604],[275,603],[282,595],[280,511]]);
beyond(90,false,[[230,604],[229,800]]);
const scenery=[...streets,...backdrop],padX=1170,padY=1020,worldWidth=5740,worldHeight=4960;
// Utcatáblák: a saját utcájuk szélén, a sarok közelében, úgy, hogy egyetlen utat se takarjanak.
const signs=[];
function placeSigns(){
 const high=27,tip=11;
 const blocked=(a,b,w)=>{
  if(a<startX+365&&a+w>startX+55&&b<startY+300&&b+high>startY+60)return true;
  if(a<homeX+345&&a+w>homeX+80&&b<homeY+240&&b+high>homeY-90)return true;
  if(signs.some(s=>a<s.a+s.w+14&&a+w+14>s.a&&b<s.b+high+14&&b+high+14>s.b))return true;
  for(let i=0;i<=w;i+=Math.min(14,w))for(const j of [0,high/2,high]){const n=nearest(a+i,b+j,scenery);if(n.d<n.road.w/2+5)return true}
  return false
 };
 for(const r of streets){
  if(r.name.startsWith('Játszótér')||r.len<240)continue;
  const name=r.name.replace(' utca',' u.'),w=Math.round(name.length*8.4+24),vert=Math.abs(r.B[1]-r.A[1])>Math.abs(r.B[0]-r.A[0]);
  const found=[];
  for(let d=20;d<r.len;d+=10)for(const side of vert?[1,-1]:[-1,1]){
   const [x,y]=mix(r.A,r.B,d/r.len),edge=r.w/2;
   const a=vert?(side>0?x+edge+tip:x-edge-tip-w):x-w/2,b=vert?y-high/2:side>0?y+edge+tip:y-edge-tip-high;
   if(!blocked(a,b,w))found.push({a,b,w,name,vert,side,road:r,x:vert?x+side*edge:x,y:vert?y:y+side*edge,cost:Math.min(d,r.len-d)+(side===(vert?1:-1)?0:70),end:d<r.len/2})
  }
  found.sort((p,o)=>p.cost-o.cost);
  const first=found.find(f=>!signs.some(s=>s.name===name&&Math.hypot(s.a-f.a,s.b-f.b)<420));if(!first)continue;
  signs.push(first);
  const other=r.len>1000&&found.find(f=>f.end!==first.end&&!blocked(f.a,f.b,f.w));
  if(other)signs.push(other)
 }
}
placeSigns();
function buildMap(atlas){
 const m=document.createElement('canvas');m.width=3636;m.height=3116;
 const g=m.getContext('2d'); g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 let seed=501;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
 function ellipse(x,y,w,h,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,7);g.fill()}
 function line(x,y,a,b,w,c){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}
 const cells=[[18,20,280,311],[318,53,320,280],[660,40,283,293],[975,40,302,293],[5,376,330,246],[345,373,289,252],[672,379,257,241],[957,403,320,209],[5,635,320,312],[340,638,308,312],[698,637,205,324],[943,639,338,310],[12,974,295,231],[330,982,299,223],[651,971,290,233],[963,982,318,222]];
 function sprite(i,x,y,w){const cell=cells[i],h=w*cell[3]/cell[2];ellipse(x-4,y-4,w*.53,h*.16,'#2c482e54');g.drawImage(atlas,...cell,x-w/2,y-h,w,h)}

 const props=[],mw=worldWidth,mh=worldHeight;
 g.scale(m.width/mw,m.height/mh);g.translate(padX,padY);
 rect(-padX,-padY,mw,mh,'#a9c76e');
 const land=(x,y,w,h,c)=>field(wx(x),wy(y),wx(x+w)-wx(x),wy(y+h)-wy(y),c);
 function field(x,y,w,h,base){
  rect(x,y,w,h,base);for(let i=0;i<w;i+=14)rect(x+i,y,6,h,'#684a2530');
  for(let i=0;i<w*h/350;i++)rect(x+rnd()*w,y+rnd()*h,4+rnd()*6,3,'#ffec9947')
 }
 land(1730,-820,895,1163,'#94b750');land(2640,-820,280,1159,'#bcac61');
 land(2070,3140,3400,1900,'#bba65b');land(3060,2692,2300,480,'#c7a766');
 for(let i=0;i<2700;i++)ellipse(rnd()*mw-padX,rnd()*mh-padY,13+rnd()*57,7+rnd()*22,rnd()<.5?'#53884835':'#e2dd7842');
 for(let i=0;i<78000;i++)rect(rnd()*mw-padX,rnd()*mh-padY,2+rnd()*6,2,rnd()<.5?'#48643545':'#fff79a55');
 // A Köztársaság utca a műholdkép szerint: szakasz, hányadrésznél, oldal (-1 észak), rajz, szélesség, beljebb ennyivel.
 const main={
  at:(seg,f)=>{const [a,b]=seg.split('-').map(n=>nodes[n]);return mix(a,b,f)},
  near:(x,y)=>x>nodes.bolt[0]+75&&x<nodes.kl[0]+60&&(y>nodes.sz[1]-262&&y<nodes.sz[1]||x>nodes.sz[0]+40&&x<nodes.kl[0]-250&&y<nodes.sz[1]+285&&y>nodes.sz[1]),
  houses:[['bolt-sz',.27,-1,0,118,0],['bolt-sz',.72,-1,3,138,14],
   ['sz-alk',.25,-1,2,108,0],['sz-alk',.5,-1,0,112,0],['sz-alk',.77,-1,1,122,0],['alk-bem',.01,-1,5,140,6],['alk-bem',.19,-1,2,112,0],['alk-bem',.38,-1,4,120,0],
   ['sz-alk',.24,1,3,92,10],['sz-alk',.76,1,2,126,0],['alk-bem',.17,1,0,118,0],['alk-bem',.5,1,1,150,46],
   ['bem-kl',.25,1,4,118,50],['bem-kl',.84,-1,4,150,62]],
  trees:[['bolt-sz',.46,-1,8,100,0],['bolt-sz',.52,-1,9,86,74],['bolt-sz',.1,-1,9,80,60],['bolt-sz',.93,1,8,74,-40],
   ['sz-alk',.14,-1,8,74,90],['sz-alk',.38,-1,11,70,92],['sz-alk',.64,-1,9,84,96],['sz-alk',.5,1,8,92,-30],['sz-alk',.44,1,9,78,66],['sz-alk',.6,1,11,66,80],
   ['alk-bem',.1,-1,9,82,100],['alk-bem',.29,-1,11,64,86],['alk-bem',.29,1,8,102,-34],['alk-bem',.34,1,9,104,40],['alk-bem',.37,1,8,96,-26],['alk-bem',.3,1,10,88,90],['alk-bem',.66,1,8,94,-20],['alk-bem',.68,1,11,74,60],
   ['bem-kl',.14,1,9,74,-44],['bem-kl',.24,1,12,52,-70],['bem-kl',.34,1,12,52,-70],['bem-kl',.42,1,8,78,-48],['bem-kl',.94,-1,8,96,4],['bem-kl',.68,-1,9,80,80]],
  draw(){
   const plot=(seg,from,to,side,color,deep=176)=>{const [a,b]=main.at(seg,from),[c]=main.at(seg,to);rect(a,side<0?b-72-deep:b+74,c-a,deep,color)};
   const fence=(seg,from,to,side)=>{const [a,b]=main.at(seg,from),[c]=main.at(seg,to),y=side<0?b-76:b+78;rect(a,y,c-a,4,'#795738');rect(a,y-1,c-a,2,'#d7ad6c');for(let x=a;x<c;x+=13)rect(x,y-5,3,11,'#765139')};
   for(const [seg,f,side,,w,off] of main.houses){const [a]=main.at(seg,f),span=(w/2+10)/distance(...seg.split('-').map(n=>nodes[n]));plot(seg,f-span,f+span,side,['#a9bd6c','#b9bb74','#9dbb66'][Math.round(a)%3]);fence(seg,f-span,f-span*.25,side);fence(seg,f+span*.2,f+span,side)}
   // Kocsibejárók a házakhoz.
   for(const [seg,f,side,,w,off] of main.houses){const [a,b]=main.at(seg,f);if(side<0)rect(a+w*.02,b-92-off,20,32+off,'#dccfae');else rect(a+w*.02,b+62,20,60+off,'#dccfae')}
   // Szántó az Árpád utca előtt, utána a füves árok.
   plot('bem-kl',.06,.4,-1,'#a88f68',190);for(let i=0;i<9;i++){const [a,b]=main.at('bem-kl',.06+i*.038);rect(a,b-258,4,182,'#927a57')}
   plot('bem-kl',.62,.97,-1,'#86a552',34);
   // Üres telek a körbejárt nyommal és a kiskert sorai.
   plot('alk-bem',.74,.91,1,'#b5ad6b',200);{const [a,b]=main.at('alk-bem',.825);for(let i=0;i<3;i++)ellipse(a,b+176,58-i*17,66-i*19,i%2?'#b5ad6b':'#cbb888')}
   plot('bem-kl',.4,.5,1,'#98b862',200);
   // Kerti medence az északi oldalon.
   {const [a,b]=main.at('alk-bem',.285);ellipse(a,b-104,27,18,'#f2f4ef');ellipse(a,b-105,21,13,'#58bfe0');ellipse(a-5,b-108,8,3,'#c9f0fa')}
  },
  props(){
   for(const [seg,f,side,i,w,off] of main.houses){const [a,b]=main.at(seg,f);props.push([i,a,side<0?b-88-off:b+206+off,w])}
   for(const [seg,f,side,i,w,off] of main.trees){const [a,b]=main.at(seg,f);props.push([i,a,side<0?b-84-off:b+190+off,w])}
   // Az összefüggő, sűrű fasor az utolsó háztól a Bem utcáig, és tovább a szántó szélén.
   for(let i=0;i<9;i++){const [a,b]=main.at('alk-bem',.5+i*.057);props.push([8+i%3,a,b-82-i%2*9,92+i*7%19],[9+i%3-(i%3===2?3:0),a+20,b-166-i*31%26,104])}
   for(let i=0;i<6;i++){const [a,b]=main.at('bem-kl',.07+i*.058);props.push([i%2?8:9,a,b-80,70+i*13%18])}
  }
 };
 // A Klapka utca a műholdkép szerint: oldal (-1 nyugat), méter a Köztársaság utcától, rajz, szélesség, távolság az úttól.
 const klapka={
  y:s=>nodes.kl[1]+s*5.43,x:s=>nodes.kl[0]+(nodes.k1[0]-nodes.kl[0])*Math.min(1,s/241),
  near:(x,y)=>x>nodes.kl[0]-270&&x<nodes.kl[0]+250&&y>nodes.kl[1]+66&&y<nodes.k3[1]-30,
  houses:[[-1,21,2,112],[-1,47,2,112],[-1,62,1,128],[-1,78,0,102],[-1,99,1,132],[-1,120,5,108],[-1,138,0,98,136],[-1,157,2,116],[-1,175,2,116],[-1,193,1,136],[-1,215,3,112],[-1,254,1,176,186],[-1,273,5,114],[-1,305,0,106],
   [1,21,4,118],[1,47,1,128],[1,77,2,106],[1,102,0,104],[1,120,2,104],[1,139,5,116],[1,158,1,120],[1,176,2,110],[1,194,2,112],[1,284,4,136]],
  trees:[[-1,33,12,48,96],[-1,70,8,82,100],[-1,88,11,78,215],[-1,84,8,90,245],[-1,110,8,86,235],[-1,129,11,72,225],[-1,166,12,50,98],[-1,184,11,74,232],[-1,203,12,50,104],[-1,229,8,88,110],[-1,229,11,80,190],
   [-1,262,8,84,105],[-1,262,9,78,250],[-1,281,11,70,235],[-1,297,12,48,100],[-1,312,8,72,235],
   [1,32,13,62,125],[1,32,13,62,190],[1,52,8,66,92],[1,70,8,62,90],[1,88,11,70,205],[1,111,8,74,98],[1,129,13,66,120],[1,129,8,78,190],[1,148,12,52,96],[1,166,13,56,102],[1,185,8,72,96],[1,212,8,104,120],[1,214,9,96,200],[1,224,8,108,150],[1,229,11,92,225],[1,280,8,84,96],[1,291,13,62,100]],
  hedge:[[248,-1,108,250],[262,-1,200,250]],drives:[[-1,30],[-1,55],[-1,149],[-1,253],[-1,263],[-1,274],[-1,297],[1,66],[1,149],[1,167],[1,274]]
 };
 const reserved=(x,y)=>(x>350&&x<765&&y>397&&y<775)||(x>homeX&&x<homeX+430&&y>homeY-142&&y<homeY+375)||(x>1530&&x<1990&&y>wy(1540)&&y<wy(2040))||(x>1640&&x<wx(2700)&&y<348)||klapka.near(x,y)||main.near(x,y)||(x>2050&&y>wy(3110))||(x>homeX+164&&y>wy(2680))||(x>50&&x<350&&y>wy(1300)&&y<wy(1680));
 for(let [x0,x1] of [[-1210,-637],[-635,-146],[-146,346],[348,809],[810,1290],[1290,2035],[2035,2890],[2890,3750],[3750,4608],[4610,5350]].map(a=>a.map(wx))){
  for(let x=x0+155;x<x1-55;x+=156)for(let y=-843;y<mh-padY+40;y+=156){
   const near=nearest(x,y-49,scenery);
   if(reserved(x,y)||near.d<near.road.w/2+93)continue;
   if(near.d<238&&rnd()<.95){
    rect(x-75,y-136,147,146,rnd()<.55?'#c5bf79':'#91b765');
    for(let j=0;j<7;j++)rect(x-66+j*14,y-110,6,42,'#728c48');
    rect(x-76,y+7,151,4,'#795738');rect(x-75,y+6,150,2,'#d7ad6c');
    for(let j=0;j<10;j++)rect(x-74+15*j,y+2,3,10,'#765139');
    props.push([Math.floor(rnd()*6),x-7,y,102+rnd()*38],[rnd()<.6?12:13,x+58,y+10,45])
   }else if(rnd()<.53)props.push([8+Math.floor(rnd()*4),x+rnd()*30,y,80+rnd()*60]);
   else field(x-64,y-110,116,110,rnd()<.5?'#93a754':'#adad53')
  }
 }
 function strip(r,offset,width,color){
  let {A:[a,b],B:[c,d],len}=r,u=(b-d)*offset/len,v=(c-a)*offset/len;
  line(a+u,b+v,c+u,d+v,width,color)
 }
 main.draw();
 for(const side of [-1,1])for(let s=14;s<(side<0?322:306);s+=17.5){
  if(side<0?s>232&&s<246:s>232&&s<250)continue;
  const x=klapka.x(s)+side*178,y=klapka.y(s);
  rect(x-82,y-44,164,90,side>0&&s>248&&s<272?'#a9b568':['#b9bb74','#9dbb66','#c0b67c','#94b45f'][Math.floor(rnd()*4)]);
  if(rnd()<.45&&s<235)for(let j=0;j<5;j++)rect(x+side*34-30+j*13,y-38,6,60,'#6f8a45');
  rect(x-82,y+44,164,4,'#795738');rect(x-82,y+43,164,2,'#d7ad6c')
 }
 {
  const oval=(x,y,w,h,c,k)=>{g.strokeStyle=c;g.lineWidth=k;g.beginPath();g.ellipse(x,y,w,h,0,0,7);g.stroke()};
  // Üres telek a kanyarnál, körbeautózott nyommal.
  const x=klapka.x(350)-196,y=klapka.y(357);
  rect(x-112,klapka.y(327),218,klapka.y(376)-klapka.y(327),'#b9ad72');
  for(let i=0;i<500;i++)rect(x-110+rnd()*212,klapka.y(327)+rnd()*258,4+rnd()*5,2,rnd()<.5?'#8f9a5455':'#dccb9060');
  oval(x,y,66,50,'#8c8a55',13);oval(x,y,66,50,'#a89c66',5);oval(x+4,y+2,38,27,'#a3986088',5)
 }
 g.lineCap='round';
 for(let r of scenery){
  for(let k of [-1,1]){strip(r,k*(r.w/2+34),15,'#949479');strip(r,k*(r.w/2+34),11,'#ddd3b7')}
  strip(r,0,r.w+19,'#9b955c');strip(r,0,r.w+13,'#d6c28a')
 }
 for(let dirt of [true,false])for(let r of scenery)if(r.dirt===dirt){
  const {w,len,A,B}=r;
  strip(r,0,w,dirt?'#cfb482':w>130?'#838789':r.name==='Klapka utca'||r.name==='Arany János utca'?'#b0a794':'#969491');
  if(dirt)for(let k of [-1,1])strip(r,k*w*.24,11,'#e7cb9c');
  for(let j=0;j<len*1.65;j++){
   let [x,y]=mix(A,B,rnd()),o=(rnd()-.5)*w;
   rect(x+o*(A[1]-B[1])/len,y+o*(B[0]-A[0])/len,2+rnd()*5,2,rnd()>.5?'#473c3426':'#fff9c930')
  }
 }
 for(let r of scenery){
  let {A,B,w,len}=r;
  for(let k of [-1,1])for(let d=123;d<len-104;d+=97+rnd()*46){
   let [x,y]=mix(A,B,d/len),o=k*(w/2+25);
   x+=(A[1]-B[1])*o/len;y+=(B[0]-A[0])*o/len;
   if(reserved(x,y)||nearest(x,y,scenery).d<w/2+17)continue;
   if(rnd()<.65)props.push([rnd()<.6?8:11,x,y,53+rnd()*33]);else props.push([12,x,y,40]);
   if(k===1&&rnd()<.55){
    line(x,y,x-13,y-44,5,'#34352643');rect(x-3,y-65,6,65,'#75705e');rect(x,y-65,3,65,'#d0c8a9');
    for(let j=1;j<5;j++)rect(x-1,y-12*j,2,6,'#4e4b42');
    rect(x-10,y-57,20,4,'#493f35');
    if(d+230<len)line(x,y-56,x+(B[0]-A[0])*230/len,y-56+(B[1]-A[1])*230/len,1,'#352e2960')
   }
  }
 }
 for(const [side,s] of klapka.drives){const x=klapka.x(s)+side*62,y=klapka.y(s);rect(side>0?x:x-62,y-12,62,24,'#b9a883');rect(side>0?x:x-62,y-10,62,20,'#dccfae')}
 // A két fehér fóliasátor és a hosszú pajta.
 for(const i of [0,1]){
  const x=klapka.x(140)-284+i*52,y=klapka.y(146);
  rect(x-22,y-66,46,70,'#3f5a3455');rect(x-24,y-72,46,72,'#dfe5e2');rect(x-24,y-72,12,72,'#f7faf7');rect(x+12,y-72,10,72,'#b9c4c2');
  for(let j=0;j<5;j++)rect(x-24,y-68+j*16,46,2,'#aab6b4');
  g.fillStyle='#eef3f0';g.beginPath();g.arc(x-1,y,23,Math.PI,0);g.fill();rect(x-7,y-15,12,15,'#8fa09c')
 }
 {
  const x=klapka.x(288)-272,y=klapka.y(291);
  rect(x-4,y-18,150,26,'#2c482e55');rect(x-8,y-22,150,26,'#b9b3a2');rect(x-12,y-56,158,36,'#6f7f8a');
  for(let j=0;j<11;j++)rect(x-12+j*14.4,y-56,2,36,'#5c6b75');rect(x-12,y-57,158,4,'#93a2ab');rect(x+50,y-19,34,23,'#5b4a3c')
 }
 main.props();
 for(const [side,s,i,w,off=152] of klapka.houses)props.push([i,klapka.x(s)+side*off,klapka.y(s)+44,w]);
 for(const [side,s,i,w,off] of klapka.trees)props.push([i,klapka.x(s)+side*off,klapka.y(s)+20,w]);
 for(const [s,side,from,to] of klapka.hedge)for(let o=from;o<=to;o+=30)props.push([13,klapka.x(s)+side*o,klapka.y(s)-(s<255?38:-30),44]);
 // Útburkolati jelek és a kisebb ABC a Puskin utcánál.
 for(let i=0;i<8;i++)rect(startX-64+i*17,startY+96,10,40,'#efeaca');
 for(let i=0;i<7;i++)rect(startX+94,startY-56+i*17,34,10,'#efeaca');
 props.push([7,197,wy(1565),186],[15,193,wy(1612),83],[8,109,wy(1422),123],[9,740,wy(696),103]);
 // Játszótér hintával és csúszdával.
 let [jx,jy]=point(325,307);
 ellipse(jx,jy,144,55,'#e4cb86');
 for(let a of [-99,-11]){
  line(jx+a-15,jy+16,jx+a,jy-59,7,'#a64738');line(jx+a+15,jy+16,jx+a,jy-59,7,'#733731')
 }
 line(jx-105,jy-59,jx-6,jy-59,7,'#3f787d');
 for(let a of [-79,-38]){
  for(let i of [-10,10])line(jx+a+i,jy-57,jx+a+i,jy-7,2,'#494c40');
  rect(jx+a-13,jy-8,26,6,'#be5035')
 }
 rect(jx+35,jy-56,6,67,'#85482a');line(jx+38,jy-47,jx+108,jy+9,15,'#bc3d29');line(jx+38,jy-52,jx+108,jy+4,10,'#ffbc40');
 for(let i=0;i<5;i++)rect(jx+15,jy-42+i*11,25,5,'#367d9c');
 props.push([9,jx+148,jy,92],[8,jx-132,jy-26,92]);
 let hx=homeX+209,hy=homeY+115;
 rect(hx-129,hy-87,279,210,'#8fb263');rect(hx-129,hy+20,253,23,'#d3c4a4');
 props.push([6,hx+16,hy,184],[10,hx-74,hy+10,78],[15,hx-36,hy+106,100],[9,hx+132,hy+7,141]);
 for(let i=0;i<21;i++)if(i<9||i>12){rect(hx-116,hy-104+i*11,6,10,'#896042');if(i%4===0)rect(hx-119,hy-107+i*11,10,12,'#517b94')}
 props.sort((a,b)=>a[2]-b[2]).forEach(p=>sprite(...p));
 // Szaggatott határjelzés, a burkolat megszakítása nélkül.
 for(const {A,B,len,w} of exits){
  const u=(B[0]-A[0])/len,v=(B[1]-A[1])/len;
  g.save();g.translate(A[0]+u*93,A[1]+v*93);g.rotate(Math.atan2(v,u));
  for(let k=-w/2+6;k<w/2-2;k+=17){
   line(1,k,1,k+7,7,'#5b402caa');line(0,k,0,k+7,4,'#ffe997')
  }
  g.restore()
 }
 bakery(g,startX+87,startY+89,rect,line,ellipse);
 return m
}

// A Péksarok levágott sarka, téglával keretezett ablakai és cserepes teteje.
function bakery(g,x,y,r,l,e){
 g.save();g.translate(x,y);
 const poly=(c,...a)=>{g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();g.fillStyle=c;g.fill()};
 r(-14,-16,274,201,'#c7bea5');
 for(let i=0;i<10;i++)l(-13,i*18,260,i*18,1,'#9b928170');
 e(126,148,133,18,'#53382e70');
 poly('#6e4733',0,40,246,40,246,150,44,150,0,131);
 r(43,54,200,92,'#edd3aa');r(43,133,200,13,'#978b75');
 poly('#c9ac85',3,50,45,63,45,146,3,129);
 for(let a of [55,121,186]){
  r(a,84,49,60,'#a75937');r(a+4,81,41,4,'#a75937');
  r(a+4,88,41,57,'#fff2dc');r(a+7,93,35,41,'#35424a');
  for(let j=0;j<6;j++){
   r(a,91+j*8,4,1,'#dc9c6d');r(a+45,91+j*8,4,1,'#dc9c6d')
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
   e(a+11+i*8,108+j*10,4,4,['#dc6531','#f6b433','#99b141','#fdde98'][(i+j+a)%4])
  }
  r(a+23,89,3,53,'#f8eaca');r(a+4,98,41,3,'#f8eaca')
 }
 g.save();g.transform(1,.38,0,1,6,66);r(0,0,34,61,'#95462d');r(4,4,27,57,'#fff2dc');r(7,8,21,40,'#34414a');r(14,8,3,42,'#e5e2d3');r(20,25,7,5,'#fff7b2');g.restore();
 r(170,-5,13,39,'#9f563a');r(167,-8,20,6,'#68392e');
 poly('#51382d',-7,52,43,0,204,0,253,59,252,66,42,66,-7,57);
 for(let i=0;i<9;i++){
  let a=40-i*5,b=206+i*5;r(a,i*7,b-a,6,['#955334','#995d40','#a46041'][i%3]);
  for(let u=a+3;u<b;u+=10)r(u,i*7,3,5,'#d39262')
 }
 l(42,1,-4,54,4,'#e2a36f');l(202,1,249,58,4,'#d39869');
 r(43,58,201,23,'#21493d');r(43,58,201,2,'#d5af66');r(43,79,201,2,'#d5af66');
 g.font='900 16px system-ui';g.fillStyle='#ffedae';g.textAlign='center';g.fillText('PÉKSAROK ABC',144,75);
 for(let a of [13,229]){r(a-8,157,18,11,'#974d31');e(a,154,12,8,'#457446');for(let i=0;i<5;i++)e(a-8+i*4,153-(i%2)*4,3,3,i%2?'#ffb445':'#f35c57')}
 g.restore()
}

