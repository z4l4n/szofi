'use strict';
// Vidám chiptune-háttérzene, minden hang menet közben készül, nincs hozzá hangfájl.
const music=(()=>{
 const semis={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
 function freq(name){
  const [,n,s,o]=/^([A-G])(#|b)?(\d)$/.exec(name);
  return 440*2**((semis[n]+(s==='#'?1:s==='b'?-1:0)+(o-4)*12-9)/12)
 }
 const chords={
  C:['C3','E4','G4','C5'],F:['F2','F4','A4','C5'],G:['G2','D4','G4','B4'],Em:['E3','E4','G4','B4'],
  Am:['A2','E4','A4','C5'],Dm:['D3','F4','A4','D5'],A7:['A2','E4','G4','C#5'],Bb:['Bb2','F4','Bb4','D5']
 };
 // Egy ütem nyolc nyolcad. A pont szünet, a kötőjel kitartja az előző hangot.
 const songs={
  haza:{bpm:100,lead:'bell',drums:0,bars:[
   ['F','A4 - C5 - F5 - E5 C5'],['G','D5 - B4 - G4 - - .'],['Em','G4 - B4 - E5 - D5 B4'],['Am','C5 - - - A4 - - .'],
   ['F','A4 - C5 - A5 - G5 F5'],['G','G5 - D5 - B4 - D5 -'],['C','E5 - C5 - G4 - C5 -'],['C','E5 - - - - . . .']]},
  bringa:{bpm:152,lead:'chip',drums:2,bars:[
   ['F','A5 . C6 . A5 G5 . E5'],['G','G5 . B5 . D6 - B5 .'],['Em','G5 . B5 G5 E5 . D5 E5'],['Am','C5 . E5 . A5 - - .'],
   ['F','A5 . C6 . F6 E6 . C6'],['G','D6 . B5 . G5 . A5 B5'],['C','C6 . G5 . E5 G5 . C6'],['C','. C6 . D6 E6 - - .'],
   ['Dm','F5 F5 . A5 . D6 . A5'],['G','G5 G5 . B5 . D6 - .'],['Em','E5 E5 . G5 . B5 . G5'],['A7','A5 . C#6 . E6 - - .'],
   ['Dm','F6 . E6 D6 . A5 . D6'],['G','E6 . D6 B5 . G5 . B5'],['C','C6 . E6 . G6 . E6 .'],['C','C6 . . G5 C6 - . .']]},
  fogocska:{bpm:132,lead:'pizz',drums:1,bars:[
   ['C','E5 . G5 . E5 C5 . G4'],['Am','A4 . C5 . E5 . . .'],['Dm','D5 . F5 . D5 A4 . F4'],['G','G4 . B4 . D5 . . .'],
   ['C','E5 F5 G5 . C6 . G5 .'],['A7','A5 . G5 . E5 C#5 . .'],['Dm','F5 . A5 F5 D5 . F5 .'],['G','G5 . F5 . D5 B4 . .'],
   ['F','A5 A5 . F5 A5 . C6 .'],['C','G5 G5 . E5 G5 . C6 .'],['Bb','F5 . D5 . Bb4 . D5 F5'],['G','G5 . . D5 G5 . B5 .'],
   ['F','A5 . C6 A5 F5 . A5 .'],['G','B5 . D6 B5 G5 . B5 .'],['C','C6 . G5 E5 C5 . E5 .'],['C','C6 . . . C5 . . .']]}
 };
 for(const s of Object.values(songs))s.steps=s.bars.flatMap(([chord,notes])=>{
  const list=notes.split(' ');
  return list.map((n,i)=>{let len=1;while(list[i+len]==='-')len++;return {chord:chords[chord],i,note:/^[A-G]/.test(n)?freq(n):0,len}})
 });
 let ac,out,noise,current=null,wanted=null,step=0,next=0,rush=1,timer;
 function connect(context,destination){
  ac=context;out=ac.createGain();out.gain.value=.85;
  const limit=ac.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=5;
  out.connect(limit);limit.connect(destination);
  noise=ac.createBuffer(1,ac.sampleRate*.2,ac.sampleRate);
  const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
 }
 function voice(type,f,at,len,volume,attack=.006,cut=0){
  const osc=ac.createOscillator(),g=ac.createGain();osc.type=type;osc.frequency.value=f;
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+len);
  let last=osc;
  if(cut){const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=cut;osc.connect(lp);last=lp}
  last.connect(g);g.connect(out);osc.start(at);osc.stop(at+len+.02);return osc
 }
 function hit(at,len,volume,type,f){
  const s=ac.createBufferSource(),g=ac.createGain(),b=ac.createBiquadFilter();s.buffer=noise;b.type=type;b.frequency.value=f;
  g.gain.setValueAtTime(volume,at);g.gain.exponentialRampToValueAtTime(.0001,at+len);
  s.connect(b);b.connect(g);g.connect(out);s.start(at);s.stop(at+len+.01)
 }
 const leads={
  chip(f,at,len){voice('square',f,at,len*.92+.05,.085,.006,3600);voice('triangle',f/2,at,len*.8+.05,.07)},
  bell(f,at,len){voice('sine',f,at,len+.6,.2);voice('sine',f*2,at,.35,.05);voice('sine',f*4,at,.12,.045)},
  pizz(f,at){voice('triangle',f,at,.24,.26,.004);voice('sine',f*3,at,.07,.07,.003)}
 };
 function schedule(song,n,at,beat){
  const {chord,i,note,len}=song.steps[n],[bass,...tones]=chord;
  if(note)leads[song.lead](note,at,len*beat);
  const root=freq(bass);
  if(i%4===0)voice('triangle',i?root*1.5:root,at,beat*1.5,.3,.008);
  if(song.drums){
   if(i%2)for(const c of tones)voice('triangle',freq(c),at,.13,.065,.004);
   if(i%4===0){const k=voice('sine',125,at,.16,.34,.003);k.frequency.exponentialRampToValueAtTime(46,at+.12)}
   if(i%4===2)hit(at,.1,song.drums>1?.17:.09,'bandpass',1900);
   hit(at,.035,i%2?.07:.035,'highpass',7200)
  }else if(i%2===0)voice('sine',freq(tones[[0,1,2,1][i/2]]),at,beat*2.4,.085,.02)
 }
 function tick(){
  if(!ac||ac.state!=='running')return;
  if(wanted!==current){current=wanted;step=0;next=ac.currentTime+.08}
  if(!current)return;
  if(next<ac.currentTime-.2)next=ac.currentTime+.05;
  const song=songs[current],beat=30/(song.bpm*rush);
  while(next<ac.currentTime+.14){schedule(song,step,next,beat);next+=beat;step=(step+1)%song.steps.length}
 }
 return {
  songs,connect,schedule,
  start(context,destination){connect(context,destination);timer??=setInterval(tick,35)},
  song(name){wanted=name},
  rush(v){rush=v},
  quiet(on){if(ac)out.gain.setTargetAtTime(on?.15:.85,ac.currentTime,.08)}
 }
})();
