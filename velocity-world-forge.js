/* VELOCITY STUDIOS / WORLD FORGE - original, deterministic Neon Harbor scenery.
   No external assets; Three.js r160-compatible. See README.md for integration. */
(function (root,factory) {
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.VelocityWorldForge=api;
})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const TAU=Math.PI*2;
function build({THREE:T,scene,pathLength:L,point,sample,seed=24,quality='high'}){
  if(!T||!scene||!(L>0)||typeof point!=='function'||typeof sample!=='function')throw new Error('THREE, scene, pathLength, point and sample are required');
  const group=new T.Group();group.name='Velocity World Forge';scene.add(group);
  const V=T.Vector3,rand=(()=>{let x=(seed>>>0)||24;return()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;}})();
  const pick=a=>a[Math.floor(rand()*a.length)],clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
  const mat=(c,r=.72,m=.05,opts={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...opts});
  const basic=c=>new T.MeshBasicMaterial({color:c});
  const resources=[],bucket=new Map(),unit=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(.78,1,1,8),sphere=new T.IcosahedronGeometry(1,1);
  resources.push(unit,cyl,sphere);
  const metrics={landMeshes:0,buildings:0,palms:0,streetlights:0,benches:0,bollards:0,piers:0,containers:0,boats:0,cranes:0,instances:0,batches:0,buildingClearanceMin:Infinity,trackLength:L};
  function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;resources.push(t);return t;}
  function material(x){resources.push(x);return x;}
  function add(mesh){group.add(mesh);return mesh;}
  function single(g,m){resources.push(g);metrics.landMeshes++;return add(new T.Mesh(g,m));}
  function inst(g,m,p,sc,yaw=0,pitch=0,roll=0){let key=g.uuid+':'+m.uuid;let a=bucket.get(key);if(!a)bucket.set(key,a={g,m,list:[]});a.list.push([p.clone(),sc.slice(),yaw,pitch,roll]);}
  const box=(m,p,w,h,d,yaw=0,pitch=0,roll=0)=>inst(unit,m,p,[w,h,d],yaw,pitch,roll);
  const route=(s,x,y=0)=>point((s%L+L)%L,x,y);
  const heading=s=>sample((s%L+L)%L).yaw;
  const routeCenter=Array.from({length:Math.ceil(L/3)},(_,i)=>route(i*L/Math.ceil(L/3),0,0));
  function distance(p){let nearest=Infinity;for(const q of routeCenter){const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<nearest)nearest=d;}return nearest;}
  // Real asphalt stays in existing game. Here a developed infield and coastal boardwalk
  // anchor buildings/trunks above a continuous seawall and offshore sea.
  function band(x1,y1,x2,y2,m,repeat=1){const pos=[],uv=[],idx=[],n=Math.max(240,Math.ceil(L/4));
    for(let i=0;i<=n;i++){const s=L*i/n,j=i*2;const a=route(s,x1,y1),b=route(s,x2,y2);pos.push(a.x,a.y,a.z,b.x,b.y,b.z);uv.push(0,i*repeat/n,1,i*repeat/n);if(i)idx.push(j-2,j-1,j,j,j-1,j+1);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const mesh=single(g,m);mesh.receiveShadow=true;return mesh;
  }
  const pavement=texture(128,128,c=>{c.fillStyle='#55616a';c.fillRect(0,0,128,128);for(let i=0;i<1300;i++){c.fillStyle=rand()<.5?'rgba(8,16,23,.14)':'rgba(230,236,240,.11)';c.fillRect(rand()*128,rand()*128,1+rand()*3,1);}c.strokeStyle='#313d45';c.lineWidth=1;c.strokeRect(0,0,128,128);c.beginPath();c.moveTo(64,0);c.lineTo(64,128);c.moveTo(0,64);c.lineTo(128,64);c.stroke();});
  const pathMat=material(mat(0xa9aeb2,.88,0,{map:pavement,side:T.DoubleSide}));
  const lawn=material(mat(0x273d38,.96,0,{side:T.DoubleSide}));
  const darkGround=material(mat(0x3e474c,.94,0,{side:T.DoubleSide}));
  const seawallMat=material(mat(0x616d72,.9,.04,{side:T.DoubleSide}));
  const boardwalk=texture(128,128,c=>{c.fillStyle='#625445';c.fillRect(0,0,128,128);for(let y=0;y<128;y+=16){c.fillStyle='#292d2b';c.fillRect(0,y,128,2);c.fillStyle='rgba(222,195,151,.17)';c.fillRect(0,y+2,128,2);}for(let i=0;i<150;i++){c.fillStyle='rgba(20,14,11,.15)';c.fillRect(rand()*128,rand()*128,12+rand()*18,1);}});
  const boardMat=material(mat(0xb1a399,.78,.02,{map:boardwalk,side:T.DoubleSide}));
  band(13.2,.08,19.6,.08,pathMat,Math.round(L/8));
  band(19.6,.075,57,.075,darkGround,Math.round(L/16));
  band(13.2,.085,14.4,.085,pathMat,Math.round(L/7));
  band(-13.2,.07,-27.7,.07,boardMat,Math.round(L/10));
  band(-27.7,.1,-28.2,-1.62,seawallMat,Math.round(L/10));
  band(-27.4,.2,-28.3,.2,seawallMat,Math.round(L/9));
  const innerShape=new T.Shape();for(let i=0;i<routeCenter.length;i++){const p=route(i*L/routeCenter.length,53,.01);if(i===0)innerShape.moveTo(p.x,-p.z);else innerShape.lineTo(p.x,-p.z);}innerShape.closePath();
  const infield=single(new T.ShapeGeometry(innerShape,8),lawn);infield.rotation.x=-Math.PI/2;infield.position.y=.015;infield.receiveShadow=true;
  // Offshore water is intentionally subdued: layered specular-looking highlights,
  // with one inexpensive UV animation and no per-frame geometry rebuild.
  const waterTexture=texture(512,512,c=>{c.fillStyle='#182d48';c.fillRect(0,0,512,512);for(let i=0;i<5500;i++){const x=rand()*512,y=rand()*512,alpha=.025+rand()*.075;c.fillStyle=rand()<.6?'rgba(83,154,193,'+alpha+')':'rgba(162,107,183,'+(alpha*.6)+')';c.fillRect(x,y,2+rand()*22,1);}for(let i=0;i<35;i++){let y=rand()*512,g=c.createLinearGradient(0,y,0,y+8);g.addColorStop(0,'rgba(40,100,132,0)');g.addColorStop(.5,'rgba(82,158,181,.18)');g.addColorStop(1,'rgba(40,100,132,0)');c.fillStyle=g;c.fillRect(0,y,512,8);}});
  waterTexture.repeat.set(44,44);
  const waterMat=material(new T.MeshBasicMaterial({color:0xb7d1e8,map:waterTexture,side:T.DoubleSide,toneMapped:false}));
  const sea=single(new T.PlaneGeometry(2500,2500),waterMat);sea.rotation.x=-Math.PI/2;sea.position.set(180,-1.74,0);
  // Architectural texture variants with believable sparsity, facade mullions,
  // horizontal belts and varied materials, instead of uniformly saturated grids.
  const themes=[
    {body:'#213844',glass:'#47626f',room:['#96b8c8','#edc58c','#759ba9'],border:'#0b181f'},
    {body:'#5a6066',glass:'#344c60',room:['#c5b291','#678ba8','#8db4c4'],border:'#302e31'},
    {body:'#293b53',glass:'#31485c',room:['#a3cbea','#d8cfb8','#6083a1'],border:'#17212d'},
    {body:'#62605b',glass:'#34434c',room:['#d3b382','#7a9fbb','#e1d3b2'],border:'#292c30'},
    {body:'#362e4b',glass:'#37425d',room:['#bba3c9','#82b7cc','#dfc7a0'],border:'#211b30'}
  ];
  const facades=themes.map(t=>{const tex=texture(256,512,c=>{c.fillStyle=t.body;c.fillRect(0,0,256,512);
      for(let row=0;row<24;row++){const y=4+row*21;c.fillStyle=t.border;c.fillRect(0,y+15,256,2);
        for(let col=0;col<8;col++){let x=col*32+6;c.fillStyle=rand()<.24?pick(t.room):t.glass;c.fillRect(x,y+2,20,12);c.fillStyle='rgba(0,0,0,.34)';c.fillRect(x+9,y+2,1,12);if(rand()<.27){c.fillStyle='rgba(230,231,220,.15)';c.fillRect(x+1,y+3,18,2);}}}
      for(let x=0;x<256;x+=32){c.fillStyle='rgba(0,0,0,.18)';c.fillRect(x,0,3,512);}});
    return material(mat(0xdedee1,.64,.25,{map:tex,emissiveMap:tex,emissive:0x6f8ea2,emissiveIntensity:.25}));});
  const trim=material(mat(0x354654,.45,.55)),stone=material(mat(0x657278,.89,.04)),roof=material(mat(0x30383c,.83,.12)),signage=material(basic(0x70d0e7)),signal=material(basic(0xea6b93));
  const warm=material(basic(0xffe0ac)),steel=material(mat(0x78878f,.5,.66)),wood=material(mat(0x68554a,.83)),bark=material(mat(0x76624a,.93)),leafA=material(mat(0x355c48,.94,0,{side:T.DoubleSide})),leafB=material(mat(0x52744d,.92,0,{side:T.DoubleSide}));
  const streetTex=texture(256,128,c=>{c.fillStyle='#485158';c.fillRect(0,0,256,128);
    c.fillStyle='#242d35';c.fillRect(0,82,256,37);for(let x=0;x<256;x+=32){
      c.fillStyle=rand()<.62?'#354a55':'#62534a';c.fillRect(x+3,15,26,61);c.fillStyle='rgba(138,183,201,.22)';c.fillRect(x+5,18,20,4);
      c.fillStyle='#20292d';c.fillRect(x+15,15,2,61);c.fillRect(x+3,49,26,2);
      c.fillStyle='#262d30';c.fillRect(x,79,32,5);if(rand()<.37){c.fillStyle=rand()<.5?'#7cc8df':'#e8bd88';c.fillRect(x+2,90,28,4);}
      c.fillStyle='#9aa9ab';c.fillRect(x+5,105,20,2);}
    c.fillStyle='#242b30';c.fillRect(0,0,256,8);c.fillRect(0,121,256,7);
  });
  const storefront=material(mat(0xa6b1b8,.67,.15,{map:streetTex,emissiveMap:streetTex,emissive:0x6a7c88,emissiveIntensity:.18}));
  const placed=[];
  function building(s,offs,w,d,h,kind){
    const pos=route(s,offs,h/2+.08),yaw=heading(s),rad=Math.hypot(w,d)/2,clear=distance(pos)-rad;
    if(clear<15.6||placed.some(q=>Math.hypot(q.p.x-pos.x,q.p.z-pos.z)<q.rad+rad+2.1))return;
    placed.push({p:pos.clone(),rad});metrics.buildings++;metrics.buildingClearanceMin=Math.min(metrics.buildingClearanceMin,clear);
    const floor=pos.clone();floor.y=.14;
    const F=pick(facades),podH=clamp(h*.16,2.6,7),W=w*(kind===0?1.13:1.03),D=d*1.10;
    box(storefront,floor.clone().setY(podH/2+.12),W,podH,D,yaw);box(stone,floor.clone().setY(podH+.20),W+.16,.28,D+.16,yaw);
    const upper=h-podH;const main=pos.clone().setY(podH+upper/2+.13);box(F,main,w,upper,d,yaw);
    if(kind===1&&h>32)box(F,main.clone().setY(h+3.1),w*.62,6,d*.65,yaw);
    if(kind===2&&h>30)box(trim,main.clone().setY(h+1.3),w*.44,2.5,d*.55,yaw);
    box(roof,main.clone().setY(h+.31),w+.26,.4,d+.26,yaw);
    for(const f of (h>30?[.28,.55,.78]:[.52]))box(trim,main.clone().setY(podH+upper*f),w+.22,.22,d+.22,yaw);
    box(trim,main.clone().setY(podH+.2),w+.23,.26,d+.24,yaw);
    // storefront/entry at roadward face -- local direction from route normal.
    const entry=route(s,offs-(offs>0?1:-1)*(w/2+.06),Math.min(2.1,podH*.54));
    box(trim,entry,.10,Math.min(3.1,podH*.86),d*.42,yaw);
    box(warm,entry.clone().setY(Math.min(3.6,podH-.17)),.14,.17,d*.35,yaw);
    if(h>27&&kind===1)box(signage,main.clone().setY(h+.59),w+.15,.11,d+.15,yaw);if(h>35){box(roof,main.clone().setY(h+1.05),w*.26,1.4,d*.22,yaw);if(rand()<.45)box(signal,main.clone().setY(h+2.9),.25,.24,.25,yaw);}
  }
  for(let s=25;s<L;s+=22+rand()*12){building(s,30+rand()*7,10+rand()*6,12+rand()*10,12+rand()*26,Math.floor(rand()*3));}
  for(let s=38;s<L;s+=27+rand()*18){building(s,56+rand()*10,15+rand()*13,15+rand()*14,32+rand()*60,Math.floor(rand()*3));}
  // Third row on the inner side of the loop: shapes have deliberate skyline variety.
  if(quality!=='low')for(let s=12;s<L;s+=48+rand()*23)building(s,85+rand()*17,18+rand()*15,18+rand()*16,55+rand()*65,Math.floor(rand()*3));
  // Palm fronds use one curved original leaf geometry and instance transforms.
  function frond(){const v=[],uv=[],idx=[],segments=9;for(let j=0;j<=segments;j++){const t=j/segments,z=3.25*t,y=1.0*Math.sin(t*Math.PI*.95)-.5*t*t,width=(.03+.52*Math.sin(Math.PI*t)**.7)*(1-.3*t);v.push(-width,y,z,width,y,z);uv.push(0,t,1,t);if(j){let i=j*2;idx.push(i-2,i-1,i,i,i-1,i+1);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();resources.push(g);return g;}
  const leafG=frond();
  function palm(s,x,h){const p=route(s,x,0),yaw=heading(s),lean=.08+rand()*.08,dir=yaw+(rand()-.5)*1.4;metrics.palms++;
    const dx=Math.cos(dir),dz=Math.sin(dir);for(let k=0;k<3;k++){const q=p.clone().add(new V(dx*h*lean*(k+.5)/3,h*(k+.5)/3+.09,dz*h*lean*(k+.5)/3));inst(cyl,bark,q,[.19*(1-k*.11),h/3+.035,.19*(1-k*.11)],dir,0,-lean);}
    const top=p.clone().add(new V(dx*h*lean,h+.08,dz*h*lean));inst(sphere,leafA,top.clone().setY(top.y+.05),[.48,.29,.48],yaw);
    const n=quality==='low'?5:8;for(let j=0;j<n;j++)inst(leafG,j%3===0?leafB:leafA,top,[.8+rand()*.38,.8+rand()*.22,.8+rand()*.3],yaw+TAU*j/n,rand()*.21-.12,0);
  }
  for(let s=18;s<L;s+=25){palm(s,16.1,3.8+rand()*1.55);if(Math.floor(s/25)%2===0)palm(s,-19.2,4.1+rand()*1.6);}
  // Street furniture and smart lighting with a single shared emissive material.
  for(let s=6;s<L;s+=28){for(const side of [-1,1]){let yaw=heading(s);
      const pole=side*14.3;box(steel,route(s,pole,2.77),.135,5.5,.135,yaw);box(steel,route(s,side*12.9,5.47),2.9,.14,.14,yaw);box(warm,route(s,side*11.9,5.35),.8,.12,.48,yaw);metrics.streetlights++;
      if(Math.floor(s/28)%3===0){box(wood,route(s+4,side*16.0,.48),.72,.15,2.6,yaw);box(wood,route(s+4,side*16.40,.85),.12,.6,2.6,yaw);for(let d of [-.91,.91])box(steel,route(s+4+d,side*16,.23),.16,.44,.12,yaw);metrics.benches++;}
      for(let d of [-3,3]){box(steel,route(s+d,side*13.85,.52),.14,.88,.14,yaw);box(warm,route(s+d,side*13.85,.71),.16,.08,.16,yaw);metrics.bollards++;}
    }}
  // Promenade rail protects the modeled seawall edge (outside the race barriers).
  for(let s=0;s<L;s+=5.5){const yaw=heading(s);box(steel,route(s,-27.7,.65),.12,1.16,.12,yaw);box(steel,route(s+2.75,-27.7,1.09),.09,.1,5.52,yaw);}
  const containers=[0x567c8d,0x9f5f45,0x828a5f,0x7f7e80].map(c=>material(mat(c,.81,.16)));
  const dockMat=material(mat(0x596568,.92,.09));
  const hullMat=material(mat(0x536675,.47,.36)),hullIvory=material(mat(0xc1c8c8,.49,.24)),craneMat=material(mat(0xa97c43,.71,.25));
  // Three separated docks reveal working harbor and a clearer waterfront silhouette.
  for(const f of [.16,.49,.81]){const s=L*f,yaw=heading(s);if(distance(route(s,-39,0))<28)continue;
    metrics.piers++;box(dockMat,route(s,-41,-.19),27,.55,32,yaw);box(stone,route(s,-55,-.24),.8,.6,32,yaw);
    for(let i=0;i<3;i++){const d=-39-5.1*i;for(let j=0;j<3;j++){
        const at=s-10+j*7.6,level=(i===2&&j===1)?1:0;box(pick(containers),route(at,d,1.32+level*1.4),2.45,2.45,6.1,yaw);metrics.containers++;
        // modest ribbed end treatments and narrow corner steel on each container.
        for(const off of [-.98,.98])box(steel,route(at,d+off,1.32+level*1.4),.07,2.45,6.18,yaw);
      }}
    // Dock crane frame and boom silhouette kept well outside the road envelope.
    metrics.cranes++;box(craneMat,route(s+12,-48,4.7),.72,9.4,.72,yaw);box(craneMat,route(s+12,-48,9.0),.7,.8,11.7,yaw);box(steel,route(s+15,-48,6.7),.22,4.65,.22,yaw);box(steel,route(s+15,-48,4.35),.66,.22,.66,yaw);
    const bs=s+19;metrics.boats++;box(hullMat,route(bs,-62,-.74),4.1,1.35,14.3,yaw);box(hullIvory,route(bs,-62,.21),3.72,.62,11.9,yaw);box(hullIvory,route(bs+.8,-62,1.12),2.54,1.55,4.3,yaw);box(trim,route(bs+.78,-62,1.68),2.62,.34,4.42,yaw);box(steel,route(bs+.3,-62,2.53),.11,1.45,.11,yaw);
  }
  for(const b of bucket.values()){const m=new T.InstancedMesh(b.g,b.m,b.list.length),o=new T.Object3D();
    b.list.forEach(([p,sc,yaw,pitch,roll],i)=>{o.position.copy(p);o.scale.set(...sc);o.rotation.set(pitch,yaw,roll);o.updateMatrix();m.setMatrixAt(i,o.matrix);});
    m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();m.receiveShadow=true;m.castShadow=false;
    add(m);metrics.instances+=b.list.length;metrics.batches++;
  }
  metrics.objects=group.children.length;
  metrics.buildingClearanceMin=Number.isFinite(metrics.buildingClearanceMin)?+metrics.buildingClearanceMin.toFixed(2):null;
  let phase=0;
  function update(dt){phase=(phase+clamp(Number(dt)||0,0,.1))%3600;waterTexture.offset.set((phase*.003)%1,(phase*.0011)%1);}
  function dispose(){scene.remove(group);for(const r of resources)r.dispose?.();group.clear();}
  return {group,metrics,update,dispose};
}
return {build};
});
