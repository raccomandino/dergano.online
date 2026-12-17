/* Animated polar flag and snow behind the "Climate operation" (.hydrocode) section.
   The photo itself is the section's CSS background; this draws the flag, pole and snow over it. */
(function(){
const section=document.getElementById('hydrocode');
const glC=document.getElementById('hydrocode-flag'),fgC=document.getElementById('hydrocode-snow');
if(!section||!glC||!fgC)return;
const gl=glC.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
if(!gl){glC.remove();fgC.remove();return} // the photo stays as the fallback
const fx=fgC.getContext('2d');
const flagPhoto=new Image();flagPhoto.src='assets/img/hydrocode-flag.webp';

/* wind, gusts and snow: 0 to 100; dir: degrees, -60 to 60 */
const S={wind:50,gust:45,dir:0,snow:45};
if(matchMedia('(prefers-reduced-motion: reduce)').matches){S.wind=22;S.gust=10;S.snow=12}

let W,H,dpr,sc,org={x:0,y:0};
const FOC=4;

/* ---------- cloth ---------- */
const C=54,R=28,N=C*R,FW=640/337,FH=1.0,dx=FW/(C-1),dy=FH/(R-1);
const P=new Float32Array(N*3),Q=new Float32Array(N*3),A=new Float32Array(N*3),NR=new Float32Array(N*3),UV=new Float32Array(N*2);
const SX=new Float32Array(N),SY=new Float32Array(N),tc=new Float32Array(N);
const ca=[],cb=[],cr=[];
const id=(c,r)=>r*C+c;
for(let r=0;r<R;r++)for(let c=0;c<C;c++){const i=id(c,r);P[i*3]=c*dx;P[i*3+1]=r*dy;P[i*3+2]=(Math.random()-.5)*.01;UV[i*2]=c/(C-1);UV[i*2+1]=r/(R-1)}
Q.set(P);
const link=(a,b)=>{ca.push(a);cb.push(b);cr.push(Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1]))};
for(let r=0;r<R;r++)for(let c=0;c<C;c++){
 if(c<C-1)link(id(c,r),id(c+1,r));
 if(r<R-1)link(id(c,r),id(c,r+1));
 if(c<C-1&&r<R-1){link(id(c,r),id(c+1,r+1));link(id(c+1,r),id(c,r+1))}
 if(c<C-2)link(id(c,r),id(c+2,r));
 if(r<R-2)link(id(c,r),id(c,r+2));
}
const CA=Int32Array.from(ca),CB=Int32Array.from(cb),CR=Float32Array.from(cr),NC=CA.length;
const tri=[];
for(let r=0;r<R-1;r++)for(let c=0;c<C-1;c++){const a=id(c,r),b=id(c+1,r),d=id(c,r+1),e=id(c+1,r+1);tri.push(a,d,b,b,d,e)}
const T=Uint16Array.from(tri),NT=T.length/3;
for(const v of T)tc[v]++;
const cellA=dx*dy*.5;

let t=0,gustNow=0,burst=0,grab=-1,gx=0,gy=0,energy=0;
const mouse={x:-1e4,y:-1e4,vx:0,vy:0,down:false,last:0};

