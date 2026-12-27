const T=THREE,$=id=>document.getElementById(id),V=T.Vector3,pi=Math.PI
const scene=new T.Scene,cam=new T.PerspectiveCamera(65,1,.1,950),gl=new T.WebGLRenderer({antialias:true})
document.body.prepend(gl.domElement)
const graphics=VelocityRenderQuality.create(gl,cam,{})
onresize=()=>graphics.resize(innerWidth,innerHeight,devicePixelRatio)
onresize()
scene.background=new T.Color(0x121e35);scene.fog=new T.FogExp2(0x25384c,.0028)
gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.15
gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;gl.shadowMap.autoUpdate=true
scene.add(new T.HemisphereLight(0xcbdcfb,0x273c50,2.1))
let sun=new T.DirectionalLight(0xffddee,3);sun.position.set(-6,10,4);scene.add(sun);scene.add(sun.target);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-23;sun.shadow.camera.right=23;sun.shadow.camera.top=23;sun.shadow.camera.bottom=-23;sun.shadow.camera.near=.5;sun.shadow.camera.far=65;sun.shadow.bias=-.0005;sun.shadow.normalBias=.035
const standard=(color,roughness=.75,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness})
const flat=color=>new T.MeshBasicMaterial({color}),dark=flat(0x080918),pink=flat(0xff1684),cyan=flat(0x40efff),white=flat(0xe5ffff)
function mesh(parent,geo,mat,x=0,y=0,z=0){
 let m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
}
let cube=new T.BoxGeometry()
function box(parent,mat,x,y,z,w,h,d){let m=mesh(parent,cube,mat,x,y,z);m.scale.set(w,h,d);return m}
let seed=24
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function tex(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'))
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
let path=new T.CatmullRomCurve3([[0,0],[0,-185],[85,-285],[280,-290],[374,-195],[330,-45],[425,125],[340,245],[145,205],[15,140]].map(([x,z])=>new V(x,0,z)),true)
path.arcLengthDivisions=3000
let L=path.getLength(),N=Math.round(L*2),samples=[]
for(let i=0;i<N;i++){
 let a=path.getPointAt(i/N),b=path.getTangentAt(i/N)
 samples.push({a,r:new V(-b.z,0,b.x),yaw:Math.atan2(-b.x,-b.z)})
}
function sample(s){return samples[((Math.round(s*N/L)%N)+N)%N]}
function point(s,x=0,y=0){
 let f=s*N/L,i=Math.floor(f),a=samples[(i%N+N)%N],b=samples[((i+1)%N+N)%N]
 return a.a.clone().lerp(b.a,f-i).addScaledVector(a.r,x).add(new V(0,y,0))
}
function bend(s){return Math.sin(sample(s-6).yaw-sample(s+6).yaw)/12}
function place(m,s,x,h=0){m.position.copy(point(s,x,h));m.rotation.y=sample(s).yaw;return m}
function strip(x1,y1,x2,y2,mat,repeat=1){
 let v=[],uv=[],idx=[]
 for(let i=0;i<=1000;i++){
  let s=L*i/1000,j=i*2
  v.push(...point(s,x1,y1).toArray(),...point(s,x2,y2).toArray());uv.push(0,i*repeat/1000,1,i*repeat/1000)
  if(i)idx.push(j-2,j-1,j,j,j-1,j+1)
 }
 let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();mat.side=T.DoubleSide;let m=mesh(scene,g,mat);m.receiveShadow=true;return m
}
let asphalt=tex(512,1024,c=>{
 c.fillStyle='#343b47';c.fillRect(0,0,512,1024)
 for(let i=0;i<1800;i++){let x=rand()*512,y=rand()*1024,r=5+rand()*26,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rand()<.5?'#18202c40':'#69748130');g.addColorStop(1,'#30374400');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
 for(let lane of [132,256,380])for(let side of [-1,1]){let x=lane+side*24;let g=c.createLinearGradient(x-10,0,x+10,0);g.addColorStop(0,'#141a2100');g.addColorStop(.5,'#12181e55');g.addColorStop(1,'#141a2100');c.fillStyle=g;c.fillRect(x-10,0,20,1024)}
 for(let i=0;i<600;i++){c.fillStyle='#9fa8b01c';c.fillRect(rand()*512,rand()*1024,2+rand()*3,1)}
 for(let i=0;i<85000;i++){c.fillStyle=rand()<.5?'#01041650':'#bfbfff15';c.fillRect(rand()*512,rand()*1024,1+rand()*3,1)}
 for(let j of [0,1]){
  for(let i=0;i<6000;i++){c.fillStyle=j?'#00cfff0c':'#ff007709';c.fillRect(j*512+(j?-1:1)*rand()**2*165,rand()*1024,2,rand()*32)}
  c.fillStyle='#bbdaeb';c.fillRect(26+j*456,0,4,1024)
  for(let y=0;y<1024;y+=256)c.fillRect(170+j*170,y,4,96)
 }
})
asphalt.anisotropy=8
let asphaltBump=tex(256,512,c=>{c.fillStyle='#777';c.fillRect(0,0,256,512);for(let i=0;i<32000;i++){let v=60+Math.floor(rand()*125);c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(rand()*256,rand()*512,1+rand()*2,1+rand())}})
asphaltBump.colorSpace=T.NoColorSpace;asphaltBump.anisotropy=4
const road=strip(-9,0,9,0,new T.MeshStandardMaterial({map:asphalt,bumpMap:asphaltBump,bumpScale:.045,roughness:.84,metalness:.04}),Math.round(L/34))
let shoulder=standard(0x626b72,.88),curb=standard(0xc8c9c7,.7)
for(let r of [-1,1]){strip(9*r,.015,10.5*r,.015,shoulder);strip(10.5*r,.02,10.82*r,.15,curb);strip(10.82*r,.15,13.5*r,.15,standard(0x333b43,.9))}
for(let r of [-1,1]){
 strip(10.8*r,.15,10.8*r,1,standard(0x46556b,.42,.65))
 for(let y of [.21,.92])strip(10.72*r,y,10.72*r,y+.05,r>0?cyan:pink)
}
const harbor=VelocityWorldForge.build({THREE:T,scene,pathLength:L,point,sample,seed:24});
let sign=tex(1024,128,c=>{c.fillStyle='#090c21';c.fillRect(0,0,1024,128);c.fillStyle='#52ffff';c.font='italic 900 78px Arial';c.textAlign='center';c.fillText('///  NEON HARBOR  ///',512,93)})
for(let s of [0,L*.5]){
 place(mesh(scene,new T.PlaneGeometry(19,2.38),new T.MeshBasicMaterial({map:sign,side:T.DoubleSide})),s,0,6)
 for(let r of [-1,1])place(box(scene,pink,0,0,0,.35,8,.35),s,r*9,3)
}
for(let i=0;i<36;i++)place(box(scene,i%2?white:dark,0,0,0,.5,.018,.5),0,i*.5-8.75)

let env=tex(512,256,c=>{
 let grad=c.createLinearGradient(0,0,0,256)
 ;['#13152f','#545996','#fff','#222541','#0a0b1b'].forEach((v,i)=>grad.addColorStop(i/4,v))
 c.fillStyle=grad;c.fillRect(0,0,512,256)
 for(let i=0;i<40;i++){c.fillStyle=i%2?'#7affff':'#ff91cb';c.fillRect(rand()*512,90,rand()*9,55)}
})
env.mapping=T.EquirectangularReflectionMapping;scene.environment=env
let colors=[0xde0010,0x008aff,0xffb000,0xcfd3ee,0x18ffae,0xc353ff,0xfe5907]
function compact(group,cast=false){
 let materials=new Map()
 for(let m of [...group.children]){
  if(!m.isMesh||Array.isArray(m.material))continue
  m.updateMatrix()
  let geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();geo.applyMatrix4(m.matrix)
  let bucket=materials.get(m.material)||{p:[],n:[],u:[]};materials.set(m.material,bucket)
  let a=geo.attributes
  bucket.p.push(...a.position.array)
  if(a.normal)bucket.n.push(...a.normal.array);else for(let n=0;n<a.position.count;n++)bucket.n.push(0,1,0)
  if(a.uv)bucket.u.push(...a.uv.array);else for(let n=0;n<a.position.count;n++)bucket.u.push(0,0)
  geo.dispose();group.remove(m)
 }
 for(let [mat,b] of materials){
  let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.u,2))
  let m=mesh(group,geo,mat);m.castShadow=cast;m.receiveShadow=cast
 }
}

