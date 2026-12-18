'use strict';
// A bolttól délre, majd keletre és északra. A rajz játékbeli egységeket használ.
const route=[[500,490],[500,1900],[2850,1900],[2850,1510]];
const streets=[
 [500,-200,500,2700,108,'Mindszenti út'],[-250,1900,2850,1900,88,'Arany János utca'],
 [2850,-180,2850,1900,76,'Klapka utca'],[2850,1470,3520,1470,62,'Muskátli utca'],
 [-150,670,1560,670,69,'Puskin utca'],[950,-250,950,1900,62,'Szabadságharcos utca'],
 [1380,-250,1380,1900,64,'Alkotmány utca'],[2060,-250,2060,1900,66,'Bem József utca'],
 [1560,670,1560,1000,54,'Játszótér'],[1560,1000,3520,1000,52,'Dűlőút'],
 [500,2340,2060,2340,62,'Napkelet utca'],[2060,1900,2060,2340,62,'Bem József utca'],
 [3520,1000,3520,1470,58,'Galamb utca']
];
const ends=[0,1410,3760,4150];
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function nearest(x,y,roads=streets){
 let best={d:Infinity};
 roads.forEach(([a,b,c,d,w,name],i)=>{
  let px=clamp(x,Math.min(a,c),Math.max(a,c)),py=clamp(y,Math.min(b,d),Math.max(b,d)),dist=Math.hypot(px-x,py-y);
  if(dist<best.d)best={x:px,y:py,d:dist,w,name,i};
 });return best
}
const track=route.slice(1).map(([x,y],i)=>[...route[i],x,y]);
function along(s){
 const i=s<1410?0:s<3760?1:2;
 const [x,y,a,b]=track[i],t=clamp((s-ends[i])/(ends[i+1]-ends[i]),0,1);
 return [x+(a-x)*t,y+(b-y)*t]
}
function buildMap(atlas){
 const m=document.createElement('canvas');m.width=3800;m.height=2800;
 const g=m.getContext('2d'); g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 let seed=501;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
 function ellipse(x,y,w,h,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,7);g.fill()}
 function line(x,y,a,b,w,c){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}
 const cells=[[18,20,280,311],[318,53,320,280],[660,40,283,293],[975,40,302,293],[5,376,330,246],[345,373,289,252],[672,379,257,241],[957,403,320,209],[5,635,320,312],[340,638,308,312],[698,637,205,324],[943,639,338,310],[12,974,295,231],[330,982,299,223],[651,971,290,233],[963,982,318,222]];
 function sprite(i,x,y,w){const cell=cells[i],h=w*cell[3]/cell[2];ellipse(x-4,y-4,w*.53,h*.16,'#2c482e54');g.drawImage(atlas,...cell,x-w/2,y-h,w,h)}
 rect(0,0,m.width,m.height,'#9fbd65');
 for(let i=0;i<1900;i++)ellipse(rnd()*3800,rnd()*2800,15+rnd()*90,9+rnd()*32,rnd()<.5?'#66944f35':'#d7d97642');
 for(let i=0;i<68000;i++){let x=rnd()*3800,y=rnd()*2800;rect(x,y,2+rnd()*5,2,rnd()<.5?'#456e3f45':'#fff79a55')}
 for(let f=0;f<6;f++){
  const x=2130+f*330;rect(x,2000,326,800,['#ccb065','#b6be5e','#b89559'][f%3]);
  for(let i=0;i<32;i++)rect(x+10*i,2000,3,800,'#735d3530');
 }
 const props=[];
 for(let x=45;x<3760;x+=153)for(let y=60;y<2680;y+=148){
  let near=nearest(x,y-38);
  if(near.d<near.w/2+93||x>2070&&y>1950||x>260&&x<481&&y>280&&y<620||x>2880&&x<3180&&y>1470&&y<1730)continue;
  if((x>2100&&x<2810&&y>1480&&y<1850&&x>2510)||(x>1590&&x<2000&&y>760&&y<1000))continue;
  if(near.d<315){
   rect(x-75,y-136,147,146,rnd()<.55?'#c5bf79':'#91b765');
   for(let j=0;j<7;j++)rect(x-66+j*14,y-110,6,42,'#728c48');
   rect(x-76,y+7,151,4,'#795738');rect(x-75,y+6,150,2,'#d7ad6c');
   for(let j=0;j<10;j++)rect(x-74+15*j,y+2,3,10,'#765139');
   props.push([Math.floor(rnd()*6),x-7,y,94+rnd()*39],[rnd()<.6?12:13,x+58,y+10,45]);
  }else if(rnd()<.84)props.push([8+Math.floor(rnd()*4),x+rnd()*40,y,68+rnd()*65]);
 }
 for(let [x,y,a,b,w] of streets){
  const major=w>80;
  line(x,y,a,b,w+24,'#c2bb8266');line(x,y,a,b,w+9,'#817450');line(x,y,a,b,w+5,'#c5b88b');
  line(x,y,a,b,w,major?'#888c89':'#c6af8a');
  for(let j=0;j<Math.hypot(x-a,y-b)*1.3;j++){
   let t=rnd(),off=(rnd()-.5)*w;rect(x+(a-x)*t+(x==a?off:0),y+(b-y)*t+(y==b?off:0),2+rnd()*5,1.7,rnd()>.5?'#473c3426':'#fff9c930')
  }
  for(let k of [-1,1]){
   const u=x===a?k*(w/2+31):0,v=y===b?k*(w/2+31):0;
   line(x+u,y+v,a+u,b+v,11,'#cccaac');
   const length=Math.hypot(x-a,y-b);
   for(let d=62;d<length;d+=110){
    let cx=x+(a-x)*d/length+u*.82,cy=y+(b-y)*d/length+v*.82;
    if(streets.some(st=>st[5]!==nearest(x+(a-x)*d/length,y+(b-y)*d/length).name&&nearest(cx,cy,[st]).d<st[4]/2+48))continue;
    if(cx<490&&cx>300&&cy<625&&cy>350)continue;
    if(rnd()<.74)props.push([rnd()<.6?8:11,cx,cy,45+rnd()*29]);
    else props.push([12,cx,cy,38])
   }
  }
 }
 for(let [x,y,a,b,w] of streets){
  let dx=x===a?0:1,dy=x===a?1:0;
  for(let d=22;d<Math.hypot(x-a,y-b);d+=210){
   let u=x+dx*d-dy*(w/2+18),v=y+dy*d+dx*(w/2+20);
   if(nearest(u,v).d<40)continue;
   line(u,v,u-10,v-44,5,'#34352643');rect(u-3,v-61,6,61,'#75705e');rect(u,v-61,3,61,'#d0c8a9');
   for(let j=1;j<5;j++)rect(u-1,v-12*j,2,6,'#4e4b42');
   rect(u-10,v-55,20,4,'#493f35');
   if(d+210<Math.hypot(x-a,y-b))line(u,v-54,u+dx*210,v-54+dy*210,1,'#352e2960')
  }
 }
 rect(249,470,192,87,'#d6c6a9');props.push([7,330,490,196],[15,328,551,78],[11,230,525,75],[12,226,568,48],[8,250,390,110]);
 props.push([6,3034,1645,161],[10,2960,1650,65],[15,2960,1710,80],[14,2950,1550,65],[9,3150,1640,127]);
 props.sort((a,b)=>a[2]-b[2]).forEach(p=>sprite(...p));
 g.fillStyle='#fff9dc';g.font='bold 14px sans-serif';g.textAlign='center';g.fillText('ABC',330,404);
 return m
}