function windAt(){
 const ws=(S.wind/100)*17*(1+gustNow)+burst*14;
 const a=S.dir*Math.PI/180;
 return [ws,Math.cos(a),Math.sin(a)];
}
function step(h){
 t+=h;
 const [ws,cx,cz]=windAt(),tu=.12+S.gust/100*.45;
 const KN=2.4,KT=1.5,G=9.8*.55;
 A.fill(0);
 for(let k=0;k<NT;k++){
  const i0=T[k*3]*3,i1=T[k*3+1]*3,i2=T[k*3+2]*3;
  const ax=P[i1]-P[i0],ay=P[i1+1]-P[i0+1],az=P[i1+2]-P[i0+2];
  const bx2=P[i2]-P[i0],by=P[i2+1]-P[i0+1],bz=P[i2+2]-P[i0+2];
  let nx=ay*bz-az*by,ny=az*bx2-ax*bz,nz=ax*by-ay*bx2;
  const l=Math.hypot(nx,ny,nz)||1e-9;nx/=l;ny/=l;nz/=l;
  const ar=Math.min(l*.5/cellA,1.6);
  const x=(P[i0]+P[i1]+P[i2])/3,y=(P[i0+1]+P[i1+1]+P[i2+1])/3;
  const vx=(P[i0]+P[i1]+P[i2]-Q[i0]-Q[i1]-Q[i2])/(3*h),vy=(P[i0+1]+P[i1+1]+P[i2+1]-Q[i0+1]-Q[i1+1]-Q[i2+1])/(3*h),vz=(P[i0+2]+P[i1+2]+P[i2+2]-Q[i0+2]-Q[i1+2]-Q[i2+2])/(3*h);
  const tz=ws*tu*(Math.sin(x*3.1-t*6.3+y*1.3)*.6+Math.sin(x*7.7-t*12.1-y*2.9)*.25+Math.sin(y*4.3+t*3.7)*.2);
  const ty=ws*tu*.3*Math.sin(x*2.3+t*4.1+y*3.7);
  const tx=ws*tu*.35*Math.sin(t*2.7+y*2.1-x*1.7);
  const rx=ws*cx+tx-cz*tz*.3-vx,ry=ty-vy,rz=ws*cz+tz*cx-vz;
  const vn=nx*rx+ny*ry+nz*rz;
  const fx2=(nx*vn*KN+(rx-nx*vn)*KT)*ar,fy=(ny*vn*KN+(ry-ny*vn)*KT)*ar,fz=(nz*vn*KN+(rz-nz*vn)*KT)*ar;
  for(const i of[i0,i1,i2]){A[i]+=fx2;A[i+1]+=fy;A[i+2]+=fz}
 }
 // mouse brush
 const mv=Math.hypot(mouse.vx,mouse.vy),rad=sc*.2;
 const brush=grab<0&&mv>40;
 const hh=h*h,damp=.996;
 for(let i=0;i<N;i++){
  const j=i*3,n=tc[i]||1;
  if(i%C===0){P[j]=0;P[j+1]=Math.floor(i/C)*dy;P[j+2]=0;Q[j]=P[j];Q[j+1]=P[j+1];Q[j+2]=0;continue}
  let ax=A[j]/n,ay=A[j+1]/n+G,az=A[j+2]/n;
  if(brush){const d=Math.hypot(SX[i]-mouse.x,SY[i]-mouse.y);if(d<rad){const f=(1-d/rad)**2*1.6;ax+=mouse.vx/sc*f*14;ay+=mouse.vy/sc*f*14;az+=mv/sc*f*9}}
  const px=P[j],py=P[j+1],pz=P[j+2];
  P[j]+=(px-Q[j])*damp+ax*hh;P[j+1]+=(py-Q[j+1])*damp+ay*hh;P[j+2]+=(pz-Q[j+2])*damp+az*hh;
  Q[j]=px;Q[j+1]=py;Q[j+2]=pz;
 }
 if(grab>=0){const j=grab*3,k=FOC/(FOC+P[j+2]);let x=(gx-org.x)/(sc*k),y=(gy-org.y)/(sc*k);
  const py=Math.floor(grab/C)*dy,d=Math.hypot(x,y-py),m=FW*1.1;if(d>m){x*=m/d;y=py+(y-py)*m/d}
  P[j]+=(x-P[j])*.5;P[j+1]+=(y-P[j+1])*.5}
 for(let it=0;it<12;it++){
  for(let k=0;k<NC;k++){
   const a=CA[k],b=CB[k],ja=a*3,jb=b*3;
   const wa=(a%C===0||a===grab)?0:1,wb=(b%C===0||b===grab)?0:1,w=wa+wb;if(!w)continue;
   const ex=P[jb]-P[ja],ey=P[jb+1]-P[ja+1],ez=P[jb+2]-P[ja+2],l=Math.sqrt(ex*ex+ey*ey+ez*ez)||1e-9;
   const df=(l-CR[k])/(l*w);
   if(wa){P[ja]+=ex*df;P[ja+1]+=ey*df;P[ja+2]+=ez*df}
   if(wb){P[jb]-=ex*df;P[jb+1]-=ey*df;P[jb+2]-=ez*df}
  }
 }
}
function normals(){
 NR.fill(0);
 for(let k=0;k<NT;k++){
  const i0=T[k*3]*3,i1=T[k*3+1]*3,i2=T[k*3+2]*3;
  const ax=P[i1]-P[i0],ay=P[i1+1]-P[i0+1],az=P[i1+2]-P[i0+2],bx2=P[i2]-P[i0],by=P[i2+1]-P[i0+1],bz=P[i2+2]-P[i0+2];
  const nx=ay*bz-az*by,ny=az*bx2-ax*bz,nz=ax*by-ay*bx2;
  for(const i of[i0,i1,i2]){NR[i]+=nx;NR[i+1]+=ny;NR[i+2]+=nz}
 }
 let e=0;
 for(let i=0;i<N;i++){const j=i*3,k=FOC/(FOC+P[j+2]);SX[i]=org.x+P[j]*sc*k;SY[i]=org.y+P[j+1]*sc*k;e+=Math.abs(P[j+2]-Q[j+2])+Math.abs(P[j+1]-Q[j+1])}
 energy=energy*.9+e/N*120*.1;
}

