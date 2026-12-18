'use strict';
const $=id=>document.getElementById(id),canvas=$('screen'),ctx=canvas.getContext('2d'),
action=$('action'),dialog=$('dialog'),title=$('title'),pad=$('pad'),knob=$('knob'),pedal=$('pedal');
let W,H,dpr,world,home,fig,mom,cycle,stage='load',paused=false,time=0,t=0,x=startX,y=startY,dist=0,dir=0,hold=false,stick=null,joy=[0,0],keys=new Set(),audio,mute=false,smiles=[],lastTick=0;
const icon=(path)=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
function resize(){loop.redraw=true;W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener('resize',resize);resize()
function refreshSound(){$('sound').innerHTML=icon('M2 9H6L12 4V20L6 15H2Z '+(mute?'M15 8L17 7L19 10L21 7L23 8L20 12L23 16L21 17L19 14L17 17L15 16L18 12Z':'M15 8Q20 12 15 16L14 14Q17 12 14 10ZM18 4Q27 12 18 20L17 18Q24 12 17 6Z'));$('sound').ariaLabel=mute?'Hang bekapcsolása':'Némítás'}
refreshSound()
let master;
function wake(){
 try{
  if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();master=audio.createGain();master.gain.value=mute?0:1;master.connect(audio.destination);music.start(audio,master)}
  if(audio.state==='suspended')audio.resume()
 }catch{}
}
for(const type of ['pointerdown','pointerup','keydown'])addEventListener(type,wake,true);
// Minden gombnyomás a pentaton skála következő hangján pukkan, így kis dallam lesz belőle.
const popNotes=[523,659,784,880,1047,880,784,659];let popIndex=0;
function pop(){
 if(!audio||mute)return;
 const at=audio.currentTime,f=popNotes[popIndex++%popNotes.length];
 for(const [type,from,to,delay,len,volume] of [['sine',f*.6,f,0,.15,.2],['triangle',f*2,f*2,.055,.16,.07]]){
  const osc=audio.createOscillator(),gain=audio.createGain(),start=at+delay;osc.type=type;
  osc.frequency.setValueAtTime(from,start);osc.frequency.exponentialRampToValueAtTime(to,start+.045);
  gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.01);gain.gain.exponentialRampToValueAtTime(.0001,start+len);
  osc.connect(gain);gain.connect(master);osc.start(start);osc.stop(start+len+.02)
 }
}
function play(freq=600,len=.16,delay=0,volume=.05){
 if(!audio||mute||paused)return;
 let at=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();osc.type='triangle';osc.frequency.value=freq;gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.012);gain.gain.exponentialRampToValueAtTime(.0001,at+len);
 osc.connect(gain);gain.connect(master);osc.start(at);osc.stop(at+len+.01)
}
function tune(...notes){notes.forEach((f,i)=>play(f,.42,i*.125))}
$('sound').onclick=()=>{wake();mute=!mute;if(master)master.gain.value=mute?0:1;refreshSound();pop()}
const root=document.documentElement,enterFull=root?.requestFullscreen||root?.webkitRequestFullscreen;
$('full').onclick=()=>{
 pop();
 if(!enterFull){const tip=$('fullTip');tip.hidden=!tip.hidden;return}
 if(document.fullscreenElement||document.webkitFullscreenElement)(document.exitFullscreen||document.webkitExitFullscreen).call(document);
 else Promise.resolve(enterFull.call(root,{navigationUI:'hide'})).catch(()=>{})
};
$('fullTip').onclick=()=>{$('fullTip').hidden=true};
const show=(id,b)=>$(id).hidden=!b;
function release(){grip=null;joy=[0,0];stick=null;hold=false;keys.clear();knob.style.transform='';pedal.classList.remove('held')}
function pause(on){if(['load','intro','done'].includes(stage)||expired)return;$('guide').textContent=stage==='ride'?'A bicaj magától megy. Koppintásra oldalra húzódik. A sárga úton magától hazamegy, letérni a fehér nyílnál nyomva tartva tudsz. A mellékutcákban több az akadály, de szívet (+1 élet) és órát (+3 mp) lehet szedni, a kis térkép mutatja őket. Ha cica ül eléd, hiába kerülöd, fékezz (szóköz vagy a Fék gomb)! Továbbmegy, és te is magadtól elindulsz. Időfutamban a három csillag: hazaérsz időben, megmarad mindhárom szíved, és felszedsz legalább két kincset!':stage==='chase'?'Sétálj a karral, a nyilakkal vagy koppintással. Állj Szofi mögé a mozgó körbe, de ne menj túl közel hozzá, mert elszalad! Amikor a kör zöldre vált, gyorsan nyomd meg a Terelés gombot vagy az E-t, és Szofi a kapu felé indul! A virsli egy pillanatra megállítja Szofit, de kevés van belőle.':'A sárga gombbal vagy a szóközzel folytathatod.';paused=on;music.quiet(on);show('pauseBox',on);release()}
$('pause').onclick=()=>{pop();pause(true)};$('resume').onclick=()=>{pop();pause(false)};$('restart').onclick=()=>{pop();pause(false);go('intro')};
addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden){pause(true);audio?.suspend()}else audio?.resume()})

let atlas,nav,events,warning,elapsed,escapes,saves,slow,notice,until,autoWait;
let lady,dog,walkTo,lure,called,gateLimit,walkTransform;
const help=$('help'),call=$('call');
function message(text,duration=2.3){notice=text;until=time+duration}
function clockLabel(){let n=Math.floor(elapsed);return Math.floor(n/60)+' p '+String(n%60).padStart(2,'0')+' mp'}
function go(next){
 if(next==='intro'||next==='ride')adapt();
 release();stage=next;t=0;page=0;smiles=[];until=0;
 const intro=next==='intro',ride=next==='ride',finish=next==='done',chase=next==='chase',moving=chase||ride;
 show('full',isPhone()&&!navigator.standalone);show('fullTip',false);
 show('title',intro);show('task',moving||next==='gate');show('pause',!intro&&!finish);
 show('ride',moving);show('help',moving);show('shade',!moving);
 show('lives',ride);show('lanes',ride);show('pad',chase);show('score',ride);show('easy',intro);show('timeout',false);expired=false;
 pedal.classList.remove('braking','alarm');$('task').classList.remove('hit');action.style.background='';
 music.song(ride?'bringa':chase||['enter','gate','escape'].includes(next)?'fogocska':'haza');music.rush(next==='gate'?1.3:1);music.quiet(false);show('call',chase);call.disabled=false;pedal.disabled=false;pedal.textContent=ride?'Tekerés':'Virsli 🌭';
 show('petHand',next==='hello');show('gateLock',next==='gate');show('order',chase||next==='gate');$('order').style.cssText='';if(next==='gate')order('Csukd be a kaput!',true);show('action',!moving&&!['arrival','hello','gate','enter','escape','closing'].includes(next)&&!story[next]);
 $('bottom').classList.toggle('talking',!intro&&!moving);$('task').classList.toggle('danger',next==='gate');
 show('dialog',!intro&&!moving&&!['gate','closing'].includes(next)&&!story[next]);if(story[next])show('shade',false);dialog.classList.toggle('results',finish);
 const lines={
 intro:['','','Időfutam · '+LIMIT+' mp'],
 arrival:['','Szofi?! Hát te meg mit keresel itt kint?'],
 hello:['A kapu előtt','Na gyere ide, te szökevény!','Megsimogatom'],
 pet:['Szofi','Vau! Vau!','Na, befelé!'],
 enter:['','Szofi beszalad.'],
 gate:['A kiskapu','Gyorsan, mielőtt megint meglóg!',''],
 escape:['Hoppá!','Már megint meglógott!'],
 closing:['','Katt!'],
 bye:['','Holnap veszek egy lakatot.','Azért jó kutya!'],
 done:['Hazaértetek!','Szofi bent, a kapu zárva, a kenyér egyben.','Újra játszom']
 };
 bubble=ride?null:bubbles[next]||null;dialog.classList.toggle('bubble',Boolean(bubble));dialog.style.cssText='';
 if(lines[next]){let [speaker,text,label]=lines[next];
  if(bubble)fillBubble(text);
  else dialog.innerHTML=(speaker?'<small>'+speaker+'</small>':'')+text;action.textContent=label||''}
 if(intro)storyTold=false;
 if(ride){
  if(!storyTold){bubble=bubbles.ride;dialog.classList.add('bubble');fillBubble('Gyorsan, mielőtt kihűl a leves!')}
  x=startX;y=startY;dir=1;elapsed=dist=escapes=saves=slow=autoWait=0;
  raceTime=0;started=false;streak=record=mistakes=0;lives=3;hitT=safe=0;snacks=timed?1:2;cars=[];nextCar=1.1;hold=false;lane=offset=0;vertical=false;lookX=lookY=0;bikeX=x;bikeY=y;
  leg={a:'bolt',b:'sz',s:0};turn=grip=null;events=hazards();treats=placeTreats();nav=navigate(leg,turn);warning=null;
  rideHud();heartIntro()
 }
 if(chase){
  lady={x:650,y:930,face:1};dog={x:946,y:998,face:1,sniff:0,run:0,dx:0,dy:0,flee:0,calm:0};ready=false;readyT=0;herded=0;freeze=0;whistle=0;lastTurn=0;chaseCam=null;targetDog();
  walkTo=null;lure=false;called=0;chaseHud()
 }
 if(next==='pet'||finish){tune(523,659,784,1047);for(let i=0;i<9;i++)smiles.push([Math.random()*190-95,i*.24])}
 if(next==='gate'){gateLimit=tuned('gate','easyGate')+Math.min(escapes,3)*.4;gateHud()}
 if(next==='closing')latchSound();
 if(next==='talk')tune(330,262);
 if(next==='later')tune(523,494,440,392,349);
 if(next==='shop')tune(523,659,784,1047,1319);
 if(next==='arrival')music.song(null);
 if(next==='escape'){escapes++;tune(440,349,294)}
 if(finish){
  const found=treats.filter(e=>e.done).length,stars=Number(timed)+Number(timed&&lives===3)+Number(timed&&found>=2);
  const stats=[['Idő',raceTime.toFixed(1)+' mp'],['Szívek',lives+' / 3'],['Kincsek',found+' / 3'],['Sorozat',record+' db'],['Szökések',escapes],['Bűntudat','0%']];
  dialog.innerHTML+='<div id="report"><div class="total"><b class="stars">'+'★'.repeat(stars)+'☆'.repeat(3-stars)+'</b></div>'+stats.map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('')+'</div>'
 }
}
function interact(){
 wake();if(paused||expired)return;if(stage==='intro')timed=true;
 if(stage==='arrival'&&t<NOTICE+1.2)return;
 if(storyTap())return;
 const next={intro:'mom',mom:'later',later:'shop',shop:'ride',arrival:'hello',hello:'pet',pet:'chase',gate:'closing',talk:'bye',bye:'done',done:'ride'}[stage];
 if(next){pop();go(next)}
}
action.onclick=interact;$('petHand').onclick=$('gateLock').onclick=interact;
call.onclick=callDog;
pedal.onclick=()=>stage==='chase'?sausage():toggleRide();
$('easy').onclick=()=>{wake();pop();timed=false;go('mom')};
$('retry').onclick=()=>{pop();go('ride')};
$('practice').onclick=()=>{pop();if(lives===0){if(!timed){go('intro');return}timed=false;go('ride');return}timed=false;expired=false;music.quiet(false);show('timeout',false);hold=true;rideHud()};
for(let d=0;d<4;d++)$('d'+d).onpointerdown=e=>{e.preventDefault();wake();press(d,e.pointerId)};
for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>letGo(e.pointerId));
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
 if(stage==='ride'){const {cx,cy}=camera(),a=e.clientX-cx,b=e.clientY-cy;if(e.type==='pointerdown')press(Math.abs(a)>Math.abs(b)?(a>0?1:3):(b>0?0:2),e.pointerId);return}
 if(!walkTransform)return;
 const {z,ox,oy}=walkTransform;
 let u=(e.clientX-ox)/z,v=(e.clientY-oy)/z;
 if(Math.hypot(u-zone[0],v-zone[1])<zone[2]+28)walkTo=zone.slice(0,2);
 else walkTo=[clamp(u,211,1379),clamp(v,767,1200)]
}
bindHold(canvas,touchWalk,touchWalk,()=>{});
canvas.addEventListener('click',e=>{if(story[stage]){if(t>.15)interact();return}if(['arrival','hello','pet','gate','talk','bye'].includes(stage)&&t>.38&&Math.abs(e.clientX-W*.52)<Math.min(W*.32,240)&&Math.abs(e.clientY-H*.53)<H*.29)interact()});
addEventListener('keydown',e=>{
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause(!paused);return}
 if(paused)return;
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Enter','Space','KeyE'].includes(e.code))return;
 e.preventDefault();if(e.repeat)return;
 if(stage==='ride'){
  if(expired){if(e.code==='Enter')$('retry').click();return}
  if(['Space','Enter'].includes(e.code))toggleRide();
  else press({ArrowDown:0,KeyS:0,ArrowRight:1,KeyD:1,ArrowUp:2,KeyW:2,ArrowLeft:3,KeyA:3}[e.code],e.code);
  return
 }
 if(stage==='chase'&&e.code==='KeyE'){callDog();return}
 if(stage==='chase'&&['Enter','Space'].includes(e.code)){sausage();return}
 if(stage!=='ride'&&['Enter','Space','KeyE'].includes(e.code)){interact();return}
 keys.add(e.code)
})
addEventListener('keyup',e=>{keys.delete(e.code);letGo(e.code)})
function direction(){
 const key=(a,b)=>+(keys.has(a)||keys.has(b));
 const a=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA')+joy[0],b=key('ArrowDown','KeyS')-key('ArrowUp','KeyW')+joy[1];
 const l=Math.max(1,Math.hypot(a,b));return [a/l,b/l]
}
function meter(name,hint,f){
 $('road').textContent=name;$('hint').textContent=hint;show('road',Boolean(name));show('hint',Boolean(hint));
 $('progress').firstElementChild.style.width=clamp(f*100,0,100)+'%'
}
function gateHud(){
 const left=gateLimit-t;
 meter('Kiskapu','',left/gateLimit);
}
function update(dt){
 if(expired)return;time+=dt;t+=dt;
 if(!['intro','load','done','closing','talk','bye','mom','later','shop'].includes(stage))elapsed+=dt;
 if(stage==='ride')rideUpdate(dt);
 else if(stage==='chase')chaseUpdate(dt);
 else if(stage==='arrival'){
  // Odaér, és csak ekkor veszi észre, hogy Szofi kint van.
  if(t>=NOTICE&&t-dt<NOTICE){play(988,.1,0,.11);play(1319,.5,.09,.13);play(659,.5,.09,.07)}
  if(t>NOTICE+4)go('hello')
 }
 else if(stage==='enter'&&t>1.8)go('gate');
 else if(stage==='gate'){
  const beat=s=>Math.ceil((gateLimit-s)*2.5);
  if(beat(t)!==beat(t-dt))play(880-beat(t)*45,.09,0,.08);
  if(t>gateLimit)go('escape');else gateHud()
 }
 else if(stage==='escape'&&t>1.45)go('chase');
 else if(stage==='later'&&t>CARD)go('shop');
 else if(stage==='closing'&&t>CUT)go('talk')
}


