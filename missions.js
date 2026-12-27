// Mission layer: original routes, objective checks and local career records.
const MISSIONS=[
 {id:'ignition',name:'First Ignition',chapter:'01 / THE BEGINNING',difficulty:'ROOKIE',story:'The keys to the Apex V12 are yours. Prove you can accelerate, steer and brake before entering the harbor league.',objective:'Drive 300 m, steer both ways, apply the brake and reach 60 km/h.',secondary:'Finish within 35 seconds; keep damage low.',distance:300,limit:65,bots:0,weather:'clear',reward:600,xp:100},
 {id:'gp',name:'Neon Harbor Grand Prix',chapter:'02 / NEON NIGHTS',difficulty:'AMATEUR',story:'Seven drivers. Three laps. The harbor is waiting.',objective:'Finish three laps against six rivals.',secondary:'Reach the podium for silver; win for gold.',laps:3,limit:220,bots:6,weather:'clear',reward:1800,xp:250},
 {id:'sprint',name:'Midnight Sprint',chapter:'02 / NEON NIGHTS',difficulty:'AMATEUR',story:'A midnight message challenges you to beat the clock.',objective:'Complete 1,000 metres within 31 seconds.',secondary:'Beat 23 seconds for gold.',distance:1000,limit:31,bots:0,weather:'clear',reward:1000,xp:150},
 {id:'traffic',name:'Traffic Hunter',chapter:'02 / NEON NIGHTS',difficulty:'PROFESSIONAL',story:'Find the gaps in a packed harbor circuit. Every pass counts once.',objective:'Overtake four different rivals within 80 seconds.',secondary:'Pass all six for gold without damage.',distance:2100,limit:80,bots:6,weather:'clear',reward:1300,xp:200},
 {id:'clean',name:'No Scratches',chapter:'02 / NEON NIGHTS',difficulty:'AMATEUR',story:'A pristine car is your ticket to the next competition.',objective:'Complete 850 m without contacting another car or barrier.',secondary:'Finish within 24 seconds for gold.',distance:850,limit:50,bots:0,weather:'clear',reward:1200,xp:180},
 {id:'speed',name:'Speed Demon',chapter:'02 / NEON NIGHTS',difficulty:'EXPERT',story:'The harbor telemetry gate is armed. Build speed in the rolling start, then hit the trap.',objective:'Reach 290 km/h through the designated speed trap.',secondary:'Cross at 320 km/h for gold.',distance:180,limit:30,bots:0,weather:'clear',rolling:60,reward:1500,xp:220},
 {id:'drift',name:'Drift King',chapter:'04 / DRIFT LEGENDS',difficulty:'PROFESSIONAL',story:'Style matters here. Controlled slides score only while the car is moving.',objective:'Score 2500 drift points before 900 m.',secondary:'Score 4500 points for gold; avoid barriers.',distance:900,limit:70,bots:0,weather:'clear',reward:1600,xp:250},
 {id:'storm',name:'Storm Chaser',chapter:'06 / STORM CHASERS',difficulty:'EXPERT',story:'Rain transforms the harbor. Wet tires and braking discipline will decide the winner.',objective:'Win one full lap in heavy rain.',secondary:'Win with less than 8% damage for gold.',laps:1,limit:125,bots:6,weather:'rain',reward:2200,xp:300},
 {id:'elimination',name:'Last Car Standing',chapter:'07 / PROFESSIONAL LEAGUE',difficulty:'EXPERT',story:'Every 12 seconds the driver in last place is eliminated. Never be last.',objective:'Survive all six elimination rounds.',secondary:'Finish without collision damage for gold.',limit:74,bots:6,weather:'clear',reward:2400,xp:350},
 {id:'boss',name:'King of the Harbor',chapter:'07 / PROFESSIONAL LEAGUE',difficulty:'LEGENDARY',story:'Defeat the district champion, RYU, in a final head-to-head showdown.',objective:'Finish the two-lap duel ahead of RYU.',secondary:'Win with a margin above 35 m for gold.',laps:2,limit:150,bots:1,weather:'clear',reward:3500,xp:500}
];
const DEFAULT_MISSION=MISSIONS[1];
function initMission(r,m){
 r.mission=m;r.damage=0;r.collisions=0;r.lastContact=-100;r.recoveries=0;r.driftScore=0;r.peakSpeed=0;r.passed=new Set;r.steeredLeft=false;r.steeredRight=false;r.braked=false;r.trapSpeed=null;r.eliminated=[];r.nextElimination=12;r.result=null;
 if(m.rolling)r.cars[0].v=m.rolling;
}
function medalFor(r){
 const m=r.mission,t=r.t,dam=r.damage;
 switch(m.id){
 case 'ignition':return t<=35&&dam<=2?'gold':t<=48?'silver':'bronze';
 case 'gp':return r.rank()===1?'gold':r.rank()<=3?'silver':'bronze';
 case 'sprint':return t<=23?'gold':t<=27?'silver':'bronze';
 case 'traffic':return r.passed.size>=6&&dam<3?'gold':r.passed.size>=5?'silver':'bronze';
 case 'clean':return t<=24?'gold':t<=35?'silver':'bronze';
 case 'speed':return r.trapSpeed>=320?'gold':r.trapSpeed>=305?'silver':'bronze';
 case 'drift':return r.driftScore>=4500&&dam<7?'gold':r.driftScore>=3500?'silver':'bronze';
 case 'storm':return dam<8?'gold':dam<24?'silver':'bronze';
 case 'elimination':return dam<1?'gold':dam<12?'silver':'bronze';
 case 'boss':return r.cars[0].s-r.cars[1].s>=35?'gold':dam<15?'silver':'bronze';
 }
}
function finishMission(r,success,reason){
 if(r.result)return;r.done=true;r.result={success,reason,medal:success?medalFor(r):null,time:r.t,damage:r.damage,rank:r.rank(),score:Math.floor(r.driftScore),speed:r.trapSpeed??Math.round(r.peakSpeed),passed:r.passed.size};
}
function missionTick(r,dt,k,oldS){
 if(r.done)return;
 const m=r.mission,p=r.cars[0];
 r.peakSpeed=Math.max(r.peakSpeed,p.v*3.6);
 r.steeredLeft ||= !!((k.KeyA||k.ArrowLeft)&&p.v>4);
 r.steeredRight ||= !!((k.KeyD||k.ArrowRight)&&p.v>4);
 r.braked ||= !!((k.KeyS||k.ArrowDown)&&p.v>5);
 for(let i=1;i<r.cars.length;i++){const bot=r.cars[i];if(!bot.retired&&p.s>bot.s+4)r.passed.add(bot.name)}
 if(k.Space&&p.v>12&&Math.abs(p.slip)>.07&&Math.abs(p.x)<7.5){r.driftScore+=Math.abs(p.slip)*p.v*dt*24}
 if(m.id==='clean'&&(r.collisions>0||r.recoveries>0))return finishMission(r,false,'Contact detected. Keep it clean.');
 if(r.damage>=100)return finishMission(r,false,'Vehicle damage exceeded the safety limit.');
 if(m.id==='elimination'&&r.t>=r.nextElimination){
  const active=r.cars.filter(c=>!c.retired).sort((a,b)=>a.s-b.s),last=active[0];last.retired=true;r.eliminated.push(last.name);r.nextElimination+=12;
  if(last===p)return finishMission(r,false,'You were eliminated in round '+r.eliminated.length+'.');
  if(active.length===2)return finishMission(r,true,'You are the last driver standing.');
 }
 if(m.id==='speed'&&oldS<m.distance&&p.s>=m.distance){r.trapSpeed=Math.round(p.v*3.6);return finishMission(r,r.trapSpeed>=290,'Speed trap: '+r.trapSpeed+' km/h / 290 required.')}
 if(m.id==='ignition'&&p.s>=m.distance&&r.peakSpeed>=60&&r.steeredLeft&&r.steeredRight&&r.braked)return finishMission(r,true,'Driving introduction passed.');
 if(m.id==='traffic'&&r.passed.size>=4){if(r.passed.size>=6||p.s>=m.distance||r.t>=m.limit-1)return finishMission(r,true,'Distinct rivals overtaken: '+r.passed.size);}
 if(m.id==='traffic'&&p.s>=m.distance)return finishMission(r,r.passed.size>=4,'Distinct rivals overtaken: '+r.passed.size);
 if(m.id==='drift'&&p.s>=m.distance)return finishMission(r,r.driftScore>=2500,'Drift score: '+Math.floor(r.driftScore));
 if(['sprint','clean'].includes(m.id)&&p.s>=m.distance)return finishMission(r,true,'Route completed.');
 if(m.laps&&r.laps.length>=m.laps){let win=m.id==='gp'||r.rank()===1;return finishMission(r,win,win?'Finish line crossed.':'A rival won the race.');}
 if(r.t>=m.limit)return finishMission(r,false,'Time limit reached.');
}
function missionProgress(r){
 const m=r.mission,p=r.cars[0];
 const remaining=Math.max(0,m.limit-r.t).toFixed(0)+'s';
 switch(m.id){
 case 'ignition':return Math.min(300,Math.floor(p.s))+'/300m · '+(r.steeredLeft?'✓':'○')+' LEFT '+(r.steeredRight?'✓':'○')+' RIGHT '+(r.braked?'✓':'○')+' BRAKE · '+remaining;
 case 'gp':case 'storm':case 'boss':return 'LAP '+Math.min(r.laps.length+1,m.laps)+'/'+m.laps+' · '+remaining;
 case 'traffic':return r.passed.size+'/4 DISTINCT PASSES · '+remaining;
 case 'clean':return Math.min(850,Math.floor(p.s))+'/850m · '+r.collisions+' CONTACTS · '+remaining;
 case 'sprint':return Math.min(1000,Math.floor(p.s))+'/1000m · '+remaining;
 case 'speed':return Math.max(0,Math.ceil(m.distance-p.s))+'m TO TRAP · 290 KM/H';
 case 'drift':return Math.floor(r.driftScore)+'/2500 POINTS · '+Math.max(0,Math.ceil(m.distance-p.s))+'m REMAIN';
 case 'elimination':return (7-r.eliminated.length)+' ALIVE · NEXT CUT '+Math.max(0,r.nextElimination-r.t).toFixed(1)+'s';
 }
}
const MEDAL_RANK={bronze:1,silver:2,gold:3};
function freshCareer(){return {version:1,credits:25000,xp:0,records:{}}}
function loadCareer(storage){try{const x=JSON.parse(storage.getItem('velocityCareerV3'));if(x?.version===1&&Number.isFinite(x.credits)&&Number.isFinite(x.xp)&&x.records&&typeof x.records==='object')return x}catch{}return freshCareer()}
function earnCareer(c,m,result){
 if(!result.success)return {credits:0,xp:0,upgrade:false};
 const old=c.records[m.id],prior=MEDAL_RANK[old?.medal]||0,next=MEDAL_RANK[result.medal]||0,upgrade=next>prior;
 let credits=upgrade?Math.round(m.reward*(next-prior)/3):0,xp=upgrade?Math.round(m.xp*(next-prior)/3):0;
 if(upgrade){c.credits+=credits;c.xp+=xp}
 c.records[m.id]={medal:upgrade?result.medal:old.medal,bestTime:Math.min(old?.bestTime??Infinity,result.time),attempts:(old?.attempts||0)+1,bestScore:Math.max(old?.bestScore||0,result.score||0),bestSpeed:Math.max(old?.bestSpeed||0,result.speed||0),unlocked:true};
 return {credits,xp,upgrade};
}
if(typeof module!=='undefined')module.exports={MISSIONS,DEFAULT_MISSION,initMission,missionTick,missionProgress,finishMission,freshCareer,loadCareer,earnCareer}