function model(color){
 let root=new T.Group;scene.add(root)
 let body=new T.Group;root.add(body)
 let paint=new T.MeshPhysicalMaterial({color,metalness:.76,roughness:.21,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:1.9,side:T.DoubleSide})
 let rubber=standard(0x111319,.97),alloy=standard(0xb7c7d5,.24,.87),carbon=standard(0x171c23,.45,.32),brakeDisc=standard(0x586670,.44,.8),caliper=standard(0xf02c24,.43,.53)
 let glass=new T.MeshStandardMaterial({color:0x17244a,metalness:.7,roughness:.13,side:T.DoubleSide})
 function shell(sections,mat){
  let g=new T.BufferGeometry,v=[],indices=[]
  sections.forEach(([z,w,y,h],i)=>{
   let ring=[[-w*.92,y],[-w,y+.12],[-w,h-.09],[-w*.8,h],[0,h+.03],[w*.8,h],[w,h-.09],[w,y+.12],[w*.92,y]]
   for(let [x,j] of ring)v.push(x,j,z)
   if(i)for(let n=0;n<9;n++){
    let a=i*9+n,b=i*9+(n+1)%9
    indices.push(a,b,b-9,a,b-9,a-9)
   }
   if(!i||i===sections.length-1)for(let n=1;n<8;n++)indices.push(i*9,i*9+n,i*9+n+1)
  })
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(indices);g.computeVertexNormals();let m=mesh(body,g,mat);m.castShadow=true;m.receiveShadow=true
 }
 shell([[-2.42,.76,.22,.49],[-2.24,.92,.16,.61],[-1.93,1.04,.15,.73],[-1.53,1.09,.14,.79],[-.86,1,.15,.79],[-.38,.96,.16,.77],[.45,.98,.16,.8],[1.05,1.07,.16,.88],[1.55,1.12,.17,.96],[2.04,1.08,.19,.92],[2.26,.94,.23,.86]],paint)
 shell([[-1.17,.89,.7,.85],[-.42,.72,.75,1.29],[.45,.75,.76,1.31],[1.52,.91,.8,.99]],glass)
 box(body,paint,0,1.336,.02,1.24,.045,.92)
 // Aero details and near-camera surface relief.
 for(let x of [-.78,.78]){box(body,carbon,x,.29,-2.2,.39,.19,.24);box(body,carbon,x,.76,-1.39,.20,.035,.61);box(body,alloy,x,.79,-1.32,.028,.024,.49);box(body,carbon,x*.88,.84,.47,.25,.035,.27);box(body,carbon,x,1.02,2.04,.065,.23,.33);box(body,carbon,x,.25,2.17,.075,.22,.48)}
 box(body,carbon,0,.19,-2.29,2.02,.075,.28);box(body,carbon,0,.36,-2.36,.65,.26,.09)
 for(let i=-3;i<=3;i++)box(body,alloy,i*.09,.36,-2.414,.018,.19,.018)
 box(body,carbon,0,.21,2.27,2.1,.09,.34);for(let i=-3;i<=3;i++)box(body,carbon,i*.24,.31,2.31,.04,.24,.35)
 for(let r of [-1,1]){box(body,alloy,r*.99,.72,.05,.018,.04,.22);box(body,carbon,r*.99,.7,-.1,.014,.035,1.27)}
 box(root,dark,0,.63,2.24,1.94,.33,.055)
 box(root,dark,0,.23,2.18,2.04,.18,.23)
 box(root,dark,0,1.125,1.99,2.19,.067,.32)
 box(root,flat(0xff0039),0,.75,2.28,1.91,.048,.04)
 box(root,flat(0xd6dbeb),0,.52,2.28,.39,.105,.03)
 root.wheels=[]
 for(let r of [-1,1]){
  box(root,dark,r*.61,.98,1.99,.055,.28,.16)
  box(root,paint,r*1.02,.95,-.56,.28,.11,.19)
  box(root,white,r*.62,.55,-2.38,.49,.08,.05)
  box(root,flat(0xff263c),r*.697,.67,2.285,.51,.066,.04)
  box(root,dark,r*1.01,.21,0,.1,.15,2.4)
  for(let z of [-1.51,1.45]){
   let pivot=new T.Group;root.add(pivot);pivot.position.set(r*1.015,.361,z)
   let wheel=new T.Group;pivot.add(wheel);root.wheels.push(wheel);wheel.userData={pivot,front:z<0}
   let tire=mesh(wheel,new T.CylinderGeometry(.374,.374,.33,28),rubber);tire.rotation.z=pi/2;tire.castShadow=true
   mesh(wheel,new T.CylinderGeometry(.282,.282,.344,28),alloy).rotation.z=pi/2
   mesh(wheel,new T.CylinderGeometry(.22,.22,.35,24),brakeDisc).rotation.z=pi/2
   for(let n=0;n<5;n++){let spoke=box(wheel,alloy,r*.185,0,0,.026,.5,.046);spoke.rotation.x=n*pi/5}
   mesh(wheel,new T.CylinderGeometry(.074,.074,.39,16),carbon).rotation.z=pi/2
   box(pivot,caliper,r*.17,.11,0,.05,.15,.11)
   for(let n=0;n<3;n++){let m=mesh(wheel,new T.TorusGeometry(.375,.007,5,26),rubber,r*(n-1)*.085);m.rotation.y=pi/2}
  }
  mesh(root,new T.TorusGeometry(.1,.022,8,18),flat(0xb9c4da),r*.72,.34,2.31)
 }
 for(let child of [...root.children])if(child.isMesh){root.remove(child);body.add(child);child.castShadow=true}
 compact(body,true);for(let wheel of root.wheels)compact(wheel,false);root.body=body
 let shadowTexture=tex(64,64,c=>{let g=c.createRadialGradient(32,32,4,32,32,32);g.addColorStop(0,'#000b');g.addColorStop(.6,'#0008');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,64,64)})
 let shadow=mesh(root,new T.PlaneGeometry(3.5,5.7),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}),0,.025,0);shadow.rotation.x=-pi/2
 let glow=tex(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'white');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(0,0,128,128)})
 function pool(z,w,d,color){
  let m=mesh(root,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:glow,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,.035,z)
  m.rotation.x=-pi/2;return m
 }
 pool(-6,7,12,0x455573);root.tail=pool(2.32,3.7,4,0xb00020)
 return root
}
let models=colors.map(model);models.slice(1).forEach(m=>m.traverse(o=>{if(o.isMesh)o.castShadow=false}));let selected=DEFAULT_MISSION,career=loadCareer({getItem:(k)=>{try{return localStorage.getItem(k)}catch{return null}}}),race=new Race(L,bend,selected),keys={},mode='menu',count=3,view=0,muted=false
let map=$('map').getContext('2d'),best=Infinity
const atmosphere=VelocityAtmosphereFX.create({THREE:T,scene,renderer:gl,sun,hemi:scene.children.find(o=>o.isHemisphereLight),roadMaterials:[road.material],seed:24});
const sprayObj=scene.getObjectByName('Atmosphere | tire spray approximation');
if(sprayObj){sprayObj.material.map=tex(64,64,c=>{let g=c.createRadialGradient(32,32,1,32,32,31);g.addColorStop(0,'rgba(220,235,255,.85)');g.addColorStop(.35,'rgba(220,235,255,.45)');g.addColorStop(1,'rgba(220,235,255,0)');c.fillStyle=g;c.fillRect(0,0,64,64)});sprayObj.material.size=.33;sprayObj.material.alphaTest=.018;sprayObj.material.needsUpdate=true}
const cockpit=VelocityCockpit.create({THREE:T,camera:cam,scene});
const fx=VelocityCinematicAudio.create({caption:$('sound-caption')});
let audioStarted=false,audioCaptions=true,lightPreview=0

