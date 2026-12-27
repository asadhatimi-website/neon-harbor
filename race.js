// Distances in metres; simulation at a fixed 120 Hz. Road-relative arcade/sim handling.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const missionAPI=typeof module!=='undefined'?require('./missions.js'):{DEFAULT_MISSION,initMission,missionTick,missionProgress,finishMission};
const torqueAPI=typeof module!=='undefined'?require('./torque.js'):VelocityTorque;
const rivalAPI=typeof module!=='undefined'?require('./rival-intelligence.js'):RivalIntelligence;
class Race{
 constructor(length,bend,mission=missionAPI.DEFAULT_MISSION){
  this.preset='arcade';this.aiMode='auto';this.rivalAI=rivalAPI.create({difficulty:({ROOKIE:1,AMATEUR:2,PROFESSIONAL:3,EXPERT:4,LEGENDARY:5})[mission.difficulty]||3});this.L=length;this.bend=bend;this.t=0;this.laps=[];this.last=0;this.nitro=100;this.impact=0;this.boost=false;
  this.cars=(mission.id==='boss'?['YOU','RYU']:['YOU','KAI','MIRA','RIN','SOL','IAN','ZOE'].slice(0,mission.bots+1)).map((name,i)=>({name,s:i*6,x:i?(i%2?3:-3):0,v:0,side:0,steer:0,slip:0,accel:0,roll:0,pitch:0,lane:i?(i%2?3:-3):0,retired:false}))
  if(mission.id==='traffic')this.cars.slice(1).forEach((c,i)=>{c.s=36+i*24;c.x=[-5,5,-3.4,3.4,-1.7,1.7][i];c.lane=c.x});
  if(mission.id==='boss'){this.cars[1].s=7;this.cars[1].x=3;}
  missionAPI.initMission(this,mission)
 }
 setPreset(preset){this.preset=['sport','simulation'].includes(preset)?preset:'arcade';if(this.mission.id==='speed'&&this.preset!=='arcade'){this.cars[0].v=78;torqueAPI.reset(this.cars[0]);}}
 rank(){return this.cars.filter(c=>!c.retired&&c.s>this.cars[0].s).length+1}
 contact(amount){if(this.t-this.lastContact>.35){this.collisions++;this.lastContact=this.t;this.damage=Math.min(100,this.damage+amount)}}
 recover(){this.recoveries++;if(this.preset!=='arcade')torqueAPI.reset(this.cars[0]);this.cars[0].x=this.cars[0].side=this.cars[0].v=this.cars[0].steer=this.cars[0].slip=0;}
 gap(a,b){return b.s-a.s-Math.round((b.s-a.s)/this.L)*this.L}
 tick(dt,k){
  if(this.done)return
  let [p,...bots]=this.cars,L=this.L,oldS=p.s,wet=this.mission.weather==='rain'
  this.t+=dt;this.impact=Math.max(0,this.impact-dt*2.5)
  let steer=+!!(k.KeyD||k.ArrowRight)-!!(k.KeyA||k.ArrowLeft),
     throttle=k.KeyW||k.ArrowUp,brake=k.KeyS||k.ArrowDown,drift=!!k.Space
  p.steer+=(steer-p.steer)*Math.min(1,dt*(drift?5:9))
  this.boost=!!((k.ShiftLeft||k.ShiftRight)&&this.nitro>0&&p.v>10)
  this.nitro=clamp(this.nitro+dt*(this.boost?-30:p.v>34?5:1),0,100)
  if(this.preset==='arcade'){
  let old=p.v, drag=.00205*p.v*p.v+(.4+p.v*.025), motor=throttle?15.2:0
  p.v=clamp(p.v+dt*((brake?(wet?-22:-28):motor)+(this.boost?23:0)-drag-(drift?3.8:0)),0,this.boost?99:Math.max(78,p.v-18*dt))
  p.accel+=( (p.v-old)/dt-p.accel)*dt*6
  let curve=this.bend(p.s+5), lateral=curve*p.v*p.v*.19
  let grip=(drift?.43:1)*(wet?.69:1), desired=p.steer*Math.min(12.8,p.v*.48)-lateral
  let slipTarget=clamp((desired-p.side)*.045+(drift?p.steer*.22:0),-.42,.42)
  p.slip+=(slipTarget-p.slip)*dt*(drift?3.4:9)
  p.side+=(desired-p.side)*Math.min(1,dt*5.9*grip)
  p.x+=p.side*dt
  p.roll+=(clamp(-p.side*.016,-.14,.14)-p.roll)*dt*6
  p.pitch+=(clamp(-p.accel*.0045,-.09,.09)-p.pitch)*dt*6
  if(Math.abs(p.x)>7.68){
   this.impact=Math.max(this.impact,Math.min(1,Math.abs(p.side)*.1));this.contact(Math.min(12,1+Math.abs(p.side)*.5+p.v*.025))
   p.v*=Math.exp(-2.1*dt);p.x=Math.sign(p.x)*7.68;p.side*=-.28
  }
  }else{const telemetry=torqueAPI.step(p,dt,k,{curvature:this.bend(p.s+5),boost:this.boost,preset:this.preset,wet,boundary:7.68});this.torqueTelemetry=telemetry;this.impact=Math.max(this.impact,telemetry.impact);if(telemetry.impact>0)this.contact(Math.min(12,1+telemetry.impact*8));}
  for(let [i,c] of bots.entries()){if(c.retired)continue;
   let speed;
   if(this.aiMode==='predictive'||this.aiMode==='auto'&&['gp','boss'].includes(this.mission.id)){const decision=this.rivalAI.decide(this,c,i,dt);c.lane=decision.targetLane;speed=decision.targetSpeed;}
   else {
   // Preview the curve and select a lane according to traffic ahead and behind.
   let curveAim=Math.max(Math.abs(this.bend(c.s+18)),Math.abs(this.bend(c.s+37)))
   speed=(this.mission.id==='boss'?68:this.mission.id==='traffic'?42+i*1.8:54+i*2.1)*(wet?.84:1)-Math.min(26,curveAim*1250); let chosen=c.lane, score=-Infinity
   let lanes=[-5.15,-1.7,1.7,5.15]
   if(Math.floor(this.t*5)!==Math.floor((this.t-dt)*5)||this.t<dt*2){
    for(let lane of lanes){
     let s=9-Math.abs(lane-c.x)*.55+i*.025 + Math.sin(c.s/65+i+lane)*.15
     for(let o of this.cars){if(o===c||o.retired)continue;let d=this.gap(c,o)
      if(Math.abs(o.x-lane)<2.4){
       if(d>0&&d<55)s-=((55-d)/55)*(Math.max(3,c.v-o.v+9))*.65
       if(d<0&&d>-15)s-=7
      }
     }
     if(s>score){score=s;chosen=lane}
    }
    c.lane=chosen
   }
   for(let o of this.cars){if(o===c||o.retired)continue;let gap=this.gap(c,o)
    if(gap>0&&gap<20&&Math.abs(o.x-c.x)<2.25) speed=Math.min(speed,o.v+Math.max(0,gap-4.9)*.38)
   }
   }
   let prev=c.v;c.v+=clamp(speed-c.v,-24*dt,(10+i*.55)*dt);c.accel+=( (c.v-prev)/dt-c.accel)*dt*5
   let laneSpeed=clamp((c.lane-c.x)*1.65,-4.5,4.5)
   c.side+=(laneSpeed-c.side)*dt*5;c.x=clamp(c.x+c.side*dt,-7.35,7.35)
   c.slip+=(clamp(-c.side*.025,-.18,.18)-c.slip)*dt*6;c.roll+=(clamp(-c.side*.014,-.09,.09)-c.roll)*dt*6
   c.pitch+=(clamp(-c.accel*.004,-.07,.07)-c.pitch)*dt*5
  }
  for(let c of this.cars)if(!c.retired)c.s+=c.v*dt
  // Resolve overlaps in longitudinal and lateral dimensions; impulse only on approach.
  for(let i=0;i<this.cars.length;i++)for(let j=i+1;j<this.cars.length;j++){
   let a=this.cars[i],b=this.cars[j];if(a.retired||b.retired)continue;let d=this.gap(a,b),dx=b.x-a.x
   if(Math.abs(d)<4.65&&Math.abs(dx)<2.04){
    if(i===0)this.contact(Math.min(15,2+Math.abs(a.v-b.v)*.45));let rear=d>=0?a:b,front=rear===a?b:a, closing=rear.v-front.v
    if(closing>0){let hit=closing*.58;rear.v=Math.max(0,rear.v-hit);front.v+=hit*.42;if(i===0)this.impact=Math.max(this.impact,clamp(closing*.065,.12,1))}
    let longitudinal=4.65-Math.abs(d), lateral=2.04-Math.abs(dx)
    if(longitudinal<lateral){rear.s-=longitudinal*.55;front.s+=longitudinal*.45}
    else{let direction=Math.sign(dx||1);a.x=clamp(a.x-direction*lateral*.5,-7.68,7.68);b.x=clamp(b.x+direction*lateral*.5,-7.68,7.68);a.side*=.85;b.side*=.85}
   }
  }
  p.s=Math.max(0,p.s)
  if(p.s>=(this.laps.length+1)*L){
   this.laps.push(this.t-this.last);this.last=this.t
  }
  missionAPI.missionTick(this,dt,k,oldS)
 }
}
if(typeof module!='undefined')module.exports=Race



