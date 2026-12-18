'use strict';
const $=id=>document.getElementById(id),canvas=$('screen'),ctx=canvas.getContext('2d'),
action=$('action'),dialog=$('dialog'),title=$('title'),pad=$('pad'),knob=$('knob'),pedal=$('pedal');
let W,H,dpr,world,home,fig,cycle,stage='load',paused=false,time=0,t=0,x=startX,y=startY,dist=0,dir=0,hold=false,stick=null,tap=null,joy=[0,0],keys=new Set(),audio,mute=false,hearts=[],lastTick=0;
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
function pause(on){if(['load','intro','done'].includes(stage)||expired)return;$('guide').textContent=stage==='ride'?'Tekerés és fék egy koppintásra vagy szóközzel. A nyilakkal válts oldalt, WASD-vel vagy a karral tekerj szabadon! Minden hiba egy szív. A cicánál fékezz, a kocsi elől térj ki! A három csillagért érj oda 40 mp alatt, kerülj ki 8 akadályt sorban és őrizd meg mindhárom szíved!':stage==='chase'?'Sétálj a karral, a nyilakkal vagy koppintással. Állj a mozgó körbe Szofi mögött. Amikor zöldre vált, nyomd meg a Terelés gombot vagy az E-t! A virsli néhány másodpercre megállítja Szofit.':'A sárga gombbal vagy a szóközzel folytathatod.';paused=on;show('pauseBox',on);release()}
$('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);$('restart').onclick=()=>{pause(false);go('intro')};
addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)})

let atlas,nav,events,warning,elapsed,escapes,saves,slow,notice,until,autoWait;
let lady,dog,walkTo,lure,called,gateLimit,walkTransform;
const help=$('help'),call=$('call');
function message(text,duration=2.3){notice=text;until=time+duration}
function clockLabel(){let n=Math.floor(elapsed);return Math.floor(n/60)+' p '+String(n%60).padStart(2,'0')+' mp'}
function go(next){
 release();stage=next;t=0;hearts=[];until=0;
 const intro=next==='intro',ride=next==='ride',finish=next==='done',chase=next==='chase',moving=chase||ride;
 show('title',intro);show('task',moving||next==='gate');show('pause',!intro&&!finish);
 show('ride',moving);show('help',moving);show('shade',!moving);
 show('lanes',ride);show('score',ride);show('easy',intro);show('timeout',false);expired=false;
 pedal.classList.remove('braking');$('task').classList.remove('hit');show('call',chase);call.disabled=false;pedal.disabled=false;pedal.textContent=ride?'Tekerés':'Virsli 🌭';
 show('action',!moving&&!['arrival','enter','escape','closing'].includes(next));
 $('bottom').classList.toggle('talking',!intro&&!moving);$('task').classList.toggle('danger',next==='gate');
 show('dialog',!intro&&!moving);dialog.classList.toggle('results',finish);
 const lines={
 intro:['','','Időfutam · 40 mp'],
 arrival:['','Szofi?! Hát te hogy kerültél ki?'],
 hello:['A kapu előtt','Szofi, te kis csavargó! Gyere ide!','Megsimogatom'],
 pet:['Szofi','Vau! Vau! Még egy kis fogócska?','Gyere be, kincsem!'],
 enter:['','Szofi beszalad az udvarra.'],
 gate:['A kiskapu','Gyorsan, mielőtt újra kiszökik!','Becsukom a kaput'],
 escape:['Hoppá!','Szofi megint kiszökött!'],
 closing:['','Katt!'],
 talk:['Az udvaron','Szofi még vár rád a kerítésnél.','Beszélek Szofival'],
 bye:['','Most már itthon vagyunk, Szofikám!','Jó kislány vagy! ♥'],
 done:['Hazaértetek!','Szofi boldog, a kapu zárva. ♥','Újra játszom']
 };
 if(lines[next]){let [speaker,text,label]=lines[next];dialog.innerHTML=(speaker?'<small>'+speaker+'</small>':'')+text;action.textContent=label||''}
 if(ride){
  x=startX;y=startY;dir=1;elapsed=dist=escapes=saves=slow=autoWait=0;
  raceTime=0;started=false;streak=record=mistakes=0;lives=3;hitT=0;hold=false;lane=offset=0;vertical=false;lookX=lookY=0;bikeX=x;bikeY=y;boundary=0;
  events=hazards();nav=navigation(x,y);warning=null;
  tune(523,659,784);rideHud()
 }
 if(chase){
  lady={x:650,y:930,face:1};dog={x:946,y:998,face:1,sniff:0,run:0,dx:0,dy:0};ready=false;herded=0;freeze=0;snacks=timed?1:3;whistle=0;lastTurn=0;targetDog();
  walkTo=null;lure=false;called=0;message('Állj a sárga körbe! Amikor zöld, nyomd meg a Terelést!',4);chaseHud()
 }
 if(next==='pet'||finish){tune(523,659,784,1047);for(let i=0;i<14;i++)hearts.push([Math.random()*180-90,Math.random()*1.7])}
 if(next==='gate'){gateLimit=(timed?3.5:6)+escapes*2;gateHud()}
 if(next==='closing'){play(230,.17);play(154,.14,.12)}
 if(next==='talk')tune(660,880);
 if(next==='arrival')tune(784,659);
 if(next==='escape'){escapes++;tune(440,349,294)}
 if(finish){
  const stars=Number(timed&&raceTime<=40)+Number(record>=8)+Number(lives===3);
  const stats=[['Bicikliút',raceTime.toFixed(1)+' mp'],['Hibátlan sorozat',record+' db'],['Megmaradt szívek',lives+' / 3'],['Újabb szökések',escapes],['Idegösszeomlások',escapes+mistakes],['Szofi boldogsága','100% ♥']];
  dialog.innerHTML+='<div id="report"><div>Csillagok <b class="stars">'+'★'.repeat(stars)+'☆'.repeat(3-stars)+'</b></div>'+stats.map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('')+'</div>'
 }
}
function interact(){
 wake();if(paused||expired)return;if(stage==='intro')timed=true;
 const next={intro:'ride',hello:'pet',pet:'chase',gate:'closing',talk:'bye',bye:'done',done:'ride'}[stage];
 if(next){play(660);go(next)}
}
action.onclick=interact;
call.onclick=callDog;
pedal.onclick=()=>stage==='chase'?sausage():toggleRide();
$('easy').onclick=()=>{wake();timed=false;go('ride')};
$('retry').onclick=()=>{go('ride')};
$('practice').onclick=()=>{if(lives===0){if(!timed){go('intro');return}timed=false;go('ride');return}timed=false;expired=false;show('timeout',false);hold=true;rideHud()};
$('minus').onclick=()=>steerLane(-1);$('plus').onclick=()=>steerLane(1);
function bindHold(el,down,move,up){
 el.addEventListener('pointerdown',e=>{if(paused||expired||(stage!=='ride'&&(stage!=='chase'||el===pedal)))return;e.preventDefault();el.setPointerCapture(e.pointerId);down(e)});
 el.addEventListener('pointermove',e=>{if(el.hasPointerCapture(e.pointerId))move(e)});
 el.addEventListener('lostpointercapture',up)
}
function steer(e){
 const b=pad.getBoundingClientRect(),a=e.clientX-b.x-b.width/2,beta=e.clientY-b.y-b.height/2,r=Math.max(b.width*.31,Math.hypot(a,beta));
 joy=[a/r,beta/r];knob.style.transform='translate('+joy[0]*b.width*.29+'px,'+joy[1]*b.height*.29+'px)'
}
bindHold(pad,e=>{stick=e.pointerId;steer(e)},steer,()=>{stick=null;joy=[0,0];knob.style.transform=''})

