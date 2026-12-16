// The shore and tiny details share one static terrain draw.
(function(){
'use strict';
const T=THREE, tau=Math.PI*2;
window.buildShore=function(models){
 let seed=32708; const rnd=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
 const P=[],C=[],E=[],lamps=[],lilies=[];
 const colors=new Map;
 function rgb(hex){if(!colors.has(hex)){let k=parseInt(hex,16); colors.set(hex,[(k>>16)/255,(k>>8&255)/255,(k&255)/255])}return colors.get(hex)}
 function vertex(a,c,b=1,e=0){P.push(...a); C.push(c[0]*b,c[1]*b,c[2]*b);E.push(e)}
 function face(a,b,c,h,l=1,k=0){let col=rgb(h);vertex(a,col,l,k);vertex(b,col,l,k);vertex(c,col,l,k)}
 function strip(a,b,h,vary=.09){for(let i=0;i<a.length;i++){let j=(i+1)%a.length,f=1+(rnd()-.5)*vary;face(a[i],b[i],a[j],h,f);face(a[j],b[i],b[j],h,f)}}
 function ring(x,y,z,w,d,n,noise=0,angle=0){
  return Array.from({length:n},(_,j)=>{let a=j*tau/n+angle,k=1+noise*(rnd()-.5);return [x+w*k*Math.cos(a),y,z+d*k*Math.sin(a)]})
 }
 function model(id,x,y,z,s,angle){
   let m=models[id==="pavilion"||Math.hypot(x,z)>10||id==="pine"&&z>0?id+"Low":id];if(!m)return;
   let co=Math.cos(angle),si=Math.sin(angle),p=m.p;
   for(let i=0;i<p.length;i+=3){
    P.push(x+s*(co*p[i]+si*p[i+2]),y+s*p[i+1],z+s*(-si*p[i]+co*p[i+2]));
    C.push(m.c[i]/255,m.c[i+1]/255,m.c[i+2]/255);E.push(m.e[i/3]||0)
   }
   if(id==='lantern')lamps.push([x,y+s*.96,z,s]);
   if(id==='pavilion')for(let sign of [-1,1])lamps.push([x+s*(sign*1.15*co+1.35*si),y+2.05*s,z+s*(-sign*1.15*si+1.35*co),.7*s]);
 }
 const stones=['4b4950','52454b','3d4550','68615f','595367','384251','71626b'];
 const pick=a=>a[Math.floor(rnd()*a.length)];
 function rock(x,y,z,w,h,d,moss=false,far=false){
   let n=far?6:8,a=rnd()*.9,dx=(rnd()-.5)*w*.47,dz=(rnd()-.5)*d*.5,col=pick(stones);
   const bottom=ring(x,y-h*.31,z,w*.87,d*.83,n,.43,a);
   const mid=ring(x,y+h*.26,z,w,d,n,.38,a+.06);
   const top=ring(x+dx,y+h*.82,z+dz,w*.73,d*.66,n,.54,a+.17);
   const apex=[x+dx,y+h,z+dz];
   for(let p of top)p[1]+=h*(rnd()-.5)*.22;
   strip(bottom,mid,'343442',.12);strip(mid,top,col,.22);
   let k=moss?pick(['697745','557353','777248','56654d']):col;
   for(let j=0;j<n;j++)face(top[j],apex,top[(j+1)%n],k,.94+.16*rnd())
 }
 function fir(x,y,z,h,far){
   if(!far || z<-22 && x<20 && x>-32){
    h*=.62+.24*rnd();let w=h*(.158+rnd()*.082),c=pick(['224839','285048','27413e','2d4741','2c4d45','1c413d']),dx=h*(rnd()-.5)*.15;
    strip(ring(x,y,z,.022*h,.022*h,4),ring(x+dx*.62,y+h*.68,z,.014*h,.014*h,4),'493737');
    let n=far?7:13,levels=far?4:6;
    for(let k=0;k<levels;k++){
     const f=k/levels,height=(.135+.756*f)*h,r=w*(1-f*.8)*(.9+.25*rnd()),X=x+dx*f;
     let tang=rnd()*3, rim=ring(X,y+height,z,r,r,n,.65,tang),tip=[X+dx*.14,y+height+h*(.30-.07*f),z];
     for(let j=0;j<n;j++){let p=rim[j];p[1]+=rnd()*.069*h;
      if(j%2){p[0]=X+.63*(p[0]-X);p[2]=z+.63*(p[2]-z);p[1]+=.044*h}}
     for(let j=0;j<n;j++){
      let a=rim[j],b=rim[(j+1)%n];
      face(a,tip,b,c,.76+.38*f+rnd()*.23)
     }
    }
    return
   }
   let c=pick(['11363a','204944','193c3c','10303c','2b5051','253c43']),w=h*(.105+.08*rnd()),dx=h*(rnd()-.5)*.12;
   let n=far?5:6;h*=.73;
   if(!far)strip(ring(x,y,z,.026*h,.026*h,4),ring(x,y+h*.7,z,.014*h,.014*h,4),'413537');
   for(let i=0;i<(far?3:4);i++){
    let t=i/(far?3:4),k=(1-t*.74)*w,base=ring(x+dx*t,y+h*(t*.76+.11),z,k,k,n,.65,rnd()*.96);
    let tip=[x+dx*(t+.27),y+h*(.41+t*.79),z];
    for(let j=0;j<n;j++){
     base[j][1]+=(rnd()-.5)*h*.135;
     face(base[j],tip,base[(j+1)%n],c,.78+t*.36+rnd()*.09)
    }
   }
 }
 function island(x,z,w,d,h,num,trees){
   const n=24;let base=ring(x,-.23,z,w,d,n,.32),rim=ring(x,h*.31,z,w*.89,d*.88,n,.24),plate=ring(x,h,z,w*.55,d*.54,n,.2);
   strip(base,rim,'3d414a');strip(rim,plate,'465449');
   for(let j=0;j<n;j++)face(plate[j],[x,h,z],plate[(j+1)%n],'51604c',1+.15*rnd());
   for(let j=0;j<num;j++){
     let a=(j+rnd())*tau/num,k=.58+rnd()*.54,r=w*(.064+rnd()*.19);
     rock(x+w*k*Math.cos(a),-.065,z+d*k*Math.sin(a),r,rnd()*.48+h*(1.28-k)*1.19,r*.79,rnd()<.65,true)
   }
   for(let j=0;j<trees;j++){
    let a=rnd()*tau,k=.3+rnd()*.55;
    fir(x+w*k*Math.cos(a),h*(1-k*.96),z+d*k*Math.sin(a),.88+rnd()*w*.47,w>13)
   }
 }
 // Layered peninsulas with breaks in the tree line.
 for(let i=0;i<13;i++){
  let a=.39+i*.454,r=37+rnd()*10;
  if(a<.57||a>5.86)continue;
  island(r*Math.sin(a),-r*Math.cos(a),9+rnd()*8,8+rnd()*5,1.05+rnd()*2.35,23,52)
 }
 for(let j=0;j<380;j++){
   let a=rnd()*tau,r=50+3*Math.sin(a*11);
   if(Math.cos(a)>.94)continue;
   fir(r*Math.sin(a),-.14,-r*Math.cos(a),.5+3.5*rnd(),true)
 }
 island(-21,-27,10,4.5,1.52,35,26);
 island(13.4,-23,6.7,4.1,1.1,33,0);
 island(-6.8,16,15,6,1.3,26,36);
 island(16,3,5,6,.9,25,9);
 island(-12.4,-3.1,4.3,6,.95,20,5);
 model('pavilion',11.55,1.07,-21.72,1.15,-.45);
 model('pine',15.9,.96,-23.7,1.18,.52);
 model('pine',-16.1,1.18,-25.2,1.03,-.25);
 // The viewer sits on a timber platform at the mouth of the cove.
 function beam(x,y,z,w,h,d,col){
  const sq=dy=>[[x-w,y+dy,z-d],[x+w,y+dy,z-d],[x+w,y+dy,z+d],[x-w,y+dy,z+d]];
  const a=sq(-h),b=sq(h);strip(a,b,'482d30');face(b[0],b[3],b[1],col);face(b[3],b[2],b[1],col);
 }
 for(let j=0;j<24;j++){
   let z=-1.245+j*.178;
   beam(0,.137,z,1.97,.063,.086,pick(['865849','734c41','624443','795042','68453f']));
   for(let k=0;k<7;k++){
     let x=rnd()*3-1.7,l=rnd()*.6,q=z+(rnd()-.5)*.156;
     face([x,.201,q],[x+l*.5,.201,q+.005],[x+l,.201,q],'513334')
   }
 }
 for(let s of [-1,1]){
  for(let j=0;j<25;j++){
   const x=s*(2.05+rnd()*4.4),z=-3.1+rnd()*8;
   rock(x,-.12,z,.38+rnd()*.96,.22+rnd()*.55,.5+rnd()*.64,rnd()>.34)
  }
  rock(s*2.44,-.13,-3.16,1.13,.76,.95,true);
  for(let j=0;j<18;j++){
   let x=s*(1.23+rnd()*2.8),z=-(2.9+rnd()*2.5);
   rock(x,-.085,z,.12+rnd()*.5,.095+rnd()*.29,.2+rnd()*.31,rnd()>.6)
  }
 }
 model('pine',-4.27,.24,-2.02,1.24,-.38);
 model('pine',4.44,.28,1.81,.95,2.7);
 model('pine',-3.45,.24,4.18,1.35,1.23);
 model('lantern',-2.41,.56,-3.31,1.02,.64);
 model('lantern',2.7,.46,2.3,1.13,-1.99);
 model('lantern',-6.8,1.26,13,1.06,2.75);
 // Individual rush blades and seed heads.
 for(let i=0;i<90;i++){
  let s=rnd()>.5?1:-1,x=s*(1.55+rnd()*2.9),z=-4.15+rnd()*8;
  for(let j=0;j<14;j++){
    let a=rnd()*tau,w=.009+rnd()*.023,l=.14+rnd()*.56,u=x+.12*Math.cos(a),v=z+.12*Math.sin(a);
    let k=.2*Math.cos(a),q=.22*Math.sin(a),c=pick(['48674b','879457','93793f','ae9149','284d43']);
    let p=[u-w,.01,v],b=[u+w,.01,v],m=[u+k*.26,l*.58,v+q*.27],n=[m[0]+w,m[1],m[2]];
    face(p,m,b,c,.65);face(b,m,n,c,.72);face(m,[u+k,l,v+q],n,c,1.1)
  }
 }
 for(let j=0;j<150;j++){
   let s=rnd()>.5?1:-1,x=s*(.64+rnd()*3.85),z=-1.7-rnd()*4.8,r=.06+rnd()*.16;
   if(Math.abs(x/z)<.22||rnd()<.29)continue;
   let a=ring(x,.019,z,r,r*.94,11,.16,rnd()*tau),h=pick(['457865','597e62','788a53','476653','587559']);
   for(let i=0;i<10;i++)face(a[i],[x,.029,z],a[i+1],h);
   if(j%6===0)lilies.push([x,.048,z,r*.78])
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
 geo.setAttribute('glow',new T.Float32BufferAttribute(E,1));geo.computeVertexNormals();
 return {geo,lamps,lilies}
}
})();