let trap=new T.Group();scene.add(trap);for(let r of [-1,1]){place(box(trap,cyan,0,0,0,.22,3,.22),MISSIONS[5].distance,r*7.7,1.5);place(box(trap,white,0,0,0,.42,.35,.42),MISSIONS[5].distance,r*7.7,3.2)}
place(box(trap,cyan,0,0,0,16,.045,.2),MISSIONS[5].distance,0,.027);trap.visible=false
function updateWeather(dt){
 $('weatherfx').style.opacity='0';
 atmosphere.update(dt,{camera:cam,car:models[0].position,speed:race.cars[0].v});
}
function setAtmosphere(){
 let wet=selected.weather==='rain';lightPreview=0;atmosphere.setWeather(wet?'rain':'clear',true);atmosphere.setTimeOfDay(wet?17.8:21.2,true);trap.visible=selected.id==='speed';
}
function cycleLight(){lightPreview=(lightPreview+1)%4;const hours=[selected.weather==='rain'?17.8:21.2,8,13,18];atmosphere.setTimeOfDay(hours[lightPreview],false);}
function renderCareer(){
 const count=Object.keys(career.records).length,level=1+Math.floor(career.xp/300),league=count>=10?'HARBOR KING':count>=6?'STREET MASTERS':count>=3?'LOCAL CONTENDER':'ROOKIE LEAGUE'
 $('careerprofile').textContent='DRIVER LV '+level+' / '+league+'  |  '+career.credits.toLocaleString()+' CR  |  '+career.xp+' XP  |  '+count+'/10 MISSIONS'
 $('mission-grid').replaceChildren()
 for(let [i,m] of MISSIONS.entries()){
  let b=document.createElement('button');b.className='mission-card'+(selected.id===m.id?' active':'');b.type='button';b.innerHTML='<small>'+String(i+1).padStart(2,'0')+' / '+m.difficulty+'</small>'+m.name+'<span>'+(career.records[m.id]?.medal?.toUpperCase()||'UNPLAYED')+'</span>'
  b.onclick=()=>{selected=m;race=new Race(L,bend,selected);setAtmosphere();renderCareer()};$('mission-grid').appendChild(b)
 }
 $('missiondetail').innerHTML='<strong>'+selected.name+'</strong> · '+selected.chapter+' · '+(selected.weather==='rain'?'HEAVY RAIN':'CLEAR NIGHT')+'<br>'+selected.story+'<br><b>OBJECTIVE:</b> '+selected.objective+'<br><b>MEDALS:</b> '+selected.secondary+'<br>'+selected.reward.toLocaleString()+' CR / '+selected.xp+' XP available · Apex V12 · Aurora Bay / Neon Harbor'
 $('details').textContent=selected.name.toUpperCase()+' / '+selected.difficulty
}
function careerMenu(){mode='menu';view=0;camReady=false;$('screen').hidden=false;$('hud').hidden=true;$('screen').classList.add('career');$('careerpanel').hidden=false;$('career-btn').hidden=true;$('title').innerHTML='NEON<br><em>HARBOR</em>';$('award').textContent='';$('start').textContent='START MISSION  >';$('restart').hidden=true;keys={};race=new Race(L,bend,selected);setAtmosphere();renderCareer()}

