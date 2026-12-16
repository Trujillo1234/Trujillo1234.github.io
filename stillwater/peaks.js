/* Stillwater / three nested ridges. All colours are display RGB; lighting, haze
   and the reflection share the same mesh. There are no textures or billboard
   boundaries to cross when the viewer turns around. */
(() => {
'use strict';
const pi=Math.PI,tau=pi*2;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{let f=clamp((x-a)/(b-a));return f*f*(3-2*f)};
const mix=(a,b,f)=>a+(b-a)*f;
const lerp=(a,b,f)=>[mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)];
function value(i,seed){
 let n=Math.imul(i+1,374761393)+Math.imul(seed+53,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/2147483648-1;
}
// One revolution has period one even for distorted coordinates on the slopes.
function noise(u,k,seed){
 let x=(u-Math.floor(u))*k,i=Math.floor(x),f=x-i;
 return mix(value(i,seed),value((i+1)%k,seed),f*(.32+.68*f*(3-2*f)));
}
function profile(a,points){
 let lo=0,hi=points.length-1;
 while(hi>lo+1){let i=(lo+hi)>>1;if(points[i][0]<a)lo=i;else hi=i}
 const [x,y]=points[lo],[z,w]=points[hi];return mix(y,w,(a-x)/(z-x));
}
// Angular keylines (radians, metres) leave the centre of the valley open.
const chains=[
 [[-pi,26],[-2.97,21],[-2.84,31],[-2.8,26],[-2.69,39],[-2.57,23],[-2.38,28],
 [-2.3,18],[-2.13,25],[-2.03,33],[-1.91,22],[-1.87,26],[-1.71,16],[-1.58,23],
 [-1.54,29],[-1.45,25],[-1.32,39],[-1.23,31],[-1.13,27],[-1.04,32],[-.97,23],
 [-.82,16],[-.74,22],[-.68,21],[-.55,34],[-.51,30],[-.438,40],[-.425,40],
 [-.387,32],[-.361,37],[-.322,26],[-.292,20],[-.232,25],[-.14,18],[-.097,22],[-.031,15],
 [.051,12.2],[.092,14],[.155,14.6],[.213,24],[.26,19],[.318,30],[.343,29],[.387,37],[.428,28],
 [.486,39],[.536,33],[.564,33.5],[.637,23],[.678,28],[.763,17],[.882,29],
 [.956,34],[1.089,24],[1.181,31],[1.268,22],[1.35,24],[1.456,17],[1.55,22],
 [1.71,35],[1.769,27],[1.84,30],[1.969,16],[2.13,23],[2.174,21],[2.3,34],
 [2.39,20],[2.48,25],[2.55,20],[2.718,27],[2.75,34],[2.811,32],[2.93,18],[pi,26]],
 [[-pi,13],[-2.8,9],[-2.55,12],[-2.4,18],[-2.18,11],[-2.09,14],[-1.95,7],[-1.72,21],
 [-1.55,14],[-1.27,11],[-1.04,16],[-.84,21],[-.69,14],[-.61,15],[-.42,10],
 [-.34,11],[-.25,7],[-.141,9.2],[.027,4.2],[.172,6],[.245,9.1],[.37,7.8],[.53,12.6],
 [.66,18.3],[.76,13.1],[.874,15.5],[1,11],[1.155,8],[1.341,15],[1.42,12],
 [1.57,17],[1.67,11],[1.75,12],[1.94,7],[2.06,15],[2.15,14],[2.27,16],[2.44,7],
 [2.58,17],[2.67,13],[2.953,21],[pi,13]],
 [[-pi,5],[-2.9,7],[-2.62,3],[-2.21,7],[-2,5],[-1.75,6],[-1.5,9],[-1.27,3],
 [-1.11,5.7],[-.9,3.2],[-.705,7.8],[-.52,4.1],[-.408,4.8],[-.235,2.15],[-.11,3.2],
 [.05,1.3],[.25,2.4],[.45,4.8],[.72,3.2],[.92,8.1],[1,5],[1.18,8.2],[1.27,5.5],
 [1.49,4],[1.65,8.3],[1.85,6.6],[2.095,3],[2.37,6.78],[2.56,3.7],[2.76,9],[pi,5]]
];
window.makePeaks=function makePeaks(){
 const positions=[],colors=[],normals=[];
 function vertex(v,face,snow){
  const col=snow?v.ice:v.rock;
  positions.push(v.x,v.y,v.z);
  const x=mix(face[0],v.nx,.26),y=mix(face[1],v.ny,.26),z=mix(face[2],v.nz,.26);
  const s=1/Math.sqrt(x*x+y*y+z*z);
  normals.push(x*s,y*s,z*s);
  colors.push(col[0]/255,col[1]/255,col[2]/255);
 }
 function draw(a,b,c,face,snow){
  vertex(a,face,snow);vertex(b,face,snow);vertex(c,face,snow)
 }
 function border(a,b){
  // Trim the snow line exactly along the terrain, so no z-fighting overlays.
  const t=clamp(a.s/(a.s-b.s),.018,.982);
  return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),
   nx:mix(a.nx,b.nx,t),ny:mix(a.ny,b.ny,t),nz:mix(a.nz,b.nz,t),
   rock:lerp(a.rock,b.rock,t),ice:lerp(a.ice,b.ice,t)};
 }
 function emit(a,b,c,n){
  let sa=a.s>=0,sb=b.s>=0,sc=c.s>=0;
  if(sa===sb&&sa===sc){draw(a,b,c,n,sa);return}
  if(sa===sb){[a,b,c]=[c,a,b];sa=sc}
  else if(sa===sc){[a,b,c]=[b,c,a];sa=sb}
  const d=border(a,b),e=border(a,c);
  draw(a,d,e,n,sa);draw(d,b,c,n,!sa);draw(d,c,e,n,!sa);
 }
 function ridge(layer,N,M,foot,crest,rough){
  const grid=[],faces=[],seed=311*layer;
  const J=M+1, id=(i,j)=>((i+N)%N)*J+j;
  const amplitude=layer===0?1:layer===1?.48:.225;
  for(let i=0;i<N;i++){
   const u=(i+.235*value(i,77+seed))/N;
   const angle=u*tau,si=Math.sin(angle),co=Math.cos(angle);
   const r0=foot+4*noise(u,11,42+seed)+1.4*noise(u,32,8+seed);
   const r1=crest+rough*(.78*noise(u,9,21+seed)+.22*noise(u,28,91+seed));
   let higher=1;
   for(let j=M;j>=0;j--){
    let t=(j===0||j===M)?j/M:(j+.23*value(id(i,j),42))/M;
    const radius=mix(r0,r1,t);
    // Spurs turn laterally and widen as they descend towards the lake.
    const q=u+(1-t)*(.019*noise(u,13,seed)+.005*noise(u,57,seed+1));
    const a=tau*(q-Math.floor(q+.5));
    const elev=profile(a,chains[layer]);
    const detail=2.55*noise(q,76,7+seed)+1.71*noise(q,157,128+seed)
                  +(1+.34*t)*noise(q,308,321+seed)+1.15*noise(q,640,721+seed)+.39*value(i,211);
    const top=elev+amplitude*detail*t*t;
    const arc=Math.sin(t*pi);
    const warp=q+.0027*noise(q+t*.003,95,721+seed);
    const crag=noise(warp,63,99+seed)+.5*noise(warp-t*.006,155,1+seed)
                     +.27*noise(warp+t*.013,251,1001+seed);
    const relief=arc*((layer?.14:.21)*crag+.056*noise(warp+t*.034,126,220+seed));
    let h=-1.6*(1-t)+Math.max(1,top)*(t*(.58+.42*t)+relief);
    // Preserve apparent elevation ordering from the lake, including the top
    // of each ridge. The walk back down the slope forms broken cliff bands.
    h=Math.min(h,radius*(higher-.00063));
    higher=h/radius;
    grid[id(i,j)]={x:radius*si,y:h,z:-radius*co,nx:0,ny:0,nz:0,si,co,crag,t,u};
   }
  }
  function facet(a,b,c){
   const bx=b.x-a.x,by=b.y-a.y,bz=b.z-a.z,cx=c.x-a.x,cy=c.y-a.y,cz=c.z-a.z;
   let x=by*cz-bz*cy,y=bz*cx-bx*cz,z=bx*cy-by*cx;
   const len=1/Math.sqrt(x*x+y*y+z*z);
   x*=len;y*=len;z*=len;
   for(const v of [a,b,c]){v.nx+=x;v.ny+=y;v.nz+=z}
   faces.push([a,b,c,[x,y,z]]);
  }
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){
   const a=grid[id(i,j)],b=grid[id(i+1,j)],c=grid[id(i+1,j+1)],d=grid[id(i,j+1)];
   if(Math.abs(a.y-c.y)<Math.abs(b.y-d.y)){facet(a,b,c);facet(c,d,a)}
   else {facet(a,b,d);facet(b,c,d)}
  }
  for(let k=0;k<grid.length;k++){
   const v=grid[k],{u,y,si,co,t,crag}=v;
   const len=1/Math.sqrt(v.nx*v.nx+v.ny*v.ny+v.nz*v.nz);
   v.nx*=len;v.ny*=len;v.nz*=len;
   const spur=clamp(.5+.39*crag);
   const band=noise(u+.009*t,48,seed+8), grain=value(k,seed+144);
   const tone=clamp(.44+.21*band+.19*spur+.09*grain+.355*(v.nx*co+v.nz*si));
   if(layer===0){
    const wall=lerp([49,61,102],[189,137,147],tone);
    v.rock=lerp([58,74,92],wall,smooth(6,23,y));
    v.ice=lerp([158,169,205],[255,243,225],clamp(.3+.38*v.ny+.48*tone+.17*band));
    // Drift into sheltered couloirs. Exposed vertical faces shed snow.
    v.s=y-27.75+24*(v.ny-.68)+17*(.5-spur)+2.65*band+2.15*grain+2.4*smooth(.86,1,t)+5.5*noise(u+t*.009,215,14)+2.32*noise(u+t*.007,490,466);
   }else if(layer===1){
    const cliff=lerp([56,71,92],[113,116,140],tone);
    v.rock=lerp(lerp([29,60,66],[70,100,99],tone),cliff,smooth(3,15,y+4*(.75-v.ny)));
    v.s=-1;
   }else{
    v.rock=lerp([16,47,55],[66,100,94],clamp(.69*tone+.21*t+.17*band));
    v.s=-1;
   }
  }
  for(const face of faces)emit(face[0],face[1],face[2],face[3]);
 }
 ridge(0,960,17,137,190,17);
 ridge(1,580,12,97,122,4);
 ridge(2,460,8,61,81,7);
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 g.computeBoundingSphere();
 return g;
};
})();
