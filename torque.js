// VELOCITY STUDIOS | TORQUE DYNAMICS
// Original road-relative, assisted handling model. SI units; fixed 120 Hz recommended.
// No dependency on THREE, DOM or Race. Not a rigid-body vehicle simulator.
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 else root.VelocityTorque=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)), G=9.81;
 const approach=(x,target,dt,rate)=>x+(target-x)*(1-Math.exp(-dt*rate));
 const CAR=Object.freeze({mass:1530,power:625000,boostPower:165000,dragArea:.68,rollingResistance:.015,
  wheelRadius:.37,wheelbase:2.68,track:1.70,cgHeight:.49,frontFraction:.44,
  springRate:43000,damper:3200,unsprungMass:40,staticSag:.09,gearRatios:[3.36,2.20,1.63,1.29,1.05,.86,.72],finalDrive:3.56});
 const SURFACES=Object.freeze({dry:1.05,wet:.64,gravel:.53,grass:.40,sand:.36,mud:.31,snow:.27,ice:.12});
 const PRESETS=Object.freeze({
  arcade:Object.freeze({muScale:1.32,curveAssist:.965,lateralRate:6.2,steerRate:9.0,steerVelocity:10.5,driftGrip:.53,stability:.77,abs:true,tcs:true,top:78}),
  sport:Object.freeze({muScale:1.12,curveAssist:.87,lateralRate:5.1,steerRate:7.5,steerVelocity:10.0,driftGrip:.58,stability:.55,abs:true,tcs:true,top:78}),
  simulation:Object.freeze({muScale:1.00,curveAssist:.10,lateralRate:4.2,steerRate:6.2,steerVelocity:8.5,driftGrip:.49,stability:.25,abs:false,tcs:false,top:78})
 });
 function init(car){
  if(!car||typeof car!=='object')throw new TypeError('car required');
  for(const f of ['v','x','side','steer','slip','accel','roll','pitch'])if(!Number.isFinite(car[f]))car[f]=0;
  if(!car.torque)car.torque={gear:1,rpm:950,shiftTimer:0,ay:0,wheelspin:0,lock:0,heave:0,
   springs:[0,0,0,0].map(()=>({compression:0,velocity:0})),normalLoads:[0,0,0,0],maxSlip:0,driftScore:0,driftTime:0,wallHits:0};
  return car.torque;
 }
 function torqueCurve(rpm){
  const pts=[[900,390],[1800,640],[4000,825],[6200,880],[7400,810],[8700,620]];
  if(rpm<=pts[0][0])return pts[0][1];
  for(let i=1;i<pts.length;i++)if(rpm<=pts[i][0]){
   const [a,fa]=pts[i-1],[b,fb]=pts[i];return fa+(fb-fa)*((rpm-a)/(b-a));
  }return pts.at(-1)[1];
 }
 function wheelRPM(v,gear){return v/CAR.wheelRadius*60/(2*Math.PI)*CAR.gearRatios[gear-1]*CAR.finalDrive}
 function controls(k={}){return {gas:clamp(k.throttle??(+!!(k.KeyW||k.ArrowUp)),0,1),
  brake:clamp(k.brake??(+!!(k.KeyS||k.ArrowDown)),0,1),
  steer:clamp(k.steer??(+!!(k.KeyD||k.ArrowRight)-+!!(k.KeyA||k.ArrowLeft)),-1,1),
  drift:!!(k.drift??k.Space)}}
 function chooseGear(t,v,dt,opt){
  const rpm=wheelRPM(v,t.gear);
  t.shiftTimer=Math.max(0,t.shiftTimer-dt);
  if(t.shiftTimer===0){
   let g=t.gear;
   if(opt.manual===true){if(Number.isInteger(opt.gear))g=clamp(opt.gear,1,7);}
   else if(rpm>7450&&g<7)g++;else if(rpm<3000&&g>1)g--;
   if(g!==t.gear){t.gear=g;t.shiftTimer=.13;}
  }
  t.rpm=approach(t.rpm,clamp(wheelRPM(v,t.gear),950,8700),dt,12);
 }
 function surfaceMu(opt,p){
  let surface=String(opt.surface??(opt.wet?'wet':'dry')).toLowerCase();
  const wetness=clamp(Number.isFinite(opt.wetness)?opt.wetness:opt.wet?1:0,0,1);
  const base=surface==='dry'?SURFACES.dry+(SURFACES.wet-SURFACES.dry)*wetness:(SURFACES[surface]??SURFACES.dry);
  return {surface,mu:base*p.muScale,wetness};
 }
 function normalLoads(ax,ay,down){
  // Longitudinal and lateral load transfer: conservation of total wheel load.
  const weight=CAR.mass*G+down;
  const fx=clamp(CAR.mass*ax*CAR.cgHeight/CAR.wheelbase,-weight*.40,weight*.40);
  const front=clamp(weight*CAR.frontFraction-fx,weight*.08,weight*.90),rear=weight-front;
  const dy=clamp(CAR.mass*ay*CAR.cgHeight/CAR.track,-weight*.38,weight*.38);
  const frontLat=clamp(dy*CAR.frontFraction,-front*.46,front*.46),rearLat=clamp(dy*(1-CAR.frontFraction),-rear*.46,rear*.46);
  return [front/2-frontLat,front/2+frontLat,rear/2-rearLat,rear/2+rearLat];
 }
 function updateSuspension(t,loads,dt,roughness,v,s){
  const mass=(CAR.mass-CAR.unsprungMass*4)/4;
  const base=[CAR.mass*G*CAR.frontFraction*.5,CAR.mass*G*CAR.frontFraction*.5,
   CAR.mass*G*(1-CAR.frontFraction)*.5,CAR.mass*G*(1-CAR.frontFraction)*.5];
  let sum=0;
  for(let i=0;i<4;i++){
   const w=t.springs[i];
   const bump=roughness*Math.min(1,v/35)*Math.sin(s*.8+(i%2)*1.5+Math.floor(i/2)*4.2);
   const target=clamp((loads[i]-base[i])/CAR.springRate+bump,-.065,.085);
   const a=(CAR.springRate*(target-w.compression)-CAR.damper*w.velocity)/mass;
   w.velocity+=a*dt;w.compression=clamp(w.compression+w.velocity*dt,-.065,.085);
   if(Math.abs(w.compression)>=.065&&Math.sign(w.velocity)===Math.sign(w.compression))w.velocity*=.5;
   sum+=w.compression;
  }
  t.heave=-sum/4;
 }
 function step(car,dt,k={},opt={}){
  if(!Number.isFinite(dt)||dt<=0||dt>.05)throw new RangeError('dt must be (0, .05] seconds; use 1/120');
  const t=init(car),p=PRESETS[String(opt.preset??'arcade').toLowerCase()]??PRESETS.arcade;
  const u=controls(k),{surface,mu,wetness}=surfaceMu(opt,p);
  const c=Number.isFinite(opt.curvature)?opt.curvature:0;
  const prev=car.v,down=Math.min(2800,.27*prev*prev),normal=CAR.mass*G+down;
  car.steer=approach(car.steer,u.steer,dt,p.steerRate*(u.drift?.65:1));
  chooseGear(t,prev,dt,opt);
  const tc=opt.tcs??p.tcs,abs=opt.abs??p.abs;
  // Force envelope: tire contact capacity, power-limited engine, aerodynamic & rolling losses.
  const wheelForce=torqueCurve(t.rpm)*CAR.gearRatios[t.gear-1]*CAR.finalDrive*.86/CAR.wheelRadius;
  const powerLimit=(CAR.power+(opt.boost?CAR.boostPower:0))/Math.max(prev,7);
  const longitudinalDemand=u.gas*Math.min(wheelForce+(opt.boost?1200:0),powerLimit)*(t.shiftTimer>0?.40:1);
  const rawBrake=u.brake*CAR.mass*G*1.50;
  const coastLoss=prev>0?(CAR.rollingResistance*CAR.mass*G+.5*1.21*CAR.dragArea*prev*prev+(u.gas<.01?120:0)):0;
  const driftGrip=u.drift?p.driftGrip:1;
  // Rear engine with rear-wheel-drive grip, approximate axle load transfer.
  const priorLoads=normalLoads(car.accel,t.ay,down);
  const driveGrip=mu*(priorLoads[2]+priorLoads[3])*(u.drift?.65:1);
  const spin=clamp((longitudinalDemand-driveGrip)/Math.max(driveGrip,1),0,1);
  const locked=clamp((rawBrake-mu*normal)/Math.max(mu*normal,1),0,1);
  t.wheelspin=approach(t.wheelspin,tc?spin*.16:spin,dt,14);
  t.lock=approach(t.lock,abs?locked*.12:locked,dt,16);
  let drive=Math.min(longitudinalDemand,driveGrip*(tc?1:1-.23*t.wheelspin));
  let brake=Math.min(rawBrake,mu*normal*(abs?1:1-.24*t.lock));
  const targetSide=car.steer*Math.min(p.steerVelocity,prev*.29)*(u.drift?.92:1);
  // Residual unassisted centripetal demand; road tangent still sets forward heading.
  const rawLat=(targetSide-car.side)*p.lateralRate-c*prev*prev*(1-p.curveAssist);
  const lateralLimit=mu*normal/CAR.mass*driftGrip;
  const longitudinalUse=clamp((Math.max(drive,brake))/(mu*normal),0,.98);
  const availLat=lateralLimit*Math.sqrt(1-.72*longitudinalUse*longitudinalUse);
  const ay=clamp(rawLat,-availLat,availLat);
  const ax=(drive-brake-coastLoss-(u.drift?CAR.mass*.9:0))/CAR.mass;
  const speedCap=opt.topSpeed??(opt.boost?97.3:p.top);
  car.v=clamp(prev+ax*dt,0,Math.max(speedCap,prev-6*dt));
  car.side=clamp(car.side+ay*dt,-p.steerVelocity*1.5,p.steerVelocity*1.5);
  if(car.v<.5)car.side=approach(car.side,0,dt,10);
  car.x+=car.side*dt;
  const slipGoal=clamp(Math.atan2(car.side,Math.max(car.v,3))+(u.drift?car.steer*.32:car.steer*.05)+(rawLat-ay)*.006,-.7,.7);
  car.slip=approach(car.slip,slipGoal,dt,u.drift?3.7:6+p.stability*4);
  car.accel=approach(car.accel,(car.v-prev)/dt,dt,6);
  t.ay=approach(t.ay,ay,dt,7);
  t.normalLoads=normalLoads(car.accel,t.ay,down);
  updateSuspension(t,t.normalLoads,dt,clamp(opt.roughness??.008,0,.05),car.v,Number.isFinite(car.s)?car.s:0);
  const spr=t.springs.map(w=>w.compression);
  const rollTarget=clamp((spr[0]+spr[2]-spr[1]-spr[3])/(CAR.track*2),-.13,.13);
  const pitchTarget=clamp((spr[2]+spr[3]-spr[0]-spr[1])/(CAR.wheelbase*2),-.11,.11);
  car.roll=approach(car.roll,rollTarget,dt,8);car.pitch=approach(car.pitch,-pitchTarget,dt,7);
  const wall=clamp(opt.boundary??7.68,1,100);
  let impact=0;
  if(Math.abs(car.x)>wall){
   const outside=Math.abs(car.x)-wall,closing=Math.abs(car.side),dir=Math.sign(car.x);
   impact=clamp(closing*.075+outside*.2,.02,1);
   car.x=dir*wall;car.side=-car.side*.22;car.v*=Math.exp(-dt*(2+impact*3));t.wallHits++;
  }
  t.maxSlip=Math.max(t.maxSlip,Math.abs(car.slip));
  const drifting=u.drift&&Math.abs(car.slip)>.14&&car.v>10;
  if(drifting){t.driftScore+=Math.abs(car.slip)*car.v*dt*10;t.driftTime+=dt;}
  return {surface,wetness,mu,preset:String(opt.preset??'arcade'),impact,ax,ay,gear:t.gear,rpm:t.rpm,
   longitudinalUse,slip:car.slip,wheelspin:t.wheelspin,lock:t.lock,heave:t.heave,normalLoads:t.normalLoads.slice(),
   suspension:t.springs.map(w=>w.compression),driftScore:t.driftScore,drifting};
 }
 function reset(car){delete car.torque;return init(car)}
 return Object.freeze({step,reset,init,CAR,SURFACES,PRESETS});
});