let storyTold=false;
const NOTICE=1.15;
// Telefonon fele annyit látni előre és ujjal lassabb a váltás, ezért külön tempót kap.
const tunings={
 pc:{limit:23,speed:240,boost:5,easySpeed:179,space:205,easySpace:270,car:125,easyCar:90,gap:1.9,easyGap:3.4,herds:4,zone:84,easyZone:98,dog:225,easyDog:165,turn:0.7,easyTurn:0.56,window:1.3,easyWindow:2.1,trick:2.3,dash:0.2,loses:false,gate:2.4,easyGate:3.6,freeze:1.9},
 phone:{limit:30,speed:180,boost:3,easySpeed:141,space:240,easySpace:330,car:92,easyCar:74,gap:3.4,easyGap:6,herds:4,zone:96,easyZone:114,dog:190,easyDog:145,turn:0.62,easyTurn:0.5,window:1.5,easyWindow:2.2,trick:2.8,dash:0.15,loses:false,gate:3.3,easyGate:4.5,freeze:2.6}
};
let tuning=tunings.pc,LIMIT=23,HERDS=5;
function isPhone(){return matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<500}
function adapt(){tuning=tunings[isPhone()?'phone':'pc'];LIMIT=tuning.limit;HERDS=tuning.herds}
const tuned=(hard,easy)=>timed?tuning[hard]:tuning[easy];
let braked=0,cars=[],nextCar=0,safe=0,readyT=0;
let timed=true,expired=false,raceTime,started,lives,streak,record,mistakes,hitT;
let leg={a:'bolt',b:'sz',s:0},turn=null,treats=[];
let lane,offset,vertical,bikeX,bikeY,lookX=0,lookY=0;
function hazards(){
 const all=[];
 // Az előjel a képernyő szerinti felső/bal és alsó/jobb oldalt jelenti.
 function add(segment,...items){
  const road=paths[segment],{A,B,len}=road;
  const u=(B[0]-A[0])/len,v=(B[1]-A[1])/len,vert=Math.abs(v)>Math.abs(u);
  const free=id=>id==='bolt'?190:junction(id)?200:id==='haza'?150:90,from=free(road.a),room=len-from-free(road.b);
  const count=room<0?0:Math.min(items.length,Math.floor(room/tuned('space','easySpace'))+1),gap=count>1?room/(count-1):0;
  for(let i=0;i<count;i++){
   const [f0,type,side=0]=items[i],f=count>1?(from+gap*i)/len:clamp(f0,from/len,(from+room)/len);
   const [a,b]=mix(A,B,f),off=side*road.w*(type==='auto'?.19:vert?.2:.13);
   all.push({x:a+(vert?off:0),y:b+(vert?0:off),u,v,vert,side,off,type,road,colors:carColors[Math.floor(Math.random()*carColors.length)],done:false,cat:0,p:94,run:0,dx:0,dy:0})
  }
 }
 add('bolt-sz',[.61,'gödör',-1]);
 add('sz-alk',[.24,'víz',1],[.75,'auto',-1]);
 add('alk-bem',[.52,'gödör',-1],[.86,'cica']);
 add('bem-kl',[.17,'auto',1],[.42,'víz',-1],[.89,'gödör',-1]);
 add('kl-k1',[.095,'víz',1],[.24,'auto',1],[.4,'cica'],[.56,'gödör',-1],[.7,'víz',1],[.9,'gödör',-1]);
 add('k1-mu',[.31,'gödör',1],[.77,'auto',-1]);
 add('bolt-m1',[.18,'víz',1],[.62,'gödör',1],[.86,'auto',-1]);
 add('m1-m2',[.13,'cica'],[.33,'auto',1],[.5,'víz',-1],[.87,'gödör',-1]);
 add('m2-s2',[.29,'gödör',1],[.7,'víz',-1]);add('s2-a2');
 add('a2-b2',[.19,'víz',-1],[.49,'cica'],[.79,'auto',1]);add('b2-bend',[.18,'gödör',-1],[.81,'víz',-1]);
 add('haza-k3',[.51,'gödör',1]);
 add('bem-b1',[.1,'víz',1],[.27,'gödör',-1],[.43,'cica'],[.61,'auto',1],[.8,'víz',-1],[.92,'gödör',1]);
 add('b1-b2',[.18,'gödör',-1],[.44,'cica'],[.8,'víz',1]);add('b1-k1',[.2,'gödör',1],[.47,'auto',-1],[.79,'víz',1]);
 for(let id of ['sz-s1','s1-s2','alk-a1','a1-a2','ga-g1']){
  add(id,[.14,'gödör',1],[.34,'víz',-1],[.59,id==='alk-a1'?'gödör':'cica',id==='alk-a1'?1:0],[.83,'auto',1],[.95,'gödör',-1])
 }
 add('mu-g4',[.2,'víz',1],[.5,'gödör',-1],[.78,'víz',1]);add('k1-g0',[.23,'gödör',-1],[.66,'auto',1]);
 add('kl-ga',[.6,'cica'],[.84,'víz',-1]);
 add('m1-s1',[.55,'auto',1]);add('s1-a1',[.4,'víz',-1]);add('a1-p',[.47,'gödör',1]);add('j2-b1',[.49,'gödör',1]);
 add('g1-g2',[.44,'víz',-1]);
 // A következő körben változhat a szabad oldal.
 for(const e of all.slice(3))if(e.side&&Math.random()<.25){
  const shift=-2*e.off;e.side*=-1;e.off*=-1;
  if(e.vert)e.x+=shift;else e.y+=shift
 }
 return all
}
// A mellékutcákban felszedhető szív és óra. Ezek miatt éri meg letérni a sárga útról.
function placeTreats(){
 const list=[],pick=(ids,type)=>{
  const open=ids.filter(id=>!list.some(e=>e.id===id)),id=open[Math.floor(Math.random()*open.length)];
  const road=paths[id],{A,B,len}=road,vert=Math.abs(B[1]-A[1])>Math.abs(B[0]-A[0]),near=events.filter(e=>e.road===road);
  const spot=e=>distance(A,[e.x-(e.vert?e.off:0),e.y-(e.vert?0:e.off)]),on=near.map(spot).sort((a,b)=>a-b);
  // Két akadály közé kerül, a következő akadály oldalára: felkapod, aztán gyorsan kitérsz.
  const i=Math.floor(Math.random()*Math.max(1,on.length-1)),s=on.length>1?(on[i]+on[i+1])/2:on.length?on[0]+(len/2>on[0]?95:-95):len/2;
  const after=near.filter(e=>spot(e)>s).sort((a,b)=>spot(a)-spot(b))[0],side=after?.side||(Math.random()<.5?1:-1),off=side*road.w*.3;
  const [a,b]=mix(A,B,s/len);list.push({id,type,road,vert,side,x:a+(vert?off:0),y:b+(vert?0:off),done:false})
 };
 pick(['sz-s1','alk-a1','bem-b1'],'szív');pick(['sz-s1','alk-a1','bem-b1'],timed?'óra':'szív');pick(timed?['b1-k1','j2-b1']:['b1-k1'],timed?'óra':'szív');
 return list
}
function collect(e){
 e.done=true;tune(784,988,1319);
 if(e.type==='óra'){raceTime=Math.max(0,raceTime-3);message('+3 mp!',1)}
 else if(lives<3){lives++;message('+1 szív!',1)}
 else{success();message('Megvan mind a három szíved, kapsz egy ★-ot!',1.2)}
}
// Merre lehet kanyarodni a következő saroknál? Amíg akadály van előtted, a nyíl még csak sávot vált.
const TURN=340;
function turnOptions(){
 const rest=nav.road.len-leg.s,on=ways(leg.a,leg.b);
 if(rest>TURN||on.length<2)return [];
 const A=nodes[leg.a],B=nodes[leg.b],u=(B[0]-A[0])/nav.road.len,v=(B[1]-A[1])/nav.road.len;
 if(events.some(e=>{if(e.done||e.road!==nav.road)return false;const f=(e.x-x)*u+(e.y-y)*v;return f>-18&&f<rest}))return [];
 if(cars.some(c=>!c.done&&c.same&&c.ahead>-20&&c.ahead*.62<rest&&c.ahead<440))return [];
 return on.map(id=>({id,d:heading(leg.b,id)}))
}
// Egyetlen irányítás billentyűvel, gombbal és koppintással: 0 le, 1 jobbra, 2 fel, 3 balra.
// A rövid nyomás csak kikerül. Az útvonalról letérni nyomva tartva lehet, vissza elég egy koppintás.
const HOLD=.3;
let grip=null,tip={left:3,until:0,d:0};
function press(d,id){
 if(stage!=='ride'||paused||expired)return;
 const side=vertical?(d===3?-1:d===1?1:0):(d===2?-1:d===0?1:0),options=turnOptions(),way=options.find(o=>o.d===d);
 grip=null;
 if(way&&way.id!==nav.ids[1]&&way.id!==bestWay(leg.a,leg.b))grip={d,id,time:0};
 else if(options.length&&turn&&way?.id!==turn)choose(null);
 if(side)steerLane(side);else{if(!started)started=hold=true;pop()}
 rideHud()
}
function letGo(id){
 if(!grip||grip.id!==id)return;
 if(tip.left>0&&stage==='ride'){tip.left--;tip.d=grip.d;tip.until=time+1.3}
 grip=null
}
function holdTurn(dt){
 if(!grip)return;
 const way=turnOptions().find(o=>o.d===grip.d);
 if(!way){grip=null;return}
 if((grip.time+=dt)>=HOLD){grip=null;tip.left=tip.until=0;choose(way.id)}
}
function choose(id){
 const before=nav.ids[1];
 turn=id;play(880,.09,0,.05);nav=navigate(leg,turn);
 // Az új útvonalon még nem látszó kocsi ne a sarok mögül érkezzen.
 if(nav.ids[1]!==before){const {z,cx,cy}=camera();cars=cars.filter(c=>Math.abs(cx+(c.x-x)*z-W/2)<W/2+40&&Math.abs(cy+(c.y-y)*z-H/2)<H/2+40);nextCar=Math.max(nextCar,1.2)}
}
function toggleRide(){
 if(stage!=='ride'||paused||expired)return;
 wake();hold=!hold;started=true;braked=0;pop();
 if(!hold)message('Fék! Induláshoz újra Tekerés.',1.1);else until=0;
 rideHud()
}
function steerLane(side){
 if(stage!=='ride'||paused||expired)return;
 if(!started){started=hold=true}
 lane=side;pop()
}
// A három szív nagyban, középen jelenik meg, aztán felrepül a helyére.
function heartIntro(){
 tune(523,659,784);
 for(let i=0;i<3;i++){
  const el=$('heart'+i);if(!el.animate)return;
  const r=el.getBoundingClientRect(),size=Math.min(W*.22,H*.24,170);
  const move='translate('+(W/2+(i-1)*size*1.16-r.x-r.width/2)+'px,'+(H*.4-r.y-r.height/2)+'px) ',k=size/r.width;
  el.animate([
   {transform:move+'scale(0)',easing:'ease-out'},{transform:move+'scale('+k*1.2+')',offset:.13},{transform:move+'scale('+k+')',offset:.2},
   {transform:move+'scale('+k+')',offset:.36},{transform:move+'scale('+k*1.12+')',offset:.43},{transform:move+'scale('+k+')',offset:.5,easing:'cubic-bezier(.6,0,.3,1)'},
   {transform:'none'}
  ],{duration:2000,delay:i*130,fill:'backwards'})
 }
}
function endRace(noLife){
 expired=true;release();music.quiet(true);tune(392,330,262);rideHud();$('modeTitle').textContent=timed?'Időfutam':'Gyakorlás';
 $('reason').textContent=noLife?'Elfogyott a három szíved!':'Lejárt a '+LIMIT+' másodperc!';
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
 e.done=true;streak=0;mistakes++;lives--;slow=.42;hitT=.56;safe=1.1;
 play(158,.23);play(92,.32,.085);
 if(lives<=0)endRace(true)
}
function camera(){
 const wide=W>H,z=clamp(Math.min(W/470,H/(wide?440:600)),.6,1.6);
 const start=Math.max(0,1-Math.hypot(x-startX,y-startY)/340);
 return {z,cx:W*.5-Math.min(W*.25,148*z)*start-lookX*W*(wide?.13:.24)*(1-start),cy:H*.46-lookY*H*(wide?.2:.105)}
}
function rideHud(){
 if(started&&!storyTold){storyTold=true;bubble=null;dialog.classList.remove('bubble');show('dialog',false)}
 meter('','',1-nav.left/cost.bolt);
 $('clock').textContent=timed?Math.ceil(Math.max(0,LIMIT-raceTime))+' mp':Math.floor(raceTime)+' mp';
 for(let i=0;i<3;i++)$('heart'+i).classList.toggle('lost',i>=lives);
 $('lives').classList.toggle('last',lives===1);
 const late=timed&&raceTime<LIMIT&&raceTime>=LIMIT-8;music.rush(late?1.14:1);
 $('chain').textContent='★ '+streak;
 $('task').classList.toggle('hit',hitT>0);
 $('clock').classList.toggle('late',late);
 const options=turnOptions();
 for(let d=0;d<4;d++){
  const el=$('d'+d),side=vertical?(d===3?-1:d===1?1:0):(d===2?-1:d===0?1:0),can=options.find(o=>o.d===d);
  el.classList.toggle('selected',can?nav.ids[1]===can.id:Boolean(side)&&lane===side&&!options.length);
  el.classList.toggle('can',Boolean(can));el.style.setProperty('--grip',(grip?.d===d?Math.min(1,grip.time/HOLD)*100:0)+'%');el.classList.toggle('off',!side&&!can)
 }
 // Cica jön: a Fék gomb villog, amíg meg nem nyomod.
 const alarm=hold&&events.some(e=>e.type==='cica'&&e.cat&&!e.done&&Math.hypot(e.x-x,e.y-y)<380);
 pedal.classList.toggle('braking',hold);pedal.classList.toggle('alarm',alarm);pedal.textContent=alarm?'FÉK!':hold?'Fék':'Tekerés';
 help.textContent=started?'':isPhone()?'Nyomj meg egy nyilat, és indulsz! Koppintás: kikerülés. Nyomva tartva: kanyar a fehér nyílnál. A cicánál fékezz!':'Nyomj meg egy nyilat, és indulsz! Rövid nyomás: kikerülés. Nyomva tartva: kanyar a fehér nyílnál. Szóköz: fék a cicánál.'
}

