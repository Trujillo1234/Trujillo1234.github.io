(function(){
'use strict';
const T=THREE, pi=Math.PI,tau=pi*2;
function flower(){
 const pos=[],clr=[],indices=[],target=[];
 for(let layer=0;layer<3;layer++){
  let n=[11,9,7][layer];
  for(let j=0;j<n;j++){
   const a=tau*(j/n+.06*layer),rad=.24-layer*.047,off=pos.length/3;
   for(let k=0;k<=9;k++)for(let h=0;h<=6;h++){
     const u=k/9,q=h/3-1,s=rad*Math.pow(Math.sin(u*pi),.73)*q*.39;
     const value=(angle,list)=>{
      let v=rad*u, r=.031+v*Math.cos(angle)+.023*Math.sin(u*pi);
      let y=layer*.023+v*Math.sin(angle)+.064*u*u*u+.046*q*q*Math.sin(pi*u);
      list.push(r*Math.cos(a)+s*Math.sin(a),y,r*Math.sin(a)-s*Math.cos(a))
     };
     value(.37+layer*.26,pos);value(-.19+layer*.27,target);
     let l=Math.pow(Math.abs(q),2)*.16;
     clr.push(.98,.22+.42*u+.075*layer+l,.26+.21*u+.13*layer+l);
     if(h&&k){let i=off+k*7+h;indices.push(i-8,i-1,i,i-8,i,i-7)}
   }
  }
 }
 const g=new T.BufferGeometry();g.setIndex(indices);
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(clr,3));g.setAttribute('open',new T.Float32BufferAttribute(target,3));
 return g
}
function auraTexture(){
 const d=document.createElement('canvas');d.width=d.height=128;let c=d.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
 [1,.72,.43,.22,.13,.073,.04,.018,.008,0].forEach((v,i)=>g.addColorStop(i/9,'rgba(255,255,255,'+v+')'));c.fillStyle=g;c.fillRect(0,0,128,128);return new T.CanvasTexture(d)
}
window.addLife=function(scene,lake){
 const {lamps,lilies}=lake.shore,texture=auraTexture(),uniforms=lake.uniforms;
 const aura=(x,y,z,size,hex,opacity)=>{
  const m=new T.SpriteMaterial({map:texture,color:hex,opacity,depthWrite:false,transparent:true,blending:T.AdditiveBlending});
  let s=new T.Sprite(m);s.position.set(x,y,z);s.scale.setScalar(size);s.renderOrder=7;scene.add(s);return s
 };
 const lights=lamps.map(([x,y,z,s])=>aura(x,y,z,s*1.94,0xff8535,.7));
 const flowerMat=new T.ShaderMaterial({uniforms:{breath:uniforms.breath},side:T.DoubleSide,
   vertexShader:`attribute vec3 open;attribute vec3 color;uniform float breath;varying vec3 tint;
   void main(){tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(position,open,breath),1.0);}`,
   fragmentShader:`varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}`});
 const petals=new T.Mesh(flower(),flowerMat);
 const small=new T.InstancedMesh(petals.geometry,flowerMat,lilies.length),dummy=new T.Object3D();
 lilies.forEach(([x,y,z,s],i)=>{dummy.position.set(x,y,z);dummy.scale.setScalar(s*1.8);dummy.rotation.y=i;dummy.updateMatrix();small.setMatrixAt(i,dummy.matrix)});
 small.material=flowerMat.clone();small.material.uniforms={breath:{value:.82}};
 small.material.vertexShader=small.material.vertexShader.replace('modelViewMatrix*','modelViewMatrix*instanceMatrix*');scene.add(small);
 let corona=aura(0,0,-3.75,1.44,0xff8b52,.72);
 const pearl=new T.Mesh(new T.SphereGeometry(.071,18,12),new T.MeshBasicMaterial({color:0xffedbb}));
 pearl.position.y=.162;
 const guide=new T.Group();guide.position.set(0,.10,-3.75);guide.add(petals,pearl);scene.add(guide);
 const rings=[0,1].map(()=>{
   const ring=new T.Mesh(new T.RingGeometry(.985,1,96),new T.MeshBasicMaterial({color:0xffd393,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));
   ring.rotation.x=-pi*.5;ring.renderOrder=6;ring.position.set(0,.017,-3.75);scene.add(ring);return ring
 });
 const geo=new T.BufferGeometry(),data=[],aux=[];
 let seed=91;const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
 for(let i=0;i<190;i++){
   let a=rand()*tau,r=2.65+rand()*11;
   data.push(r*Math.sin(a),.26+rand()*rand()*3.3,-r*Math.cos(a));aux.push(rand()*tau,rand(),rand())
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3));geo.setAttribute('mood',new T.Float32BufferAttribute(aux,3));
 const floating=new T.Points(geo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`uniform float dark,t;attribute vec3 mood;varying float v;
   void main(){
    float a=mood.x+t*(.11+.22*mood.z);
    vec3 b=position+vec3(.48*sin(a),.19*cos(a*1.4),.37*cos(a*.75));
    vec4 p=modelViewMatrix*vec4(b,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp((37.+mood.y*54.)/max(.6,-p.z),2.,26.);
    v=(.28+.65*dark)*smoothstep(-.6,.9,sin(mood.z*83.+.68*t));}`,
   fragmentShader:`varying float v;
   void main(){float r=length(gl_PointCoord-.5);float a=exp(-14.*r)+.8*(1.-smoothstep(.016,.092,r));gl_FragColor=vec4(1.,.79,.39,a*v);}`}));
 floating.renderOrder=6;scene.add(floating);
 return function animate(t,b,visible){
   const s=.72+.66*b;
   guide.visible=corona.visible=visible;
   guide.position.y=.095+.087*b+.009*Math.sin(t*.95);
   guide.scale.setScalar(s);guide.rotation.y=.11*Math.sin(.15*t);guide.rotation.z=.018*Math.sin(t*.9);
   pearl.position.y=.155+.103*b;
   corona.position.y=guide.position.y+s*pearl.position.y;
   corona.scale.setScalar(.86+1.04*b);corona.material.opacity=.58+.29*b;
   rings.forEach((m,i)=>{let x=(t*.165+.5*i)%1;m.visible=visible;m.scale.setScalar(.21+1.36*x);m.material.opacity=.198*Math.sin(x*pi)*(1-x*.64)});
   lights.forEach((l,i)=>l.material.opacity=.55+.24*uniforms.dark.value+.024*Math.sin(i+1.4*t))
 }
};
})();