try{best=+localStorage.velocityLap||Infinity}catch{}
function fmt(t){return Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')}
function start(){
 fx.start().then(ok=>audioStarted=ok);
 if(mode!=='pause'){fx.beginRace();race=new Race(L,bend,selected);race.preset=$('handling').value;count=3;acc=0;camReady=false;setAtmosphere()}
 mode='play';$('screen').hidden=true;$('hud').hidden=false;$('careerpanel').hidden=true
}
function stop(end){
 mode=end?'end':'pause';$('screen').hidden=false;$('hud').hidden=true;$('screen').classList.remove('career');$('careerpanel').hidden=true;$('career-btn').hidden=false
 if(end){
  const result=race.result,reward=earnCareer(career,race.mission,result);try{localStorage.setItem('velocityCareerV3',JSON.stringify(career))}catch{}
  $('title').innerHTML=result.success?'MISSION<br><em>'+result.medal.toUpperCase()+'</em>':'MISSION<br><em>FAILED</em>'
  $('details').innerHTML=race.mission.name.toUpperCase()+'<br>'+result.reason+'<br>TIME '+fmt(race.t)+' · DAMAGE '+Math.round(result.damage)+'%'+(race.laps.length?'<br>LAPS '+race.laps.map(fmt).join(' / '):'')
  $('award').textContent=result.success?'+'+reward.credits+' CR  /  +'+reward.xp+' XP'+(reward.upgrade?' · CAREER RECORD UPDATED':' · REPLAY RECORDED'):'TRY AGAIN · NO REWARD'
 }else{$('title').textContent='PAUSED';$('details').textContent=race.mission.name+' / '+missionProgress(race);$('award').textContent=''}
 $('start').textContent=end?'REPLAY MISSION':'RESUME';$('restart').hidden=end;keys={}
}
$('career-btn').onclick=careerMenu;$('start').onclick=start;$('restart').onclick=()=>{mode='menu';start()};$('pause').onclick=()=>stop(false)
onkeydown=e=>{
 let k=e.code;keys[k]=true
 if(e.repeat)return
 if(k==='Enter'&&mode!=='play'){e.preventDefault();start()}
 if(k==='KeyM')muted=!muted
 if(k==='KeyC'){view=(view+1)%4;camReady=false}
 if(k==='KeyL')cycleLight()
 if(k==='KeyN')audioCaptions=!audioCaptions
 if(k==='KeyP'||k==='Escape'){if(mode==='play')stop(false);else if(mode==='pause')start()}
 if(k==='KeyR'&&mode==='play'){race.recover()}
 if(k==='Space')e.preventDefault()
}
onkeyup=e=>keys[e.code]=false
onblur=()=>{if(mode==='play')stop(false)}
document.querySelectorAll('[data-k]').forEach(b=>{
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=true}
 b.onlostpointercapture=()=>keys[b.dataset.k]=false
})
function hud(p){
 $('speed').textContent=Math.round(p.v*3.6);$('gear').textContent='G '+(race.torqueTelemetry?.gear||Math.min(7,1+Math.floor(p.v/12)))
 $('tank').value=race.nitro;$('booststate').textContent=race.boost?'BOOST ACTIVE':Math.abs(p.slip)>.14?'TRACTION // SLIP':'NITRO READY';$('rpm').style.width=(20+Math.floor(race.torqueTelemetry?Math.min(80,race.torqueTelemetry.rpm/9000*80):p.v%12/12*80))+'%'
 $('info').innerHTML='<b>POS</b> <strong>'+race.rank()+'</strong> / '+race.cars.filter(c=>!c.retired).length+'<br>'+race.mission.difficulty
 $('mission-name').textContent=race.mission.name.toUpperCase()
 $('mission-progress').textContent=missionProgress(race)
 $('damage-label').textContent='DAMAGE '+Math.round(race.damage)+'%'+(race.mission.weather==='rain'?' · WET GRIP':'')
 $('time').innerHTML='<strong>'+fmt(race.t-race.last)+'</strong><br>BEST '+(isFinite(best)?fmt(best):'—')
 $('flash').textContent=count>0?Math.ceil(count):race.t<1?'GO!':''
 map.clearRect(0,0,300,230);map.beginPath()
 let xy=a=>[45+a.x*.46,128+a.z*.32]
 for(let i=0;i<N;i+=8)map.lineTo(...xy(samples[i].a))
 map.closePath();map.strokeStyle='#090a20';map.lineWidth=11;map.stroke();map.strokeStyle='#99dbff';map.lineWidth=4;map.stroke()
 if(race.mission.id==='speed'){map.beginPath();map.arc(...xy(sample(race.mission.distance).a),7,0,pi*2);map.fillStyle='#ffe486';map.fill()}
 for(let i=race.cars.length-1;i>=0;i--){if(race.cars[i].retired)continue;map.beginPath();map.arc(...xy(sample(race.cars[i].s).a),i?5:9,0,pi*2);map.fillStyle=i?'white':'#ff2952';map.fill()}
}
let drawn=0,last=performance.now(),acc=0,camReady=false,cameraSmooth=new V(),lookSmooth=new V()
let speedfx=$('speedfx')
function frame(now){
 if(mode!=="play"&&now-last<50){requestAnimationFrame(frame);return}
 let dt=Math.min(.3,(now-last)/1000);last=now
 if(mode==='play'){
  count-=dt
  if(count<=0){
   acc+=dt
   while(acc>=1/120){race.tick(1/120,keys);acc-=1/120}
   if(race.laps.length&&race.laps.at(-1)<best){best=race.laps.at(-1);try{localStorage.velocityLap=best}catch{}}
   if(race.done)stop(true)
  }
 }
 let p=race.cars[0]
 models.forEach(m=>m.visible=false);race.cars.forEach((c,i)=>{
  let m=place(models[i],c.s,c.x);m.visible=!c.retired&&(i===0||m.position.distanceToSquared(models[0].position)<55000);m.rotation.y-=c.slip; m.body.rotation.z=c.roll; m.body.rotation.x=c.pitch; m.body.position.y=.012*Math.sin(c.s*1.3)*Math.min(1,c.v/35)
  m.tail.material.color.set(!i&&race.boost?0x00caff:!i&&(keys.KeyS||keys.ArrowDown)?0xff0022:0x920222)
  if(mode==='play')for(let w of m.wheels){w.rotation.x-=dt*c.v/.37;w.userData.pivot.rotation.y=w.userData.front?-c.steer*.28:0}
 })
 if(mode==='menu'){
  cam.position.copy(point(0,-4.7+Math.sin(now*.00038),1.55));cam.position.z+=4.9
  cam.lookAt(point(0,-1.63,.92))
 }else{
  let chaseView=Math.min(view,2),dist=[7.1,10,-2.46][chaseView]
  let targetPos=point(p.s-dist*(1+p.v*.002),p.x,[3.1,4.8,1.25][chaseView])
  targetPos.y+=Math.sin(now*.08)*race.impact*.09+Math.sin(p.s*1.1)*Math.min(.018,p.v*.0003)
  let look=point(p.s+11+p.v*.14,p.x*.73,1.02)
  if(!camReady||cameraSmooth.distanceTo(targetPos)>20){cameraSmooth.copy(targetPos);lookSmooth.copy(look);camReady=true}
  cameraSmooth.lerp(targetPos,1-Math.exp(-dt*9));lookSmooth.lerp(look,1-Math.exp(-dt*7))
  cam.position.copy(cameraSmooth);cam.lookAt(lookSmooth);cam.rotateZ(p.roll*.18)
  speedfx.style.opacity=String(clamp((p.v-28)/65+(race.boost?.3:0),0,.8))
  let focus=point(p.s,p.x,0);sun.position.copy(focus).add(new V(-12,24,9));sun.target.position.copy(focus);sun.target.updateMatrixWorld()
  cam.fov+=(62+p.v*.18+(race.boost?9:0)-cam.fov)*Math.min(1,dt*5);cam.updateProjectionMatrix()
  if(now-drawn>75){drawn=now;hud(p)}
 }
 const drivingCabin=mode!=='menu'&&view===3;
 cockpit.setEnabled(drivingCabin);
 if(drivingCabin){models[0].visible=false;cockpit.pose(models[0],{x:-.26,y:1.05,z:.1});cam.fov=67;cam.updateProjectionMatrix();cockpit.update({v:p.v,steer:p.steer,gear:race.torqueTelemetry?.gear||Math.min(7,1+Math.floor(p.v/12)),rpm:race.torqueTelemetry?.rpm||(1000+(p.v%12)/12*8000),nitroPercent:race.nitro,damagePercent:race.damage},dt);}
 updateWeather(dt);
 fx.setOptions({muted,captions:audioCaptions});fx.update({mode,count,t:race.t,speed:p.v,rpm:race.torqueTelemetry?.rpm,gear:race.torqueTelemetry?.gear,throttle:!!(keys.KeyW||keys.ArrowUp),brake:!!(keys.KeyS||keys.ArrowDown),slip:p.slip,impact:race.impact,collisions:race.collisions,boost:race.boost,wet:race.mission.weather==='rain',done:race.done,success:race.result?.success,now:now/1000});
 harbor.update(dt);gl.render(scene,cam);graphics.sample(now,mode==='play'&&count<=0);requestAnimationFrame(frame)
}
careerMenu();requestAnimationFrame(frame)