// A cica eléd fut, és ott marad, akárhová húzódsz. Csak akkor megy tovább, ha megálltál.
function catMove(e,dt,ahead){
 const me=(x-bikeX)*e.v+(bikeY+(e.vert?0:WHEELS)-y)*e.u,old=e.p;
 e.cat+=dt;e.still=hold?0:(e.still||0)+dt;
 if(e.still>.25&&e.cat>.35)e.leaving=true;
 e.p+=clamp((e.leaving?-96:me)-e.p,-dt*(e.leaving?300:270),dt*(e.leaving?300:270));
 e.moves=Math.abs(e.p-old)>dt*40;
 if(!e.moves&&!e.sat){e.sat=true;play(620,.13,0,.05);play(470,.2,.11,.05)}
 if(e.leaving&&e.p<=-95){e.done=true;success();return true}
 if(ahead<34&&Math.abs(e.p-me)<30){if(safe>0)e.done=true;else crash(e);return true}
 if(ahead<12){e.done=true;success();return true}
 return false
}
function rideUpdate(dt){
 const ox=x,oy=y;
 slow-=dt;safe-=dt;autoWait-=dt;hitT-=dt;
 // Fékezés után magától továbbtekeri, amint nincs cica az úton.
 if(hold)braked=0;
 else if(started&&(braked+=dt)>.8&&!events.some(e=>e.type==='cica'&&e.cat&&!e.done&&Math.hypot(e.x-x,e.y-y)<380))hold=true;
 if(started)raceTime+=dt;
 if(timed&&raceTime>=LIMIT){endRace(false);return}
 const speed=timed?tuning.speed+Math.min(streak,8)*tuning.boost:tuning.easySpeed;
 if(hold&&autoWait<=0){
  leg.s+=dt*(slow>0?speed*.53:speed);
  for(let len;leg.b!=='haza'&&leg.s>=(len=roadOf(leg.a,leg.b).len);){leg={a:leg.b,b:turn||bestWay(leg.a,leg.b),s:leg.s-len};turn=grip=null}
  leg.s=Math.min(leg.s,roadOf(leg.a,leg.b).len)
 }
 nav=navigate(leg,turn);holdTurn(dt);[x,y]=nav.route[0];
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
 feet+=((vertical?20:WHEELS)-feet)*Math.min(1,dt*8);
 lookX+=((dir===1?1:dir===3?-1:0)-lookX)*Math.min(1,dt*6);
 lookY+=((dir===0?1:dir===2?-1:0)-lookY)*Math.min(1,dt*6);
 warning=null;let closest=traffic(dt,speed),reach=300;if(expired)return;
 for(let e of events){
  if(e.done){if(e.type==='cica'&&e.p>-130)e.p-=dt*420;continue}
  const a=e.x-x,b=e.y-y,ahead=Math.abs(a*e.u+b*e.v),side=Math.abs(b*e.u-a*e.v);
  if(side>e.road.w*.79||ahead>reach+60)continue;
  const cat=e.type==='cica';
  if(cat){
   if(e.road!==nav.road&&!(nav.ids[1]&&e.road===roadOf(leg.b,nav.ids[1]))){if(e.cat)e.done=true;continue}
   if(!e.cat&&ahead<reach*1.1)e.cat=.001;
   if(e.cat&&catMove(e,dt,ahead)){if(expired)return;continue}
  }
  if(ahead<closest&&ahead<(cat?reach*1.1:reach)&&(e.vert===vertical||ahead<95)){warning=e;closest=ahead}
  if(cat)continue;
  if(ahead<(e.type==='auto'?42:18)){
   // A kerekek helyzete számít, a sávváltásnak a találkozásig be kell fejeződnie.
   e.done=true;
   if(!touches(e))success();
   else if(safe<=0){crash(e);if(expired)return}
   if(warning===e)warning=null;
  }
 }
 for(const e of treats)if(!e.done&&Math.abs(e.vert?e.y-y:e.x-x)<24&&Math.abs(e.vert?e.x-bikeX:e.y-bikeY)<24)collect(e);
 if(Math.hypot(x-homeX,y-homeY)<57){go('arrival');return}
 rideHud()
}

// Szembejövő forgalom: a kocsik a képen kívülről érkeznek és végig az utcákon haladnak.
const carColors=[['#d74836','#ed5a44','#ff8650','#9b302f'],['#2f7fc1','#469bdd','#83c9f5','#235a8c'],['#e2a72c','#f4c04a','#ffe08a','#a8751c'],['#3f9a63','#56b87c','#95e0ae','#2b6c45'],['#d9d5cb','#f1eee6','#ffffff','#9b978d']];
function spawnCar(speed){
 const {route}=nav,ids=[...nav.ids],full=[...route];
 for(const id of (ids.at(-2)||leg.a)==='k3'?['mu','k1']:['k3','k2','bend']){ids.push(id);full.push(nodes[id])}
 const {z,cx,cy}=camera(),far=q=>{const u=cx+(q[0]-x)*z,v=cy+(q[1]-y)*z;return u<-75||u>W+75||v<-75||v>H+75};
 let s=430,total=nav.left+500;while(s<total&&!far(along(full,s)))s+=30;
 if(s>=total)return false;
 const at=along(full,s),pace=tuned('car','easyCar')+Math.random()*22;
 // Ahol összetalálkozunk, ott legyen szabad oldal.
 const d=s*speed/(speed+pace),m=along(full,d),n=along(full,d+12),vert=Math.abs(m[1]-n[1])>Math.abs(m[0]-n[0]);
 // Sarok után közvetlenül nincs idő sávot váltani, ott ne jöjjön szembe senki.
 const p=along(full,Math.max(0,d-330)),q=along(full,Math.max(0,d-330)+12);
 if(Math.abs(p[1]-q[1])>Math.abs(p[0]-q[0])!==vert)return false;
 // A sarok előtt maradjon idő kanyarodni.
 let far2=0;for(let i=2;i<full.length;i++){far2+=distance(full[i-1],full[i]);if(junction(ids[i-2])&&far2-d>-40&&far2-d<190)return false}
 const busy=events.filter(e=>!e.done&&Math.hypot(e.x-m[0],e.y-m[1])<145);
 if(busy.some(e=>!e.side)||events.some(e=>!e.done&&e.type==='auto'&&Math.hypot(e.x-m[0],e.y-m[1])<250))return false;
 const sideOf=k=>k*(vert?-Math.sign(m[1]-n[1]):Math.sign(m[0]-n[0]));
 let k=Math.random()<.62?1:-1;
 if(busy.some(e=>e.side!==sideOf(k)))k*=-1;
 if(busy.some(e=>e.side!==sideOf(k)))return false;
 let left=s,i=1;while(i<full.length-1&&left>distance(full[i-1],full[i])){left-=distance(full[i-1],full[i]);i++}
 const goals=ids.slice(0,Math.max(0,i-2)).reverse();goals.push(leg.a);
 const c={type:'kocsi',at,goals,from:ids[Math.max(0,i-2)],k,pace,u:0,v:0,ox:0,oy:0,x:at[0],y:at[1],colors:carColors[Math.floor(Math.random()*carColors.length)],done:false,near:Infinity};
 driveCar(c,.001);c.ox=c.tx;c.oy=c.ty;driveCar(c,.001);cars.push(c);return true
}
// Sarok előtt megvárja, amíg befordulsz, hogy ne a kanyarban találkozzatok.
function yields(c){
 if(c.done||c.same||!c.goals.length)return false;
 let far=distance(c.at,nodes[c.goals[0]]);
 for(let i=0;i<c.goals.length&&far<420;i++){
  const k=nav.ids.indexOf(c.goals[i]);
  if(k>=0&&far>300){
   let mine=nav.road.len-leg.s;for(let j=1;j<=k;j++)mine+=roadOf(nav.ids[j-1],nav.ids[j]).len;
   return mine<(far/c.pace+1.2)*tuning.speed*1.2
  }
  if(i+1<c.goals.length)far+=distance(nodes[c.goals[i]],nodes[c.goals[i+1]])
 }
 return false
}
// Kocsi és akadály együtt sose zárja el mindkét oldalt: a kocsi az akadály oldalára húzódik, vagy kivár.
function makesRoom(c){
 if(c.done||!c.same||!(c.ahead>230))return false;
 const speed=timed?tuning.speed:tuning.easySpeed,d=c.ahead*speed/(speed+c.pace),a=x-c.u*d,b=y-c.v*d;
 const near=events.filter(e=>!e.done&&Math.hypot(e.x-a,e.y-b)<140);
 if(!near.length)return false;
 const side=near[0].side;
 if(near.some(e=>!e.side||e.type==='auto'||e.side!==side))return c.ahead>290;
 c.k=c.vert?-side*Math.sign(c.v):side*Math.sign(c.u);return false
}
function driveCar(c,dt){
 let left=c.pace*dt;
 const parked=events.find(e=>{
  if(e.type!=='auto')return false;
  const a=(e.x-c.at[0])*c.u+(e.y-c.at[1])*c.v,b=Math.abs((e.y-c.at[1])*c.u-(e.x-c.at[0])*c.v);
  return a>-70&&a<135&&b<50&&e.side===Math.sign(e.vert?-c.v*c.k:c.u*c.k)
 });
 // Parkoló autót kikerül, de ha épp ott tekersz, előreenged.
 const waits=parked&&!c.done&&Math.hypot(x-parked.x,y-parked.y)<330&&(parked.x-c.at[0])*c.u+(parked.y-c.at[1])*c.v>62;
 if(waits||yields(c)||makesRoom(c))left=0;
 while(left>0){
  const goal=nodes[c.goals[0]],d=distance(c.at,goal);
  if(d>left){c.u=(goal[0]-c.at[0])/d;c.v=(goal[1]-c.at[1])/d;c.at=[c.at[0]+c.u*left,c.at[1]+c.v*left];break}
  left-=d;c.at=[...goal];const here=c.goals.shift();
  if(!c.goals.length){
   const ways=streets.filter(r=>r.a===here||r.b===here).map(r=>r.a===here?r.b:r.a),on=ways.filter(id=>id!==c.from);
   const list=on.length?on:ways;c.goals.push(list[Math.floor(Math.random()*list.length)])
  }
  c.from=here
 }
 c.w=nearest(...c.at).road.w;c.vert=Math.abs(c.v)>Math.abs(c.u);
 const k=c.k*c.w*(parked&&!waits?-.3:.14);c.tx=-c.v*k;c.ty=c.u*k;
 const f=Math.min(1,dt*7);c.ox+=(c.tx-c.ox)*f;c.oy+=(c.ty-c.oy)*f;
 c.x=c.at[0]+c.ox;c.y=c.at[1]+c.oy;c.side=Math.sign(c.vert?c.ox:c.oy)
}
// Csak az számít, hol érnek földet a kerekek: ha a fej lóg bele valamibe, az nem találat.
const WHEELS=4;
let feet=WHEELS;
const reachOf={gödör:[24,41],víz:[24,41],auto:[22,31],kocsi:[22,31]};
function touches(e){
 return e.vert?Math.abs(bikeX-e.x)<reachOf[e.type][1]:Math.abs(bikeY+WHEELS-e.y-(e.type==='auto'||e.type==='kocsi'?4:0))<reachOf[e.type][0]
}
function traffic(dt,speed){
 let closest=Infinity;
 if(started){nextCar-=dt;if(nextCar<=0)nextCar=spawnCar(speed)?tuned('gap','easyGap')+Math.random()*1.3:.2}
 for(const c of cars){
  driveCar(c,dt);
  const d=Math.hypot(c.x-x,c.y-y);
  // Pozitív, amíg a kocsi még felém tart.
  c.ahead=-((c.x-x)*c.u+(c.y-y)*c.v);c.same=c.vert===vertical&&Math.abs((c.at[1]-y)*c.u-(c.at[0]-x)*c.v)<c.w*.6;
  c.met=c.same?(c.met||0)+dt:0;
  if(c.done)continue;
  c.near=Math.min(c.near,d);
  if(Math.abs(c.vert?c.y-bikeY:c.x-bikeX)<42&&touches(c)&&c.met>.45){
   if(safe<=0){crash(c);if(expired)return closest}
   c.done=true;continue
  }
  if(c.ahead<-58){c.done=true;if(c.near<130)success();continue}
  if(!c.same||c.ahead<-20)continue;
  if(!c.horn&&c.ahead<560){c.horn=true;play(392,.2,0,.045);play(494,.2,0,.045);play(392,.3,.24,.045);play(494,.3,.24,.045)}
  if(c.ahead<440&&c.ahead*.62<closest){closest=c.ahead*.62;warning=c}
 }
 cars=cars.filter(c=>Math.hypot(c.x-x,c.y-y)<2100);
 return closest
}

