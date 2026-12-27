/* VELOCITY STUDIOS / ATMOSPHERE FX v1.0
   Original procedural atmospheric art direction and deterministic weather.
   No external assets, reflection approximation only; no renderer recompilation per tick. */
(function(root,factory){const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.VelocityAtmosphereFX=api})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t,
  wrap=h=>((h%24)+24)%24, ease=t=>t*t*(3-2*t);
const PRESETS=Object.freeze({
 clear:{rain:0,cloud:0,fog:0,wet:0},
 overcast:{rain:0,cloud:.82,fog:.0009,wet:0},
 rain:{rain:.9,cloud:.96,fog:.0036,wet:1},
 fog:{rain:0,cloud:.55,fog:.012,wet:.14}
});
const STOPS=[
 {h:0,sky:0x101a32,fog:0x263851,light:0x94b7f9,hemiSky:0x9bb5f2,hemiGround:0x273e50,sun:2.45,hemi:1.60,exposure:1.15,density:.0031},
 {h:5,sky:0x202b49,fog:0x51455d,light:0xa5b1f6,hemiSky:0xa1aee1,hemiGround:0x37465d,sun:1.75,hemi:1.35,exposure:1.17,density:.0035},
 {h:7,sky:0xc0a19d,fog:0xc9abb1,light:0xffa170,hemiSky:0xffc5a3,hemiGround:0x5e5363,sun:2.8,hemi:1.72,exposure:1.05,density:.0030},
 {h:11,sky:0x8ac0df,fog:0xb8d6e0,light:0xfff0d3,hemiSky:0xd4efff,hemiGround:0x536250,sun:3.5,hemi:2.0,exposure:1.03,density:.0019},
 {h:16,sky:0x91b2d4,fog:0xc9c9d4,light:0xffceb2,hemiSky:0xd9e5ff,hemiGround:0x515967,sun:3.25,hemi:1.92,exposure:1.06,density:.0024},
 {h:18.5,sky:0x6c5571,fog:0x81637c,light:0xff926e,hemiSky:0xe5bccb,hemiGround:0x40495c,sun:2.5,hemi:1.65,exposure:1.11,density:.0031},
 {h:21,sky:0x15233b,fog:0x304259,light:0xe0dcff,hemiSky:0xbacff2,hemiGround:0x293c50,sun:2.75,hemi:1.85,exposure:1.13,density:.0029},
 {h:24,sky:0x101a32,fog:0x263851,light:0x94b7f9,hemiSky:0x9bb5f2,hemiGround:0x273e50,sun:2.45,hemi:1.60,exposure:1.15,density:.0031}
];
const scalar=['sun','hemi','exposure','density'],colors=['sky','fog','light','hemiSky','hemiGround'];
function rgbMix(a,b,t){const k=n=>Math.round(mix((a>>>n)&255,(b>>>n)&255,t));return (k(16)<<16)|(k(8)<<8)|k(0)}
function daylight(h){h=wrap(h);let i=STOPS.findIndex(s=>s.h>h)-1;if(i<0)i=0;let a=STOPS[i],b=STOPS[i+1],t=ease((h-a.h)/(b.h-a.h)),result={};for(const k of scalar)result[k]=mix(a[k],b[k],t);for(const k of colors)result[k]=rgbMix(a[k],b[k],t);return result}
function rng(seed){let a=(seed>>>0)||1;return()=>{a=(Math.imul(1664525,a)+1013904223)>>>0;return a/4294967296}}
function createState(opts={}){
 let hour=wrap(opts.hour??21),targetHour=hour,weather=PRESETS[opts.weather]?opts.weather:'clear',
 target=PRESETS[weather],rain=target.rain,cloud=target.cloud,fog=target.fog,wetness=target.wet,t=0;
 function setWeather(name,instant=false){if(!PRESETS[name])throw Error('unknown weather: '+name);weather=name;target=PRESETS[name];if(instant){rain=target.rain;cloud=target.cloud;fog=target.fog;wetness=target.wet}return snapshot()}
 function setTimeOfDay(h,instant=false){if(!Number.isFinite(h))throw Error('invalid time');targetHour=wrap(h);if(instant)hour=targetHour;return snapshot()}
 function step(dt){if(!Number.isFinite(dt)||dt<0)throw Error('invalid dt');dt=Math.min(dt,.25);t+=dt;
  const a=1-Math.exp(-dt/2.2),w=1-Math.exp(-dt/(target.wet>wetness?5:18));
  const delta=((targetHour-hour+36)%24)-12;hour=wrap(hour+delta*(1-Math.exp(-dt/3.8)));
  rain=mix(rain,target.rain,a);cloud=mix(cloud,target.cloud,a);fog=mix(fog,target.fog,a);wetness=mix(wetness,target.wet,w);
  if(Math.abs(target.rain-rain)<1e-5)rain=target.rain;if(Math.abs(target.wet-wetness)<1e-5)wetness=target.wet;
  return snapshot()
 }
 function snapshot(){let p=daylight(hour),air=clamp(cloud*.73+rain*.20,0,.95);
  p.sky=rgbMix(p.sky,0x394b60,air);p.fog=rgbMix(p.fog,0x536d80,air);p.light=rgbMix(p.light,0xb3c9e9,air*.75);p.sun*=1-.55*air;p.hemi*=1-.14*air;
  p.exposure*=1-.13*air;p.density+=fog;
  return Object.freeze({hour,weather,rain,cloud,fog,wetness,time:t,
    gripMultiplier:mix(1,.69,wetness),brakeMultiplier:mix(1,.79,wetness),aiSpeedMultiplier:mix(1,.84,wetness),palette:Object.freeze(p)})
 }
 return {setWeather,setTimeOfDay,step,snapshot};
}
function create(opts){
 const T=opts.THREE,scene=opts.scene,renderer=opts.renderer,sun=opts.sun,hemi=opts.hemi;
 if(!T||!scene||!renderer)throw Error('THREE, scene and renderer required');
 const baseline={background:scene.background?.clone?.()??scene.background,fog:scene.fog?.clone?.()??scene.fog,exposure:renderer.toneMappingExposure,sun:sun?{color:sun.color.clone(),intensity:sun.intensity}:null,hemi:hemi?{color:hemi.color.clone(),ground:hemi.groundColor.clone(),intensity:hemi.intensity}:null}; const state=createState(opts),random=rng(opts.seed??24),budget=clamp(Number(opts.rainCount??256)|0,64,512),
  sprayCount=clamp(Number(opts.sprayCount??80)|0,24,128);
 if(!scene.background?.isColor)scene.background=new T.Color();if(!scene.fog?.isFogExp2)scene.fog=new T.FogExp2(0x25384c,.0028);
 const materials=(opts.roadMaterials||[]).filter(m=>m&&typeof m.roughness==='number').map(mat=>({mat,roughness:mat.roughness,metalness:mat.metalness??0,env:mat.envMapIntensity??1,bump:mat.bumpScale??0}));
 const rainGroup=new T.Group;rainGroup.name='Atmosphere | camera-local rain field';scene.add(rainGroup);
 const rp=new Float32Array(budget*6),ra=Array.from({length:budget},()=>[random(),random(),random(),.65+random()*.7]);
 const rg=new T.BufferGeometry;const rainAttr=new T.BufferAttribute(rp,3);rainAttr.setUsage(T.DynamicDrawUsage);rg.setAttribute('position',rainAttr);rg.setDrawRange(0,0);
 const rm=new T.LineBasicMaterial({color:0xaad7ec,transparent:true,opacity:0,depthWrite:false,blending:T.NormalBlending});
 const drops=new T.LineSegments(rg,rm);drops.frustumCulled=false;rainGroup.add(drops);
 const sp=new Float32Array(sprayCount*3),sa=Array.from({length:sprayCount},()=>[random(),random(),random(),random()]);
 const sg=new T.BufferGeometry;const sprayAttr=new T.BufferAttribute(sp,3);sprayAttr.setUsage(T.DynamicDrawUsage);sg.setAttribute('position',sprayAttr);sg.setDrawRange(0,0);
 const sm=new T.PointsMaterial({color:0x91adcf,size:.38,transparent:true,opacity:0,depthWrite:false,sizeAttenuation:true});
 const spray=new T.Points(sg,sm);spray.name='Atmosphere | tire spray approximation';spray.frustumCulled=false;scene.add(spray);
 const forward=new T.Vector3(0,0,-1),camOrigin=new T.Vector3;let disposed=false;
 function apply(s,frame={}){
  const p=s.palette;scene.background.setHex(p.sky);scene.fog.color.setHex(p.fog);scene.fog.density=p.density;
  if(sun){sun.color.setHex(p.light);sun.intensity=p.sun}
  if(hemi){hemi.color.setHex(p.hemiSky);hemi.groundColor.setHex(p.hemiGround);hemi.intensity=p.hemi}
  renderer.toneMappingExposure=p.exposure;
  for(const m of materials){
   m.mat.roughness=mix(m.roughness,Math.max(.44,m.roughness*.54),s.wetness);m.mat.metalness=mix(m.metalness,Math.max(.1,m.metalness),s.wetness);
   if('envMapIntensity' in m.mat)m.mat.envMapIntensity=mix(m.env,m.env*.68,s.wetness);
   if('bumpScale' in m.mat)m.mat.bumpScale=mix(m.bump,m.bump*.48,s.wetness);
  }
  const cam=frame.camera;rainGroup.visible=!!cam&&s.rain>.012;rm.opacity=s.rain*.68;
  if(rainGroup.visible){
   cam.getWorldPosition(camOrigin);rainGroup.position.copy(camOrigin);rainGroup.quaternion.copy(cam.quaternion);
   const n=Math.ceil(budget*s.rain),speed=clamp(frame.speed||0,0,120),shift=speed*.035,t=s.time,fract=x=>x-Math.floor(x);
   for(let i=0;i<n;i++){const a=ra[i],z=-2-fract(a[2]-t*shift*.055)*39,y=(fract(a[1]-t*a[3]*.87)*2-1)*(-z*.70),x=(fract(a[0]+t*.031)*2-1)*(-z*.95);let k=i*6;
    rp[k]=x;rp[k+1]=y;rp[k+2]=z;rp[k+3]=x-.12*a[3];rp[k+4]=y-.54*a[3];rp[k+5]=z+shift*.32*a[3]
   }
   rg.setDrawRange(0,n*2);rainAttr.needsUpdate=true;
  }else rg.setDrawRange(0,0);
  const car=frame.car?.position||frame.car,velocity=clamp(frame.speed||0,0,120),strength=s.wetness*clamp((velocity-3)/28,0,1);
  spray.visible=!!car&&strength>.04;
  if(spray.visible){
   if(frame.carHeading?.isVector3)forward.copy(frame.carHeading).normalize();else if(cam)cam.getWorldDirection(forward).setY(0).normalize();else forward.set(0,0,-1);
   const n=Math.ceil(sprayCount*strength),t=s.time,fx=forward.x,fz=forward.z,fract=x=>x-Math.floor(x);
   for(let i=0;i<n;i++){const a=sa[i],age=fract(a[0]+t*(1.45+a[3])),trail=1+age*(2+velocity*.105),side=(i%2?1:-1)*(.87+age*.9)+(a[1]-.5)*.8*age,k=i*3;
    sp[k]=car.x-fx*trail+fz*side;sp[k+1]=car.y+.08+a[2]*age*.85;sp[k+2]=car.z-fz*trail-fx*side
   }
   sg.setDrawRange(0,n);sprayAttr.needsUpdate=true;sm.opacity=.27*strength;
  }else sg.setDrawRange(0,0)
  return s
 }
 function setWeather(name,instant=false){const s=state.setWeather(name,instant);apply(s);return s}
 function setTimeOfDay(h,instant=false){const s=state.setTimeOfDay(h,instant);apply(s);return s}
 function update(dt,frame){if(disposed)throw Error('disposed atmosphere');return apply(state.step(dt),frame||{})}
 function stats(){return {rainDraws:rainGroup.visible?1:0,sprayDraws:spray.visible?1:0,rainStreaks:rg.drawRange.count/2,sprayPoints:sg.drawRange.count,budget}}
 function dispose(){if(disposed)return;disposed=true;scene.remove(rainGroup,spray);rg.dispose();rm.dispose();sg.dispose();sm.dispose();scene.background=baseline.background;scene.fog=baseline.fog;renderer.toneMappingExposure=baseline.exposure;if(sun&&baseline.sun){sun.color.copy(baseline.sun.color);sun.intensity=baseline.sun.intensity}if(hemi&&baseline.hemi){hemi.color.copy(baseline.hemi.color);hemi.groundColor.copy(baseline.hemi.ground);hemi.intensity=baseline.hemi.intensity}for(const m of materials){m.mat.roughness=m.roughness;m.mat.metalness=m.metalness;if('envMapIntensity' in m.mat)m.mat.envMapIntensity=m.env;if('bumpScale' in m.mat)m.mat.bumpScale=m.bump}}
 apply(state.snapshot());return {setWeather,setTimeOfDay,update,snapshot:state.snapshot,stats,dispose};
}
return Object.freeze({PRESETS,daylight,rng,createState,create});
});

