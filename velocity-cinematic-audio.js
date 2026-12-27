/* PROJECT VELOCITY | Cinematic Studio, original procedural SFX. No external sound assets. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.VelocityCinematicAudio=api})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const finite=(x,f=0)=>Number.isFinite(x)?x:f;
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const db=(db)=>Math.pow(10,db/20);
 const LIMIT=12;
 function derive(raw={}){
   const speed=clamp(finite(raw.speed),0,115);
   const gear=clamp(Math.round(finite(raw.gear,Math.min(7,1+Math.floor(speed/12)))),1,7);
   const rumbleRPM=clamp(finite(raw.rpm,980+(speed%12)/12*6200+Math.min(600,speed*9)),850,9200);
   return {mode:['menu','play','pause','end'].includes(raw.mode)?raw.mode:'menu',count:clamp(finite(raw.count),-1,4),
    t:Math.max(0,finite(raw.t)),speed,gear,rpm:rumbleRPM,throttle:clamp(finite(+raw.throttle),0,1),brake:clamp(finite(+raw.brake),0,1),
    slip:clamp(Math.abs(finite(raw.slip)),0,1),impact:clamp(finite(raw.impact),0,1),
    collisions:Number.isFinite(raw.collisions)?Math.max(0,Math.floor(raw.collisions)):null,
    boost:!!raw.boost,wet:!!raw.wet,done:!!raw.done,success:!!raw.success};
 }
 function create({contextFactory,context,caption=null,settings={}}={}){
   let ctx=context||null,owns=!context,graph=null,disposed=false,unavailable=false;
   let active=[],voices=[],history=[],fired=new Set,prev=null,captionExpiry=0,lastShift=-Infinity,lastImpact=-Infinity,lastSkid=-Infinity,lastBoost=-Infinity;
   let muted=!!settings.muted,captions=settings.captions!==false;if(caption&&caption.setAttribute){caption.setAttribute("role","status");caption.setAttribute("aria-live","polite");caption.setAttribute("aria-atomic","true");caption.hidden=true}
   let level=clamp(finite(settings.level,.8),0,1),mix={engine:1,road:.9,events:1};
   if(settings.mix)for(const key of Object.keys(mix))mix[key]=clamp(finite(settings.mix[key],mix[key]),0,1);
   function smooth(p,value,t,constant=.045){try{p.setTargetAtTime(value,t,constant)}catch{p.value=value}}
   function parameter(p,value,t){if(p.setValueAtTime)p.setValueAtTime(value,t);else p.value=value}
   function clearCaption(){captionExpiry=0;if(caption){caption.textContent='';caption.hidden=true}}
   function speak(text,t,duration=1.45){if(!caption||!captions)return;caption.textContent=text;caption.hidden=false;captionExpiry=t+duration}
   function mark(type,captionText,t,detail={}){
      history.push({type,t:Number(t.toFixed(3)),...detail});if(history.length>100)history.shift();
      if(captionText)speak(captionText,t);
   }
   function createGain(v=0){const n=ctx.createGain();n.gain.value=v;return n}
   function filter(type,f,q=.7){const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;return n}
   function synth(type,f,volume,dst,cutoff,ratio=1){
      const o=ctx.createOscillator(),g=createGain(volume);o.type=type;o.frequency.value=f;
      o.connect(g);
      if(cutoff){g.connect(cutoff);cutoff.connect(dst)}else g.connect(dst);
      o.start();active.push(o);return {o,g,ratio};
   }
   function makeNoise(){
      const rate=ctx.sampleRate||44100,buf=ctx.createBuffer(1,2*rate,rate),data=buf.getChannelData(0);
      let seed=0x1234bafa,prev=0;
      for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let white=(seed/2147483648)-1;prev=.18*prev+.82*white;data[i]=prev*.78}
      return buf
   }
   function noiseLoop(buf,type,f,q,dst){
     const src=ctx.createBufferSource(),filt=filter(type,f,q),amp=createGain();src.buffer=buf;src.loop=true;src.connect(filt).connect(amp).connect(dst);src.start();active.push(src);return{src,filt,amp};
   }
   function init(){
      if(disposed||unavailable)return false;if(graph)return true;
      try{
        if(!ctx){let C=contextFactory||((typeof window!=='undefined'&&(window.AudioContext||window.webkitAudioContext))?()=>new(window.AudioContext||window.webkitAudioContext)():null);if(!C){unavailable=true;return false}ctx=C()}
        const master=createGain(0),compressor=ctx.createDynamicsCompressor();
        compressor.threshold.value=-12;compressor.knee.value=18;compressor.ratio.value=4;compressor.attack.value=.008;compressor.release.value=.15;
        master.connect(compressor).connect(ctx.destination);
        const engine=createGain(0),road=createGain(0),events=createGain(1);engine.connect(master);road.connect(master);events.connect(master);
        // Engine is deliberately synthetic: 12-cylinder four-stroke firing fundamental = RPM/10 Hz.
        const low=filter('lowpass',720,.78),mid=filter('bandpass',780,1.05);
        const fundamental=synth('sawtooth',120,.10,engine,low),block=synth('triangle',60,.075,engine,null,.5),harmonic=synth('triangle',240,.045,engine,mid,2);
        const turbo=synth('sine',1200,0,engine,null),buffer=makeNoise();
        const roadloop=noiseLoop(buffer,'lowpass',410,.8,road);
        const air=noiseLoop(buffer,'highpass',680,.6,road);
        const tire=noiseLoop(buffer,'bandpass',1100,1.7,road);
        const rain=noiseLoop(buffer,'bandpass',2350,.6,road);
        graph={master,compressor,engine,road,events,fundamental,block,harmonic,turbo,low,mid,roadloop,air,tire,rain,buffer};
        return true;
      }catch(err){unavailable=true;for(const src of active){try{src.stop()}catch{}}active=[];graph=null;return false}
   }
   async function start(){ if(!init())return false;try{if(ctx.state==='suspended'&&ctx.resume)await ctx.resume();return !disposed&&ctx.state!=='closed'}catch{return false} }
   function oneShot(spec){
      if(!graph||!ctx||disposed||muted||voices.length>=LIMIT)return;
      let t=ctx.currentTime+Math.max(0,finite(spec.delay)),src=null,g=null,nodes=[];
      try{
        g=createGain(0);
        let f=filter(spec.type||'bandpass',clamp(finite(spec.freq,900),40,9500),clamp(finite(spec.q,.85),.1,6));
        if(spec.osc){src=ctx.createOscillator();src.type=spec.osc;src.frequency.value=spec.freq||160;if(spec.to)src.frequency.setTargetAtTime(spec.to,t,.025)}
        else{src=ctx.createBufferSource();src.buffer=graph.buffer;src.loop=false}
        src.connect(f).connect(g).connect(graph.events);nodes=[src,f,g];
        let length=clamp(finite(spec.len,.12),.015,.9),peak=clamp(finite(spec.amp,.1),0,.4);
        parameter(g.gain,0,t);g.gain.linearRampToValueAtTime(peak,t+Math.min(.012,length/5));g.gain.exponentialRampToValueAtTime(.0001,t+length);
        let voice={src,nodes};voices.push(voice);
        src.onended=()=>{for(let n of nodes){try{n.disconnect()}catch{}}voices=voices.filter(v=>v!==voice)};
        src.start(t);src.stop(t+length+.012);
      }catch{for(let n of nodes){try{n.disconnect()}catch{}}if(src)voices=voices.filter(v=>v.src!==src)}
   }
   function cue(type,amount=1){
      // Mechanical / noise-transient cues only; no melody or musical composition.
      switch(type){
       case 'count':oneShot({type:'bandpass',freq:1450,q:3,amp:.13,len:.10});break;
       case 'go':oneShot({type:'bandpass',freq:650,q:.7,amp:.24,len:.23});oneShot({type:'lowpass',freq:220,osc:'triangle',to:48,amp:.15,len:.19});break;
       case 'gear':oneShot({type:'highpass',freq:1400,q:1,amp:.095,len:.08});oneShot({type:'lowpass',freq:115,osc:'triangle',to:54,amp:.07,len:.12});break;
       case 'boost':oneShot({type:'bandpass',freq:2400,q:.8,amp:.15,len:.3});break;
       case 'impact':oneShot({type:'lowpass',freq:310,amp:.36*clamp(amount,.15,1),len:.21});oneShot({type:'bandpass',freq:2150,q:1.2,amp:.20*clamp(amount,.2,1),len:.11});break;
       case 'finish':oneShot({type:'bandpass',freq:2100,q:1.1,amp:.20,len:.18});oneShot({type:'lowpass',freq:240,amp:.14,len:.38,delay:.12});break;
       case 'failed':oneShot({type:'lowpass',freq:480,q:1,amp:.17,len:.32});break;
      }
   }
   function once(key,type,captionText,t,detail={}){if(fired.has(key))return;fired.add(key);mark(type,captionText,t,detail);cue(type,detail.amount)}
   function beginRace(){
      if(disposed)return;prev=null;fired.clear();lastShift=lastImpact=lastSkid=lastBoost=-Infinity;clearCaption();
      // Superseded transients stop before a replay, so they never leak across missions.
      let old=voices;voices=[];for(let v of old){try{v.src.stop()}catch{}for(let n of v.nodes){try{n.disconnect()}catch{}}}
   }
   function setOptions(opts={}){
      if('muted'in opts)muted=!!opts.muted;if('captions'in opts){captions=!!opts.captions;if(!captions)clearCaption()}
      if('level'in opts)level=clamp(finite(opts.level,level),0,1);
      if(opts.mix)for(let key of Object.keys(mix))mix[key]=clamp(finite(opts.mix[key],mix[key]),0,1);
      if(graph){let t=ctx.currentTime;smooth(graph.master.gain,muted?0:level*db(-3),t,.035);smooth(graph.events.gain,mix.events,t)}
   }
   function update(raw={}){
      if(disposed)return derive(raw);let s=derive(raw),play=s.mode==='play',at=ctx?finite(ctx.currentTime):finite(raw.now,s.t);
      if(caption&&captionExpiry&&at>captionExpiry)clearCaption();
      if(play){
        let n=Math.ceil(s.count);
        if(n>0)once('count'+n,'count',null,at,{count:n});
        else if(prev&&prev.count>0||s.t<1)once('go','go','GO - race started',at);
        // Event captions are delivered even when audio is muted/unsupported.
        if(prev&&prev.mode==='play'){
          if(s.gear!==prev.gear&&s.speed>8&&at-lastShift>.19){lastShift=at;mark('gear',null,at,{gear:s.gear});cue('gear')}
          if(s.boost&&!prev.boost&&at-lastBoost>.65){lastBoost=at;mark('boost','Nitro engaged',at);cue('boost')}
          if(s.slip>.20&&prev.slip<.16&&s.speed>7&&at-lastSkid>.9){lastSkid=at;mark('skid','Tires sliding',at)}
          let collision=Number.isFinite(s.collisions)&&Number.isFinite(prev.collisions)&&s.collisions>prev.collisions;
          let newHit=s.impact>.25&&s.impact>prev.impact+.14;
          if((collision||newHit)&&at-lastImpact>.27){lastImpact=at;const amount=clamp(Math.max(.35,s.impact),0,1);mark('impact','Collision impact',at,{amount});cue('impact',amount)}
        }
      }
      if(s.done){const type=s.success?'finish':'failed';once('result',type,s.success?'Mission complete':'Mission failed',at)}
      if(graph&&ctx){
         const g=graph,t=at,run=play&&s.count<=0&&!s.done;
         smooth(g.master.gain,muted?0:level*db(-3),t,.035);
         smooth(g.engine.gain,run?mix.engine:0,t,.045);smooth(g.road.gain,run?mix.road:0,t,.08);smooth(g.events.gain,mix.events,t,.045);
         let firing=s.rpm/10,load=.3+.7*s.throttle,boost=s.boost?1:0;
         for(let x of [g.fundamental,g.block,g.harmonic])smooth(x.o.frequency,firing*x.ratio,t,.035);
         smooth(g.fundamental.g.gain,(.07+.08*load)*(s.brake?.72:1),t,.055);
         smooth(g.block.g.gain,.045+.025*load,t,.055);smooth(g.harmonic.g.gain,.025+.027*load,t,.045);
         smooth(g.low.frequency,clamp(420+s.rpm*.15+boost*220,440,1800),t,.065);
         smooth(g.mid.frequency,clamp(firing*2.2,170,1900),t,.055);
         smooth(g.turbo.o.frequency,780+s.rpm*.12+boost*450,t,.08);smooth(g.turbo.g.gain,load*.013+boost*.02,t,.06);
         let speed=s.speed/100,skid=clamp((s.slip-.055)*3.8,0,1)*Math.min(1,s.speed/16);
         smooth(g.roadloop.amp.gain,.012+.048*speed,t,.10);smooth(g.roadloop.filt.frequency,270+s.speed*6,t,.10);
         smooth(g.air.amp.gain,.008+.10*speed*speed,t,.10);smooth(g.air.filt.frequency,600+s.speed*19,t,.10);
         smooth(g.tire.amp.gain,skid*(s.wet?.11:.15),t,.045);smooth(g.tire.filt.frequency,900+600*skid+s.speed*4,t,.07);
         smooth(g.rain.amp.gain,s.wet?.045+.035*speed:0,t,.15);
      }
      prev=s;return s;
   }
   function getState(){return {ready:!!graph,unavailable,disposed,muted,captions,level,mix:{...mix},persistentSources:active.length,oneShotVoices:voices.length,events:history.slice()}}
   function dispose(){if(disposed)return;disposed=true;clearCaption();let old=voices;voices=[];for(let v of old){try{v.src.stop()}catch{}for(let n of v.nodes){try{n.disconnect()}catch{}}}for(let n of active){try{n.stop();n.disconnect()}catch{}}active=[];if(graph){for(let n of Object.values(graph)){try{n.disconnect()}catch{}}}graph=null;if(owns&&ctx&&ctx.close){try{ctx.close()}catch{}}}
   return {start,beginRace,setOptions,update,getState,dispose};
 }
 return {create,derive};
});


