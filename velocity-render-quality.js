/* Original PROJECT VELOCITY rendering quality controller. No external runtime dependencies. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports) module.exports=api;
 else root.VelocityRenderQuality=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const PRESETS=Object.freeze({
   performance:Object.freeze({maxWidth:960,maxHeight:540,maxDpr:1,scale:1,minScale:1,maxScale:1}),
   balanced:Object.freeze({maxWidth:1280,maxHeight:720,maxDpr:1,scale:1,minScale:1,maxScale:1}),
   high:Object.freeze({maxWidth:1920,maxHeight:1080,maxDpr:1.5,scale:1,minScale:1,maxScale:1}),
   auto:Object.freeze({maxWidth:1600,maxHeight:900,maxDpr:1.25,scale:.85,minScale:.55,maxScale:1})
 });
 const round=(x,n=3)=>+x.toFixed(n);
 function clamp(x,a,b){return Math.min(b,Math.max(a,x))}
 function fitRatio(width,height,dpr,preset,scale){
    width=Math.max(1,width||1);height=Math.max(1,height||1);dpr=Number.isFinite(dpr)&&dpr>0?dpr:1;
    return Math.min(dpr,preset.maxDpr,preset.maxWidth/width,preset.maxHeight/height)*scale;
 }
 function create(renderer,camera,opts={}){
    if(!renderer||typeof renderer.setSize!=='function'||typeof renderer.setPixelRatio!=='function')throw new TypeError('WebGLRenderer is required');
    const host=opts.host||(typeof window!=='undefined'?window:null), doc=host?.document;
    let preset='auto',scale=PRESETS.auto.scale,w=0,h=0,dpr=1,ratio=0,lastAt=null,windowStart=null,intervals=[],cpuIntervals=[];
    let slow=0,fast=0,lastChange=-Infinity,lost=false,destroyed=false,panel=null,visible=false,panelAt=-Infinity;
    let snapshot={fps:null,meanFrameMs:null,p95FrameMs:null,cpuRenderMs:null,frames:0};
    const optsPreset=opts.preset||(()=>{try{return new URLSearchParams(host?.location?.search||'').get('graphics')}catch(e){return null}})();
    if(Object.hasOwn(PRESETS,optsPreset))preset=optsPreset;
    scale=PRESETS[preset].scale;
    function readCounters(){
      const m=renderer.info?.memory||{},r=renderer.info?.render||{};
      return {drawCalls:r.calls??null,triangles:r.triangles??null,lines:r.lines??null,points:r.points??null,geometries:m.geometries??null,textures:m.textures??null,shaderPrograms:Array.isArray(renderer.info?.programs)?renderer.info.programs.length:null};
    }
    function metrics(){return Object.assign({},snapshot,readCounters(),{preset,scale:round(scale),pixelRatio:round(ratio),contextLost:lost,bufferWidth:renderer.domElement?.width??Math.floor(w*ratio),bufferHeight:renderer.domElement?.height??Math.floor(h*ratio),cssWidth:w,cssHeight:h});}
    function updatePanel(){
      if(!panel||!visible)return;
      const m=metrics(),fmt=(v,s='')=>v===null?'—':String(v)+s;
      panel.textContent='RENDER // '+m.preset.toUpperCase()+'\n'+fmt(m.fps,' FPS')+'  '+fmt(m.meanFrameMs,' ms avg')+'  '+fmt(m.p95FrameMs,' ms p95')+'\n'+m.bufferWidth+' × '+m.bufferHeight+' px  scale '+m.scale.toFixed(2)+'\n'+fmt(m.drawCalls)+' calls  '+fmt(m.triangles)+' tris\n'+fmt(m.geometries)+' geometries  '+fmt(m.textures)+' textures\n'+(lost?'WEBGL CONTEXT LOST':'F3 diagnostics • [ / ] quality');
    }
    function applyResize(width,height,density){
      if(destroyed||lost)return;
      const nw=Math.max(1,Math.round(width||host?.innerWidth||w||1)),nh=Math.max(1,Math.round(height||host?.innerHeight||h||1)),nd=Number.isFinite(density)&&density>0?density:host?.devicePixelRatio||dpr||1;
      const nr=fitRatio(nw,nh,nd,PRESETS[preset],scale);
      if(nw===w&&nh===h&&Math.abs(nr-ratio)<.001){dpr=nd;return;}
      w=nw;h=nh;dpr=nd;ratio=nr;
      if(camera){camera.aspect=w/h;camera.updateProjectionMatrix?.();}
      renderer.setPixelRatio(ratio);renderer.setSize(w,h);
      updatePanel();
    }
    function resetSampling(){lastAt=null;windowStart=null;intervals=[];cpuIntervals=[];slow=0;fast=0;snapshot={fps:null,meanFrameMs:null,p95FrameMs:null,cpuRenderMs:null,frames:0};}
    function setPreset(name){
      if(!Object.hasOwn(PRESETS,name))throw new RangeError('Unknown graphics preset: '+name);
      if(name===preset)return;
      preset=name;scale=PRESETS[preset].scale;resetSampling();lastChange=-Infinity;
      applyResize(w,h,dpr);
    }
    function showStats(value=true){
      visible=Boolean(value); if(!doc)return;
      if(!panel){
        panel=doc.createElement('div');
        panel.setAttribute('aria-hidden','true');
        panel.style.cssText='position:fixed;z-index:2147483600;left:12px;top:145px;max-width:min(380px,90vw);white-space:pre;pointer-events:none;background:#07111bd9;border:1px solid #58cfe280;border-radius:9px;padding:10px 13px;font:600 11px/1.6 system-ui,monospace;color:#d9f8ff;box-shadow:0 8px 30px #0005';
        doc.body.append(panel);
      }
      panel.hidden=!visible;
      updatePanel();
    }
    function sample(now,active=true,cpuMs=null){
      if(destroyed||lost||!active||doc?.hidden||!Number.isFinite(now)){
        if(lastAt!==null){resetSampling();updatePanel();} if(visible&&Number.isFinite(now)&&now-panelAt>=1100){panelAt=now;updatePanel();}
        return;
      }
      if(lastAt===null){lastAt=windowStart=now;return;}
      const dt=now-lastAt;
      lastAt=now;
      // Ignore suspension/long background returns, but keep genuine low frame rates up to 2s.
      if(dt<=0||dt>2000){resetSampling();lastAt=windowStart=now;return;}
      intervals.push(dt);
      if(Number.isFinite(cpuMs)&&cpuMs>=0)cpuIntervals.push(cpuMs);
      if(now-windowStart<1100||intervals.length<4)return;
      const sorted=intervals.slice().sort((a,b)=>a-b),total=intervals.reduce((a,b)=>a+b,0),mean=total/intervals.length,
       p95=sorted[Math.max(0,Math.ceil(.95*sorted.length)-1)],cpuMean=cpuIntervals.length?cpuIntervals.reduce((a,b)=>a+b,0)/cpuIntervals.length:null;
      snapshot={fps:round(1000/mean,1),meanFrameMs:round(mean,1),p95FrameMs:round(p95,1),cpuRenderMs:cpuMean===null?null:round(cpuMean,1),frames:intervals.length};
      intervals=[];cpuIntervals=[];windowStart=now;
      if(preset==='auto'){
        if(mean>24||p95>38){slow++;fast=0;}
        else if(mean<18.4&&p95<23){fast++;slow=0;}
        else {slow=0;fast=0;}
        if(now-lastChange>=3500){
          const cfg=PRESETS.auto;
          let next=scale;
          if(slow>=2){next=Math.max(cfg.minScale,round(scale-.10,2));slow=fast=0;}
          else if(fast>=4){next=Math.min(cfg.maxScale,round(scale+.05,2));slow=fast=0;}
          if(next!==scale){scale=next;lastChange=now;applyResize(w,h,dpr);}
        }
      }
      updatePanel();
      opts.onMetrics?.(metrics());
    }
    const canvas=renderer.domElement,handleLost=e=>{lost=true;e?.preventDefault?.();resetSampling();updatePanel();},handleRestored=()=>{lost=false;resetSampling();ratio=0;applyResize(w,h,dpr);};
    const onVisibility=()=>{resetSampling();updatePanel();};
    const onKey=e=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName||'')||e.target?.isContentEditable)return;
      if(e.code==='F3'){e.preventDefault();showStats(!visible);}
      if(e.code==='BracketLeft'||e.code==='BracketRight'){
        const names=['performance','balanced','high','auto'];let index=names.indexOf(preset);
        setPreset(names[(index+(e.code==='BracketLeft'?-1:1)+names.length)%names.length]);
      }
    };
    canvas?.addEventListener?.('webglcontextlost',handleLost);
    canvas?.addEventListener?.('webglcontextrestored',handleRestored);
    doc?.addEventListener?.('visibilitychange',onVisibility);
    if(opts.keys!==false)host?.addEventListener?.('keydown',onKey);
    if(opts.stats||(()=>{try{return new URLSearchParams(host?.location?.search||'').get('renderStats')==='1'}catch(e){return false}})())showStats(true);
    applyResize(opts.width,opts.height,opts.dpr);
    return {resize:applyResize,sample,setPreset,getStats:metrics,showStats,destroy(){
      if(destroyed)return;destroyed=true;
      canvas?.removeEventListener?.('webglcontextlost',handleLost);
      canvas?.removeEventListener?.('webglcontextrestored',handleRestored);
      doc?.removeEventListener?.('visibilitychange',onVisibility);
      host?.removeEventListener?.('keydown',onKey);panel?.remove();panel=null;
    }};
 }
 return {create,PRESETS,fitRatio};
});