let lastReady=-9,herded=0,freeze=0,snacks=1,whistle=0,lastTurn=0,zone,ready=false;
const herdTo=[[540,985],[1010,925],[590,915],[945,870],[812,788]];
// Rontásnál (mistake) időfutamban egy már meglévő terelés is elvész.
function spook(text,mistake){
 const d=dog,lost=mistake&&timed&&tuning.loses&&herded>0;if(lost){herded--;lastTurn=t}
 if(mistake)tune(392,294);
 const dx=d.x-lady.x,dy=d.y-lady.y,len=Math.max(1,Math.hypot(dx,dy));
 let gx=d.x+dx/len*250;if(gx<330||gx>1290)gx=d.x-Math.sign(dx||1)*250;
 d.goal=[gx,clamp(d.y+dy/len*150,880,1105)];d.flee=.42;d.calm=1.5;readyT=0;ready=false;
 play(720,.09,0,.07);play(960,.12,.09,.07);message(text+(lost?' −1 terelés':''),1.5)
}
function targetDog(){
 const d=dog;
 let dx=d.x-811,dy=d.y-753,len=Math.max(1,Math.hypot(dx,dy));
 const size=tuned('zone','easyZone')-herded*4+Math.min(18,Math.max(0,t-lastTurn-18)*1.5);
 zone=[clamp(d.x+dx/len*161,252,1315),clamp(d.y+dy/len*154,862,1154),size];
 ready=Math.hypot(lady.x-zone[0],lady.y-zone[1])<size&&d.run<=0&&d.flee<=0&&whistle<=0&&herded<HERDS
}
function callDog(){
 if(stage!=='chase'||paused||dog.run>0||dog.flee>0||whistle>0)return;
 // Egy hajszállal elkésett nyomás még jó, és a kör szélén sem ijed meg.
 const near=Math.hypot(lady.x-zone[0],lady.y-zone[1])<zone[2]*1.2;
 if(!ready&&!(near&&time-lastReady<.35)){if(freeze>0||near)message('Előbb állj a körbe!',1.2);else spook('Nem a körben álltál!',true);return}
 herded++;freeze=0;dog.sniff=0;lastTurn=t;dog.run=1;dog.from=[dog.x,dog.y];
 dog.to=herdTo[herded===HERDS?4:herded-1];readyT=0;
 whistle=.55;walkTo=null;ready=false;tune(587,784,880);
 message(['','Szép volt!','Ügyes!','Már közel a kapu!','Még egyszer!','Irány a kapu!'][herded===HERDS?5:herded===HERDS-1?4:herded],1.3);
 chaseHud()
}
function sausage(){
 if(stage!=='chase'||paused||dog.run>0||dog.flee>0||freeze>0||snacks<=0)return;
 snacks--;freeze=tuning.freeze;tune(784,659);message('Megállt! Gyorsan mögé!',1.8)
}
function order(text,go=false){const el=$('order');if(el.textContent!==text)el.textContent=text;el.classList.toggle('go',go)}
function chaseHud(){
 meter('Terelés  '+herded+' / '+HERDS,'',herded/HERDS);
 order(dog.run<=0&&ready?'Most! TERELÉS!':time<until?notice:dog.run>0?'Fut a kapuhoz!':freeze>0?'Megállt! Gyorsan mögé!':'Állj a körbe Szofi mögé!',ready);
 call.disabled=dog.run>0||whistle>0;call.textContent=ready?'TERELÉS!':'Terelés';call.classList.toggle('ready',ready);call.classList.toggle('alarm',ready);
 pedal.textContent=freeze>0?'Virsli · '+Math.ceil(freeze)+' mp':snacks?'Virsli × '+snacks:'Nincs több virsli';
 pedal.disabled=snacks===0||freeze>0||dog.run>0;
 help.textContent=''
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
  if(!d.run&&herded===HERDS){go('enter');return}
 }else if(d.flee>0){
  d.flee-=dt;const q=620*dt;d.x+=clamp(d.goal[0]-d.x,-q,q);d.y+=clamp(d.goal[1]-d.y,-q,q)
 }else if(!freeze){
  // Kiszámíthatatlan: időnként megfordul, vagy hirtelen elcselez.
  d.trick=(d.trick??1.6)-dt;
  if(d.trick<=0&&readyT<=0){
   d.trick=tuning.trick*(timed?1:1.4)+Math.random()*1.6;d.way=-(d.way||1);
   if(Math.random()<tuning.dash){d.goal=[clamp(d.x+(Math.random()<.5?-1:1)*(130+Math.random()*90),330,1290),clamp(d.y+(Math.random()-.5)*190,880,1105)];d.flee=.3;play(820,.06,0,.04)}
  }
  const phase=t-lastTurn;
  const speed=tuned('turn','easyTurn')*(phase>16?.75:1);
  d.dx+=dt*speed*(2.1+herded*.28)*(d.way||1);
  d.sniff=Math.cos(d.dx*1.4)<-.88?1:0;
  if(!d.sniff){
   const center=[1010,540,1000,600,940][herded];
   const tx=center+155*Math.sin(d.dx)+29*Math.cos(d.dx*2.7),ty=1019-herded*34+52*Math.cos(1.48*d.dx);
   const v=tuned('dog','easyDog')*dt;
   d.x+=clamp(tx-d.x,-v,v);d.y+=clamp(ty-d.y,-v,v)
  }
 }
 d.walk=Math.abs(d.x-old)>.25;d.face=d.walk?Math.sign(d.x-old):Math.sign(p.x-d.x);
 lure=freeze>0;called=0;d.calm-=dt;targetDog();
 readyT=ready?readyT+dt:0;if(ready)lastReady=time;
 if(d.run<=0&&d.flee<=0&&!freeze){
  if(readyT>tuned('window','easyWindow'))spook('Lassú voltál!',true);
  else if(!ready&&d.calm<=0&&Math.hypot(p.x-d.x,(p.y-d.y)*1.5)<80)spook('Túl közel mentél!')
 }
 chaseHud()
}
// Közel megy, de Szofi, a gazdi és a kör mindig a képen marad.
let chaseCam=null;
function chaseCamera(){
 const points=[[lady.x,lady.y],[lady.x,lady.y-250],[dog.x,dog.y],[dog.x,dog.y-190],...(dog.run>0?[[812,640]]:[[zone[0]-zone[2]+95,zone[1]+zone[2]],[zone[0]+zone[2]-95,zone[1]]])];
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),l=Math.min(...xs)-130,r=Math.max(...xs)+130,a=Math.min(...ys)-20,b=Math.max(...ys)+30;
 const least=Math.min(W/1320,H/955),z=clamp(Math.min((W-(W<H?0:H<511?310:60))/(r-l),H*(W<H?.55:.66)/(b-a)),least,least*2.1),half=W/z/2;
 const goal={z,x:half>768?798:clamp((l+r)/2,half,1536-half),y:(a+b)/2};
 if(!chaseCam)chaseCam={...goal,at:time};
 const f=1-Math.exp(-Math.max(0,time-chaseCam.at)*3.6);chaseCam.at=time;
 for(const k of ['z','x','y'])chaseCam[k]+=(goal[k]-chaseCam[k])*f;
 return chaseCam
}
function chaseScene(){
 const {z,x:cx,y:cy}=chaseCamera(),ox=W*.5-(W>H&&H<511?72:0)-cx*z,oy=H*(W<H?.45:H<511?.56:.48)-cy*z;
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
 // Mindig csak egy nyíl mutatja, mi a dolgod: előbb a kör, aztán a kapu.
 if(ready||dog.run>0){ring(812,771,91,'#ffec83');arrow(812,654+13*Math.sin(time*5),Math.PI/2,4.2)}
 if(walkTo)ring(...walkTo,33,'#fff2ca');
 if(dog.run<=0){
  const [a,k,r]=zone;
  ctx.fillStyle=ready?'#22d880ac':'#f1ae1390';ctx.beginPath();ctx.arc(a,k,r,0,Math.PI*2);ctx.fill();
  ctx.lineWidth=13;ctx.strokeStyle='#322737bb';ctx.stroke();ctx.lineWidth=8;
  ctx.strokeStyle=ready?'#84ffd1':'#fff79d';ctx.stroke();
  ctx.fillStyle='#fff7c0';ctx.font='900 '+r*.56+'px system-ui';ctx.textAlign='center';ctx.strokeStyle='#322737';ctx.lineWidth=9;ctx.lineJoin='round';ctx.strokeText(ready?'MOST!':'IDE!',a,k+r*.2);ctx.fillText(ready?'MOST!':'IDE!',a,k+r*.2);
  if(!ready)arrow(a,k-r-38+12*Math.sin(time*6),Math.PI/2,2.6)
 }
 const woman=()=>{
  let h=247+(lady.walk?7*Math.sin(t*21):0);
  ring(lady.x,lady.y,55,'#8deecf');actor(3,lady.x,lady.y,h,lady.face<0);
  if(lure){ctx.font='66px system-ui';ctx.textAlign='center';ctx.fillText('🌭',lady.x+lady.face*70,lady.y-113)}
 };
 const setter=()=>{
  const sit=lure;
  actor(sit?8:6,dog.x,dog.y-(dog.walk?12*Math.abs(Math.sin(t*15)):0),sit?165:142+4*Math.sin(t*8),dog.face>0);
  if(lure||ready)grin(dog.x,dog.y-190,19);
 };
 if(dog.y>lady.y){woman();setter()}else{setter();woman()}
 ctx.restore();
 if(dog.sniff>0&&!lure&&!ready)badge(ox+dog.x*z,oy+(dog.y-150)*z-19,'Szimat…');
 if(!dog.walk&&!lure&&!ready&&dog.sniff<=0)badge(clamp(ox+dog.x*z,48,W-48),oy+(dog.y-150)*z-19,'Vau!')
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
// Összeszorított fogsorral vigyorgó arc buborékban.
function grin(a,b,r){
 ctx.save();ctx.translate(a,b);ctx.scale(r/20,r/20);ctx.lineCap=ctx.lineJoin='round';
 ctx.beginPath();ctx.arc(0,0,26,0,7);ctx.fillStyle='#ffffffc8';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#2a2340';ctx.stroke();
 ctx.beginPath();ctx.arc(0,0,20,0,7);ctx.fillStyle='#ffd23e';ctx.fill();ctx.beginPath();ctx.arc(-5,-7,11,0,7);ctx.fillStyle='#ffe785';ctx.fill();ctx.beginPath();ctx.arc(0,0,20,0,7);ctx.lineWidth=2.5;ctx.stroke();
 ctx.lineWidth=3;for(const e of [-8,8]){ctx.beginPath();ctx.arc(e,-3.5,4.4,Math.PI*1.1,Math.PI*1.9);ctx.stroke()}
 ctx.beginPath();ctx.moveTo(-13.5,2);ctx.lineTo(13.5,2);ctx.quadraticCurveTo(13,14,0,14.5);ctx.quadraticCurveTo(-13,14,-13.5,2);ctx.closePath();ctx.fillStyle='#fff';ctx.fill();
 ctx.save();ctx.clip();ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-14,7.6);ctx.lineTo(14,7.6);for(let i=-9;i<=9;i+=4.5){ctx.moveTo(i,1);ctx.lineTo(i,15)}ctx.stroke();ctx.restore();ctx.lineWidth=2.5;ctx.stroke();
 ctx.restore()
}
function heart(a,b,size){
 ctx.fillStyle='#ff5a66';ctx.strokeStyle='#642939';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(a,b);ctx.bezierCurveTo(a-size*1.65,b-size,a-size*.48,b-size*1.55,a,b-size*.92);ctx.bezierCurveTo(a+size*.48,b-size*1.55,a+size*1.65,b-size,a,b);ctx.fill();ctx.stroke()
}
function badge(a,b,label){
 ctx.font='bold 14px system-ui';let w=ctx.measureText(label).width+24;
 ctx.fillStyle='#243332';ctx.beginPath();ctx.roundRect(a-w/2,b-14,w,28,8);ctx.fill();
 ctx.textAlign='center';ctx.fillStyle='#fff5cf';ctx.fillText(label,a,b+5)
}

