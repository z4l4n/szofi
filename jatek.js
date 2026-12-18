'use strict';
const $=id=>document.getElementById(id),canvas=$('screen'),ctx=canvas.getContext('2d'),
action=$('action'),dialog=$('dialog'),title=$('title'),pad=$('pad'),knob=$('knob'),pedal=$('pedal');
let W,H,dpr,world,home,fig,cycle,stage='load',paused=false,time=0,t=0,x=500,y=490,s=0,dist=0,way=0,dir=0,hold=false,stick=null,tap=null,joy=[0,0],keys=new Set(),audio,mute=false,hearts=[],lastTick=0;
const icon=(path)=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener('resize',resize);resize()
function refreshSound(){$('sound').innerHTML=icon('M2 9H6L12 4V20L6 15H2Z '+(mute?'M15 8L17 7L19 10L21 7L23 8L20 12L23 16L21 17L19 14L17 17L15 16L18 12Z':'M15 8Q20 12 15 16L14 14Q17 12 14 10ZM18 4Q27 12 18 20L17 18Q24 12 17 6Z'));$('sound').ariaLabel=mute?'Hang bekapcsolása':'Némítás'}
refreshSound()
function wake(){try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume()}catch{}}
function play(freq=600,len=.16,delay=0,volume=.05){
 if(!audio||mute||paused)return;
 let at=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();osc.type='triangle';osc.frequency.value=freq;gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.012);gain.gain.exponentialRampToValueAtTime(.0001,at+len);
 osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+len+.01)
}
function tune(...notes){notes.forEach((f,i)=>play(f,.42,i*.125))}
$('sound').onclick=()=>{wake();mute=!mute;refreshSound();play()}
const show=(id,b)=>$(id).hidden=!b;
function release(){joy=[0,0];stick=null;tap=null;hold=false;keys.clear();knob.style.transform='';pedal.classList.remove('held')}
function pause(on){if(['load','intro','done'].includes(stage))return;paused=on;show('pauseBox',on);release()}
$('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);$('restart').onclick=()=>{pause(false);go('intro')};
addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)})
function go(next){
 release();stage=next;t=0;tap=null;hearts=[];
 const intro=next==='intro',ride=next==='ride',finish=next==='done';
 show('title',intro);show('task',ride);show('pause',!intro&&!finish);show('ride',ride);show('help',ride);show('shade',!ride);
 show('action',!ride&&!['enter','closing','arrival'].includes(next));
 $('bottom').classList.toggle('talking',!intro&&!ride);
 show('dialog',!intro&&!ride);
 const lines={
 intro:['','','Indulás a boltból'],
 arrival:['','Szofi?! Hát te hogy kerültél ki?'],
 hello:['A kapu előtt','Szofi, te kis csavargó! Gyere ide!','Megsimogatom'],
 pet:['Szofi','Vau! Vau!','Gyere be, kincsem!'],
 enter:['','Szofi beszalad az udvarra.'],
 gate:['A kiskapu','Még nyitva a kapu!','Becsukom a kaput'],
 closing:['','Katt!'],
 talk:['Az udvaron','Szofi még vár rád a kerítésnél.','Beszélek Szofival'],
 bye:['','Most már itthon vagyunk, Szofikám!','Jó kislány vagy! ♥'],
 done:['Hazaértetek!','Szofi boldog, a kapu zárva. ♥','Újra játszom']
 };
 if(lines[next]){let [speaker,text,label]=lines[next];dialog.innerHTML=(speaker?'<small>'+speaker+'</small>':'')+text;action.textContent=label||''}
 if(ride){x=500;y=490;way=dist=s=dir=0;tune(523,659,784);$('help').textContent=(W<760||matchMedia('(pointer:coarse)').matches)?'Tartsd nyomva a Tekerés gombot, vagy kormányozz a karral.':'Irányítás a nyilakkal vagy a WASD-vel. Útkövetés a szóközt nyomva tartva.';hud()}
 if(next==='pet'||finish){tune(523,659,784,1047);for(let i=0;i<14;i++)hearts.push([Math.random()*180-90,Math.random()*1.7])}
 if(next==='closing'){play(230,.17);play(154,.14,.12)}
 if(next==='talk')tune(660,880)
 if(next==='arrival')tune(784,659)
}
function interact(){
 wake();if(paused)return;
 const next={intro:'ride',hello:'pet',pet:'enter',gate:'closing',talk:'bye',bye:'done',done:'ride'}[stage];
 if(next){play(660);go(next)}
}
action.onclick=interact;
function bindHold(el,down,move,up){
 el.addEventListener('pointerdown',e=>{if(paused||stage!=='ride')return;e.preventDefault();el.setPointerCapture(e.pointerId);down(e)});
 el.addEventListener('pointermove',e=>{if(el.hasPointerCapture(e.pointerId))move(e)});
 el.addEventListener('lostpointercapture',up)
}
function steer(e){
 const b=pad.getBoundingClientRect(),a=e.clientX-b.x-b.width/2,beta=e.clientY-b.y-b.height/2,r=Math.max(b.width*.31,Math.hypot(a,beta));
 joy=[a/r,beta/r];knob.style.transform='translate('+joy[0]*b.width*.29+'px,'+joy[1]*b.height*.29+'px)'
}
bindHold(pad,e=>{stick=e.pointerId;steer(e)},steer,()=>{stick=null;joy=[0,0];knob.style.transform=''})
bindHold(pedal,()=>{hold=true;pedal.classList.add('held')},()=>{},()=>{hold=false;pedal.classList.remove('held')})
bindHold(canvas,e=>tap=[e.clientX,e.clientY],e=>tap=[e.clientX,e.clientY],()=>tap=null)
canvas.addEventListener('click',e=>{if(stage!=='ride'&&stage!=='intro'&&stage!=='done'&&t>.4&&Math.abs(e.clientX-W*.52)<Math.min(W*.32,240)&&Math.abs(e.clientY-H*.53)<H*.29)interact()})
addEventListener('keydown',e=>{
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause(!paused);return}
 if(paused)return;
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Enter','Space','KeyE'].includes(e.code))return;
 if(e.target.tagName==='BUTTON'&&e.code==='Enter'&&e.target!==action)return;
 e.preventDefault();if(e.repeat)return;
 if(stage!=='ride'&&['Enter','Space','KeyE'].includes(e.code)){interact();return}
 keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
function hud(){
 const off=nearest(x,y,track).d>60;
 $('road').textContent=off?nearest(x,y).name:['Mindszenti út','Arany János utca','Klapka utca'][way];
 $('hint').textContent=off?'Térj vissza a sárga útra!':way===0?(s>1190?'Fordulj a képernyőn jobbra!':'Irány az Arany János utca!'):way===1?(s>3520?'Fordulj fel a Klapka utcára!':'Tekerj a Klapka utcáig!'):'Keresd a sárga házat!';
 $('progress').firstElementChild.style.width=clamp(s/41.5,0,100)+'%';
 $('help').hidden=dist>90;
}
function update(dt){
 time+=dt;t+=dt;
 if(stage==='ride'){
  const speed=177,step=speed*dt,ox=x,oy=y;
  const key=(a,b)=>+(keys.has(a)||keys.has(b));
  let dx=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA')+joy[0],dy=key('ArrowDown','KeyS')-key('ArrowUp','KeyW')+joy[1];
  if(tap){dx=tap[0]-W/2;dy=tap[1]-H*.49;if(Math.hypot(dx,dy)<13)dx=dy=0}
  let l=Math.hypot(dx,dy);
  const old=nearest(x,y,track);
  if(l>.12){
   let a=x+dx/Math.max(1,l)*step,b=y+dy/Math.max(1,l)*step;
   const valid=(u,v)=>{const n=nearest(u,v);return n.d<n.w*.5+5&&u>=170&&v>=165&&u<=3560&&v<=2450};
   if(valid(a,b)){x=a;y=b}else if(valid(a,y))x=a;else if(valid(x,b))y=b;
  }else if(hold||keys.has('Space')){
   if(old.d>step){
    // Retrace actual road segments to the marked path from any side street.
    let [a,b]=returnTarget(x,y);
    const d=Math.hypot(a-x,b-y);x+=(a-x)*Math.min(1,step/(d||1));y+=(b-y)*Math.min(1,step/(d||1))
   }else [x,y]=along(s+step)
  }
  let n=nearest(x,y,track),i=n.i;
  s=ends[i]+Math.hypot(n.x-route[i][0],n.y-route[i][1]);
  if(way!==i){if(i>way)tune(659,880);way=i}
  let moved=Math.hypot(x-ox,y-oy);dist+=moved;
  if(moved>.1){dir=Math.abs(x-ox)>Math.abs(y-oy)?(x>ox?1:3):(y>oy?0:2);if(time-lastTick>.26){lastTick=time;play(140,.07,0,.019)}}
  if(Math.hypot(x-2850,y-1510)<48){go('arrival');return}hud()
 }else if(stage==='arrival'&&t>1.3)go('hello');
 else if(stage==='enter'&&t>1.8)go('gate');
 else if(stage==='closing'&&t>.62)go('talk')
}
function returnTarget(u,v){
 const n=nearest(u,v),j=n.i;
 if(j<3){const p=nearest(u,v,track);return [p.x,p.y]}
 if(n.d>5)return [n.x,n.y];
 if(j===3||j===9)return [2850,n.y];
 if(j===4)return [500,n.y];
 if(j===8)return v>996?[2850,1000]:[1560,1000];
 if(j===10)return [500,2340];
 if(j===12)return v>1466?[2850,1470]:[3520,1470];
 return [n.x,1900]
}
function sprite(img,cell,cx,feet,h,flip=false,shadow=true){
 let w=h*cell[2]/cell[3];
 ctx.save();ctx.translate(cx,feet);if(flip)ctx.scale(-1,1);
 if(shadow){ctx.fillStyle='#24203055';ctx.beginPath();ctx.ellipse(0,-h*.025,w*.44,h*.06,0,0,Math.PI*2);ctx.fill()}
 ctx.drawImage(img,...cell,-w/2,-h,w,h);ctx.restore()
}
const cells=[[121,12,181,396],[500,10,244,399],[841,8,368,399],[129,423,164,389],[459,483,303,320],[814,482,418,318],[38,869,408,332],[536,855,171,354],[874,867,337,327]];
function actor(i,a,b,h,flip){sprite(fig,cells[i],a,b,h,flip)}
function bike(a,b,h,face,phase){
 if(face===2){actor(0,a,b,h);return}
 const idx=[0,1,2,1][Math.floor(phase/18)%4],left=face===3;
 let crop=face===0?[idx*505+144,5,238,495]:[idx*500+50,520,440,487];
 sprite(cycle,crop,a,b,h,left)
}
function heart(a,b,size){
 ctx.fillStyle='#ff5a66';ctx.strokeStyle='#642939';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(a,b);ctx.bezierCurveTo(a-size*1.65,b-size,a-size*.48,b-size*1.55,a,b-size*.92);ctx.bezierCurveTo(a+size*.48,b-size*1.55,a+size*1.65,b-size,a,b);ctx.fill();ctx.stroke()
}
function badge(a,b,label){
 ctx.font='bold 14px system-ui';let w=ctx.measureText(label).width+24;
 ctx.fillStyle='#243332';ctx.beginPath();ctx.roundRect(a-w/2,b-14,w,28,8);ctx.fill();
 ctx.textAlign='center';ctx.fillStyle='#fff5cf';ctx.fillText(label,a,b+5)
}
function roadScene(){
 const z=clamp(Math.min(W/450,H/465),.68,1.76);
 ctx.save();ctx.translate(W/2-x*z,H*.49-y*z);ctx.scale(z,z);ctx.imageSmoothingEnabled=true;
 ctx.fillStyle='#95b959';ctx.fillRect(x-W/z,y-H/z,2*W/z,2*H/z);ctx.drawImage(world,0,0);
 for(let d=(time*35)%29;d<=4150;d+=29){
  let [u,v]=along(d);if(Math.abs(u-x)*z>W||Math.abs(v-y)*z>H)continue;
  ctx.fillStyle=d<s?'#fff5b344':'#805e37';ctx.beginPath();ctx.arc(u,v,5,0,7);ctx.fill();
  ctx.fillStyle=d<s?'#fff5b355':'#ffdf67';ctx.beginPath();ctx.arc(u,v,3.8,0,7);ctx.fill()
 }
 for(let [a,b,name] of [[420,625,'Puskin u.'],[400,1840,'Arany János u.'],[955,1844,'Szabadságharcos u.'],[1380,1844,'Alkotmány u.'],[2060,1844,'Bem József u.'],[2770,1840,'Klapka u.'],[2933,1424,'Muskátli u.']])badge(a,b,name)
 actor(6,2927,1587,46);
 const n=nearest(x,y,track),goal=n.d>45?returnTarget(x,y):along(s+125);
 const angle=Math.atan2(goal[1]-y,goal[0]-x);
 ctx.save();ctx.translate(x+Math.cos(angle)*78,y+Math.sin(angle)*78-15);ctx.rotate(angle);
 ctx.beginPath();ctx.moveTo(-7,-12);ctx.lineTo(9,0);ctx.lineTo(-7,12);ctx.strokeStyle='#56402c';ctx.lineJoin='round';ctx.lineWidth=10;ctx.stroke();ctx.strokeStyle='#ffdc59';ctx.lineWidth=6;ctx.stroke();ctx.restore();
 bike(x,y+21,86,dir,dist);ctx.restore();
 // Small north-up route overview.
 const mw=Math.min(154,W*.33),mh=mw*.67,xx=W-mw-15,yy=H<490?77:86;
 ctx.save();ctx.translate(xx,yy);ctx.fillStyle='#17362fe8';ctx.beginPath();ctx.roundRect(0,0,mw,mh,12);ctx.fill();
 ctx.scale(mw/3600,mw/3600);ctx.translate(-60,-80);ctx.lineCap='round';
 for(let [a,b,c,d] of streets){ctx.beginPath();ctx.moveTo(clamp(a,260,3440),clamp(b,250,2260));ctx.lineTo(clamp(c,260,3440),clamp(d,250,2260));ctx.strokeStyle='#7fa78a';ctx.lineWidth=40;ctx.stroke()}
 ctx.beginPath();for(let [a,b] of route)ctx.lineTo(a,b);ctx.lineWidth=78;ctx.strokeStyle='#ffd964';ctx.stroke();
 ctx.fillStyle='#ff8c77';ctx.beginPath();ctx.arc(2850,1510,135,0,7);ctx.fill();
 ctx.beginPath();ctx.arc(x,y,130,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#253034';ctx.lineWidth=40;ctx.stroke();ctx.restore()
}
function gate(f){
 let w=128*f;
 if(w<1)return;
 ctx.save();ctx.translate(876,734);ctx.scale(-w/128,1);ctx.fillStyle='#8b603b';ctx.fillRect(0,-135,128,10);ctx.fillRect(0,-64,128,8);
 for(let j=0;j<7;j++){
  let a=j*18+2;ctx.fillStyle='#573f31';ctx.fillRect(a,-155,15,144);
  ctx.fillStyle='#be925f';ctx.fillRect(a+2,-153,10,138);ctx.fillRect(a+5,-159,5,8);
  ctx.fillStyle='#e7c68b';ctx.fillRect(a+2,-151,3,111)
 }
 ctx.fillStyle='#67675d';ctx.fillRect(0,-64,128,65);
 for(let j=0;j<12;j++){ctx.fillStyle='#b9b4a1';ctx.fillRect(2+j*10.4,-61,7,59)}
 ctx.fillStyle='#322b23';ctx.fillRect(89,-97,38,7);ctx.restore()
}
function homeScene(){
 const intro=stage==='intro',done=stage==='done',wide=W/H>1.48;
 let z=Math.max(W/1536,H/1024);

 if(W/H<1.17)z=Math.max(W/1536,Math.min(H/1024,W/870));
 const sceneH=1024*z,sceneW=1536*z;
 const offsetY=sceneH<H?(H-sceneH)*(intro?.51:.43):clamp(H*(intro?.68:.66)-z*764,H-sceneH,0);
 const left=clamp(W*.5-z*(wide&&!intro?925:800),W-sceneW,0);
 ctx.fillStyle='#193e37';ctx.fillRect(0,0,W,H);
 if(sceneH<H){
  const sky=ctx.createLinearGradient(0,0,0,offsetY);
  sky.addColorStop(0,'#1c5e87');sky.addColorStop(1,'#73bcf4');ctx.fillStyle=sky;ctx.fillRect(0,0,W,offsetY+1);
  ctx.fillStyle='#fffbda99';
  for(let i=0;i<8;i++){let a=((i*173+time*3)%(W+110))-65,b=offsetY*(.15+(i*53%70)/100);ctx.fillRect(a,b,68,4);ctx.fillRect(a+10,b-5,33,6)}
  ctx.fillStyle='#47612b';ctx.fillRect(0,offsetY+sceneH-1,W,H);
  
  
 }
 ctx.save();ctx.translate(left,offsetY);ctx.scale(z,z);ctx.drawImage(home,0,0);
 const bob=Math.sin(time*4)*3;
 if(intro){
  bike(605,898,322,1,0);actor(6,990,875,193+bob);heart(976,644+bob,43);
 }else{
  const open=['arrival','hello','pet','enter','gate'].includes(stage),inside=!open||stage==='gate';
  actor(5,404,824,202);
  if(inside)actor(8,850,624,146+bob);
  if(stage==='enter'){
   let f=clamp(t/1.04,0,1);if(f===1)actor(8,850,624,146+bob);else actor(7,843-33*Math.sin(f*Math.PI),875-251*f-Math.abs(Math.sin(t*11))*9,185-39*f)
  }
  if(inside)actor(3,727,612,224+bob*.4);
  if(stage==='enter'){
   let f=clamp((t-.6)/1.2,0,1);
   actor(3,625+102*f+108*Math.sin(f*Math.PI),866-254*f+4*Math.sin(f*19),302-78*f)
  }
  gate(open?0:stage==='closing'?clamp(t/.54,0,1):1);
  if(stage==='pet')actor(4,689,852,248);
  else if(!inside&&stage!=='enter')actor(3,stage==='arrival'?478+147*Math.min(1,t/1.1):625,866,302+bob*.45);
  if(!inside&&stage!=='enter')actor(stage==='pet'?8:6,stage==='pet'?845:875,874,185+bob);
  for(let [d,delay] of hearts){let f=(t-delay)%2.4;if(f>0){ctx.globalAlpha=1-f/2.4;heart(808+d+10*Math.sin(f*3),(done?476:646)-f*112,27+f*6)}}ctx.globalAlpha=1;
 }
 if(!intro&&(['gate','closing','talk','bye','done'].includes(stage)||stage==='enter'&&t>1.61)){
  ctx.drawImage(home,658,578,89,158,658,578,89,158);
  ctx.drawImage(home,878,578,88,158,878,578,88,158)
 }
 ctx.restore();
 if(sceneH<H){
  const base=offsetY+sceneH;
  let grad=ctx.createLinearGradient(0,base-48,0,H);grad.addColorStop(0,'#36512b00');grad.addColorStop(48/(H-base+48),'#36512b');grad.addColorStop(1,'#132d27');
  ctx.fillStyle=grad;ctx.fillRect(0,base-48,W,H-base+48)
 }
}
function loop(ms){
 let dt=Math.min(.05,(ms-(loop.last||ms))*.001);loop.last=ms;
 if(!paused){update(dt);ctx.clearRect(0,0,W,H);if(stage==='ride')roadScene();else homeScene()}
 requestAnimationFrame(loop)
}
Promise.all(['otthon','szereplok','kerekpar','utcak'].map(src=>new Promise((resolve,reject)=>{let i=new Image;i.onload=()=>resolve(i);i.onerror=reject;i.src=src+'.png'}))).then(([a,b,c,d])=>{
 home=a;fig=b;cycle=c;world=buildMap(d);action.disabled=false;go('intro');requestAnimationFrame(loop)
}).catch(e=>{console.error(e);action.textContent='Betöltési hiba – frissítsd az oldalt'})