/* ---------- WebGL ---------- */
const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(s));return s};
const prog=gl.createProgram();
gl.attachShader(prog,sh(gl.VERTEX_SHADER,`
attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;
uniform vec2 uRes,uOrg;uniform float uSc,uFoc;
varying vec2 vU;varying vec3 vN;varying float vZ;
void main(){float k=uFoc/(uFoc+aP.z);vec2 s=uOrg+aP.xy*uSc*k;vec2 c=s/uRes*2.0-1.0;
gl_Position=vec4(c.x,-c.y,clamp(aP.z*.2,-.99,.99),1.0);vU=aU;vN=aN;vZ=aP.z;}`));
gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,`
precision mediump float;
uniform sampler2D uT;uniform vec3 uL;uniform float uStorm;
varying vec2 vU;varying vec3 vN;varying float vZ;
void main(){
 vec4 c=texture2D(uT,vU);if(c.a<.5)discard;
 vec3 n=normalize(vN);vec3 V=vec3(0.,0.,-1.);
 if(dot(n,V)<0.)n=-n;
 float ndl=dot(n,uL);
 float diff=max(ndl,0.)*.85+.28*(ndl*.5+.5);
 vec3 Hh=normalize(uL+V);
 float spec=pow(max(dot(n,Hh),0.),28.)*.32;
 float rim=pow(1.-max(dot(n,V),0.),3.);
 float weave=sin(vU.x*1500.)*sin(vU.y*940.)*.035;
 vec3 lc=mix(vec3(1.,.97,.95),vec3(.8,.88,1.),uStorm);
 vec3 col=c.rgb*(vec3(.18,.25,.36)+lc*diff)+lc*spec+vec3(.45,.75,.85)*rim*.25;
 col+=c.rgb*vec3(.35,.22,.12)*max(n.y,0.)*.45;
 col*=1.-clamp(vZ,0.,1.)*.25;
 col+=weave;
 gl_FragColor=vec4(col,1.);
}`));
gl.linkProgram(prog);gl.useProgram(prog);
const loc=n=>gl.getAttribLocation(prog,n),uni=n=>gl.getUniformLocation(prog,n);
const bufP=gl.createBuffer(),bufN=gl.createBuffer(),bufU=gl.createBuffer(),bufI=gl.createBuffer();
const attr=(b,l,s)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,0,0)};
gl.bindBuffer(gl.ARRAY_BUFFER,bufU);gl.bufferData(gl.ARRAY_BUFFER,UV,gl.STATIC_DRAW);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bufI);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,T,gl.STATIC_DRAW);
const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
const L=[-.45,-.55,-.7],ll=Math.hypot(...L);
gl.uniform3f(uni('uL'),L[0]/ll,L[1]/ll,L[2]/ll);gl.uniform1i(uni('uT'),0);
gl.enable(gl.DEPTH_TEST);
function drawGL(){
 gl.viewport(0,0,glC.width,glC.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.bindBuffer(gl.ARRAY_BUFFER,bufP);gl.bufferData(gl.ARRAY_BUFFER,P,gl.DYNAMIC_DRAW);attr(bufP,loc('aP'),3);
 gl.bindBuffer(gl.ARRAY_BUFFER,bufN);gl.bufferData(gl.ARRAY_BUFFER,NR,gl.DYNAMIC_DRAW);attr(bufN,loc('aN'),3);
 attr(bufU,loc('aU'),2);
 gl.uniform2f(uni('uRes'),W,H);gl.uniform2f(uni('uOrg'),org.x,org.y);gl.uniform1f(uni('uSc'),sc);gl.uniform1f(uni('uFoc'),FOC);gl.uniform1f(uni('uStorm'),0);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bufI);gl.drawElements(gl.TRIANGLES,T.length,gl.UNSIGNED_SHORT,0);
}