function streetSign({a,b,w,name,vert,side,x,y}){
 ctx.beginPath();ctx.roundRect(a,b,w,27,6);
 if(vert){const e=side>0?a+1:a+w-1;ctx.moveTo(e,y-7);ctx.lineTo(x,y);ctx.lineTo(e,y+7)}
 else{const e=side>0?b+1:b+26;ctx.moveTo(x-7,e);ctx.lineTo(x,y);ctx.lineTo(x+7,e)}
 ctx.lineJoin='round';ctx.strokeStyle='#182d4d';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle='#2460a7';ctx.fill();
 ctx.font='800 14px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(name,a+w/2,b+18.5,w-12)
}
// Figyelmeztető tábla, a hegye közvetlenül a tárgy fölött van.
function alertSign(a,b,label){
 ctx.save();ctx.translate(a,b-3-Math.abs(Math.sin(time*9))*4);ctx.font='900 '+(label==='!'?25:17)+'px system-ui';
 const w=Math.max(30,ctx.measureText(label).width+18);
 ctx.beginPath();ctx.roundRect(-w/2,-38,w,30,9);ctx.moveTo(-8,-9);ctx.lineTo(0,0);ctx.lineTo(8,-9);
 ctx.strokeStyle='#3a1f24';ctx.lineWidth=5;ctx.lineJoin='round';ctx.stroke();ctx.fillStyle='#f2402f';ctx.fill();
 ctx.textAlign='center';ctx.fillStyle='#fff7d7';ctx.fillText(label,0,label==='!'?-14:-17);ctx.restore()
}
function arrow(a,b,angle,k=1,color='#ffdc59'){
 ctx.save();ctx.translate(a,b);ctx.rotate(angle);ctx.scale(k,k);
 ctx.beginPath();ctx.moveTo(-7,-12);ctx.lineTo(9,0);ctx.lineTo(-7,12);
 ctx.strokeStyle='#56402c';ctx.lineJoin='round';ctx.lineWidth=10;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=6;ctx.stroke();ctx.restore()
}
function treat(type,a,b,k=1){
 ctx.save();ctx.translate(a,b);ctx.scale(k,k);
 ctx.beginPath();ctx.arc(0,0,19,0,7);ctx.fillStyle='#fffbe9';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=type==='óra'?'#2460a7':'#b8324a';ctx.stroke();
 if(type==='óra'){ctx.lineCap='round';ctx.lineWidth=3.5;ctx.strokeStyle='#2a2340';ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(0,0);ctx.lineTo(7,5);ctx.stroke()}
 else heart(0,10,10.5);
 ctx.restore()
}
// A sarkon minden választható irány kap egy nyilat, és a jel is látszik, ha arra van mit felszedni.
function drawTurns(){
 const [a,b]=nodes[leg.b];
 // Akadály mellett nem lehet letérni, de az útvonal nyila akkor is mutatja, merre fordul a bicaj.
 let list=turnOptions();
 if(!list.length&&nav.road.len-leg.s<TURN+90&&nav.ids[1]&&ways(leg.a,leg.b).length>1)list=[{id:nav.ids[1],d:heading(leg.b,nav.ids[1])}];
 for(const {id,d} of list){
  const u=d===1?1:d===3?-1:0,v=d===0?1:d===2?-1:0,chosen=nav.ids[1]===id,r=78+(chosen?Math.abs(Math.sin(time*6))*9:0);
  arrow(a+u*r,b+v*r,Math.atan2(v,u),chosen?1.9:1.35,chosen?(turn?'#63e4ab':'#ffdc59'):'#ffffff');
  if(grip?.d===d){ctx.beginPath();ctx.arc(a+u*r,b+v*r,36,-Math.PI/2,-Math.PI/2+Math.min(1,grip.time/HOLD)*Math.PI*2);ctx.lineWidth=9;ctx.lineCap='round';ctx.strokeStyle='#63e4ab';ctx.stroke()}
  let from=leg.b,to=id,found=null;
  for(let i=0;i<5&&!found;i++){found=treats.find(e=>!e.done&&e.road===roadOf(from,to));if(junction(to)||to==='haza')break;const n=bestWay(from,to);from=to;to=n}
  if(found)treat(found.type,a+u*(r+48),b+v*(r+48),.95)
 }
 if(time<tip.until){
  const {z,cx}=camera(),u=tip.d===1?1:tip.d===3?-1:0,v=tip.d===0?1:tip.d===2?-1:0;
  ctx.font='900 23px system-ui';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle='#2a2338';ctx.fillStyle='#fff8d8';
  for(const k of ['strokeText','fillText'])ctx[k]('Kanyarhoz tartsd!',clamp(a+u*78,x-cx/z+112,x+(W-cx)/z-112),b+v*78-(v>0?-54:46))
 }
}
function renderEvent(e){
 if(e.done&&e.type==='cica'&&e.p<=-125)return;
 let signX=e.x,signY=e.y-26;
 ctx.save();ctx.translate(e.x,e.y);
 const oval=(x,y,w,h,c)=>{ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,7);ctx.fillStyle=c;ctx.fill()};
 if(e.type==='kocsi'||e.type==='auto'){
  // A parkoló autó a menetirány szerinti oldalon áll, lámpa és menetszél nélkül.
  const parked=e.type==='auto',dirX=parked?e.vert?0:e.side:e.u,dirY=parked?e.vert?-e.side:0:e.v,[body,roof,shine,dark]=e.colors;
  const r=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const lamp=(x,y)=>{if(!parked)oval(x,y,11,10,'#ffec7080');oval(x,y,6,5,parked?'#d9d6c4':'#fff8bc')};
  if(e.vert){
   ctx.scale(1,dirY<0?1:-1);
   oval(0,0,29,44,'#1c202c55');
   for(let a of [-27,18])for(let b of [-30,13])r(a,b,10,19,'#222132');
   r(-23,-40,46,80,'#41232d');r(-20,-38,40,75,body);r(-17,-35,34,11,shine);
   r(-18,-23,36,39,'#252b40');r(-15,-21,30,16,'#7ab7c5');r(-13,-3,26,12,roof);
   r(-20,-37,40,3,dark);lamp(-14,-36);lamp(14,-36)
  }else{
   if(dirX>0)ctx.scale(-1,1);
   if(!parked)for(let i=0;i<3;i++)r(38+i*6,-15+i*8,16,2,'#fff3c780');
   oval(0,5,50,12,'#2c243a55');
   r(-48,-24,95,32,'#52232f');r(-27,-43,58,27,'#52232f');
   r(-45,-21,90,25,body);r(-24,-40,53,24,roof);
   r(-21,-37,46,15,'#2d4560');r(-18,-36,37,5,'#7bbbd0');r(-2,-39,4,19,dark);
   r(-44,-19,84,5,shine);r(-49,-6,95,5,dark);
   for(let i of [-28,27]){oval(i,4,11,12,'#262531');oval(i,4,6,6,'#acacac');oval(i,4,3,3,'#585664')}
   lamp(-44,-13)
  }
 }else if(e.type==='cica'){
  const p=e.p,runs=e.done||e.moves,way=e.vert?e.v:x-e.x;
  signX-=e.v*p;signY+=e.u*p-26;ctx.translate(-e.v*p,e.u*p);ctx.scale(way<0?-1.35:1.35,1.35);
  oval(0,7,23,6,'#25223160');
  ctx.translate(0,runs?-Math.abs(Math.sin(time*19))*6:0);
  ctx.strokeStyle='#682e24';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(-11,-9);ctx.quadraticCurveTo(-31,-10,-20+(runs?0:Math.sin(time*5)*6),-28);ctx.stroke();
  oval(0,-8,17,11,'#5c3229');oval(0,-8,15,9,'#ee8943');
  for(let i of [-9,7]){ctx.fillStyle='#65392d';ctx.fillRect(i,0,6,7);ctx.fillRect(i+11,-31,5,11)}
  oval(14,-17,12,11,'#673528');oval(14,-17,10,9,'#f89d4c');oval(14,-13,6,4,'#ffe7c0');
  for(let i of [10,18])oval(i,-18,1.7,2.4,'#223033')
 }else{
  const wet=e.type==='víz';ctx.scale(e.vert?1.2:1.3,e.vert?1.2:1.3);
  oval(0,2,32,19,wet?'#ecdeb0':'#ccb589');oval(0,0,31,18,wet?'#477fa2':'#654f40');
  oval(-2,1,25,14,wet?'#74c5da':'#403536');oval(19,5,13,9,wet?'#74c5da':'#403536');
  ctx.fillStyle=wet?'#e1fcff':'#8c7460';ctx.fillRect(-18,-5,18,3);ctx.fillRect(6,5,13,3);
  if(!wet){oval(-13,10,5,3,'#937662');oval(2,-13,4,3,'#b29270')}
 }
 ctx.restore();
 if(e===warning&&e.type==='cica'&&!e.leaving)alertSign(signX,signY,'FÉK!')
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
 for(const s of signs)if(Math.abs(s.x-x)*z<W&&Math.abs(s.y-y)*z<H)streetSign(s);
 for(let [a,b,name] of places)if(Math.abs(a-x)*z<W&&Math.abs(b-y)*z<H)badge(a,b,name);
 for(let e of events)if(Math.abs(e.x-x)*z<W&&Math.abs(e.y-y)*z<H)renderEvent(e);
 for(const e of treats)if(!e.done&&Math.abs(e.x-x)*z<W&&Math.abs(e.y-y)*z<H){
  ctx.fillStyle='#1c202c55';ctx.beginPath();ctx.ellipse(e.x,e.y+6,15,5,0,0,7);ctx.fill();treat(e.type,e.x,e.y-17-Math.abs(Math.sin(time*4))*6)
 }
 drawTurns();
 for(let c of [...cars].sort((a,b)=>a.y-b.y))if(Math.abs(c.x-x)*z<W&&Math.abs(c.y-y)*z<H)renderEvent(c);
 actor(6,homeX+52+Math.sin(time*2)*23,homeY+18,51+Math.sin(time*6)*2,Math.cos(time*2)>0);
 if(nav.left<430)grin(homeX+45,homeY-68,12);
 const goal=along(nav.route,109),angle=Math.atan2(goal[1]-y,goal[0]-x);
 if(!warning&&!turnOptions().length)arrow(x+Math.cos(angle)*71,y+Math.sin(angle)*71-9,angle);
 if(hold||lane){
  const u=vertical?1:0,v=1-u;
  for(let k of [-1,1]){
   const f=k*nav.road.w*.305;
   ctx.fillStyle=lane===k?'#92ffb2b0':'#fff7b04d';
   ctx.beginPath();ctx.ellipse(x+u*f,y+v*f,vertical?15:35,vertical?27:13,0,0,7);ctx.fill()
  }
 }
 bike(bikeX,bikeY+feet+(slow>0?Math.sin(time*38)*5:0),81,dir,dist);ctx.restore();
 if(bubble)drawBubble(cx+(bikeX-x)*z,cy+(bikeY+feet-81-y)*z-12);
 // A még nem látszó, felém tartó kocsit a kép széle jelzi.
 for(const c of cars){
  const u=cx+(c.x-x)*z,v=cy+(c.y-y)*z;
  if(c.done||!c.same||c.ahead<0||c.ahead>950||u>0&&u<W&&v>0&&v<H)continue;
  alertSign(clamp(u,34,W-34),clamp(v,H<510?92:150,H-40),'🚗')
 }
 if(hitT>0){
  ctx.strokeStyle='rgba(255,87,64,'+(hitT*1.35)+')';ctx.lineWidth=28;ctx.strokeRect(0,0,W,H)
 }
 const mw=Math.min(168,W*.31,H*.27),mh=mw*.8,xx=W-mw-13,yy=H<510?72:88;
 ctx.save();ctx.translate(xx,yy);ctx.fillStyle='#17362fe8';ctx.beginPath();ctx.roundRect(0,0,mw,mh,12);ctx.fill();
 ctx.scale(mw/3360,mw/3360);ctx.translate(-15,-80);ctx.lineCap='round';
 for(let {A,B} of streets){ctx.beginPath();ctx.moveTo(...A);ctx.lineTo(...B);ctx.strokeStyle='#92b59d';ctx.lineWidth=47;ctx.stroke()}
 ctx.beginPath();for(let [a,b] of nav.route)ctx.lineTo(a,b);ctx.lineWidth=78;ctx.strokeStyle='#ffd964';ctx.stroke();
 ctx.fillStyle='#ff8c77';ctx.beginPath();ctx.arc(homeX,homeY,137,0,7);ctx.fill();
 for(const e of treats)if(!e.done){ctx.beginPath();ctx.arc(e.x,e.y,125,0,7);ctx.fillStyle=e.type==='óra'?'#62b5ff':'#ff4d63';ctx.fill();ctx.strokeStyle='#fffbe9';ctx.lineWidth=50;ctx.stroke()}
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
function gateTimer(){
 const left=Math.max(0,gateLimit-t),f=left/gateLimit,r=clamp(Math.min(W,H)*.12,46,96);
 const a=W*(H<510?.27:.5)+(f<.4?Math.sin(time*70)*3:0),b=H<510?H*.5:Math.max(H*(W<H?.22:.165),r*1.14+(W<700&&W<H?118:12)),color=f>.6?'#74e9ad':f>.35?'#ffcf53':'#ff6a4d';
 ctx.save();ctx.lineCap='round';ctx.fillStyle='#182d30ee';ctx.beginPath();ctx.arc(a,b,r*1.14,0,7);ctx.fill();
 ctx.lineWidth=r*.2;ctx.strokeStyle='#ffffff2e';ctx.beginPath();ctx.arc(a,b,r*.9,0,7);ctx.stroke();
 ctx.strokeStyle=color;ctx.beginPath();ctx.arc(a,b,r*.9,-Math.PI/2,-Math.PI/2+Math.PI*2*f);ctx.stroke();
 ctx.fillStyle=color;ctx.textAlign='center';ctx.font='900 '+r*.72+'px system-ui';ctx.fillText(left.toFixed(1).replace('.',','),a,b+r*.2);
 ctx.font='800 '+r*.22+'px system-ui';ctx.fillStyle='#fff6d7';ctx.fillText('mp',a,b+r*.5);ctx.restore()
}
// Szövegbuborék a beszélő feje fölött; x és y a jelenet koordinátáiban a fej teteje.
let bubble=null,said=-1;
function fillBubble(text){
 said=-1;show('dialog',false);dialog.classList.remove('full');
 dialog.innerHTML=(bubble.name?'<small>'+bubble.name+'</small>':'')+'<span id="said"></span><span id="unsaid">'+text+'</span>'+(bubble.next?'<i id="more"></i>':'')
}
const bubbles={
 ride:{wait:2},arrival:{x:632,y:556,wait:NOTICE+.8,next:true},hello:{x:632,y:556},
 pet:{x:800,y:686,name:'Szofi',dog:true,next:true,avoid:[765,596]},
 escape:{x:727,y:382},bye:{x:727,y:382,next:true}
};
function placeBubble(left,top,z){
 const px=left+822*z,py=top+684*z,hand=$('petHand');
 let limit=Infinity;
 if(stage==='hello'){hand.style.left=px+'px';hand.style.top=py+'px';limit=py-hand.offsetHeight-8}
 if(stage==='gate'){const lock=$('gateLock');lock.style.left=left+812*z+'px';lock.style.top=top+742*z+'px';$('order').style.top=top+742*z+18+'px'}
 if(bubble)drawBubble(left+bubble.x*z,top+bubble.y*z-14,w=>{
  const raised=bubble.avoid&&left+bubble.x*z-w*.24<left+bubble.avoid[0]*z?top+bubble.avoid[1]*z-14:Infinity;
  return Math.min(raised,left+bubble.x*z+w*.38>px-40?limit:Infinity)
 })
}
function drawBubble(hx,by,limit=()=>Infinity){
 const begin=bubble.wait||.1;show('dialog',t>=begin);if(t<begin)return;
 const total=$('said').textContent.length+$('unsaid').textContent.length;
 const n=clamp(Math.floor((t-begin)*38),0,total);
 if(n!==said){
  const text=$('said').textContent+$('unsaid').textContent;
  if(n>said&&n%3===1&&n<total)play(bubble.dog?250+Math.random()*70:590+Math.random()*130,.05,0,.035);
  $('said').textContent=text.slice(0,n);$('unsaid').textContent=text.slice(n);said=n;dialog.classList.toggle('full',n===total)
 }
 const w=dialog.offsetWidth,bh=dialog.offsetHeight;
 const bx=clamp(hx-w*(bubble.dog||stage==='ride'?.24:.62),10,W-w-10);
 by=Math.min(by,limit(w));
 dialog.style.left=bx+'px';dialog.style.top=Math.max(bh+10,by)-bh+'px';
 dialog.style.setProperty('--tail',clamp(hx-bx,30,w-30)+'px')
}
function homeScene(){
 const intro=stage==='intro',done=stage==='done',wide=W/H>1.48;
 let z=Math.max(W/1536,H/1024)*(intro?1:1.18);

 if(W/H<1.17)z=Math.max(W/1536,Math.min(H/1024,W/(intro?870:700)));
 const sceneH=1024*z,sceneW=1536*z;
 let offsetY=sceneH<H?(H-sceneH)*(intro?.51:done&&H<720?.2:.43):clamp(H*(intro?.68:.66)-z*764,H-sceneH,0);
 let left=clamp(W*.5-z*(wide&&!intro?925:800),W-sceneW,0);
 // A záró doboz ne takarja el őket: álló képen a jelenet fölé, fekvőn mellé kerül.
 if(done){
  const box=dialog.getBoundingClientRect();
  if(box.left<W*.3)offsetY=Math.min(offsetY,Math.max(box.top-12-835*z,70-385*z));
  else left=clamp(Math.min(left,box.left-16-935*z),W-sceneW,0)
 }
 ctx.fillStyle='#193e37';ctx.fillRect(0,0,W,H);
 if(sceneH<H&&offsetY>0){
  const sky=ctx.createLinearGradient(0,0,0,offsetY);
  sky.addColorStop(0,'#1c5e87');sky.addColorStop(1,'#73bcf4');ctx.fillStyle=sky;ctx.fillRect(0,0,W,offsetY+1);
  ctx.fillStyle='#fffbda99';
  for(let i=0;i<8;i++){let a=((i*173+time*3)%(W+110))-65,b=offsetY*(.15+(i*53%70)/100);ctx.fillRect(a,b,68,4);ctx.fillRect(a+10,b-5,33,6)}
  ctx.fillStyle='#47612b';ctx.fillRect(0,offsetY+sceneH-1,W,H);
  
  
 }
 ctx.save();ctx.translate(left,offsetY);ctx.scale(z,z);ctx.drawImage(home,0,0);
 const bob=Math.sin(time*4)*3;
 if(intro){
  bike(605,898,322,1,0);actor(6,990,875,193+bob);grin(976,640+bob,25);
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
  if(stage==='arrival'&&t>NOTICE&&t<NOTICE+.8){
   const f=Math.min(1,(t-NOTICE)/.22);
   ctx.save();ctx.translate(625,556);ctx.scale(f*(1+.45*Math.sin(f*Math.PI))*2.5,f*(1+.45*Math.sin(f*Math.PI))*2.5);alertSign(0,0,'!');ctx.restore()
  }
  for(const [d,delay] of smiles){const f=(t-delay)%2.4;if(f>0){ctx.globalAlpha=1-(f/2.4)**2;grin(808+d+10*Math.sin(f*3),(done?372:646)-f*112,21+f*4)}}ctx.globalAlpha=1;
 }
 if(!intro&&(['gate','closing','talk','bye','done'].includes(stage)||stage==='enter'&&t>1.61)){
  ctx.drawImage(home,658,578,89,158,658,578,89,158);
  ctx.drawImage(home,878,578,88,158,878,578,88,158)
 }
 if(stage==='gate'){
  // Minden elsötétül a kapu körül, és a lakat mögül fénykörök indulnak.
  const dark=ctx.createRadialGradient(812,640,130,812,640,420);dark.addColorStop(0,'#0b1c2400');dark.addColorStop(1,'#0b1c24a6');
  ctx.fillStyle=dark;ctx.fillRect(-left/z,-offsetY/z,W/z,H/z);
  for(let i=0;i<3;i++){const f=(time*.9+i/3)%1;ctx.globalAlpha=(1-f)*.95;ctx.strokeStyle='#ffe14d';ctx.lineWidth=11*(1-f)+2;ctx.beginPath();ctx.arc(812,688,42+f*95,0,7);ctx.stroke()}
  ctx.globalAlpha=1
 }
 ctx.restore();
 if(sceneH<H){
  const base=offsetY+sceneH;
  let grad=ctx.createLinearGradient(0,base-48,0,H);grad.addColorStop(0,'#36512b00');grad.addColorStop(48/(H-base+48),'#36512b');grad.addColorStop(1,'#132d27');
  ctx.fillStyle=grad;ctx.fillRect(0,base-48,W,H-base+48)
 }
 placeBubble(left,offsetY,z);
 if(stage==='gate')gateTimer();
 if(stage==='closing')latchScene()
}
// Vágókép a kapuzáráshoz: ferde sávban becsapódik a kapuszárny, a kép ráközelít a kilincsre, és az rákattan.
const SLAM=.72,CLICK=1.3,CUT=2.5;
function latchSound(){
 play(310,.1,.12,.025);play(285,.12,.34,.025);
 play(120,.2,SLAM,.09);play(78,.28,SLAM+.02,.09);
 play(1250,.04,CLICK,.06);play(820,.07,CLICK+.04,.08);play(1568,.25,CLICK+.1,.04);play(2093,.4,CLICK+.19,.04)
}
function latchScene(){
 const ease=f=>1-(1-f)**3,part=(a,b)=>clamp((t-a)/(b-a),0,1);
 const open=ease(part(0,.2))*(1-part(CUT-.2,CUT)**2),wide=W>H,mid=H*(wide?.5:.45),half=H*(wide?.36:.3)*open,tilt=Math.min(W*.07,60);
 ctx.fillStyle='rgba(10,16,30,'+.62*open+')';ctx.fillRect(0,0,W,H);
 if(half<2)return;
 const band=()=>{ctx.beginPath();ctx.moveTo(-20,mid-half+tilt);ctx.lineTo(W+20,mid-half-tilt);ctx.lineTo(W+20,mid+half-tilt);ctx.lineTo(-20,mid+half+tilt);ctx.closePath()};
 const near=ease(part(SLAM+.1,CLICK)),hit=Math.max(0,1-Math.abs(t-SLAM-.07)/.09)*9+Math.max(0,1-Math.abs(t-CLICK-.06)/.08)*5;
 const s=Math.max(W/1250,H*(wide?.72:.6)/640)*(1+.5*near+.04*part(CLICK,CUT)),jolt=hit*Math.sin(t*95);
 ctx.save();band();ctx.clip();
 ctx.translate(W/2+jolt*.4,mid+jolt);ctx.scale(s,s);ctx.translate(-514,-(335-65*near));
 const swing=1-(1-part(.16,SLAM)**2)*.62,drop=part(CLICK-.1,CLICK);
 gateClose(swing,drop);
 ctx.restore();
 // Sugárvonalak a kilincs felé, kézzel rajzolt ugrálással.
 const lines=part(CLICK-.16,CLICK)*(1-part(CLICK+.55,CLICK+.95)*.65),lx=W/2,ly=mid-8*s*near;
 ctx.save();band();ctx.clip();
 if(lines>0){
  const beat=Math.floor(t*12),far=Math.hypot(W,H)*.6,clear=Math.min(W*.4,half*.86);
  ctx.fillStyle='#fffdf0';ctx.globalAlpha=.8*lines;
  for(let i=0;i<44;i++){
   const a=i/44*Math.PI*2+Math.sin(i*7+beat*3)*.05,r=clear*(1.02+.3*Math.abs(Math.sin(i*5+beat))),w=.011+.015*Math.abs(Math.sin(i*3+beat));
   ctx.beginPath();ctx.moveTo(lx+Math.cos(a)*r,ly+Math.sin(a)*r);ctx.lineTo(lx+Math.cos(a-w)*far,ly+Math.sin(a-w)*far);ctx.lineTo(lx+Math.cos(a+w)*far,ly+Math.sin(a+w)*far);ctx.fill()
  }
 }
 const flash=t>CLICK?1-part(CLICK,CLICK+.2):0;
 if(flash>0){ctx.globalAlpha=.6*flash;ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H)}
 ctx.restore();
 ctx.save();band();ctx.lineWidth=15;ctx.strokeStyle='#1b1526';ctx.stroke();ctx.lineWidth=5;ctx.strokeStyle='#ffd84a';ctx.stroke();ctx.restore();
 if(t>CLICK&&t<CUT-.12){
  const f=part(CLICK,CLICK+.16),k=f<1?2.1-1.1*ease(f):1+.03*Math.sin(t*9),size=Math.min(W*.2,H*.19,132);
  // Csillanás a nyelven.
  const g=Math.sin(Math.PI*part(CLICK,CLICK+.5))*size*.62;
  ctx.save();ctx.translate(lx-13*s,ly);ctx.rotate(t*.9);ctx.fillStyle='#fffef2';ctx.beginPath();
  for(let i=0;i<8;i++){const r=i%2?g*.13:g;ctx.lineTo(Math.cos(i*Math.PI/4)*r,Math.sin(i*Math.PI/4)*r)}ctx.fill();ctx.restore();
  ctx.save();ctx.translate(W/2+Math.min(W*.14,170),mid-half*.56);ctx.rotate(-.12);ctx.scale(k,k);ctx.globalAlpha=f;
  ctx.font='italic 1000 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.lineWidth=size*.3;ctx.strokeStyle='#1b1526';ctx.strokeText('KATT!',0,0);ctx.lineWidth=size*.13;ctx.strokeStyle='#e2433b';ctx.strokeText('KATT!',0,0);ctx.fillStyle='#fff3a6';ctx.fillText('KATT!',0,0);
  ctx.restore()
 }
}
// A kapu közelről, a fénykép szerint: hullámos lécek, kopott kék oszlop, rozsdás keret, hullámlemez.
function gateClose(swing,drop){
 const r=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)},ink='#2e2630';
 const spots=(x,y,w,h,n,colors)=>{for(let i=0;i<n;i++){const a=Math.abs(Math.sin(i*12.9+x)*43758)%1,b=Math.abs(Math.sin(i*78.2+y)*12543)%1;r(x+a*(w-7),y+b*(h-12),3+a*7,5+b*13,colors[i%colors.length])}};
 // Udvar: ház, ajtó, lépcső, növények, fű.
 r(-400,-300,1900,760,'#f2c568');r(-400,-300,430,760,'#e6b455');
 r(52,-300,232,640,'#eee7da');for(let x=52;x<284;x+=29)r(x,-300,3,640,'#cfc5b3');
 r(284,-300,28,640,'#4d4650');r(490,-300,90,480,'#f4efe6');r(490,-300,5,480,'#c9bfae');r(580,-300,165,500,'#d7993a');r(745,-300,500,560,'#efbc58');
 for(let i=0;i<3;i++){r(500,178+i*52,330-i*16,54,['#ded3bd','#d2c5ab','#c6b799'][i]);r(500,178+i*52,330-i*16,5,'#f4ecd9')}
 for(let i=0;i<3;i++)r(330,236+i*36,154,31,i%2?'#e9ba5e':'#f6d283');
 r(-400,336,1900,270,'#7fb03f');r(500,336,330,270,'#d9cdb2');for(let i=0;i<5;i++)r(500,388+i*46,330,4,'#b9aa8a');
 for(let i=0;i<150;i++){const x=-390+i*12.4,g=12+Math.abs(Math.sin(i*9))*26;r(x,352-g+i%4*9,4,g+10,i%3?'#5f9632':'#a5cc55')}
 for(const [x,y,k] of [[640,262,1],[812,250,.8],[-60,200,1.6],[1010,210,1.7]])for(let i=0;i<15;i++){ctx.fillStyle=i%3?'#3f7a35':'#79ad44';ctx.beginPath();ctx.ellipse(x+Math.sin(i*5)*38*k,y+Math.cos(i*3)*62*k,17*k,9*k,i,0,7);ctx.fill()}
 r(-400,604,1900,500,'#d8c39c');r(-400,604,1900,7,'#a98f68');spots(-380,625,1840,330,90,['#c8b188','#e8d8b5','#b89f76']);
 const picket=(x,top,end,w)=>{
  const a=w/2;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x+a,top+20);ctx.lineTo(x+a*.62,top+35);ctx.quadraticCurveTo(x+a*1.35,top+62,x+a,top+104);
  ctx.quadraticCurveTo(x+a*.45,top+190,x+a*.8,end-100);ctx.quadraticCurveTo(x+a*1.4,end-62,x+a*.66,end-44);ctx.lineTo(x+a,end);
  ctx.lineTo(x-a,end);ctx.lineTo(x-a*.66,end-44);ctx.quadraticCurveTo(x-a*1.4,end-62,x-a*.8,end-100);ctx.quadraticCurveTo(x-a*.45,top+190,x-a,top+104);
  ctx.quadraticCurveTo(x-a*1.35,top+62,x-a*.62,top+35);ctx.lineTo(x-a,top+20);ctx.closePath();
  ctx.fillStyle='#8f8878';ctx.fill();ctx.save();ctx.clip();r(x-a-4,top,a*.85,end-top,'#b1a996');r(x+a*.45,top,a,end-top,'#6b6559');
  for(let i=0;i<4;i++)r(x-a*.4+i*a*.3,top+45+i*71%190,2,55+i*13,'#5d574c');r(x-3,top+48,6,6,'#3b352f');r(x-3,end-32,6,6,'#3b352f');ctx.restore();
  ctx.lineWidth=4;ctx.strokeStyle=ink;ctx.stroke()
 };
 const frame=(x,y,w,h,c)=>{r(x-3,y-3,w+6,h+6,ink);r(x,y,w,h,c);spots(x,y,w,h,Math.round((w+h)/22),['#a23f2b','#d2694a','#7d3a27','#5d9be6'])};
 const leaf=(a,b,first,step,n)=>{
  frame(a,66,b-a,11,'#4a8be0');frame(a,366,b-a,13,'#4a8be0');
  r(a+6,424,b-a-12,180,'#a9aca9');
  for(let x=a+10;x<b-12;x+=17){r(x,424,6,180,'#d4d5cf');r(x+10,424,4,180,'#767a7c')}
  spots(a+14,570,b-a-28,40,16,['#a8693f','#8d5634']);
  frame(a,414,b-a,14,'#b5492f');frame(a,596,b-a,15,'#97492c');frame(a,414,18,197,'#c45a3e');frame(b-18,414,18,197,'#c45a3e');
  for(let i=0;i<n;i++)picket(first+step*i,[34,40,36,30,38,33,28,36][i%8],[412,406,410,404,408,400,404,398][i%8],25)
 };
 const post=x=>{
  r(x-4,58,82,566,ink);r(x,62,74,558,'#3d83dc');r(x+6,62,15,558,'#7db4f4');r(x+54,62,20,558,'#285fae');r(x,62,74,9,'#a5563c');
  spots(x+10,90,52,480,15,['#c9807a','#9c5a42','#8fbdf2','#d9a49a'])
 };
 // Szomszédos kerítésmezők, hogy széles képernyőn is folytatódjon.
 leaf(-345,12,-322,52,7);leaf(952,1330,975,52,7);
 post(16);post(874);
 leaf(94,500,108,51.5,8);frame(486,40,11,384,'#3c79d8');
 // A jobb szárny a jobb oszlopon fordul.
 ctx.save();ctx.translate(870,0);ctx.transform(swing,(1-swing)*-.13,0,1,0,0);ctx.translate(-870,0);
 if(swing<1)ctx.globalAlpha=1;
 leaf(506,870,517,48.5,8);
 // Rozsdás zárlap, fehér kilincs és a nyelv.
 frame(503,222,29,98,'#7b4a30');r(506,226,6,90,'#a86a45');for(const y of [232,306])r(514,y,7,7,'#34251f');
 const slide=drop*36;
 r(497-slide,276,40,17,ink);r(500-slide,279,34,11,'#c9ced2');r(500-slide,279,34,4,'#f6f8f8');
 ctx.save();ctx.translate(518,259);ctx.rotate(-.95*(1-drop*(1+.35*Math.sin(drop*Math.PI))));
 ctx.lineCap='round';ctx.lineWidth=22;ctx.strokeStyle=ink;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(60,0);ctx.stroke();
 ctx.lineWidth=14;ctx.strokeStyle='#f3f1ea';ctx.stroke();ctx.lineWidth=4;ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(4,-3);ctx.lineTo(56,-3);ctx.stroke();
 ctx.beginPath();ctx.arc(0,0,13,0,7);ctx.fillStyle=ink;ctx.fill();ctx.beginPath();ctx.arc(0,0,9,0,7);ctx.fillStyle='#b87348';ctx.fill();ctx.restore();
 ctx.restore();
 // A bal szárny fogadóvasa takarja a nyelv végét.
 r(462,264,25,42,ink);r(465,267,19,36,'#8a5335');r(465,267,6,36,'#b87850')
}
// Párbeszédes képek kézikonzolos stílusban: nagy szereplők, alul keretes szövegdoboz.
let page=0;
const CARD=3.4,LETTERS=42;
const story={
 mom:[['mama','Zalán! Elfogyott a kenyér.'],['mama','Ugorj el a boltba, de siess, mert kihűl a leves.'],['Zalán','Miért mindig én?'],['mama','Mert Szofi nem tud biciklizni.']],
 later:[],
 shop:[['','Zalán szerzett egy KENYERET!'],['Zalán','Megvan a kenyér. Irány haza!']],
 talk:[['mama','SZOFI! Már megint csavarogtál?!'],['mama','Ne nézz így rám. A szalámit is ezzel a fejjel loptad el.'],['Szofi','Vau.'],['mama','Nekem ne feleselj!']]
};
const storyLine=()=>story[stage]&&story[stage][page];
// Igaz, ha a koppintás még a mostani jelenetben marad.
function storyTap(){
 const line=storyLine();if(!line)return false;
 if(t*LETTERS<line[1].length){t=99;return true}
 if(page+1>=story[stage].length)return false;
 page++;t=0;play(880,.06,0,.05);return true
}
function storyScene(){
 if(stage==='later'){laterCard();return}
 const line=storyLine(),[name,text]=line,scold=stage==='talk',shop=stage==='shop',u=Math.min(W/390,H/700,1.7),boxH=Math.max(H<500?88:112,126*u),pad=14*u;
 const size=Math.min((H-boxH-(H<500?58:120))*.93,W*(W>H?.42:.98)),floor=name?Math.min(H-34*u,H*.5+(size+boxH)/2+30*u):H-boxH-pad*2,typed=Math.floor(t*LETTERS),busy=typed<text.length,colors=scold?['#ffb15c','#f58a4b','#ffd08a']:shop?['#6fd3e8','#48b4d8','#a6ecf4']:['#a8e08a','#7cc770','#d8f5b2'];
 // Csíkos, mozgó háttér és két talapzat.
 ctx.fillStyle=colors[0];ctx.fillRect(0,0,W,H);ctx.fillStyle=colors[1];
 for(let x0=-H-90+(time*26)%90;x0<W;x0+=90){ctx.beginPath();ctx.moveTo(x0,H);ctx.lineTo(x0+H,0);ctx.lineTo(x0+H+42,0);ctx.lineTo(x0+42,H);ctx.fill()}
 const stand=(a,b,w)=>{ctx.fillStyle='#2a234055';ctx.beginPath();ctx.ellipse(a,b+7*u,w,w*.2,0,0,7);ctx.fill();ctx.fillStyle=colors[2];ctx.beginPath();ctx.ellipse(a,b,w,w*.19,0,0,7);ctx.fill();ctx.lineWidth=4*u;ctx.strokeStyle='#ffffffb0';ctx.stroke()};
 const gap=Math.min(W*.25,size*.62),slide=page?1:1-(1-clamp(t/.45,0,1))**3,hop=who=>name===who&&busy?-Math.abs(Math.sin(t*15))*9*u:0;
 ctx.imageSmoothingEnabled=false;
 if(shop&&!page){
  ctx.save();ctx.translate(W/2,floor*.52);ctx.fillStyle='#ffffff66';for(let i=0;i<14;i++){ctx.rotate(Math.PI/7);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W+H,-60);ctx.lineTo(W+H,60);ctx.fill()}
  ctx.setTransform(dpr,0,0,dpr,0,0);const k=Math.min(W*.5,floor*.5)*(1+.04*Math.sin(time*5))*slide;ctx.drawImage(mom,1094,494,94,120,W/2-k*.39,floor*.52-k/2,k*.78,k);ctx.restore()
 }else{
  const shake=scold&&name==='mama'&&busy?Math.sin(t*60)*3*u:0,left=W/2-gap-(1-slide)*W,right=W/2+gap+(1-slide)*W;
  if(!shop){stand(left,floor-12*u,size*.3);sprite(mom,cells[3],left+shake,floor-12*u+hop('mama'),size,false,false)}
  const a=shop?W/2:right;stand(a,floor-12*u,size*.3);
  if(scold)sprite(fig,cells[8],a,floor-12*u+hop('Szofi'),size*.62,false,false);else sprite(fig,cells[3],a,floor-12*u+hop('Zalán'),size,!shop,false);
  if(scold&&name==='mama'){const q=(13+2*Math.sin(time*9))*u,ax=left-size*.24,ay=floor-size*.97;ctx.lineCap='round';ctx.lineWidth=6*u;ctx.strokeStyle='#d92f2f';for(let i=0;i<4;i++){ctx.save();ctx.translate(ax,ay);ctx.rotate(i*Math.PI/2);ctx.beginPath();ctx.moveTo(q*.35,q*1.15);ctx.quadraticCurveTo(q*.35,q*.35,q*1.15,q*.35);ctx.stroke();ctx.restore()}}
 }
 ctx.imageSmoothingEnabled=true;
 // Szövegdoboz
 // A doboz a fejek fölött van, a csücske a beszélő szájához mutat.
 const dog=name==='Szofi',tall=dog?size*.62:size,side=dog||name==='Zalán'&&!shop?-1:1,spot=shop||!name?W/2:W/2+(name==='mama'?-gap:gap);
 const mouthX=spot+side*tall*(dog?.43:.15),mouthY=floor-tall*(dog?.8:.75),bw=Math.min(W*(W>H?.46:.82),620),bx=clamp(spot-bw/2,pad,W-pad-bw),by=name?Math.max(8,floor-size*1.04-boxH-12*u):H-boxH-pad,box=(a,b,w,h,r,c)=>{ctx.beginPath();ctx.roundRect(a,b,w,h,r);ctx.fillStyle=c;ctx.fill()};
 box(bx,by,bw,boxH,16,'#2a2340');box(bx+5,by+5,bw-10,boxH-10,12,'#d9534a');box(bx+10,by+10,bw-20,boxH-20,8,'#fffdf2');
 if(name){
  const p=clamp(mouthX+side*tall*.12,bx+44,bx+bw-44),low=by+boxH,tail=(w,up,short,c)=>{const tx=mouthX+(p-mouthX)*short,ty=mouthY-(mouthY-low)*short;ctx.beginPath();ctx.moveTo(p-w,low-up);ctx.quadraticCurveTo(p-w*.4,(low+ty)/2,tx,ty);ctx.quadraticCurveTo(p+w*.9,(low+ty)/2,p+w,low-up);ctx.closePath();ctx.fillStyle=c;ctx.fill()};
  tail(21,4,0,'#2a2340');tail(15,8,.1,'#d9534a');tail(9,12,.22,'#fffdf2')
 }
 const font=Math.max(17,Math.min(19*u,27));ctx.textAlign='left';ctx.textBaseline='alphabetic';
 ctx.font='800 '+font+'px system-ui';ctx.fillStyle='#2a2340';
 let row='',rows=[];for(const word of text.split(' ')){const next=row?row+' '+word:word;if(row&&ctx.measureText(next).width>bw-50){rows.push(row);row=word}else row=next}rows.push(row);
 let rest=typed;rows.forEach((r,i)=>{ctx.fillText(r.slice(0,Math.max(0,rest)),bx+25,by+font*1.95+i*font*1.4);rest-=r.length+1});
 if(!busy){const y0=by+boxH-27+Math.sin(time*7)*3;ctx.fillStyle='#d9534a';ctx.beginPath();ctx.moveTo(bx+bw-42,y0-6);ctx.lineTo(bx+bw-24,y0-6);ctx.lineTo(bx+bw-33,y0+5);ctx.fill()}
}
// „5 perc múlva”: kis felbontásban rajzolt, kockás kép, csatakezdős sávos átmenettel.
let pixels;
function laterCard(){
 const p=Math.max(2,Math.round(Math.min(W,H)/150)),w=Math.ceil(W/p),h=Math.ceil(H/p);
 pixels||=document.createElement('canvas');if(pixels.width!==w||pixels.height!==h){pixels.width=w;pixels.height=h}
 const g=pixels.getContext('2d'),R=(a,b,c,d,color)=>{g.fillStyle=color;g.fillRect(Math.round(a),Math.round(b),Math.round(c),Math.round(d))};
 g.imageSmoothingEnabled=false;
 const boxH=46,road=h-boxH-Math.max(16,h*.14),sky=Math.min(road-30,h*.5);
 // Égbolt sávokban, dombok, házsor és út, ami a bicaj alatt fut.
 ['#68b8f8','#88c8f8','#a8d8f8','#c8e8f8'].forEach((c,n)=>R(0,n*road/4,w,road/4+1,c));
 for(let n=0;n<5;n++){const a=((n*61-t*7)%(w+60)+w+60)%(w+60)-40,b=10+n*23%Math.max(20,sky*.5);R(a,b+4,34,6,'#f8f8f8');R(a+6,b,18,12,'#f8f8f8')}
 for(let a=0;a<w;a+=2){const b=Math.round(12+7*Math.sin((a+t*14)/17)+4*Math.sin((a+t*14)/7));R(a,road-20-b,2,b+20,'#78c850')}
 for(let n=-1;n<w/46+1;n++){const a=n*46-(t*46)%46;R(a+4,road-27,28,20,'#f8e8b0');R(a+4,road-27,28,1,'#503828');for(let k=0;k<7;k++)R(a+1+k*2,road-28-k,34-k*4,1,k%2?'#d85838':'#b84030');R(a+9,road-20,6,6,'#5898d8');R(a+21,road-19,6,12,'#805030')}
 R(0,road-7,w,8,'#58a838');R(0,road,w,h-road,'#a8a8b0');R(0,road,w,1,'#585868');R(0,road+12,w,1,'#f8f8f8');for(let a=-12;a<w;a+=12)R(a+12-(t*90)%12,road+6,6,1,'#e8e8e8');
 const bx=w*.5-18+Math.sin(t*2)*4,crop=[[0,1,2,1][Math.floor(t*9)%4]*500+50,520,440,487];const by=road-31+Math.floor(t*9)%2;
 // Odafelé még üres a kosár.
 g.save();g.beginPath();g.rect(0,0,w,h);g.rect(Math.round(bx)+23,by+11,13,7);g.clip('evenodd');g.drawImage(cycle,...crop,Math.round(bx),by,38,42);g.restore();
 // Óra
 const cx=Math.round(w/2),cy=Math.round(Math.max(24,sky*.42)),f=clamp((t-.75)/1.5,0,1),turn=1-(1-f)**2;
 for(const [r,c] of [[17,'#303048'],[15,'#f8d030'],[12,'#303048'],[11,'#f8f8f8']])for(let b=-r;b<=r;b++){const q=Math.floor(Math.sqrt(r*r-b*b));R(cx-q,cy+b,q*2+1,1,c)}
 for(let n=0;n<12;n++)R(cx+Math.sin(n*Math.PI/6)*9,cy-Math.cos(n*Math.PI/6)*9,1,1,'#303048');
 const hand=(a,l,c)=>{for(let n=0;n<=l;n++)R(cx+Math.sin(a)*n,cy-Math.cos(a)*n,2,2,c)};hand(.6+turn*.5,5,'#303048');hand(turn*(Math.PI*4+Math.PI/6),8,'#e03828');
 // Szövegdoboz kettős kerettel
 const m=4,y0=h-boxH+1,bw=w-m*2,edge=(d,c)=>{R(m+d+2,y0+d,bw-d*2-4,boxH-5-d*2,c);R(m+d,y0+d+2,bw-d*2,boxH-9-d*2,c)};
 edge(0,'#303048');edge(1,'#e04848');edge(3,'#303048');edge(4,'#f8f8f8');
 const full='5 perc múlva…',text=full.slice(0,Math.max(0,Math.floor((t-.8)*16)));let px=17;do g.font='bold '+--px+'px "Courier New",monospace';while(px>9&&g.measureText(full).width>bw-24);g.textAlign='left';g.textBaseline='alphabetic';
 for(const [a,b,c] of [[1,1,'#b8b8c8'],[0,0,'#303048'],[0,0,'#303048'],[0,0,'#303048']]){g.fillStyle=c;g.fillText(text,m+11+a,y0+22+b)}
 if(t>1.75&&Math.floor(t*3)%2)for(let n=0;n<4;n++)R(w-m-17+n,y0+boxH-17+n,8-n*2,1,'#e04848');
 // Sávok: kétfelől összecsukódva jönnek, majd szétnyílnak; a végén újra zárnak.
 const shut=t<.4?t/.4:t<.75?1-(t-.4)/.35:t>CARD-.35?(t-CARD+.35)/.35:0;
 if(t<.4)R(0,0,w,h,'#a8e08a');
 if(shut>0)for(let b=0,n=0;b<h;b+=10,n++)R(n%2?0:w*(1-shut),b,w*shut+1,10,'#101018');
 ctx.imageSmoothingEnabled=false;ctx.drawImage(pixels,0,0,w*p,h*p);ctx.imageSmoothingEnabled=true
}
function loop(ms){
 let dt=Math.min(.05,(ms-(loop.last||ms))*.001);loop.last=ms;
 if(!paused)update(dt);
 if(!paused||loop.redraw){loop.redraw=false;ctx.clearRect(0,0,W,H);if(stage==='ride')roadScene();else if(stage==='chase')chaseScene();else if(story[stage])storyScene();else homeScene()}
 requestAnimationFrame(loop)
}
Promise.all(['otthon','zalan','zalanbike','utcak','szereplok'].map(src=>new Promise((resolve,reject)=>{let i=new Image;i.onload=()=>resolve(i);i.onerror=reject;i.src=src+'.png'}))).then(([a,b,c,d,e])=>{
 home=a;fig=b;mom=e;cycle=c;atlas=d;world=buildMap(d);action.disabled=false;go('intro');requestAnimationFrame(loop)
}).catch(e=>{console.error(e);action.textContent='Betöltési hiba – frissítsd az oldalt'})
