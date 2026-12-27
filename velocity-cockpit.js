/* PROJECT VELOCITY / HYPERCAR STUDIO — original procedural APEX V12 view rig.
   Independent Three.js module tested with the project-vendored build. No outside assets. */
(function(g,f){if(typeof module==="object"&&module.exports)module.exports=f();else g.VelocityCockpit=f()})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), val=(v,d)=>Number.isFinite(v)?v:d;
function create(options){
 const T=options.THREE, camera=options.camera, scene=options.scene, doc=options.document||(typeof document!=="undefined"?document:null);
 if(!T||!camera||!scene||!doc)throw new Error("VelocityCockpit requires THREE, camera, scene, document");
 const root=new T.Group();root.name="APEX V12 cockpit";root.visible=false;camera.add(root);
 // Camera children are traversed by the normal scene render only when camera is in scene.
 let cameraOwned=false;if(!camera.parent){scene.add(camera);cameraOwned=true}
 const mat=(color,roughness=.67,metalness=.05)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const mats={carbon:mat(0x191c24,.46,.37),leather:mat(0x22272e,.93,.02),stitched:mat(0x55616d,.74,.1),metal:mat(0x778794,.29,.82),black:mat(0x080d11,.78,.12),rubber:mat(0x15191f,.92,.02),red:mat(0x8f172c,.48,.16),glass:new T.MeshBasicMaterial({color:0x344e68,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide})};
 mats.accent=new T.MeshBasicMaterial({color:0x28bbc6});mats.warning=new T.MeshBasicMaterial({color:0xfc743b});mats.mirror=new T.MeshStandardMaterial({color:0x526b88,roughness:.22,metalness:.8});
 if(options.rearViewTexture){mats.mirror.dispose();mats.mirror=new T.MeshBasicMaterial({map:options.rearViewTexture})}
 const staticParts=new T.Group();root.add(staticParts);const wheel=new T.Group();root.add(wheel);wheel.position.set(-.25,-.35,-.53);
 const geos=new Set(),materials=new Set(Object.values(mats));
 const mk=(parent,geo,m,x,y,z,rotation)=>{geos.add(geo);let p=new T.Mesh(geo,m);p.position.set(x,y,z);if(rotation)p.rotation.set(...rotation);parent.add(p);return p};
 const box=(parent,m,x,y,z,w,h,d,rot)=>mk(parent,new T.BoxGeometry(w,h,d),m,x,y,z,rot);
 const cyl=(parent,m,x,y,z,rt,rb,h,rot,segments=20)=>mk(parent,new T.CylinderGeometry(rt,rb,h,segments),m,x,y,z,rot);
 const torus=(parent,m,x,y,z,r,t,segments=44)=>mk(parent,new T.TorusGeometry(r,t,8,segments),m,x,y,z);
 function bar(parent,m,a,b,width,depth=width){
  let aa=new T.Vector3(...a),bb=new T.Vector3(...b),delta=bb.clone().sub(aa);
  let p=box(parent,m,...aa.clone().lerp(bb,.5).toArray(),width,delta.length(),depth);
  p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return p
 }
 function merge(group){
   let buckets=new Map();
   for(const m of [...group.children]){
     if(!m.isMesh||Array.isArray(m.material))continue;
     m.updateMatrix();let geom=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();geom.applyMatrix4(m.matrix);
     let a=geom.attributes,b=buckets.get(m.material)||{p:[],n:[],u:[]};buckets.set(m.material,b);
     for(let i=0;i<a.position.count;i++){
       b.p.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i));
       b.n.push(a.normal?a.normal.getX(i):0,a.normal?a.normal.getY(i):1,a.normal?a.normal.getZ(i):0);
       b.u.push(a.uv?a.uv.getX(i):0,a.uv?a.uv.getY(i):0)
     }
     geom.dispose();group.remove(m);m.geometry.dispose();geos.delete(m.geometry)
   }
   for(const [mat,b] of buckets){
     const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(b.p,3));geo.setAttribute("normal",new T.Float32BufferAttribute(b.n,3));geo.setAttribute("uv",new T.Float32BufferAttribute(b.u,2));geo.computeBoundingSphere();geos.add(geo);group.add(new T.Mesh(geo,mat))
   }
 }
 // Sweeping wedge dashboard, floating cluster and console. Kept below driving sightline.
 box(staticParts,mats.leather,0,-.385,-1.02,1.82,.29,.36,[-.13,0,0]);
 box(staticParts,mats.carbon,0,-.267,-.99,1.83,.085,.40,[-.10,0,0]);
 box(staticParts,mats.black,0,-.315,-.758,1.62,.05,.035);
 box(staticParts,mats.accent,0,-.287,-.742,1.62,.009,.009);
 box(staticParts,mats.carbon,-.25,-.095,-.925,.49,.235,.10);
 box(staticParts,mats.metal,-.25,-.095,-.868,.458,.206,.015);
 box(staticParts,mats.black,-.25,-.095,-.856,.438,.184,.014);
 // Cluster support stanchions keep lower display unobstructed.
 for(const x of [-.421,-.079])box(staticParts,mats.carbon,x,-.242,-.927,.045,.125,.060);
 // Three genuine fixed control panels and air vents.
 for(const x of [.12,.43,.71]){
   box(staticParts,mats.metal,x,-.307,-.785,.19,.09,.035);
   box(staticParts,mats.black,x,-.307,-.759,.17,.073,.014);
   for(let j=0;j<4;j++)box(staticParts,mats.carbon,x,-.335+j*.018,-.748,.155,.008,.009)
 }
 box(staticParts,mats.leather,.22,-.546,-.53,.34,.43,.62,[.12,0,0]);
 box(staticParts,mats.carbon,.22,-.351,-.57,.31,.035,.35);
 for(let i=0;i<4;i++){
   box(staticParts,mats.black,.12+i*.067,-.331,-.60,.044,.020,.055);
   box(staticParts,i===2?mats.warning:mats.accent,.12+i*.067,-.318,-.60,.018,.006,.018)
 }
 // Shift selector and little metal gate.
 box(staticParts,mats.metal,.245,-.328,-.44,.095,.023,.13);
 box(staticParts,mats.black,.245,-.312,-.44,.073,.018,.11);
 cyl(staticParts,mats.metal,.245,-.277,-.45,.013,.017,.064,[.1,0,0],12);
 box(staticParts,mats.carbon,.245,-.235,-.448,.072,.042,.053);
 // Door waist, A-pillars wider than road view and roof trim.
 for(const side of [-1,1]){
   box(staticParts,mats.leather,side*.88,-.335,-.57,.13,.25,.86);
   bar(staticParts,mats.carbon,[side*.88,-.24,-1.04],[side*.68,.72,-.85],.065,.079);
   bar(staticParts,mats.metal,[side*.898,-.23,-1.05],[side*.692,.71,-.86],.014,.025);
   box(staticParts,mats.metal,side*.837,-.265,-.47,.075,.026,.16);
   box(staticParts,mats.red,side*.85,-.38,-.285,.07,.018,.15)
 }
 bar(staticParts,mats.carbon,[-.69,.64,-.86],[.69,.64,-.86],.075,.087);
 // Rear-view mirror housing. Reflection requires caller's texture; otherwise unobtrusive dark glass.
 box(staticParts,mats.carbon,0,.426,-.79,.28,.091,.068);
 mk(staticParts,new T.PlaneGeometry(.252,.068),mats.mirror,0,.426,-.751);
 cyl(staticParts,mats.metal,0,.494,-.825,.012,.012,.079,[.5,0,0],10);
 // Seat and footwell hardware (geometry beyond primary framing).
 box(staticParts,mats.leather,-.25,-.73,.08,.49,.14,.52);
 box(staticParts,mats.leather,-.25,-.39,.315,.49,.61,.13,[-.15,0,0]);
 for(const side of [-1,1])box(staticParts,mats.red,-.25+side*.248,-.58,.18,.06,.31,.27);
 for(let i=0;i<3;i++){
   box(staticParts,mats.metal,-.43+i*.145,-.67,-.77,.085,.16,.03,[-.4,0,0]);
   for(let j=0;j<3;j++)box(staticParts,mats.rubber,-.43+i*.145,-.718+j*.047,-.741,.061,.016,.011,[-.4,0,0])
 }
 // Wheel is a moving group; merged by material, separated from static dash.
 torus(wheel,mats.leather,0,0,0,.185,.027,52);
 torus(wheel,mats.stitched,0,0,.013,.184,.004,44);
 cyl(wheel,mats.carbon,0,0,.012,.079,.073,.042,[Math.PI/2,0,0],28);
 cyl(wheel,mats.metal,0,0,.039,.052,.052,.008,[Math.PI/2,0,0],24);
 cyl(wheel,mats.red,0,0,.045,.035,.035,.008,[Math.PI/2,0,0],22);
 for(let a of [0,Math.PI,Math.PI/2]){
    const q=new T.Group();wheel.add(q);q.rotation.z=a;
    box(q,mats.carbon,.096,0,.003,.168,.045,.049);
    box(q,mats.metal,.096,0,.03,.124,.011,.01);
    if(a!==Math.PI/2){box(q,mats.black,.108,.016,.034,.039,.022,.011);box(q,mats.accent,.108,.017,.041,.014,.009,.005)}
    for(let child of [...q.children]){q.updateMatrix();child.updateMatrix();child.applyMatrix4(q.matrix);wheel.add(child)}wheel.remove(q)
 }
 box(wheel,mats.warning,0,.181,.019,.022,.017,.011);
 for(const side of [-1,1])box(wheel,mats.metal,side*.125,.052,-.045,.026,.16,.033,[0,0,side*.18]);
 merge(staticParts);merge(wheel);
 const canvas=doc.createElement("canvas");canvas.width=512;canvas.height=256;
 const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Cockpit canvas 2D unavailable");
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;
 const screenMat=new T.MeshBasicMaterial({map:texture,toneMapped:false});materials.add(screenMat);
 const screen=mk(root,new T.PlaneGeometry(.432,.182),screenMat,-.25,-.095,-.847);
 const ledMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});materials.add(ledMat);
 const ledGeo=new T.BoxGeometry(.026,.010,.012);geos.add(ledGeo);
 const leds=new T.InstancedMesh(ledGeo,ledMat,12);root.add(leds);
 const dummy=new T.Object3D();for(let j=0;j<12;j++){dummy.position.set(-.426+j*.032,.015,-.842);dummy.updateMatrix();leds.setMatrixAt(j,dummy.matrix);leds.setColorAt(j,new T.Color(0x183038))}
 const off=new T.Color(0x14242b),green=new T.Color(0x14eb94),amber=new T.Color(0xffb437),red=new T.Color(0xff4260);
 function display(s){
   let v=clamp(val(s.speedKmh,val(s.v,0)*3.6),0,999),gear=String(s.gear!==undefined?s.gear:Math.max(1,Math.min(7,Math.floor(v/48)+1))).slice(0,2),
       rpm=clamp(val(s.rpm,1100+(v/48-Math.floor(v/48))*7600),0,9500),
       boost=clamp(val(s.nitroPercent,s.nitro!==undefined?(s.nitro<=1?s.nitro*100:s.nitro):100),0,100),
       damage=clamp(val(s.damagePercent,s.damage!==undefined?(s.damage<=1?s.damage*100:s.damage):0),0,100);
   if(v<1&&s.gear===undefined)gear="N";
   ctx.fillStyle="#0a131d";ctx.fillRect(0,0,512,256);
   const grad=ctx.createLinearGradient(0,0,512,256);grad.addColorStop(0,"#173548");grad.addColorStop(1,"#070c14");ctx.fillStyle=grad;ctx.fillRect(5,5,502,246);
   ctx.textAlign="left";ctx.fillStyle="#77e9eb";ctx.font="bold 24px Arial";ctx.fillText("APEX / V12",18,28);
   ctx.textAlign="right";ctx.fillStyle="#a9c4cc";ctx.font="17px Arial";ctx.fillText("RPM "+Math.round(rpm),494,27);
   const w=39;for(let i=0;i<12;i++){ctx.fillStyle=i<rpm/9500*12?i<7?"#39cf9b":i<10?"#ffd364":"#ff5368":"#304653";ctx.fillRect(18+i*w,39,w-4,14)}
   ctx.textAlign="center";ctx.fillStyle="#ebf9ff";ctx.font="bold 112px Arial";ctx.fillText(String(Math.round(v)).padStart(3,"0"),206,166);
   ctx.fillStyle="#78b3c9";ctx.font="bold 21px Arial";ctx.fillText("KM/H",205,190);
   ctx.strokeStyle="#548092";ctx.lineWidth=2;ctx.strokeRect(359,76,129,108);ctx.fillStyle="#81e4ea";ctx.font="20px Arial";ctx.fillText("GEAR",424,100);ctx.fillStyle="#e9faff";ctx.font="bold 66px Arial";ctx.fillText(gear,423,164);
   ctx.textAlign="left";ctx.font="bold 16px Arial";ctx.fillStyle="#9adadf";ctx.fillText("BOOST",18,220);ctx.fillStyle="#273b49";ctx.fillRect(89,208,159,13);ctx.fillStyle="#36e5e5";ctx.fillRect(89,208,159*boost/100,13);
   ctx.fillStyle="#afcbd9";ctx.fillText("DAMAGE",271,220);ctx.fillStyle="#273b49";ctx.fillRect(354,208,133,13);ctx.fillStyle=damage>60?"#ff5266":"#f5b45c";ctx.fillRect(354,208,133*damage/100,13);
   texture.needsUpdate=true;
   for(let i=0;i<12;i++)leds.setColorAt(i,i<rpm/9500*12?(i<7?green:i<10?amber:red):off);
   leds.instanceColor.needsUpdate=true;lastDisplay={v,gear,rpm,boost,damage}
 }
 let enabled=false,initialized=false,t=0,wheelAngle=0,lastDisplay=null,disposed=false;
 function setEnabled(flag){if(disposed)return false;enabled=!!flag;root.visible=enabled;return enabled}
 function update(state={},dt=0){
   if(disposed||!enabled)return;
   dt=clamp(val(dt,.016),0,.15);const steer=clamp(val(state.steer,0),-1,1);
   let target=-steer*1.8;wheelAngle+=(target-wheelAngle)*(1-Math.exp(-dt*16));wheel.rotation.z=wheelAngle;
   t+=dt;if(!initialized||t>=.10){display(state);initialized=true;t=0}
 }
 // Vehicle-aware camera pose. Forward -Z; no external player mesh visibility changes.
 function pose(vehicle,offset={x:-.26,y:1.05,z:.10},lookAhead=35){
   if(!vehicle||!vehicle.isObject3D)return false;
   vehicle.updateWorldMatrix(true,false);
   const ahead=new T.Vector3(offset.x,offset.y,offset.z-lookAhead),eye=new T.Vector3(offset.x,offset.y,offset.z);
   vehicle.localToWorld(eye);vehicle.localToWorld(ahead);
   // Transform world pose to camera parent correctly for non-root callers.
   if(camera.parent){camera.parent.updateWorldMatrix(true,false);camera.parent.worldToLocal(eye)}
   camera.position.copy(eye);camera.lookAt(ahead);camera.updateMatrixWorld();return true
 }
 function stats(){
   let draws=0,vertices=0;root.traverse(o=>{if(o.isMesh){draws++;vertices+=(o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)}});
   return {draws,vertices,screenSize:[512,256],ledCount:12,steeringRadians:wheel.rotation.z,enabled,display:lastDisplay,geometryCount:geos.size}
 }
 function dispose(){
   if(disposed)return;disposed=true;root.removeFromParent();for(const x of geos)x.dispose();for(const m of materials)m.dispose();texture.dispose();
   if(cameraOwned&&camera.parent===scene)scene.remove(camera)
 }
 return {root,camera,screen,wheel,pose,setEnabled,update,stats,dispose};
}
return Object.freeze({create,version:"1.0.0",license:"original procedural geometry; no third-party assets"});
});



