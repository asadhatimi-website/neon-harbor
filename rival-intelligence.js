/* Velocity Studios: Rival Intelligence v1.0, original deterministic track-relative AI.
   No dependency on external assets or Three; pass Race state from game. */
(function(root,factory){ const api=factory(); if(typeof module==="object"&&module.exports)module.exports=api;else root.RivalIntelligence=api; })(typeof globalThis==="object"?globalThis:this,function(){
"use strict";
const CLAMP=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const DEFAULT_LANES=Object.freeze([-5.15,-1.7,1.7,5.15]);
const DIFFICULTY=Object.freeze([
 {name:"Rookie",pace:.83,brake:.83,grip:.88,headway:1.34,mistake:.20},
 {name:"Amateur",pace:.91,brake:.93,grip:.95,headway:1.16,mistake:.13},
 {name:"Professional",pace:1,brake:1,grip:1,headway:1,mistake:.08},
 {name:"Expert",pace:1.035,brake:1.045,grip:1.04,headway:.90,mistake:.045},
 {name:"Legendary",pace:1.06,brake:1.08,grip:1.08,headway:.83,mistake:.022}
]);
const PROFILES=Object.freeze([
 {name:"Aggressive",pace:1.035,brake:1.03,grip:1.01,headway:.89,pass:1.25,defend:.15,mistake:1.10},
 {name:"Defensive",pace:.96,brake:1.04,grip:.98,headway:1.18,pass:.80,defend:.65,mistake:.78},
 {name:"Tactical",pace:1.01,brake:1.04,grip:1,headway:1.02,pass:1.13,defend:.25,mistake:.85},
 {name:"Technical",pace:.99,brake:1.07,grip:1.10,headway:1.02,pass:1.04,defend:.10,mistake:.65},
 {name:"Risk-taker",pace:1.04,brake:.97,grip:1.025,headway:.88,pass:1.31,defend:.10,mistake:1.55},
 {name:"Drift specialist",pace:.985,brake:1.02,grip:1.08,headway:1.03,pass:1.03,defend:.12,mistake:1.05},
 {name:"Late braker",pace:1.025,brake:1.12,grip:.98,headway:.91,pass:1.19,defend:.20,mistake:1.10},
 {name:"Champion",pace:1.05,brake:1.08,grip:1.06,headway:.93,pass:1.20,defend:.35,mistake:.45}
].map(Object.freeze));
const surfaces=Object.freeze({clear:1,dry:1,day:1,night:1,cloudy:1,rain:.79,wet:.79,storm:.68,heavyRain:.68,fog:.91,dust:.88,snow:.52,ice:.39});
const number=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
function wrappedAhead(L,a,b){let g=((b-a)%L+L)%L;return g>L/2?g-L:g}
function hash(seed,index,slot){
 let x=(seed|0)^Math.imul(index+5,0x9e3779b1)^Math.imul(slot+13,0x85ebca6b);
 x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;
 return (x>>>0)/4294967296;
}
function weatherGrip(weather){
 if(typeof weather==="object"&&weather!==null){if(Number.isFinite(weather.grip))return CLAMP(weather.grip,.3,1);weather=weather.type||weather.name;}
 if(typeof weather!=="string")return 1;
 let key=weather.toLowerCase().replace(/[^a-z]/g,"");
 if(key==="heavyrain"||key==="thunderstorm")return .68;
 return surfaces[key]||1;
}
function nearestLane(lanes,x){return lanes.reduce((a,b)=>Math.abs(b-x)<Math.abs(a-x)?b:a)}
function safeForecast(L,car,other,lane,horizon=2.3){
 const gap=wrappedAhead(L,number(car.s),number(other.s));
 const dv=number(other.v)-number(car.v);
 const forecast=gap+dv*horizon;
 const closest=(gap*forecast<=0)?0:Math.min(Math.abs(gap),Math.abs(forecast));
 const otherNow=number(other.x);
 const otherFuture=number(other.lane,otherNow);
 // Estimate continuous lateral path overlap via interval, not only endpoint lanes.
 const myMin=Math.min(number(car.x),lane)-1.3,myMax=Math.max(number(car.x),lane)+1.3;
 const theirMin=Math.min(otherNow,otherFuture)-1.25,theirMax=Math.max(otherNow,otherFuture)+1.25;
 const crosses=myMax>=theirMin&&theirMax>=myMin;
 const targetConflict=Math.abs(lane-otherNow)<2.5||Math.abs(lane-otherFuture)<2.5;
 return {gap,dv,forecast,closest,crosses,targetConflict};
}
function create(options={}){
 const difficulty=CLAMP(Math.round(number(options.difficulty,3)),1,5);
 const skill=DIFFICULTY[difficulty-1];
 const seed=number(options.seed,20261227);
 const lanes=(options.lanes||DEFAULT_LANES).slice().sort((a,b)=>a-b);
 const naturalCap=CLAMP(number(options.naturalCap,78),35,78);
 const state=new WeakMap();
 function decide(race,car,index=0,dt=1/120){
   const L=number(race.L,1660.624), time=number(race.t), v=CLAMP(number(car.v),0,naturalCap);
   const profile=PROFILES[((index%PROFILES.length)+PROFILES.length)%PROFILES.length];
   const mission=race.mission||{}, grip=weatherGrip(mission.weather||race.weather);
   const traffic=mission.id==="traffic"||mission.id==="traffic-hunter";
   const boss=mission.id==="boss"||mission.id==="king-of-the-harbor";
   const cruiseBase=traffic?42+(index%6)*1.8:boss?68:54+(index%6)*2.1;
   // Arcade road-assist effective lateral cap; not a claim of real-world lateral G.
   const maxCruise=CLAMP(cruiseBase*profile.pace*skill.pace*Math.pow(grip,.32),24,naturalCap);
   const brake=CLAMP(19*profile.brake*skill.brake*grip,8.5,24);
   const lateral=CLAMP(18.5*profile.grip*skill.grip*grip,6,23);
   const headway=profile.headway*skill.headway*(1+(1-grip)*.55);
   let entry=state.get(car);
   if(!entry){entry={lane:Math.abs(number(car.x))>=2.8?(number(car.x)<0?lanes[0]:lanes[lanes.length-1]):nearestLane(lanes,number(car.lane,number(car.x))),next:-1,changes:0,passes:0,curveNext:-1,curveLimit:naturalCap,curveDistance:0};state.set(car,entry)}
   const look=Math.round(CLAMP(v*2.65+18,42,180)/6)*6;
   let curveSpeed=maxCruise, limitingDistance=0;
   if(typeof race.bend==="function"&&time>=entry.curveNext){
     for(let ahead=0;ahead<=look;ahead+=6){
       const curvature=Math.abs(number(race.bend(((number(car.s)+ahead)%L+L)%L)));
       const corner=curvature<.0004?maxCruise:CLAMP(Math.sqrt(lateral/curvature),17,maxCruise);
       const reachable=Math.sqrt(corner*corner+2*brake*Math.max(0,ahead-6));
       if(reachable<curveSpeed){curveSpeed=reachable;limitingDistance=ahead;}
     }
     entry.curveNext=time+.08;entry.curveLimit=curveSpeed;entry.curveDistance=limitingDistance;
   }else if(typeof race.bend==="function"){curveSpeed=Math.min(curveSpeed,entry.curveLimit);limitingDistance=entry.curveDistance}
   // Seeded, bounded human mistakes applied as small lifts rather than aggressive swerves.
   const slot=Math.floor(time/5), localTime=time-slot*5;
   const mistake=hash(seed,index,slot)<skill.mistake*profile.mistake&&localTime<.65;
   if(mistake)curveSpeed*=.94;
   let lane=entry.lane;
   const drivers=(race.cars||[]).filter(o=>o!==car&&!o.retired).map(o=>o===race.cars[0]&&o.name==='YOU'?{...o,lane:CLAMP(number(o.x)+number(o.side)*.75,-7.68,7.68)}:o);
   const incumbent=nearestLane(lanes,number(car.x));
   const occupied=(candidate)=>{
     let blocked=false,minGap=Infinity,leadSpeed=Infinity,threat=0,tailGap=Infinity;
     for(const other of drivers){
       const f=safeForecast(L,car,other,candidate,2.25);
       if(candidate!==incumbent&&f.crosses){
         const fCross=f.targetConflict?f:safeForecast(L,car,other,candidate,.86);
         const closeMargin=f.targetConflict?(f.gap<0?8+v*.18:7+v*.16):6+v*.06;
         if(fCross.closest<closeMargin)blocked=true;
       }
       if(!f.targetConflict)continue;
       if(f.gap>0&&f.gap<125){if(f.gap<minGap){minGap=f.gap;leadSpeed=number(other.v)}}
       if(f.gap<0&&f.gap>-85){tailGap=Math.min(tailGap,-f.gap);if(f.dv>1)threat=Math.max(threat,f.dv/Math.max(4,-f.gap))}
     }
     const follow=Number.isFinite(minGap)?Math.max(1,leadSpeed+(minGap-(8+v*.255*headway))*.56):curveSpeed;
     return {blocked,minGap,leadSpeed,follow:Math.min(curveSpeed,follow),threat,tailGap};
   };
   if(time>=entry.next){
     entry.next=time+.18+hash(seed,index,Math.floor(time*5))*.11;
     // Only change one lane at a time; commit until within 0.65m of target.
     if(Math.abs(number(car.x)-lane)<.7||Math.abs(number(car.x)-incumbent)<.35&&lane===incumbent){
       let selected=lane,current=occupied(lane),best=current.follow;
       for(const candidate of lanes){
         if(candidate===lane||Math.abs(candidate-incumbent)>3.55)continue;
         const occ=occupied(candidate);
         if(occ.blocked)continue;
         // Outside/inside preference follows corner direction but never bypasses safety.
         const sign=typeof race.bend==="function"?Math.sign(number(race.bend((number(car.s)+31)%L))):0;
         const lineBenefit=CLAMP(-candidate*sign*.065,-.35,.35);
         // Defenders prefer holding their current lane; no reactive weaving toward closing cars.
         const gain=(occ.follow-current.follow)*profile.pass+(lineBenefit-profile.defend)
           -Math.abs(candidate-number(car.x))*.32-occ.threat*2.1;
         if(current.follow+gain>best+1.65){selected=candidate;best=current.follow+gain}
       }
       if(selected!==lane){entry.lane=selected;entry.changes++;lane=selected;}
     }
   }
   // Keep braking for a lead car during lateral transition even when destination is clear.
   const currentOcc=occupied(incumbent),targetOcc=occupied(lane);
   let targetSpeed=Math.min(curveSpeed,targetOcc.follow);
   if(Math.abs(number(car.x)-lane)>.9)targetSpeed=Math.min(targetSpeed,currentOcc.follow+1.8);
   // Collision prediction is conservative for near bridges or vehicles crossing toward this lane.
   for(const other of drivers){
     const f=safeForecast(L,car,other,lane,.9);
     if(f.crosses&&f.gap>0&&f.gap<Math.max(10,v*.32)&&f.forecast<8){
       targetSpeed=Math.min(targetSpeed,Math.max(0,number(other.v)-Math.max(0,8-f.forecast)*1.45));
     }
   }
   // Drafting is a tactical cue only; never override curve, traction, or vehicle speed cap.
   const drafting=currentOcc.minGap>14&&currentOcc.minGap<38&&Math.abs(currentOcc.leadSpeed-v)<8;
   const defensive=currentOcc.threat>.09&&profile.defend>.25;
   return {targetSpeed:CLAMP(targetSpeed,0,naturalCap),targetLane:lane,profile:profile.name,difficulty:skill.name,
      diagnostics:{weatherGrip:grip,curveSpeed,brake,lateral,limitingDistance,lookahead:look,frontGap:targetOcc.minGap,
        laneChanges:entry.changes,mistake,drafting,defensive}};
 }
 return Object.freeze({decide,difficulty,difficultyName:skill.name,seed});
}
// Optional difficulty recommendation only BETWEEN races. Explicit player choice still takes priority.
function recommendDifficulty(current,results){
 let lvl=CLAMP(Math.round(number(current,3)),1,5); const r=(results||[]).slice(-3);
 if(r.length<3)return lvl;
 if(r.every(x=>x&&x.won===true&&number(x.marginSeconds)>=3))return Math.min(5,lvl+1);
 if(r.every(x=>x&&x.finished===false||x&&x.rank>=5))return Math.max(1,lvl-1);
 return lvl;
}
return Object.freeze({create,PROFILES,DIFFICULTY,weatherGrip,wrappedAhead,safeForecast,recommendDifficulty});});