/* ---------- pole and snow ---------- */
const flakes=Array.from({length:700},()=>({x:Math.random(),y:Math.random(),z:.25+Math.random()*.75,p:Math.random()*7,vx:0,vy:0}));
function drawFG(h){
 const g=fx;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 const pw=Math.max(6,sc*.03),px=org.x-pw*.55,top=org.y-sc*.14;
 // halyard rope
 g.strokeStyle='rgba(210,205,195,.8)';g.lineWidth=Math.max(1,pw*.14);
 const tl=[SX[0],SY[0]],bl=[SX[id(0,R-1)],SY[id(0,R-1)]],cleat=Math.max(bl[1]+sc*.25,org.y+sc*1.6);
 g.beginPath();g.moveTo(px+pw*.4,top);g.lineTo(tl[0],tl[1]);g.moveTo(bl[0],bl[1]);g.quadraticCurveTo(px+pw*1.4,(bl[1]+cleat)/2,px+pw*.5,cleat);g.moveTo(px+pw*.7,top);g.quadraticCurveTo(px+pw*1.9+Math.sin(t*3)*pw*.4,(top+cleat)/2,px+pw*.5,cleat);g.stroke();
 // pole
 const pg=g.createLinearGradient(px-pw/2,0,px+pw/2,0);pg.addColorStop(0,'#1a212b');pg.addColorStop(.3,'#8b97a7');pg.addColorStop(.45,'#e6ecf3');pg.addColorStop(.7,'#4e5a6a');pg.addColorStop(1,'#151b24');
 g.fillStyle=pg;g.fillRect(px-pw/2,top,pw,H-top);
 g.fillStyle='rgba(235,242,250,.9)';g.fillRect(px-pw/2,top+pw*.9,pw,1);
 const br=pw*.85,rg=g.createRadialGradient(px-br*.35,top-br*1.25,br*.1,px,top-br,br);rg.addColorStop(0,'#f5f8fc');rg.addColorStop(.5,'#7d8898');rg.addColorStop(1,'#1c232d');
 g.fillStyle=rg;g.beginPath();g.arc(px,top-br,br,0,Math.PI*2);g.fill();
 g.fillStyle=pg;g.fillRect(px-pw*.65,top-pw*.25,pw*1.3,pw*.5);
 g.fillStyle='#2b313a';g.fillRect(px+pw*.3,cleat-pw*.2,pw*.6,pw*.4);
 // clips
 for(const [x,y] of [tl,bl]){g.strokeStyle='#c9ced6';g.lineWidth=Math.max(1.2,pw*.18);g.beginPath();g.arc(x,y,pw*.3,0,Math.PI*2);g.stroke()}
 // snow
 const [ws,cx]=windAt();const n=Math.floor(S.snow/100*flakes.length*Math.min(1.2,Math.max(.35,W*H/1.2e6)));
 const mv=Math.hypot(mouse.vx,mouse.vy);
 g.fillStyle='#fff';
 for(let i=0;i<n;i++){const f=flakes[i];let x=f.x*W,y=f.y*H;
  if(mv>30){const d=Math.hypot(x-mouse.x,y-mouse.y);if(d<120){const k=(1-d/120)*.06;f.vx+=mouse.vx*k;f.vy+=mouse.vy*k}}
  f.vx*=.97;f.vy*=.97;
  x+=(ws*cx*f.z*9+Math.sin(t*1.3+f.p)*12*f.z+f.vx)*h;y+=((22+50*f.z)+f.vy)*h;
  if(y>H+5){y=-5;x=Math.random()*W*1.4-W*.4}if(x>W+10)x-=W+20;if(x<-10)x+=W+20;if(y<-10)y=H;
  f.x=x/W;f.y=y/H;
  const s=.6+f.z*f.z*2.8;g.globalAlpha=.35+.55*f.z;
  g.fillRect(x-s/2,y-s/2,s,s)}
 g.globalAlpha=1;
 if(grab>=0){g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=1.5;g.beginPath();g.arc(gx,gy,14,0,Math.PI*2);g.stroke()}
}

