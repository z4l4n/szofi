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
function pause(on){if(['load','intro','done'].includes(stage))return;$('guide').textContent=stage==='ride'?'Tartsd nyomva a Tekerést vagy a szóközt. A karral vagy a nyilakkal saját utat választhatsz. Kerülj az E gombbal, a cicánál fékezz!':stage==='chase'?'Sétálj a karral, a nyilakkal vagy koppintással. Hívd Szofit az E gombbal, vagy mutasd meg a virslit a szóközzel, és vezesd a kapuhoz!':'A sárga gombbal vagy a szóközzel folytathatod.';paused=on;show('pauseBox',on);release()}
$('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);$('restart').onclick=()=>{pause(false);go('intro')};
addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)})

let atlas,nav,events,warning,avoid,drop,elapsed,bumps,lost,escapes,saves,slow,notice,until,autoWait;
let lady,dog,walkTo,lure,called,gateLimit,walkTransform;
const help=$('help'),pick=$('pick'),dodge=$('dodge'),call=$('call');
function message(text,duration=2.3){notice=text;until=time+duration}
function clockLabel(){let n=Math.floor(elapsed);return Math.floor(n/60)+' p '+String(n%60).padStart(2,'0')+' mp'}
function go(next){
 release();stage=next;t=0;hearts=[];until=0;
 const intro=next==='intro',ride=next==='ride',finish=next==='done',chase=next==='chase',moving=chase||ride;
 show('title',intro);show('task',moving||next==='gate');show('pause',!intro&&!finish);
 show('ride',moving);show('help',moving);show('shade',!moving);show('pick',false);
 show('dodge',false);show('call',chase);pedal.textContent=ride?'Tekerés':'Virsli 🌭';
 show('action',!moving&&!['arrival','enter','escape','closing'].includes(next));
 $('bottom').classList.toggle('talking',!intro&&!moving);$('task').classList.toggle('danger',next==='gate');
 show('dialog',!intro&&!moving);dialog.classList.toggle('results',finish);
 const lines={
 intro:['','','Indulás a boltból'],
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
  x=startX;y=startY;dir=1;elapsed=dist=bumps=lost=escapes=saves=slow=autoWait=0;
  events=hazards();nav=navigation(x,y);drop=avoid=warning=null;
  tune(523,659,784);rideHud()
 }
 if(chase){
  lady={x:633,y:884,face:1};dog={x:escapes?1070:881,y:885,face:1,sniff:0,run:1.75,next:3,dx:1,dy:.32};
  walkTo=null;lure=false;called=0;message('Kerülj Szofi mögé, vagy csald a kapuhoz virslivel!',4);chaseHud()
 }
 if(next==='pet'||finish){tune(523,659,784,1047);for(let i=0;i<14;i++)hearts.push([Math.random()*180-90,Math.random()*1.7])}
 if(next==='gate'){gateLimit=6+escapes*4;gateHud()}
 if(next==='closing'){play(230,.17);play(154,.14,.12)}
 if(next==='talk')tune(660,880);
 if(next==='arrival')tune(784,659);
 if(next==='escape'){escapes++;tune(440,349,294)}
 if(finish){
  const stats=[['Hazaérkezés',clockLabel()],['Sikeres kerülések',saves],['Kipottyant kiflik',lost],['Újabb szökések',escapes],['Idegösszeomlások',escapes+lost],['Szofi boldogsága','100% ♥']];
  dialog.innerHTML+='<div id="report">'+stats.map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('')+'</div>'
 }
}
function interact(){
 wake();if(paused)return;
 const next={intro:'ride',hello:'pet',pet:'chase',gate:'closing',talk:'bye',bye:'done',done:'ride'}[stage];
 if(next){play(660);go(next)}
}
action.onclick=interact;
function callDog(){
 if(stage!=='chase'||paused||called>0||lure)return;
 called=4;dog.run=0;dog.sniff=0;tune(784,1047);
 message('Szofi figyel rád! Menj a kapuhoz!',2.5)
}
function sausage(){
 if(stage!=='chase'||paused)return;
 if(!lure){lure=true;dog.run=dog.sniff=0;tune(659,784,988);message('Megérezte! Koppints a kapura, vagy sétálj oda!',4)}
 else walkTo=[812,773]
}
call.onclick=callDog;
pedal.onclick=sausage;dodge.onclick=dodgeNow;pick.onclick=retrieve;
function bindHold(el,down,move,up){
 el.addEventListener('pointerdown',e=>{if(paused||drop||(stage!=='ride'&&(stage!=='chase'||el===pedal)))return;e.preventDefault();el.setPointerCapture(e.pointerId);down(e)});
 el.addEventListener('pointermove',e=>{if(el.hasPointerCapture(e.pointerId))move(e)});
 el.addEventListener('lostpointercapture',up)
}
function steer(e){
 const b=pad.getBoundingClientRect(),a=e.clientX-b.x-b.width/2,beta=e.clientY-b.y-b.height/2,r=Math.max(b.width*.31,Math.hypot(a,beta));
 joy=[a/r,beta/r];knob.style.transform='translate('+joy[0]*b.width*.29+'px,'+joy[1]*b.height*.29+'px)'
}
bindHold(pad,e=>{stick=e.pointerId;steer(e)},steer,()=>{stick=null;joy=[0,0];knob.style.transform=''})
bindHold(pedal,()=>{hold=true;pedal.classList.add('held')},()=>{},()=>{hold=false;pedal.classList.remove('held')})

