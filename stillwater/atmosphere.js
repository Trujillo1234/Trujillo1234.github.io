(() => {
'use strict';
const T=THREE;
function noiseMap(){
 const n=256, bytes=new Uint8Array(n*n*4);
 let s=43113;const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
 const cells=Array.from({length:65536},rand),l=(a,b,t)=>a+(b-a)*t;
 const noise=(x,y,g)=>{
   const i=Math.floor(x),j=Math.floor(y),f=x-i,h=y-j;
   const v=(u,w)=>cells[(u%g)+256*(w%g)];
   return l(l(v(i,j),v(i+1,j),f*f*(3-2*f)),l(v(i,j+1),v(i+1,j+1),f*f*(3-2*f)),h*h*(3-2*h))
 };
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=4*(y*n+x);
   let a=0,b=0;for(let f=4;f<=128;f*=2){
    const z=noise(x*f/n,y*f/n,f);a+=z*2/f;b+=z*Math.sqrt(4/f)*.34
   }
   bytes[i]=a*255;bytes[i+1]=Math.min(255,b*255);bytes[i+2]=rand()>.993?rand()*255:0;bytes[i+3]=rand()*255
 }
 const tex=new T.DataTexture(bytes,n,n,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex
}
window.makeLake=function(renderer,scene,models){
 const shore=buildShore(models),peaks=makePeaks();
 const uniforms={
  t:{value:0}, dark:{value:0},rise:{value:0},sun:{value:new T.Vector3(.07,.182,-1).normalize()},moon:{value:new T.Vector3(-.28,.36,-1).normalize()},
  noise:{value:noiseMap()}, reflection:{value:null}, breath:{value:0}
 };
 const common=`
 uniform float t, dark,rise,breath;
 uniform vec3 sun,moon;
 uniform sampler2D noise;
 vec3 tint(vec3 c,float light){
    vec3 n=c*vec3(.27,.39,.65)+vec3(.009,.024,.07);
    return mix(mix(c,c*vec3(1.03,1.04,1.08),rise),n,dark)+light*vec3(.91,.48,.12)*(.24+dark*.78);
 }`;
 const skyFn=`
 vec3 vault(vec3 d){
    float h=max(0.,d.y), up=pow(h,.68);
    float sd=max(dot(d,sun),0.),md=max(dot(d,moon),0.);
    vec3 low=mix(vec3(1.,.59,.39),vec3(1.,.756,.525),rise);
    vec3 mid=mix(vec3(.787,.406,.5),vec3(.874,.612,.655),rise);
    vec3 high=mix(vec3(.13,.207,.408),vec3(.129,.385,.56),rise);
    vec3 day=mix(low,mid,smoothstep(.015,.42,h));
    day=mix(day,high,smoothstep(.18,.89,h));
    day+=vec3(.173,.32,.19)*pow(sd,10.)+vec3(.19,.195,.153)*pow(sd,90.);
    day+=vec3(.45,.56,.45)*smoothstep(.99882,.99901,sd);
    vec3 night=mix(vec3(.32,.251,.43),vec3(.047,.087,.202),smoothstep(-.01,.6,up));
    night=mix(night,vec3(.012,.026,.094),smoothstep(.32,1.,up));
    night+=vec3(.18,.25,.33)*pow(md,27.)+vec3(.24,.28,.34)*pow(md,540.);
    night+=vec3(.65,.72,.69)*smoothstep(.99932,.99943,md);
    vec2 st=d.xz/(h+.85);
    vec2 ss=texture2D(noise,st*1.82).ba;
    night+=vec3(.85,.94,1.)*ss.x*(.78+.2*sin(6.3*ss.y+t*.72))*smoothstep(.01,.38,h);
    vec3 col=mix(day,night,dark);
    vec2 p=d.xz/(h+.135);
    vec2 w=vec2(.0007*t,.00035*t);
    float a=texture2D(noise,p*vec2(.19,.39)+w).g;
    float b=texture2D(noise,p*vec2(.33,.79)+w*1.37+a*.15).r;
    float cloud=smoothstep(.445,.73,.56*a+.44*b)*smoothstep(.02,.18,h)*(1.-smoothstep(.45,.81,h));
    vec3 vap=mix(mix(vec3(1.,.674,.538),vec3(.97,.539,.515),smoothstep(.23,.585,h)),vec3(.27,.335,.50),dark);
    col=mix(col,vap,cloud*(.74-.47*dark)*(1.-.89*smoothstep(.93,1.,sd)));
    return col;
 }`;
 function mat(v,f,extra={}){return new T.ShaderMaterial({uniforms,vertexShader:common+v,fragmentShader:common+f,...extra})}
 const vdir=`varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const sky=new T.Mesh(new T.SphereGeometry(360,36,20),mat(vdir,skyFn+`
 varying vec3 v;
 void main(){gl_FragColor=vec4(vault(normalize(v-cameraPosition)),1.);}`,{side:T.BackSide,depthWrite:false}));
 sky.renderOrder=4;scene.add(sky);
 const terrain=new T.Scene();
 const land=mat(`
 attribute vec3 color;attribute float glow;
 varying vec3 lit; varying float fire;
 void main(){
    float r=length(position.xz);
    vec3 n=normal.y<-.02?-normal:normal;
    float hill=smoothstep(50.,125.,r);
    float direct=max(0.,dot(n,normalize(vec3(-.85,.48,.14))));
    float dusk=max(dot(n,normalize(vec3(.79,.55,-.32))),0.);
    vec3 base=color*(vec3(.54,.54,.7)+max(n.y,0.)*vec3(.22,.21,.19));
    base+=color*vec3(.57,.367,.15)*direct;
    base+=color*vec3(.26,.12,.08)*dusk;
    base+=vec3(.19,.097,.04)*max(0.,position.y)*.12*exp(-r*.29);
    float dist=1.-exp(-r*.0066);
    float valley=clamp(1.-position.y*.058,0.,1.);
    vec3 fog=mix(vec3(.54,.337,.435),vec3(1.,.564,.374),smoothstep(.53,.98,-position.z/(r+.1)));
    fog=mix(fog,vec3(.644,.382,.54),hill*.38);
    base=mix(base,fog,dist*(.63+.39*valley));
    base=mix(base,vec3(1.,.70,.298),glow);
    base*=mix(.55,1.,smoothstep(.0,.20,position.y)+0.);
    lit=base; fire=glow;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,`varying vec3 lit;varying float fire;
 void main(){gl_FragColor=vec4(tint(lit,fire),1.);}`,{side:T.DoubleSide});
 peaks.setAttribute('glow',new T.BufferAttribute(new Float32Array(peaks.attributes.position.count),1));
 const mountains=new T.Mesh(peaks,land),coast=new T.Mesh(shore.geo,land);terrain.add(mountains,coast);
 const target=new T.WebGLCubeRenderTarget(512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const mirror=new T.CubeCamera(.1,440,target);
 mirror.position.set(0,-1.36,0);
 // Exclude submerged triangles from the reflection probe.
 const mask=land.clone();mask.uniforms=uniforms;mask.vertexShader='varying float level;'+mask.vertexShader.replace('lit=base;', 'lit=base;level=position.y;');
 mask.fragmentShader='varying float level;'+mask.fragmentShader.replace('gl_FragColor=vec4(tint(lit,fire),1.);','if(level<0.)discard;gl_FragColor=vec4(lit,1.0);');
 const old=renderer.getClearAlpha();renderer.setClearAlpha(0);
 terrain.overrideMaterial=mask;mirror.update(renderer,terrain);renderer.setClearAlpha(old);mask.dispose();terrain.overrideMaterial=null;
 uniforms.reflection.value=target.texture;
 // Cull scenery behind the viewer before stereo rendering.
 const tiles=Array.from({length:16},()=>[]);
 for(let item of [coast,mountains]){
   const at=item.geometry.attributes,src=at.position.array;
   for(let i=0;i<src.length;i+=9){
      const a=(Math.atan2(src[i],-src[i+2])+Math.PI)*4/Math.PI;
      const slot=tiles[(Math.floor(a)%8)+(item===mountains?8:0)];
      slot.push(i/3,i/3+1,i/3+2)
   }
 }
 tiles.forEach((indices,i)=>{
    if(!indices.length)return;
    const source=(i<8?coast:mountains).geometry, geo=new T.BufferGeometry();
    for(let key in source.attributes){
      let attr=source.attributes[key], data=new Float32Array(indices.length*attr.itemSize),n=0;
      for(let index of indices)for(let k=0;k<attr.itemSize;k++)data[n++]=attr.array[index*attr.itemSize+k];
      geo.setAttribute(key,new T.BufferAttribute(data,attr.itemSize))
    }
    geo.computeBoundingSphere();scene.add(new T.Mesh(geo,land))
 });
 terrain.clear();coast.geometry.dispose();mountains.geometry.dispose();shore.geo=null;
 const surface=new T.PlaneGeometry(245,245);surface.rotateX(-Math.PI*.5);
 const water=new T.Mesh(surface,mat(vdir,skyFn+`
 uniform samplerCube reflection; varying vec3 v;
 void main(){
   vec3 d=normalize(v-cameraPosition);
   float z=length(v.xz),u=max(.03,-d.y);
   vec2 p=v.xz*vec2(.073,.36);
   vec2 w=texture2D(noise,p*.54+vec2(-t*.016,t*.023)).rg-.5;
   vec2 wave=texture2D(noise,p*1.45+vec2(.019,.042)*t+.25*w).gr-.5;
   vec2 ch=w+.56*wave;
   vec3 dir=normalize(vec3(d.x+ch.x*.032,-d.y+ch.y*(.074+.14*u),d.z+ch.x*.024));
   vec4 reflected=textureCube(reflection,dir);
   vec3 col=mix(vault(dir),tint(reflected.rgb,smoothstep(.73,.93,reflected.r)*smoothstep(.25,.52,reflected.g)),smoothstep(.035,.5,reflected.a));
   float gloss=.935-.58*sqrt(u);
   col=mix(mix(vec3(.038,.204,.236),vec3(.018,.049,.112),dark),col,gloss);
   col*=vec3(.965,.913,.99);
   col+=vec3(.124,.162,.176)*smoothstep(.18,.44,ch.y)*(.95-.65*dark);
   float track=pow(max(0.,dot(dir,sun)),128.)*(1.-dark);
   col+=vec3(.92,.62,.237)*track*(.16+.55*smoothstep(-.02,.18,wave.y));
   float glow=exp(-2.4*abs(v.x+ch.x*.68)-.52*abs(v.z+3.72));
   col+=vec3(1.,.574,.238)*glow*(.21+breath*.34)*(.47+ch.x);
   gl_FragColor=vec4(col,1.);
 }`,{side:T.DoubleSide}));
 water.renderOrder=2;scene.add(water);
 return {shore,uniforms,update(seconds,clock,breath){
   const sm=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
   const d=sm((seconds-30)/330),a=sm((seconds-885)/315);
   uniforms.dark.value=d*(1-a);
   uniforms.rise.value=a;uniforms.t.value=clock;uniforms.breath.value=breath;
   uniforms.sun.value.set(.07+.09*d-.34*a,.19-.34*d+.44*a,-1).normalize();
   uniforms.moon.value.set(-.45+seconds*.00086,.22+.16*Math.sin(seconds*Math.PI/1200),-1).normalize()
 }}
}
})();