function touchWalk(e){
 if(stage==='ride'){if(hold){steerLane(vertical?(e.clientX<camera().cx?-1:1):(e.clientY<camera().cy?-1:1))}else tap=[e.clientX,e.clientY];return}
 if(!walkTransform)return;
 const {z,ox,oy}=walkTransform;
 let u=(e.clientX-ox)/z,v=(e.clientY-oy)/z;
 if(Math.hypot(u-zone[0],v-zone[1])<zone[2]+28)walkTo=zone.slice(0,2);
 else walkTo=[clamp(u,211,1379),clamp(v,767,1200)]
}
bindHold(canvas,touchWalk,touchWalk,()=>tap=null);
canvas.addEventListener('click',e=>{if(['hello','pet','gate','talk','bye'].includes(stage)&&t>.38&&Math.abs(e.clientX-W*.52)<Math.min(W*.32,240)&&Math.abs(e.clientY-H*.53)<H*.29)interact()});
addEventListener('keydown',e=>{
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause(!paused);return}
 if(paused)return;
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Enter','Space','KeyE'].includes(e.code))return;
 e.preventDefault();if(e.repeat)return;
 if(stage==='ride'){
  if(expired){if(e.code==='Enter')$('retry').click();return}
  if(e.code==='KeyE')return;
  if(['Space','Enter'].includes(e.code)){toggleRide();return}
  if(e.code.startsWith('Arrow')&&(hold)){
   if(vertical?['ArrowLeft','ArrowRight'].includes(e.code):['ArrowUp','ArrowDown'].includes(e.code))steerLane(['ArrowUp','ArrowLeft'].includes(e.code)?-1:1);
   return
  }
 }
 if(stage==='chase'&&e.code==='KeyE'){callDog();return}
 if(stage==='chase'&&['Enter','Space'].includes(e.code)){sausage();return}
 if(stage!=='ride'&&['Enter','Space','KeyE'].includes(e.code)){interact();return}
 keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
function direction(){
 const key=(a,b)=>+(keys.has(a)||keys.has(b));
 const a=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA')+joy[0],b=key('ArrowDown','KeyS')-key('ArrowUp','KeyW')+joy[1];
 const l=Math.max(1,Math.hypot(a,b));return [a/l,b/l]
}
function meter(name,hint,f){
 $('road').textContent=name;$('hint').textContent=hint;
 $('progress').firstElementChild.style.width=clamp(f*100,0,100)+'%'
}
function gateHud(){
 const left=gateLimit-t;
 meter('Kiskapu',Math.ceil(left)+' mp van hátra',left/gateLimit)
}
function update(dt){
 if(expired)return;time+=dt;t+=dt;
 if(!['intro','load','done','closing','talk','bye'].includes(stage))elapsed+=dt;
 if(stage==='ride')rideUpdate(dt);
 else if(stage==='chase')chaseUpdate(dt);
 else if(stage==='arrival'&&t>1.3)go('hello');
 else if(stage==='enter'&&t>1.8)go('gate');
 else if(stage==='gate'){
  if(Math.ceil(gateLimit-t)!==Math.ceil(gateLimit-t+dt))play(520,.16);
  if(t>gateLimit)go('escape');else gateHud()
 }
 else if(stage==='escape'&&t>1.45)go('chase');
 else if(stage==='closing'&&t>.62)go('talk')
}


let timed=true,expired=false,raceTime,started,lives,streak,record,mistakes,hitT,boundary;
let lane,offset,vertical,bikeX,bikeY,lookX=0,lookY=0;
function hazards(){
 const all=[];
 // Az előjel a képernyő szerinti felső/bal és alsó/jobb oldalt jelenti.
 function add(segment,...items){
  const road=paths[segment],{A,B,len}=road;
  const u=(B[0]-A[0])/len,v=(B[1]-A[1])/len,vert=Math.abs(v)>Math.abs(u);
  for(let [f,type,side=0] of items){
   const [a,b]=mix(A,B,f),off=side*road.w*.18;
   all.push({x:a+(vert?off:0),y:b+(vert?0:off),u,v,vert,side,type,road,done:false,cat:0,run:0,dx:0,dy:0})
  }
 }
 add('bolt-sz',[.61,'gödör',-1]);
 add('sz-alk',[.24,'víz',1],[.75,'auto',-1]);
 add('alk-bem',[.25,'kocsi',1],[.52,'gödör',-1],[.86,'cica']);
 add('bem-kl',[.17,'auto',1],[.42,'víz',-1],[.71,'kocsi',1],[.89,'gödör',-1]);
 add('kl-k1',[.095,'víz',1],[.24,'auto',1],[.4,'cica'],[.56,'gödör',-1],[.72,'kocsi',1],[.9,'víz',-1]);
 add('k1-mu',[.31,'gödör',1],[.77,'auto',-1]);
 add('bolt-m1',[.18,'víz',1],[.38,'kocsi',-1],[.62,'gödör',1],[.86,'auto',-1]);
 add('m1-m2',[.13,'cica'],[.33,'auto',1],[.5,'víz',-1],[.72,'kocsi',1],[.87,'gödör',-1]);
 add('m2-s2',[.29,'gödör',1],[.7,'víz',-1]);add('s2-a2',[.54,'kocsi',1]);
 add('a2-b2',[.19,'víz',-1],[.49,'cica'],[.79,'auto',1]);add('b2-bend',[.18,'gödör',-1],[.54,'kocsi',1],[.81,'víz',-1]);
 add('haza-k3',[.51,'gödör',1]);
 add('bem-b1',[.1,'víz',1],[.27,'gödör',-1],[.43,'cica'],[.61,'auto',1],[.8,'víz',-1],[.92,'gödör',1]);
 add('b1-b2',[.18,'gödör',-1],[.44,'cica'],[.8,'víz',1]);add('b1-k1',[.2,'gödör',1],[.47,'auto',-1],[.79,'víz',1]);
 for(let id of ['sz-s1','s1-s2','alk-a1','a1-a2','ga-g1']){
  add(id,[.14,'gödör',1],[.34,'víz',-1],[.59,id==='alk-a1'?'kocsi':'cica',id==='alk-a1'?1:0],[.83,'auto',1])
 }
 add('mu-g4',[.2,'víz',1],[.5,'gödör',-1],[.78,'víz',1]);add('k1-g0',[.23,'gödör',-1],[.66,'auto',1]);
 add('kl-ga',[.35,'kocsi',1],[.6,'cica'],[.84,'víz',-1]);
 add('m1-s1',[.55,'auto',1]);add('s1-a1',[.4,'víz',-1]);add('a1-p',[.47,'gödör',1]);add('j2-b1',[.49,'cica']);
 add('g1-g2',[.44,'víz',-1]);
 // A következő körben változhat a szabad oldal.
 for(const e of all.slice(3))if(e.side&&e.type!=='kocsi'&&Math.random()<.25){
  const shift=-e.side*e.road.w*.36;e.side*=-1;
  if(e.vert)e.x+=shift;else e.y+=shift
 }
 return all
}
function toggleRide(){
 if(stage!=='ride'||paused||expired)return;
 wake();hold=!hold;started=true;tap=null;play(hold?670:310,.12);
 if(!hold)message('Fék! Induláshoz újra Tekerés.',1.1);else until=0;
 rideHud()
}
function steerLane(side){
 if(stage!=='ride'||paused||expired)return;
 lane=side;play(side<0?472:520,.1,0,.03)
}
function endRace(noLife){
 expired=true;release();tune(392,330,262);rideHud();$('modeTitle').textContent=timed?'Időfutam':'Gyakorlás';
 $('reason').textContent=noLife?'Elfogyott a három szíved!':'Lejárt a 40 másodperc!';
 $('advice').textContent='Legjobb sorozatod '+record+'. '+(noLife?'Válts a szabad oldalra a nyilakkal, a cicánál fékezz!':'Próbáld újra vagy tekerj tovább óra nélkül!');
 $('retry').textContent=timed?'Újra a bolttól':'Újabb gyakorlás';
 $('practice').textContent=noLife?(timed?'Gyakorlás óra nélkül':'Vissza a főmenübe'):'Folytatás óra nélkül';
 show('timeout',true)
}
function success(){
 saves++;streak++;record=Math.max(record,streak);play(510+Math.min(streak,10)*39,.19);
 if(streak%4===0){message(streak+' hibátlan egymás után!',.82);tune(660,880)}
}
function crash(e){
 e.done=true;streak=0;mistakes++;lives--;slow=.42;hitT=.56;
 play(158,.23);play(92,.32,.085);
 message(({gödör:'Kátyú',víz:'Pocsolya',auto:'Parkoló autó',kocsi:'Szemből jövő autó',cica:'Késői fékezés'})[e.type]+'  −1 ♥',.84);
 if(lives<=0)endRace(true)
}
function camera(){
 let z=clamp(Math.min(W/502,H/526),.5,1.44);
 const start=Math.max(0,1-Math.hypot(x-startX,y-startY)/340);
 return {z,cx:W*.5-Math.min(W*.25,148*z)*start-lookX*W*.13*(1-start),cy:H*.46-lookY*H*.105}
}
function rideHud(){
 let hint=nav.left<360?'Az ott Szofi?!':dist<70?'Irány haza!':'Kövesd a sárga utat!';
 if(warning)hint=({auto:'Parkoló autó',víz:'Pocsolya',gödör:'Kátyú',cica:'Cica! Fékezz!',kocsi:'Autó szemből!'})[warning.type];
 if(warning?.side){
  const pos=warning.vert?(warning.side<0?'balra':'jobbra'):(warning.side<0?'fent':'lent');
  hint=({auto:'Parkoló autó',víz:'Pocsolya',gödör:'Kátyú',kocsi:'Jön egy autó'})[warning.type]+' '+pos;
 }
 if(hitT>0)hint=notice;
 meter(dist<75?'Péksarok ABC':nav.road.name,hint,1-nav.left/cost.bolt);
 $('clock').textContent=timed?Math.ceil(Math.max(0,40-raceTime))+' mp':Math.floor(raceTime)+' mp';
 $('lives').textContent='♥'.repeat(lives)+'♡'.repeat(3-lives);
 $('chain').textContent='★ '+streak;
 $('task').classList.toggle('hit',hitT>0);
 $('clock').classList.toggle('late',timed&&raceTime<40&&raceTime>=30);
 const arrows=vertical?['←','→']:['↑','↓'],labels=vertical?['Balra','Jobbra']:['Felfelé','Lefelé'];
 for(let i=0;i<2;i++){
  const el=$(i?'plus':'minus');
  if(el.textContent!==arrows[i])el.textContent=arrows[i];
  el.ariaLabel=labels[i];el.classList.toggle('selected',lane===(i?1:-1))
 }
 pedal.classList.toggle('braking',hold);pedal.textContent=hold?'Fék':'Tekerés';
 const cat=warning?.type==='cica';
 help.classList.toggle('urgent',cat||hitT>0||boundary>0);
 help.textContent=boundary>0?'Pályahatár • Fordulj vissza!':cat?(hold?'Fékezz, amíg átszalad!':'Várd meg a cicát!'):
 time<until?notice:!started?'Koppints a Tekerésre! A nyilakkal válts a szabad oldalra.':
 !hold&&!tap&&!stick&&!keys.size?'Indulás a Tekerés gombbal vagy a szóközzel.':
 dist<470?'Kerülj a szabad oldalra a nyilakkal!':warning?.type==='kocsi'?'Autó jön szemből!':''
}

function rideUpdate(dt){
 let ox=x,oy=y,[dx,dy]=direction(),{cx,cy}=camera();
 if(tap){dx=tap[0]-cx;dy=tap[1]-cy;let a=Math.hypot(dx,dy);if(a<12)dx=dy=0;else{dx/=a;dy/=a}}
 slow-=dt;autoWait-=dt;hitT-=dt;boundary-=dt;
 const manual=Math.hypot(dx,dy)>.12;
 if(manual){started=true;hold=false;lane=0}
 if(started)raceTime+=dt;
 if(timed&&raceTime>=40){endRace(false);return}
 const speed=timed?193+Math.min(streak,8)*4:146;
 const step=dt*(slow>0?speed*.53:speed);
 if(autoWait<=0){
  if(manual){
   let a=x+dx*step,b=y+dy*step;
   const valid=(u,v)=>{let n=nearest(u,v);return n.d<n.road.w*.5-3};
   if(valid(a,b)){x=a;y=b}
   else if(valid(a,y)&&Math.abs(a-x)>.01)x=a;
   else if(valid(x,b))y=b;
   else{
    const n=nearest(a,b);
    let r=(n.road.w*.5-4)/n.d;
    x=n.p[0]+(a-n.p[0])*r;y=n.p[1]+(b-n.p[1])*r
   }
   if(exits.some(({A,B,len})=>(dx*(B[0]-A[0])+dy*(B[1]-A[1]))/len>.5&&Math.hypot(x-A[0],y-A[1])<92&&Math.hypot(x-ox,y-oy)<step*.4))boundary=.75
  }else if(hold)[x,y]=along(nav.route,step)
 }
 nav=navigation(x,y);
 const moved=Math.hypot(x-ox,y-oy);dist+=moved;
 if(moved>.06){
  dir=Math.abs(x-ox)>Math.abs(y-oy)?(x>ox?1:3):(y>oy?0:2);
  if(time-lastTick>.24){lastTick=time;play(140,.07,0,.019)}
 }
 let vert=Math.abs(nav.road.B[1]-nav.road.A[1])>Math.abs(nav.road.B[0]-nav.road.A[0]);
 if(vert!==vertical){vertical=vert;offset=lane=0}
 const goal=lane*nav.road.w*.305;
 offset+=clamp(goal-offset,-dt*315,dt*315);
 const offPoint=[x+(vertical?offset:0),y+(vertical?0:offset)];
 const n=nearest(...offPoint);
 if(n.d<n.road.w/2){[bikeX,bikeY]=offPoint}else{bikeX=x;bikeY=y}
 lookX+=((dir===1?1:dir===3?-1:0)-lookX)*Math.min(1,dt*6);
 lookY+=((dir===0?1:dir===2?-1:0)-lookY)*Math.min(1,dt*6);
 warning=null;let closest=Infinity;
 for(let e of events){
  if(e.done&&e.type!=='kocsi')continue;
  const car=e.type==='kocsi';
  let a=e.x-x,b=e.y-y;
  const longitudinal=a*e.u+b*e.v,side=Math.abs(b*e.u-a*e.v);
  let ahead=Math.abs(longitudinal);
  if(car){
   if(!e.run&&ahead<268&&side<e.road.w*.8&&vertical===e.vert&&moved>.01&&((x-ox)*e.u+(y-oy)*e.v)*longitudinal>0){
    const sign=-Math.sign(longitudinal);
    e.dx=e.u*sign;e.dy=e.v*sign;e.run=.001
   }
   if(e.run){
    if(e.run>345){e.done=true;continue}
    const step=(timed?83:57)*dt;
    e.x+=e.dx*step;e.y+=e.dy*step;e.run+=step;
    ahead=Math.abs((e.x-x)*e.u+(e.y-y)*e.v)
   }
   if(e.done)continue
  }
  if(side>e.road.w*.79||ahead>277)continue;
  const cat=e.type==='cica';
  if(cat){
   if(!e.cat&&ahead<222)e.cat=.001;
   if(e.cat){
    e.cat+=dt;
    if(e.cat>=1.55){e.done=true;success();message('A cica átért! Tekerés!',.6);continue}
    if(ahead<49){autoWait=1.6-e.cat;crash(e);if(expired)return;continue}
   }
  }
  if(ahead<closest&&ahead<(car?268:221)&&(e.vert===vertical||ahead<95)){warning=e;closest=ahead}
  if(cat)continue;
  if(ahead<(car||e.type==='auto'?36:18)){
   // A kerekek helyzete számít, a sávváltásnak a találkozásig be kell fejeződnie.
   const cross=e.vert?bikeX-e.x:bikeY-e.y;
   e.done=true;
   if(cross*e.side < -e.road.w*.32)success();
   else{crash(e);if(expired)return}
   if(warning===e)warning=null;
  }
 }
 if(Math.hypot(x-homeX,y-homeY)<57){go('arrival');return}
 rideHud()
}

let herded=0,freeze=0,snacks=1,whistle=0,lastTurn=0,zone,ready=false;
function targetDog(){
 const d=dog;
 let dx=d.x-811,dy=d.y-753,len=Math.max(1,Math.hypot(dx,dy));
 const size=(timed?101-herded*9:123)+Math.min(43,Math.max(0,t-lastTurn-8)*3);
 zone=[clamp(d.x+dx/len*161,252,1315),clamp(d.y+dy/len*154,862,1154),size];
 ready=Math.hypot(lady.x-zone[0],lady.y-zone[1])<size&&d.run<=0&&whistle<=0&&herded<3
}
function callDog(){
 if(stage!=='chase'||paused||dog.run>0||whistle>0)return;
 if(!ready){message('Állj a körbe Szofi mögött!',1.2);play(240);return}
 herded++;freeze=0;dog.sniff=0;lastTurn=t;dog.run=1;dog.from=[dog.x,dog.y];
 dog.to=herded===3?[812,788]:[herded===1?492:1010,herded===1?954:865];
 whistle=.55;walkTo=null;ready=false;tune(587,784,880);
 message(['','Szép volt! Most a másik oldalról!','Még egy terelés!','Futás a kapuhoz!'][herded],1.3);
 chaseHud()
}
function sausage(){
 if(stage!=='chase'||paused||dog.run>0||freeze>0||snacks<=0)return;
 snacks--;freeze=3.1;tune(784,659);message('Szofi megállt. Most kerülj mögé!',2.3)
}
function chaseHud(){
 meter('Terelés  '+herded+' / 3',ready?'Most! Szólj Szofinak!':dog.run>0?'Fut a kapu felé!':freeze>0?'Megállt a virsliért!':'Kerülj Szofi mögé!',herded/3);
 call.disabled=dog.run>0||whistle>0;call.textContent=ready?'Terelés!':'Terelés';call.classList.toggle('ready',ready);
 pedal.textContent=freeze>0?'Virsli · '+Math.ceil(freeze)+' mp':'Virsli × '+snacks;
 pedal.disabled=snacks===0||freeze>0||dog.run>0;
 help.classList.toggle('urgent',false);
 help.textContent=ready?'Jó helyen vagy! Nyomd meg a Terelést!':time<until?notice:
 'Koppints a sárga körbe, majd terelj, amikor zöldre vált!'
}

function chaseUpdate(dt){
 let [a,b]=direction(),p=lady,d=dog;
 if(Math.hypot(a,b)>.1)walkTo=null;
 else if(walkTo){
  let dx=walkTo[0]-p.x,dy=walkTo[1]-p.y,len=Math.hypot(dx,dy);
  if(len<12)walkTo=null;else{a=dx/len;b=dy/len}
 }
 p.walk=Math.hypot(a,b)>.1;
 p.x=clamp(p.x+a*dt*387,211,1379);p.y=clamp(p.y+b*dt*387,767,1200);
 if(Math.abs(a)>.05)p.face=Math.sign(a);
 freeze=Math.max(0,freeze-dt);whistle-=dt;
 const old=d.x;
 if(d.run>0){
  d.run=Math.max(0,d.run-dt*1.12);
  [d.x,d.y]=mix(d.from,d.to,1-d.run);
  d.y-=Math.sin(d.run*Math.PI)*51;
  if(!d.run&&herded===3){go('enter');return}
 }else if(!freeze){
  const phase=t-lastTurn;
  const speed=(timed?1:.66)*(phase>10?.66:1);
  d.dx+=dt*speed*(1.55+herded*.56);
  d.sniff=Math.cos(d.dx*1.4)<-.80?1:0;
  if(!d.sniff){
   const center=[1010,547,958][herded];
   const tx=center+155*Math.sin(d.dx)+29*Math.cos(d.dx*2.7),ty=1019-herded*62+52*Math.cos(1.48*d.dx);
   const v=(timed?201:126)*dt;
   d.x+=clamp(tx-d.x,-v,v);d.y+=clamp(ty-d.y,-v,v)
  }
 }
 d.walk=Math.abs(d.x-old)>.25;d.face=d.walk?Math.sign(d.x-old):Math.sign(p.x-d.x);
 lure=freeze>0;called=0;targetDog();chaseHud()
}
function chaseScene(){
 const z=Math.min(W/1320,H/955),ox=W*.5-798*z,oy=H*(W<H?.51:.46)-865*z;
 walkTransform={z,ox,oy};
 ctx.fillStyle='#193e37';ctx.fillRect(0,0,W,H);
 ctx.save();ctx.translate(ox,oy);ctx.scale(z,z);
 const l=-ox/z,r=(W-ox)/z,b=(H-oy)/z;
 if(oy>0){const sky=ctx.createLinearGradient(0,-oy/z,0,0);sky.addColorStop(0,'#1c5e87');sky.addColorStop(1,'#83cef5');ctx.fillStyle=sky;ctx.fillRect(l,-oy/z,r-l,oy/z+1)}
 ctx.drawImage(home,0,0);
 // A fű folytatódik az érintőgombok mögött is.
 ctx.save();ctx.translate(0,2047);ctx.scale(1,-1);ctx.drawImage(home,0,850,1536,174,0,850,1536,174);ctx.restore();
 ctx.drawImage(home,0,850,1536,173,0,1196,1536,173);
 const fade=ctx.createLinearGradient(0,1070,0,Math.max(1380,b));
 fade.addColorStop(0,'#45642c00');fade.addColorStop(Math.min(1,280/(Math.max(1380,b)-1070)),'#365327');fade.addColorStop(1,'#152f29');
 ctx.fillStyle=fade;ctx.fillRect(0,1070,1536,Math.max(0,b-1070));
 if(l<0||r>1536){
  for(let i of [0,1536]){
   const edge=ctx.createLinearGradient(i===0?135:1401,0,i,0);
   edge.addColorStop(0,'#193e3700');edge.addColorStop(1,'#193e37');ctx.fillStyle=edge;
   ctx.fillRect(i===0?0:1401,0,136,Math.max(1410,b))
  }
  for(let side of [-1,1])for(let i=0;i<5;i++){
   let edge=side<0?0:1536;
   sprite(atlas,[5,635,320,312],edge+side*(135+215*i),823-(i%2)*89,442);
   sprite(atlas,[12,974,295,231],edge+side*(125+235*i),1021-(i%2)*35,257)
  }
 }
 for(let i=0;i<78;i++){
  const a=140+(i*313)%1320,k=1025+(i*71)%231;
  ctx.fillStyle=i%6?'#9aba5255':'#f3d16b';ctx.fillRect(a,k,9,4);ctx.fillRect(a+2,k-4,4,5)
 }
 actor(5,259,807,160);
 function ring(a,k,r,c){ctx.strokeStyle=c;ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(a,k,r,r*.44,0,0,7);ctx.stroke()}
 ring(812,771,91,'#ffec83');arrow(812,654+13*Math.sin(time*5),Math.PI/2,4.2);
 if(walkTo)ring(...walkTo,33,'#fff2ca');
 if(dog.run<=0){
  const [a,k,r]=zone;
  ctx.fillStyle=ready?'#22d880ac':'#f1ae1390';ctx.beginPath();ctx.arc(a,k,r,0,Math.PI*2);ctx.fill();
  ctx.lineWidth=13;ctx.strokeStyle='#322737bb';ctx.stroke();ctx.lineWidth=8;
  ctx.strokeStyle=ready?'#84ffd1':'#fff79d';ctx.stroke();
  ctx.fillStyle='#fff7c0';ctx.font='900 57px system-ui';ctx.textAlign='center';ctx.fillText(ready?'✓':''+(herded+1),a,k+18)
 }
 const woman=()=>{
  let h=247+(lady.walk?7*Math.sin(t*21):0);
  ring(lady.x,lady.y,55,'#8deecf');actor(3,lady.x,lady.y,h,lady.face<0);
  if(lure){ctx.font='66px system-ui';ctx.textAlign='center';ctx.fillText('🌭',lady.x+lady.face*70,lady.y-113)}
 };
 const setter=()=>{
  const sit=lure;
  actor(sit?8:6,dog.x,dog.y-(dog.walk?12*Math.abs(Math.sin(t*15)):0),sit?165:142+4*Math.sin(t*8),dog.face>0);
  if(lure||ready)heart(dog.x,dog.y-183,32);
 };
 if(dog.y>lady.y){woman();setter()}else{setter();woman()}
 ctx.restore();
 if(dog.sniff>0&&!lure&&!ready)badge(ox+dog.x*z,oy+(dog.y-222)*z,'Szimat…');
 if(!dog.walk&&!lure&&!ready&&dog.sniff<=0)badge(clamp(ox+dog.x*z,48,W-48),oy+(dog.y-222)*z,'Vau!')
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

function arrow(a,b,angle,k=1){
 ctx.save();ctx.translate(a,b);ctx.rotate(angle);ctx.scale(k,k);
 ctx.beginPath();ctx.moveTo(-7,-12);ctx.lineTo(9,0);ctx.lineTo(-7,12);
 ctx.strokeStyle='#56402c';ctx.lineJoin='round';ctx.lineWidth=10;ctx.stroke();ctx.strokeStyle='#ffdc59';ctx.lineWidth=6;ctx.stroke();ctx.restore()
}
function renderEvent(e){
 if(e.done&&e.type==='cica')return;
 ctx.save();ctx.translate(e.x,e.y);
 const oval=(x,y,w,h,c)=>{ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,7);ctx.fillStyle=c;ctx.fill()};
 if(e.type==='kocsi'){
  const dirX=e.dx||-e.u,dirY=e.dy||-e.v;
  if(e.run>345){ctx.restore();return}
  if(e.run>280)ctx.globalAlpha=(345-e.run)/65;
  const r=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const lamp=(x,y)=>{oval(x,y,11,10,'#ffec7080');oval(x,y,6,5,'#fff8bc')};
  if(e.vert){
   ctx.scale(1,dirY<0?1:-1);
   oval(0,0,29,44,'#1c202c55');
   for(let a of [-27,18])for(let b of [-30,13])r(a,b,10,19,'#222132');
   r(-23,-40,46,80,'#41232d');r(-20,-38,40,75,'#bf3e36');r(-17,-35,34,11,'#eb6950');
   r(-18,-23,36,39,'#252b40');r(-15,-21,30,16,'#7ab7c5');r(-13,-3,26,12,'#dc5741');
   r(-20,-37,40,3,'#893234');lamp(-14,-36);lamp(14,-36)
  }else{
   if(dirX>0)ctx.scale(-1,1);
   for(let i=0;i<3;i++)r(38+i*6,-15+i*8,16,2,'#fff3c780');
   oval(0,5,50,12,'#2c243a55');
   r(-48,-24,95,32,'#52232f');r(-27,-43,58,27,'#52232f');
   r(-45,-21,90,25,'#d74836');r(-24,-40,53,24,'#ed5a44');
   r(-21,-37,46,15,'#2d4560');r(-18,-36,37,5,'#7bbbd0');r(-2,-39,4,19,'#bc3a2f');
   r(-44,-19,84,5,'#ff8650');r(-49,-6,95,5,'#9b302f');
   for(let i of [-28,27]){oval(i,4,11,12,'#262531');oval(i,4,6,6,'#acacac');oval(i,4,3,3,'#585664')}
   lamp(-44,-13)
  }
 }else if(e.type==='auto'){
  sprite(atlas,[957,982,321,222],0,18,59);
 }else if(e.type==='cica'){
  const phase=e.cat/1.55,p=94-186*phase;
  ctx.translate(-e.v*p,e.u*p);if(e.v===0&&e.u>0)ctx.scale(-1,1);
  oval(0,7,23,6,'#25223160');
  ctx.translate(0,-Math.abs(Math.sin(phase*30))*6);
  ctx.strokeStyle='#682e24';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(-11,-9);ctx.quadraticCurveTo(-31,-10,-20,-28);ctx.stroke();
  oval(0,-8,17,11,'#5c3229');oval(0,-8,15,9,'#ee8943');
  for(let i of [-9,7]){ctx.fillStyle='#65392d';ctx.fillRect(i,0,6,7);ctx.fillRect(i+11,-31,5,11)}
  oval(14,-17,12,11,'#673528');oval(14,-17,10,9,'#f89d4c');oval(14,-13,6,4,'#ffe7c0');
  for(let i of [10,18])oval(i,-18,1.7,2.4,'#223033')
 }else{
  const wet=e.type==='víz';
  oval(0,2,32,19,wet?'#ecdeb0':'#ccb589');oval(0,0,31,18,wet?'#477fa2':'#654f40');
  oval(-2,1,25,14,wet?'#74c5da':'#403536');oval(19,5,13,9,wet?'#74c5da':'#403536');
  ctx.fillStyle=wet?'#e1fcff':'#8c7460';ctx.fillRect(-18,-5,18,3);ctx.fillRect(6,5,13,3);
  if(!wet){oval(-13,10,5,3,'#937662');oval(2,-13,4,3,'#b29270')}
 }
 ctx.restore();
 if(e===warning)badge(e.x,e.y-68,e.type==='cica'?'FÉK!':'!')
}
function roadScene(){
 const {z,cx,cy}=camera();
 ctx.save();ctx.translate(cx-x*z,cy-y*z);ctx.scale(z,z);ctx.imageSmoothingEnabled=true;
 ctx.fillStyle='#97b660';ctx.fillRect(x-W/z,y-H/z,2*W/z,2*H/z);
 ctx.drawImage(world,-padX,-padY,worldWidth,worldHeight);
 for(let d=(time*24)%30;d<nav.left&&d<Math.max(W,H)/z+300;d+=30){
  let [u,v]=along(nav.route,d);
  ctx.fillStyle='#805e37';ctx.beginPath();ctx.arc(u,v,5,0,7);ctx.fill();
  ctx.fillStyle='#ffdf67';ctx.beginPath();ctx.arc(u,v,3.8,0,7);ctx.fill()
 }
 for(let [a,b,name] of labels)if(Math.abs(a-x)*z<W&&Math.abs(b-y)*z<H)badge(a,b,name);
 for(let e of events)if(Math.abs(e.x-x)*z<W&&Math.abs(e.y-y)*z<H)renderEvent(e);
 actor(6,homeX+52+Math.sin(time*2)*23,homeY+18,51+Math.sin(time*6)*2,Math.cos(time*2)>0);
 if(nav.left<430)heart(homeX+45,homeY-58,16);
 const goal=along(nav.route,109),angle=Math.atan2(goal[1]-y,goal[0]-x);
 if(!warning)arrow(x+Math.cos(angle)*71,y+Math.sin(angle)*71-9,angle);
 if(hold||lane){
  const u=vertical?1:0,v=1-u;
  for(let k of [-1,1]){
   const f=k*nav.road.w*.305;
   ctx.fillStyle=lane===k?'#92ffb2b0':'#fff7b04d';
   ctx.beginPath();ctx.ellipse(x+u*f,y+v*f,vertical?15:35,vertical?27:13,0,0,7);ctx.fill()
  }
 }
 bike(bikeX,bikeY+20+(slow>0?Math.sin(time*38)*5:0),81,dir,dist);ctx.restore();
 if(hitT>0){
  ctx.strokeStyle='rgba(255,87,64,'+(hitT*1.35)+')';ctx.lineWidth=28;ctx.strokeRect(0,0,W,H)
 }
 const mw=Math.min(168,W*.31,H*.27),mh=mw*.8,xx=W-mw-13,yy=H<510?72:88;
 ctx.save();ctx.translate(xx,yy);ctx.fillStyle='#17362fe8';ctx.beginPath();ctx.roundRect(0,0,mw,mh,12);ctx.fill();
 ctx.scale(mw/4040,mw/4040);ctx.translate(-15,-80);ctx.lineCap='round';
 for(let {A,B} of streets){ctx.beginPath();ctx.moveTo(...A);ctx.lineTo(...B);ctx.strokeStyle='#92b59d';ctx.lineWidth=47;ctx.stroke()}
 ctx.beginPath();for(let [a,b] of nav.route)ctx.lineTo(a,b);ctx.lineWidth=78;ctx.strokeStyle='#ffd964';ctx.stroke();
 ctx.fillStyle='#ff8c77';ctx.beginPath();ctx.arc(homeX,homeY,137,0,7);ctx.fill();
 ctx.beginPath();ctx.arc(x,y,135,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#253034';ctx.lineWidth=40;ctx.stroke();ctx.restore()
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
 const offsetY=sceneH<H?(H-sceneH)*(intro?.51:done&&H<720?.2:.43):clamp(H*(intro?.68:.66)-z*764,H-sceneH,0);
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
  const open=['arrival','hello','pet','enter','gate','escape'].includes(stage),inside=!open||stage==='gate';
  actor(5,404,824,202);
  if(stage==='escape')actor(6,810+295*t/1.45,635+270*t/1.45,148+40*t/1.45,true);
  if(inside)actor(8,850,624,146+bob);
  if(stage==='enter'){
   let f=clamp(t/1.04,0,1);if(f===1)actor(8,850,624,146+bob);else actor(7,843-33*Math.sin(f*Math.PI),875-251*f-Math.abs(Math.sin(t*11))*9,185-39*f)
  }
  if(inside||stage==='escape')actor(3,727,612,224+bob*.4);
  if(stage==='enter'){
   let f=clamp((t-.6)/1.2,0,1);
   actor(3,625+102*f+108*Math.sin(f*Math.PI),866-254*f+4*Math.sin(f*19),302-78*f)
  }
  gate(open?0:stage==='closing'?clamp(t/.54,0,1):1);
  if(stage==='pet')actor(4,689,852,248);
  else if(!inside&&stage!=='enter'&&stage!=='escape')actor(3,stage==='arrival'?478+147*Math.min(1,t/1.1):625,866,302+bob*.45);
  if(!inside&&stage!=='enter'&&stage!=='escape')actor(stage==='pet'?8:6,stage==='pet'?845:875,874,185+bob);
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
 if(!paused){update(dt);ctx.clearRect(0,0,W,H);if(stage==='ride')roadScene();else if(stage==='chase')chaseScene();else homeScene()}
 requestAnimationFrame(loop)
}
Promise.all(['otthon','szereplok','kerekpar','utcak'].map(src=>new Promise((resolve,reject)=>{let i=new Image;i.onload=()=>resolve(i);i.onerror=reject;i.src=src+'.png'}))).then(([a,b,c,d])=>{
 home=a;fig=b;cycle=c;atlas=d;world=buildMap(d);action.disabled=false;go('intro');requestAnimationFrame(loop)
}).catch(e=>{console.error(e);action.textContent='Betöltési hiba – frissítsd az oldalt'})