/* ---------- layout ---------- */
function layout(){
 const box=section.getBoundingClientRect(),graph=section.querySelector('.graph').getBoundingClientRect();
 W=section.clientWidth;H=section.clientHeight;dpr=Math.min(devicePixelRatio||1,2);
 for(const c of[glC,fgC]){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
 if(innerWidth>960){ // flag flies above the graph, clear of its labels and the text
  org={x:graph.left-box.left-12,y:54};
  sc=Math.min((W-org.x-70)/FW,192);
 }else{ // single column: flag sits in the space above the heading
  const text=section.querySelector('.container').getBoundingClientRect();
  org={x:Math.max(10,text.left-box.left-14),y:70};
  sc=Math.min((W-org.x-40)/FW,230);
 }
}

/* ---------- loop: runs only while the section is on screen ---------- */
let lastT=0,accT=0,raf=0,visible=false,ready=false;
function frame(now){
 const h=Math.min(.05,Math.max(0,(now-lastT)/1000));lastT=now;
 const gs=.5+.5*(Math.sin(t*.37)*.5+Math.sin(t*.83+1.3)*.3+Math.sin(t*1.9+2.1)*.2);
 gustNow=S.gust/100*gs**3*1.5;burst*=Math.pow(.25,h);
 accT+=h;let n=0;while(accT>=1/120&&n<6){step(1/120);accT-=1/120;n++}if(n===6)accT=0;
 mouse.vx*=Math.pow(.02,h);mouse.vy*=Math.pow(.02,h);
 normals();drawGL();drawFG(h);
 raf=requestAnimationFrame(frame);
}
function update(){
 const run=ready&&visible&&!document.hidden;
 if(run&&!raf){lastT=performance.now();raf=requestAnimationFrame(frame)}
 else if(!run&&raf){cancelAnimationFrame(raf);raf=0}
}

/* ---------- input: mouse only, so touch scrolling and text selection still work ---------- */
const nearest=(x,y,lim)=>{let b=-1,bd=lim*lim;for(let i=0;i<N;i++){if(i%C===0)continue;const d=(SX[i]-x)**2+(SY[i]-y)**2;if(d<bd){bd=d;b=i}}return b};
const local=e=>{const r=section.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
section.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('p,h2,a'))return;
 const [x,y]=local(e),i=nearest(x,y,26);
 if(i>=0){grab=i;gx=x;gy=y;e.preventDefault();document.body.style.userSelect='none'}else burst=1;
});
addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||!raf)return;
 const [x,y]=local(e),now=performance.now(),dt=Math.max(8,now-mouse.last)/1000;
 if(mouse.x>-1e3){mouse.vx=mouse.vx*.5+(x-mouse.x)/dt*.5;mouse.vy=mouse.vy*.5+(y-mouse.y)/dt*.5}
 mouse.x=x;mouse.y=y;mouse.last=now;
 if(grab>=0){gx=x;gy=y}
});
const release=()=>{if(grab>=0){grab=-1;document.body.style.userSelect=''}};
addEventListener('pointerup',release);addEventListener('pointercancel',release);addEventListener('blur',release);

/* ---------- start ---------- */
flagPhoto.decode().then(()=>{
 const c=document.createElement('canvas');c.width=2048;c.height=1024; // power of two, for mipmaps
 c.getContext('2d').drawImage(flagPhoto,0,0,c.width,c.height);
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
 gl.generateMipmap(gl.TEXTURE_2D);
 layout();
 for(let i=0;i<240;i++)step(1/120); // settle the cloth before it is first seen
 ready=true;
 new ResizeObserver(layout).observe(section);
 new IntersectionObserver(es=>{visible=es[es.length-1].isIntersecting;update()}).observe(section);
 document.addEventListener('visibilitychange',update);
}).catch(console.error);
})();