function touchWalk(e){
 if(stage==='ride'){tap=[e.clientX,e.clientY];return}
 if(!walkTransform)return;
 const {z,ox,oy}=walkTransform;
 let u=(e.clientX-ox)/z,v=(e.clientY-oy)/z;
 if(Math.abs(u-812)<115&&v<845)walkTo=[812,773];
 else walkTo=[clamp(u,211,1379),clamp(v,767,1200)]
}
bindHold(canvas,touchWalk,touchWalk,()=>tap=null);
canvas.addEventListener('click',e=>{if(['hello','pet','gate','talk','bye'].includes(stage)&&t>.38&&Math.abs(e.clientX-W*.52)<Math.min(W*.32,240)&&Math.abs(e.clientY-H*.53)<H*.29)interact()});
addEventListener('keydown',e=>{
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause(!paused);return}
 if(paused)return;
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Enter','Space','KeyE'].includes(e.code))return;
 e.preventDefault();if(e.repeat)return;
 if(stage==='ride'&&drop){if(['Enter','Space','KeyE'].includes(e.code))retrieve();return}
 if(stage==='ride'&&['Enter','KeyE'].includes(e.code)){dodgeNow();return}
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
 time+=dt;t+=dt;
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


function hazards(){
 const all=[];
 function add(segment,...items){
  const road=paths[segment],{A,B,len}=road;
  const u=(B[0]-A[0])/len,v=(B[1]-A[1])/len;
  for(let [f,type] of items){
   const [a,b]=mix(A,B,f),off=type==='auto'?road.w*.22:0;
   all.push({x:a-v*off,y:b+u*off,u,v,type,road,done:false,cat:0,mark:false})
  }
 }
 add('bolt-sz',[.62,'gödör']);add('sz-alk',[.49,'víz']);
 add('alk-bem',[.25,'auto'],[.76,'cica']);add('bem-kl',[.32,'gödör'],[.72,'víz']);
 add('kl-k1',[.21,'auto'],[.49,'cica'],[.76,'gödör']);add('k1-mu',[.43,'víz']);
 add('bolt-m1',[.32,'víz'],[.74,'gödör']);add('m1-m2',[.28,'auto'],[.68,'cica']);
 add('m2-s2',[.52,'gödör']);add('s2-a2',[.41,'víz']);add('a2-b2',[.5,'cica']);add('b2-bend',[.55,'gödör']);
 add('bem-b1',[.26,'víz'],[.7,'gödör']);add('b1-b2',[.4,'cica']);add('b1-k1',[.6,'gödör']);
 add('sz-s1',[.5,'gödör']);add('alk-a1',[.6,'auto']);add('a1-a2',[.46,'víz']);add('s1-s2',[.41,'gödör']);
 add('ga-g1',[.48,'cica']);add('mu-g4',[.53,'víz']);add('k1-g0',[.47,'gödör']);
 return all
}
function dodgeNow(){
 if(stage!=='ride'||paused||!warning||avoid||drop)return;
 let e=warning;
 if(e.type==='cica'){e.cat=Math.max(e.cat,.01);autoWait=1.65;message('Várjuk meg a cicát!',1.55);tune(780,960);return}
 // A kikerülés íve az úton belül marad, az ellenkező irányból is működik.
 const {A,B,len,w}=e.road;
 let u=(B[0]-A[0])/len,v=(B[1]-A[1])/len;
 const sign=(e.x-x)*u+(e.y-y)*v>=0?1:-1;
 let side=e.type==='auto'?-1:((y-e.y)*u-(x-e.x)*v>0?1:-1);
 let center=nearest(e.x,e.y).p,off=side*(w*.5-8);
 let path=[[x,y]];
 const ahead=Math.abs((e.x-x)*u+(e.y-y)*v);
 for(let d of [-Math.min(54,ahead*.6),49,99]){
  let o=d===99?0:off;
  path.push([center[0]+u*sign*d-v*o,center[1]+v*sign*d+u*o])
 }
 avoid={path,passed:0,len:path.slice(1).reduce((a,p,i)=>a+distance(p,path[i]),0)};
 e.done=true;warning=null;saves++;message('Szép kerülés!',1.1);tune(587,784)
}
function retrieve(){
 if(!drop||paused)return;
 drop=null;show('pick',false);message('Megvan a kifli! Mehetünk tovább.',2);tune(523,659,784)
}
function rideHud(){
 const [a,b]=along(nav.route,125);
 const heading=Math.abs(a-x)>Math.abs(b-y)?a>x?'jobbra':'balra':b>y?'lefelé':'felfelé';
 let hint=nav.left<350?'Az ott Szofi?!':dist<70?'Irány haza!':'Haladj '+heading+'!';
 if(warning)hint=({auto:'Parkoló autó!',víz:'Pocsolya!',gödör:'Kátyú!',cica:'Vigyázz, cica!'})[warning.type];
 if(drop)hint='Kiesett egy kifli!';
 meter(dist<75?'Péksarok ABC':nav.road.name,hint,1-nav.left/cost.bolt);
 const mobile=W<760||matchMedia('(pointer:coarse)').matches;
 show('dodge',!!warning&&!drop&&!avoid&&autoWait<=0);show('ride',!drop);
 dodge.textContent=warning?.type==='cica'?'Fékezés':'Kerülés';
 help.classList.toggle('urgent',!!warning||!!drop);
 help.textContent=drop?(mobile?'Koppints a kiflire, hogy visszatedd a kosárba!':'Kattints a kiflire, vagy nyomd meg az E gombot!'):
 time<until?notice:warning?(warning.type==='cica'?'Engedd el a Tekerést, amíg átszalad!':mobile?'Nyomd meg a Kerülés gombot!':'Kerülj az E gombbal vagy a kormánnyal!'):
 dist<140?(mobile?'Tartsd nyomva a Tekerést, vagy irányíts a karral!':'Tartsd nyomva a szóközt vagy kormányozz a nyilakkal!'):''
}
function camera(){
 let z=clamp(Math.min(W/474,H/490),.63,1.48);
 const start=Math.max(0,1-Math.hypot(x-startX,y-startY)/360);
 return {z,cx:W*.5-Math.min(W*.25,148*z)*start,cy:H*.46}
}
function rideUpdate(dt){
 if(drop){rideHud();return}
 let ox=x,oy=y,[dx,dy]=direction(),{cx,cy}=camera();
 if(tap){dx=tap[0]-cx;dy=tap[1]-cy;let a=Math.hypot(dx,dy);if(a<12)dx=dy=0;else{dx/=a;dy/=a}}
 slow-=dt;autoWait-=dt;
 const step=dt*(slow>0?40:warning?76:114);
 if(avoid){
  avoid.passed+=dt*153;[x,y]=along(avoid.path,avoid.passed);
  if(avoid.passed>=avoid.len)avoid=null
 }else if(autoWait<=0){
  if(Math.hypot(dx,dy)>.12){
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
  }else if(hold||keys.has('Space')){
   [x,y]=along(nav.route,step)
  }
 }
 nav=navigation(x,y);
 const moved=Math.hypot(x-ox,y-oy);dist+=moved;
 if(moved>.06){dir=Math.abs(x-ox)>Math.abs(y-oy)?(x>ox?1:3):(y>oy?0:2);if(time-lastTick>.3){lastTick=time;play(140,.07,0,.019)}}
 warning=null;
 for(let e of events){
  if(e.done)continue;
  const a=e.x-x,b=e.y-y,d=Math.hypot(a,b),ahead=Math.abs(a*e.u+b*e.v),side=Math.abs(b*e.u-a*e.v);
  if(e.type==='cica'){
   if(!e.cat&&d<160)e.cat=.001;
   if(e.cat){
    e.cat+=dt;
    if(e.cat>=1.8){e.done=true;if(!e.mark){saves++;message('A cica átért!',1.2)}continue}
    if(d<70&&!e.mark){autoWait=1.85-e.cat;e.mark=true;message('Hű, még épp megálltunk!',1.5);play(270)}
   }
  }
  if(d<174&&!avoid)warning=e;
  if(e.type==='cica')continue;
  if(ahead<(e.type==='auto'?42:22)&&side<(e.type==='auto'?37:26)){
   e.done=true;warning=null;slow=1.4;tune(247,175);
   if(e.type==='auto'){
    // A legutolsó pillanatban automatikusan kikerüli a kocsit.
    warning=e;dodgeNow();saves--;message('Hopp, majdnem nekimentünk!',1.8)
   }else{
    bumps++;message(e.type==='víz'?'Csobbanás! Vizes a cipőm!':'Zötty! Billeg a kosár!',1.7);
    if(bumps%2===0){lost++;drop={side:lost%2?1:-1};release();show('pick',true);play(140,.45)}
   }
  }else if(ahead<7&&side<e.road.w*.75&&side>=(e.type==='auto'?37:26)){
   e.done=true;warning=null;saves++;tune(659,880);message('Ügyes kerülés!',1)
  }
 }
 if(Math.hypot(x-homeX,y-homeY)<57){go('arrival');return}
 rideHud()
}


function chaseHud(){
 let range=distance([dog.x,dog.y],[812,766]);
 meter('A kiskapu előtt',lure?'Vezesd Szofit a kapuhoz!':called>0?'Szofi követ!':dog.sniff>0?'Most szimatol!':'Tereld be Szofit!',1-range/790);
 call.disabled=called>0;call.textContent=called>0?'Figyel rád ♥':'Szofi, ide!';
 show('call',!lure);pedal.textContent=lure?'A kapuhoz ↑':'Virsli 🌭';
 help.classList.toggle('urgent',false);
 help.textContent=time<until?notice:lure?'Sétálj a nyílhoz, Szofi követni fog.':called>0?'Gyorsan, irány a kapu!':
 'Koppints a fűre a sétához. Hívd Szofit, ha messze van!'
}
function chaseUpdate(dt){
 let [a,b]=direction(),p=lady,d=dog;
 if(Math.hypot(a,b)>.1)walkTo=null;
 else if(walkTo){
  let dx=walkTo[0]-p.x,dy=walkTo[1]-p.y,len=Math.hypot(dx,dy);
  if(len<9)walkTo=null;else{a=dx/len;b=dy/len}
 }
 p.walk=Math.hypot(a,b)>.1;
 p.x=clamp(p.x+a*dt*345,211,1379);p.y=clamp(p.y+b*dt*345,767,1200);
 if(Math.abs(a)>.05)p.face=Math.sign(a);
 called=Math.max(0,called-dt);d.sniff-=dt;d.run-=dt;d.next-=dt;
 let dx=d.x-p.x,dy=d.y-p.y,sep=Math.hypot(dx,dy),gx=812-d.x,gy=760-d.y,range=Math.hypot(gx,gy);
 let vx=0,vy=0;
 if(lure||called>0){
  if(Math.hypot(p.x-812,p.y-765)<102){vx=gx;vy=gy}
  else if(sep>(lure?80:109)){vx=-dx;vy=-dy}
  else if(!lure&&called<1.6){d.sniff=.9}
 }else if(d.run>0){
  vx=d.dx;vy=d.dy
 }else if(d.sniff>0){
  if(sep<120){d.sniff=0;message('Ügyes! Most tereld a kapu felé.');vx=gx;vy=gy;d.dx=gx;d.dy=gy;d.run=.85}
 }else if(d.next<=0){
  d.sniff=2.3;d.next=6+Math.random()*2
 }else if(sep<230){
  vx=dx/Math.max(1,sep)+gx/Math.max(1,range)*.44;
  vy=dy/Math.max(1,sep)+gy/Math.max(1,range)*.44;
  if((d.x<273&&vx<0)||(d.x>1310&&vx>0)||(d.y>1134&&vy>0)||(d.y<805&&vy<0)){
   vx=gx;vy=gy;d.dx=gx;d.dy=gy;d.run=.85
  }
 }
 let len=Math.hypot(vx,vy),speed=lure?320:called>0?255:234;
 d.walk=len>.02;
 if(d.walk){
  d.x=clamp(d.x+vx/len*dt*speed,247,1340);d.y=clamp(d.y+vy/len*dt*speed,775,1160);
  if(Math.abs(vx)>.01)d.face=Math.sign(vx)
 }else d.face=dx>0?-1:1;
 if(Math.abs(d.x-812)<78&&d.y<815){go('enter');return}
 chaseHud()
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
 if(lure||called>0){
  const count=Math.floor(distance([dog.x,dog.y],[lady.x,lady.y])/31);
  for(let i=1;i<count;i++){let [a,k]=mix([dog.x,dog.y],[lady.x,lady.y],i/count);ctx.fillStyle='#ffe792';ctx.fillRect(a-5,k-6,10,10)}
 }
 const woman=()=>{
  let h=247+(lady.walk?7*Math.sin(t*21):0);
  ring(lady.x,lady.y,55,'#8deecf');actor(3,lady.x,lady.y,h,lady.face<0);
  if(lure){ctx.font='66px system-ui';ctx.textAlign='center';ctx.fillText('🌭',lady.x+lady.face*70,lady.y-113)}
 };
 const setter=()=>{
  const sit=called>0&&!dog.walk&&!lure;
  actor(sit?8:6,dog.x,dog.y-(dog.walk?12*Math.abs(Math.sin(t*15)):0),sit?165:142+4*Math.sin(t*8),dog.face>0);
  if(lure||called>0)heart(dog.x,dog.y-183,32);
 };
 if(dog.y>lady.y){woman();setter()}else{setter();woman()}
 ctx.restore();
 if(dog.sniff>0&&!lure)badge(ox+dog.x*z,oy+(dog.y-222)*z,'Szimat…');
 if(!dog.walk&&!lure&&!called&&dog.sniff<=0)badge(clamp(ox+dog.x*z,48,W-48),oy+(dog.y-222)*z,'Vau!')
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
 if(e.type==='auto'){
  sprite(atlas,[957,982,321,222],0,18,59);
 }else if(e.type==='cica'){
  const phase=e.cat/1.8,p=94-186*phase;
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
 if(e===warning&&!drop)badge(e.x,e.y-73,'!')
}
function roadScene(){
 const {z,cx,cy}=camera();
 ctx.save();ctx.translate(cx-x*z,cy-y*z);ctx.scale(z,z);ctx.imageSmoothingEnabled=true;
 ctx.fillStyle='#97b660';ctx.fillRect(x-W/z,y-H/z,2*W/z,2*H/z);
 for(let a of [-1,1])for(let b of [-1,1]){
  if(a<0&&x>cx/z||b<0&&y>cy/z)continue;
  ctx.save();ctx.scale(a,b);ctx.drawImage(world,0,0);ctx.restore()
 }
 if(x+(W-cx)/z>world.width){ctx.save();ctx.translate(world.width*2,0);ctx.scale(-1,1);ctx.drawImage(world,0,0);ctx.restore()}
 if(y+(H-cy)/z>world.height){ctx.save();ctx.translate(0,world.height*2);ctx.scale(1,-1);ctx.drawImage(world,0,0);ctx.restore()}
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
 if(!warning&&!drop&&!avoid)arrow(x+Math.cos(angle)*71,y+Math.sin(angle)*71-9,angle);
 bike(x,y+21+(slow>0?Math.sin(time*31)*4:0),84,dir,dist);ctx.restore();
 if(drop){
  pick.style.left=clamp(cx+drop.side*96-31,15,W-78)+'px';pick.style.top=clamp(cy+28,85,H-118)+'px'
 }
 const mw=Math.min(168,W*.31,H*.27),mh=mw*.8,xx=W-mw-13,yy=H<510?74:81;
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
