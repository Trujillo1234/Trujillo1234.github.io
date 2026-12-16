(async()=>{
'use strict';
const $=id=>document.getElementById(id),body=document.body,T=window.THREE;
const duration=1200, eye=1.36,front=$('front'),view=$('view');
let state='load',elapsed=0,clock=0,last=0,volume=55,muted=false,pace='slow',hideTimer,session=null,entering=false,align=false;
let yaw=0,pitch=-.045,pan=null,canXR=false,resumeFromDialog=false;
let renderer, lake, animate;
const audio=new LakeAudio();
const scene=new T.Scene(),rig=new T.Group(),camera=new T.PerspectiveCamera(65,1,.045,430);
rig.position.y=eye;rig.add(camera);scene.add(rig);
function resize(){
 if(session||!renderer)return;
 camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.88?78:camera.aspect>2.1?59:65;
 camera.updateProjectionMatrix();
 const res=Math.min(1.6,devicePixelRatio||1,Math.sqrt(2320000/(innerWidth*innerHeight)));
 renderer.setPixelRatio(res);renderer.setSize(innerWidth,innerHeight,false)
}
function center(){
 yaw=0;pitch=-.045;camera.rotation.set(pitch,0,0,'YXZ');camera.position.set(0,0,0);rig.position.set(0,eye,0);rig.rotation.set(0,0,0)
}
function time(s){
 const left=Math.max(0,Math.ceil(duration-s));
 return String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')
}
function signal(){
 clearTimeout(hideTimer);body.classList.remove('quiet');
 if(state==='play')hideTimer=setTimeout(()=>{if(state==='play'&&!pan&&!document.querySelector('dialog[open]'))body.classList.add('quiet')},3600)
}
function icon(id,s){$(id).querySelector('use').setAttribute('href','#'+s)}
function mode(value){
 state=value;body.dataset.mode=value;signal();
 body.classList.toggle('headset',!!session);
 const stop=value==='paused',word=stop?'Resume':'Pause';
 icon('pauseBtn',stop?'play':'pause');$('pauseBtn').setAttribute('aria-label',word);$('pauseBtn').title=word;$('pauseBtn').querySelector('span').textContent=word;
 $('clock').textContent=(stop||value==='play')?time(elapsed):'';
 $('guide').textContent='';
 if(value==='home'){$('caption').textContent=pace==='free'?'Sit back and listen to the lake.':'Follow the lotus, or breathe at your own pace.'}
}
function level(){
 const v=muted?0:volume;audio.setVolume(v/100);$('volume').value=v;$('level').textContent=v+'%';
 const label=v?'Mute sound':'Turn sound on';$('soundBtn').setAttribute('aria-label',label);$('soundBtn').title=label;icon('soundBtn',v?'sound':'mute')
}
function prefs(){
 try{localStorage.setItem('stillwater-prefs',JSON.stringify({pace,volume,muted}))}catch{}
}
function start(){
 elapsed=0;last=0;clock=0;mode('play');audio.start();level()
}
function pause(){if(state==='play'){mode('paused');audio.pause()}}
function resume(){if(state==='paused'){last=0;mode('play');audio.resume()}}
function toggle(){if(state==='play')pause();else if(state==='paused')resume()}
function end(){audio.stop();elapsed=0;last=0;center();mode('home')}
function finish(){elapsed=duration;mode('done');audio.tick(elapsed);audio.stop()}
function message(text){
 $('reason').textContent=text;
 $('copy').hidden=!/^https?:$/.test(location.protocol);
 $('copy').style.display=$('copy').hidden?'none':'inline-flex';$('copy').textContent='Copy site link';$('vrhelp').showModal()
}
function xrCap(){
 const headset=/Quest|OculusBrowser|VRBrowser|Wolvic/i.test(navigator.userAgent);
 function showSend(send){
   $('enter').hidden=send;
   $('sendQuest').hidden=!send;
 }
 showSend(!headset);
 if(!navigator.xr||!window.isSecureContext)return;
 navigator.xr.isSessionSupported('immersive-vr').then(ok=>{
   canXR=ok;showSend(!headset&&!ok);
   $('enter').classList.toggle('cream',ok);$('begin').classList.toggle('cream',!ok);
   $('enter').style.order=ok?'-1':'1';
   $('begin').querySelector('span').textContent=ok?'Play in 2D':'Begin session'
 }).catch(()=>{})
}
function leaveVR(){
 session=null;body.classList.remove('headset');align=false;entering=false;vrLabel.visible=false;
 if(state==='play')pause();center();resize();signal()
}
async function enterVR(){
 if(entering||session)return;
 if(!navigator.xr||!isSecureContext||(!canXR&&!/Quest|OculusBrowser/i.test(navigator.userAgent)))return message('Immersive mode is unavailable in this browser.');
 entering=true;
 try{
   const request=navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});
   audio.start();level();
   const xr=await request;
   session=xr;center();align=true;
   let held=null;
   xr.addEventListener('selectstart',()=>held=performance.now());
   xr.addEventListener('selectend',()=>{
     if(held===null)return;
     const dt=performance.now()-held;held=null;
     if(xr.visibilityState==='hidden'||xr.visibilityState==='visible-blurred')return;
     if(dt>1850||state==='done')xr.end().catch(()=>{});else toggle()
   });
   xr.addEventListener('visibilitychange',()=>{if(xr.visibilityState!=='visible'){held=null;pause()}});
   await renderer.xr.setSession(xr);
   xr.addEventListener('end',leaveVR,{once:true});
   entering=false;start();
 }catch(e){
   if(session)await session.end().catch(()=>{});
   session=null;entering=false;audio.stop();center();resize();
   message(e.name==='NotAllowedError'?'VR permission was declined. You can try again.':'This window could not start an immersive session.')
 }
}
const ink=document.createElement('canvas');ink.width=1024;ink.height=256;
const ctx=ink.getContext('2d'),texture=new T.CanvasTexture(ink);texture.colorSpace=T.SRGBColorSpace;
const vrLabel=new T.Mesh(new T.PlaneGeometry(2.32,.58),new T.MeshBasicMaterial({map:texture,depthWrite:false,transparent:true}));
vrLabel.position.set(0,1.29,-3.98);vrLabel.renderOrder=12;vrLabel.visible=false;scene.add(vrLabel);let prev='';
function label(line,hint,opacity){
 if(!session){vrLabel.visible=false;return}
 vrLabel.visible=!!line&&opacity>.004;
 if(!vrLabel.visible)return;
 vrLabel.material.opacity=opacity;
 if(prev===line+hint)return;
 prev=line+hint;ctx.clearRect(0,0,1024,256);
 ctx.save();ctx.translate(512,128);ctx.scale(hint?3.9:2.4,1);
 const halo=ctx.createRadialGradient(0,0,2,0,0,128);halo.addColorStop(0,'rgba(11,22,37,.62)');halo.addColorStop(.61,'rgba(11,22,37,.38)');halo.addColorStop(1,'rgba(11,22,37,0)');
 ctx.fillStyle=halo;ctx.fillRect(-130,-130,260,260);ctx.restore();
 ctx.fillStyle='#fff8e9';ctx.textAlign='center';ctx.shadowColor='#0a172b';ctx.shadowBlur=7;ctx.shadowOffsetY=2;
 ctx.font='italic 75px Georgia, serif';ctx.fillText(line,512,hint?114:149,1000);
 if(hint){ctx.font='500 39px sans-serif';ctx.fillText(hint,512,187,993)}
 texture.needsUpdate=true
}
function draw(now,xrFrame){
 if(!renderer||!lake)return;
 if(session&&align&&xrFrame){
   const pose=xrFrame.getViewerPose(renderer.xr.getReferenceSpace());
   if(pose){
    const o=pose.transform.orientation,p=pose.transform.position;
    const e=new T.Euler().setFromQuaternion(new T.Quaternion(o.x,o.y,o.z,o.w),'YXZ');
    rig.rotation.y=-e.y;
    const offset=new T.Vector3(p.x,p.y,p.z).applyQuaternion(rig.quaternion);
    rig.position.set(-offset.x,eye-offset.y,-offset.z);rig.updateMatrixWorld(true);align=false
   }
 }
 const delta=last?Math.max(0,(now-last)*.001):0; last=now;
 if(state!=='paused')clock+=Math.min(delta,.12);
 if(state==='play'){
    elapsed+=delta;
    if(elapsed>=duration)finish();
    else{audio.tick(elapsed);const str=time(elapsed);if($('clock').textContent!==str)$('clock').textContent=str;
      $('progress').style.width=(elapsed/12)+'%'}
 }
 const period=pace==='even'?8:10;
 let cycle=(state==='home'?clock:elapsed)%period;
 const inhale=cycle<4,progress=inhale?cycle/4:(cycle-4)/(period-4);
 let b=(1-Math.cos(Math.PI*progress))*.5;b=inhale?b:1-b;
 let line=inhale?'Breathe in':'Breathe out',hint='',opacity=Math.min(1,progress*7,(1-progress)*7);
 if(pace==='free'||state==='done'){line='';b=state==='done'?0:.42}
 if(elapsed>=duration-period&&state==='play'&&pace!=='free'){line='Rest here';opacity=Math.min(1,(elapsed-duration+period)/2,(1200-elapsed)/2);b=0}
 if(state==='paused'){line='Paused';hint=time(elapsed)+' left  ·  Tap to resume  ·  Hold to exit';opacity=1}
 else if(state==='done'){line='Welcome back';hint='20 minutes complete  ·  Tap to leave VR';opacity=1}
 else if(session&&elapsed<10)hint='Tap the trigger to pause';
 if(!session&&state==='play'){
    if($('guide').textContent!==line)$('guide').textContent=line;
    $('guide').style.opacity=opacity
 }
 label(line,hint,opacity);lake.update(elapsed,clock,b);animate(clock,b,pace!=='free');
 renderer.render(scene,camera)
}
try{
 const settings=JSON.parse(localStorage.getItem('stillwater-prefs')||'{}');
 if(['free','even','slow'].includes(settings.pace))pace=settings.pace;
 if(Number.isFinite(settings.volume))volume=Math.max(0,Math.min(100,settings.volume));muted=!!settings.muted;
}catch{}
$('pace').value=pace;level();xrCap();
$('settings').onclick=()=>{resumeFromDialog=state==='play';pause();$('prefs').showModal()};
$('prefs').onclose=()=>{if(resumeFromDialog&&!document.hidden)resume();if(state==='home')mode('home');resumeFromDialog=false};
$('pace').onchange=()=>{pace=$('pace').value;prefs()};
$('volume').oninput=()=>{volume=Number($('volume').value);muted=false;level();prefs()};
$('soundBtn').onclick=()=>{if(volume===0){volume=55;muted=false}else muted=!muted;level();prefs()};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Copied'}catch{$('reason').textContent=location.href;$('reason').style.userSelect='text';$('reason').style.overflowWrap='anywhere'}};
document.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog').close());
$('begin').onclick=start;$('enter').onclick=enterVR;
$('home').onclick=end;$('end').onclick=end;$('pauseBtn').onclick=toggle;$('reset').onclick=center;
view.onpointerdown=e=>{if(session)return;pan=[e.clientX,e.clientY];view.setPointerCapture(e.pointerId);signal()};
view.onpointermove=e=>{
 if(!pan)return;
 yaw+=(e.clientX-pan[0])*.004;pitch=Math.min(1.44,Math.max(-1.44,pitch+(e.clientY-pan[1])*.004));
 pan=[e.clientX,e.clientY];camera.rotation.set(pitch,yaw,0,'YXZ')
};
view.onpointerup=view.onpointercancel=()=>{pan=null;signal()};
window.addEventListener('pointermove',signal);window.addEventListener('pointerdown',signal);
window.addEventListener('keydown',e=>{
 signal();if(session||document.querySelector('dialog[open]')||e.repeat)return;
 if(e.code==='Space'&&['play','paused'].includes(state)){e.preventDefault();toggle()}
 if(e.code==='Escape'&&state==='play')pause();
 if(e.code==='KeyC')center()
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!session)pause();last=0});
window.addEventListener('resize',resize);
view.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();$('guide').textContent='Graphics paused. Reload to return to the lake.'});
view.addEventListener('webglcontextrestored',()=>location.reload());
try{
 const assets=window.LAKE_MODELS||await (await fetch('./models.json')).json();
 renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');renderer.xr.setFramebufferScaleFactor(.87);renderer.xr.setFoveation(.65);
 resize();center();lake=makeLake(renderer,scene,assets);animate=addLife(scene,lake);
 mode('home');renderer.setAnimationLoop(draw);
}catch(e){
 console.error(e);$('waiting').innerHTML='<p>The lake needs WebGL 2 and the full set of scenery files.</p><button class="cream">Reload lake</button>';
 $('waiting').querySelector('button').onclick=()=>location.reload()
}
})();
