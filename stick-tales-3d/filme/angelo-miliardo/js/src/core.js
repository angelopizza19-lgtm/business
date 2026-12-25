// Stick Tales 3D – Kern: Helfer, Material, Licht, Schatten, Akkumulation (Bewegungsunschaerfe, weiche Schatten, Kantenglaettung), Bloom, Farblook
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export {THREE};
export const W=1920,H=1080,TAU=Math.PI*2,INK='#1b1524';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), lerp=(a,b,u)=>a+(b-a)*u, sstep=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const E={lin:u=>u,out:u=>1-Math.pow(1-u,3),in:u=>u*u*u,io:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,io2:u=>u*u*(3-2*u),out2:u=>1-(1-u)*(1-u),in2:u=>u*u,
 back:u=>1+2.7*Math.pow(u-1,3)+1.7*Math.pow(u-1,2),
 el:u=>u<=0?0:u>=1?1:Math.pow(2,-10*u)*Math.sin((u*10-.75)*TAU/3)+1,
 bo:u=>{const n=7.5625,d=2.75;return u<1/d?n*u*u:u<2/d?n*(u-=1.5/d)*u+.75:u<2.5/d?n*(u-=2.25/d)*u+.9375:n*(u-=2.625/d)*u+.984375}};
export const seg=(t,a,b,e='out')=>E[e](clamp((t-a)/(b-a)));
export function key(t,ks){if(t<=ks[0][0])return ks[0][1];for(let i=1;i<ks.length;i++){if(t<ks[i][0]){const[t0,v0]=ks[i-1],[t1,v1,e]=ks[i];const u=E[e||'io']((t-t0)/(t1-t0));return Array.isArray(v0)?v0.map((v,j)=>lerp(v,v1[j],u)):lerp(v0,v1,u)}}return ks[ks.length-1][1]}
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const wob=(t,f=1,s=0)=>(Math.sin(t*f*TAU+s*7.1)+.6*Math.sin(t*f*1.73*TAU+s*3.3)+.3*Math.sin(t*f*2.9*TAU+s))/1.9;
export const hump=(t,a,b)=>t<=a||t>=b?0:Math.sin((t-a)/(b-a)*Math.PI);
export const col=(c)=>new THREE.Color(c);
export const lin=(c,k=1)=>{const q=new THREE.Color(c);return V(q.r*k,q.g*k,q.b*k)};
export const mixc=(a,b,u)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),u).getHexString();
export function mk(w,h){const k=document.createElement('canvas');k.width=w;k.height=h;return k}
// ---------- Rauschen (gleiches Gitter in JS und Shader)
const NL=16,NT=96,_lat=new Float32Array(NL**3);{const r=rng(77);for(let i=0;i<_lat.length;i++)_lat[i]=r()}
const _q=u=>u*u*u*(u*(u*6-15)+10);
export function noise(x,y,z=0){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),u=_q(x-xi),v=_q(y-yi),w=_q(z-zi),m=NL-1;const g=(a,b,c)=>_lat[((zi+c)&m)*NL*NL+((yi+b)&m)*NL+((xi+a)&m)];
 return lerp(lerp(lerp(g(0,0,0),g(1,0,0),u),lerp(g(0,1,0),g(1,1,0),u),v),lerp(lerp(g(0,0,1),g(1,0,1),u),lerp(g(0,1,1),g(1,1,1),u),v),w)}
export const fbm=(x,y,z=0,o=4)=>{let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*noise(x,y,z);n+=a;x=x*2.03+17.1;y=y*2.03+9.2;z=z*2.03+4.7;a*=.5}return s/n};
let _nz;function noiseTex(){if(_nz)return _nz;const N=128,s=NL/N,m=NL-1,r=rng(177),GX=new Float32Array(NL**3),GY=new Float32Array(NL**3),GZ=new Float32Array(NL**3);for(let i=0;i<NL**3;i++){const z=r()*2-1,a=r()*TAU,q=Math.sqrt(1-z*z);GX[i]=Math.cos(a)*q;GY[i]=Math.sin(a)*q;GZ[i]=z}
 // Gradientenrauschen: organisch statt kariert
 const gr=(a,b,c,x,y,z)=>{const i=((c&m)*NL+(b&m))*NL+(a&m);return GX[i]*x+GY[i]*y+GZ[i]*z},f=new Float32Array(N**3);let k=0;const Q=[...Array(N)].map((_,i)=>{const v=(i+.5)*s,o=Math.floor(v);return[o,v-o,_q(v-o)]});
 for(let z=0;z<N;z++){const[c,fz,w]=Q[z];for(let y=0;y<N;y++){const[b,fy,v]=Q[y];for(let x=0;x<N;x++){const[a,fx,u]=Q[x];f[k++]=lerp(lerp(lerp(gr(a,b,c,fx,fy,fz),gr(a+1,b,c,fx-1,fy,fz),u),lerp(gr(a,b+1,c,fx,fy-1,fz),gr(a+1,b+1,c,fx-1,fy-1,fz),u),v),lerp(lerp(gr(a,b,c+1,fx,fy,fz-1),gr(a+1,b,c+1,fx-1,fy,fz-1),u),lerp(gr(a,b+1,c+1,fx,fy-1,fz-1),gr(a+1,b+1,c+1,fx-1,fy-1,fz-1),u),v),w)}}}
 const d=new Uint8Array(N**3*4),M=N-1,A=.74,D=.74*.62/(2*s)*.25;k=0;let q=0;const at=(x,y,z)=>f[((z&M)*N+(y&M))*N+(x&M)];for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){d[k++]=clamp(.5+A*f[q++])*255;d[k++]=clamp((at(x+1,y,z)-at(x-1,y,z))*D+.5)*255;d[k++]=clamp((at(x,y+1,z)-at(x,y-1,z))*D+.5)*255;d[k++]=clamp((at(x,y,z+1)-at(x,y,z-1))*D+.5)*255}
 _nz=new THREE.Data3DTexture(d,N,N,N);_nz.format=THREE.RGBAFormat;_nz.type=THREE.UnsignedByteType;_nz.minFilter=_nz.magFilter=THREE.LinearFilter;_nz.wrapS=_nz.wrapT=_nz.wrapR=THREE.RepeatWrapping;_nz.needsUpdate=true;return _nz}
// ---------- gemeinsame Uniforms
const v3=()=>({value:V()}),fl=(v=0)=>({value:v});
export const PASS={i:0,n:1};
export const U={uS1:{value:null},uS2:{value:null},uM1:{value:new THREE.Matrix4()},uM2:{value:new THREE.Matrix4()},uL1:v3(),uL2:v3(),uSun:v3(),uSky2:v3(),uFill:v3(),uGnd:v3(),uRim:v3(),uRd:v3(),uEnv:v3(),uFog:{value:new THREE.Vector4()},uSoft:{value:new THREE.Vector2()},uBias:{value:new THREE.Vector2()},uSeed:fl(),uT:fl(),uNz:{value:null}};
const VERT=`
out vec3 vN,vP,vL;out vec2 vU;
#ifdef VCOL
in vec4 acol;out vec4 vC;
#endif
#ifdef ICOL
out vec3 vI;
#endif
uniform float uT;
#ifdef SWAY
uniform vec4 uSway;
#endif
void main(){vec3 p=position,n=normal;vL=position;vU=uv;
#ifdef VCOL
vC=acol;
#endif
#ifdef USE_INSTANCING
mat3 im=mat3(instanceMatrix);n/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));n=im*n;p=(instanceMatrix*vec4(p,1.)).xyz;
#endif
#ifdef ICOL
vI=instanceColor;
#endif
#ifdef SWAY
float sw=position.y*uSway.x;p.x+=sin(uT*uSway.y+p.x*uSway.z+p.z*1.3)*sw;p.z+=cos(uT*uSway.y*.8+p.z*uSway.z)*sw*.6;
#endif
vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=(vec4(normalMatrix*n,0.)*viewMatrix).xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG=(pat)=>`precision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler3D;
in vec3 vN,vP,vL;in vec2 vU;out vec4 o;
#ifdef VCOL
in vec4 vC;
#endif
#ifdef ICOL
in vec3 vI;
#endif
uniform vec3 uCol,uEm;uniform vec4 uMat;uniform sampler2DShadow uS1,uS2;uniform sampler3D uNz;uniform mat4 uM1,uM2;uniform vec3 uL1,uL2,uSun,uSky2,uFill,uGnd,uRim,uRd,uEnv;uniform vec4 uFog;uniform vec2 uSoft,uBias;uniform float uSeed,uT;
#ifdef MAP
uniform sampler2D uMap;
#endif
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec4 nz(vec3 p){vec4 t=texture(uNz,p/16.);return vec4(t.x,(t.yzw-.5)*4.);}
const mat3 RM=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);vec4 nr(vec3 p){vec4 t=nz(RM*p);return vec4(t.x,t.yzw*RM);}vec4 nr2(vec3 p){vec4 t=nz(RM*(RM*p));return vec4(t.x,(t.yzw*RM)*RM);}
float sh(sampler2DShadow t,mat4 m,vec3 p,float r){vec3 c=(m*vec4(p,1.)).xyz*.5+.5;vec3 q=abs(c-.5);if(max(q.x,max(q.y,q.z))>.497)return 1.;vec2 k=fract(vec2(ign(gl_FragCoord.xy),ign(gl_FragCoord.yx+17.))+vec2(uSeed,uSeed*7.31))*2.-1.;return texture(t,vec3(c.xy+k*r,c.z));}
${pat.head||''}
void main(){vec3 N=normalize(vN),VV=cameraPosition-vP;float D=length(VV);VV/=D;
#ifdef DBL
if(!gl_FrontFacing)N=-N;
#endif
vec3 A=uCol,em=uEm;float sp=uMat.x,gl=uMat.y,rm=uMat.z,ss=uMat.w,ao=1.;
#ifdef VCOL
A*=vC.rgb;em+=vC.rgb*vC.a*6.;
#endif
#ifdef ICOL
A*=vI;
#endif
#ifdef MAP
A*=texture(uMap,vU).rgb;
#endif
${pat.main||''}
float nl=dot(N,uL1),ns=dot(N,uL2);
float s1=nl>0.?sh(uS1,uM1,vP+N*uBias.x*(3.4-2.4*nl),uSoft.x):0.,s2=ns>0.?sh(uS2,uM2,vP+N*uBias.y*(2.8-1.8*ns),uSoft.y):0.;
vec3 dif=uSun*max(nl,0.)*s1+(uSky2*max(ns,0.)*s2+uFill*(.7+.3*N.y)+uGnd*(.5-.5*N.y))*ao;
dif+=uSun*ss*vec3(1.,.36,.2)*smoothstep(-.5,.02,nl)*smoothstep(.6,.0,nl)*(.25+.35*s2);
vec3 Hh=normalize(uL1+VV);float nv=max(dot(N,VV),0.),fr=(1.-nv)*(1.-nv);fr*=fr;vec3 R=reflect(-VV,N);
vec3 env=mix(uGnd,uEnv,smoothstep(-.15,.55,R.y))*(.35+.65*s2);
vec3 c=A*dif+uSun*pow(max(dot(N,Hh),0.),gl)*sp*s1+env*sp*(.16+1.4*fr);
c+=uRim*rm*smoothstep(.45,1.,1.-nv)*(.12+.88*max(dot(N,uRd),0.))*(.4+.6*s2);
c+=em;
#ifndef NOFOG
c=mix(c,uFog.rgb,1.-exp(-D*uFog.a));
#endif
${pat.post||''}
o=vec4(c,1.);}`;
export const PAT={
 scr:{main:'em+=A*.8;A*=.22;'},
 none:{},
 // Boden: Farb- und Reliefrauschen. uP=(Frequenz, Farbstaerke, Relief, 2. Frequenz) uC2=zweite Farbe
 ground:{head:'uniform vec4 uP;uniform vec3 uC2;',main:'vec4 n1=nr(vP*uP.x),n2=nr2(vP*uP.x*uP.w+7.3);float nn=n1.x*.6+n2.x*.4,nf=exp(-D*.055);vec4 n3=nr(vP*uP.x*uP.w*4.7+3.1);A=mix(A,uC2,smoothstep(.36,.66,nn+(n3.x-.5)*.34*nf)*uP.y);A*=1.+(n3.x-.5)*.5*nf;N=normalize(N-(n1.yzw*.45+n2.yzw*.35+n3.yzw*.42*nf)*uP.z);'},
 // Strick: Rippen rund um die lokale y-Achse. uP=(Anzahl, Tiefe, Reihen, Farbstaerke)
 knit:{head:'uniform vec4 uP;',main:'float an=atan(vL.x,vL.z)*uP.x;float kn=cos(an),rw=sin(vL.y*uP.z+abs(kn)*1.5);A*=1.-uP.w*(.5-.5*kn)-uP.w*.35*(.5-.5*rw);vec3 tg=normalize(cross(vec3(0.,1.,0.),N)+1e-4);N=normalize(N+tg*sin(an)*uP.y);'},
 // Fassade: uP=(Stockwerkhoehe, Fensterbreite, Leuchtanteil, Rahmenbreite)
 win:{head:'uniform vec4 uP;uniform vec3 uC2;float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}',main:`float an=atan(vL.x,vL.z)*uP.y;vec2 g2=vec2(an,vP.y/uP.x),gc=floor(g2),gf=abs(fract(g2)-.5);vec2 gw=fwidth(g2)*1.2+.001;float fr2=max(smoothstep(.5-uP.w-gw.x,.5-uP.w+gw.x,gf.x),smoothstep(.5-uP.w*1.5-gw.y,.5-uP.w*1.5+gw.y,gf.y));float bl=smoothstep(.35,1.1,max(gw.x,gw.y));fr2=mix(fr2,.3,bl);float r=hs(gc);A=mix(A*(.7+.6*r),uC2,fr2);sp=mix(.85,.15,fr2);em+=vec3(1.,.72,.34)*step(1.-uP.z,r)*(1.-fr2)*.55*(1.-bl*.7);`},
 bwin:{head:'uniform vec4 uP;uniform vec3 uC2;float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}',main:`float an=(abs(N.z)>.5?vP.x:vP.z)/uP.y;if(N.y>.7)an=0.;vec2 g2=vec2(an,vP.y/uP.x),gc=floor(g2),gf=abs(fract(g2)-.5);vec2 gw=fwidth(g2)*1.2+.001;float fr2=max(smoothstep(.5-uP.w-gw.x,.5-uP.w+gw.x,gf.x),smoothstep(.5-uP.w*1.5-gw.y,.5-uP.w*1.5+gw.y,gf.y));float bl=smoothstep(.35,1.1,max(gw.x,gw.y));fr2=mix(fr2,.3,bl);float r=hs(gc);A=mix(A*(.7+.6*r),uC2,fr2);sp=mix(.85,.15,fr2);em+=vec3(1.,.72,.34)*step(1.-uP.z,r)*(1.-fr2)*.55*(1.-bl*.7);`},
 jup:{head:'uniform vec4 uP;',main:`vec3 d=vL/uP.x;vec4 a1=nz(vec3(d.x*7.,d.y*26.,d.z*7.)),a2=nz(vec3(d.x*22.+3.,d.y*70.,d.z*22.)),a3=nz(vec3(d.x*60.,d.y*170.+5.,d.z*60.));float w=(a1.x-.5)*.05+(a2.x-.5)*.022+(a3.x-.5)*.01;float lo=atan(d.z,d.x),la=asin(clamp(d.y,-1.,1.));vec2 q=vec2((lo-uP.z)*cos(la)/.135,(la-uP.w)/.066);float r=length(q);float la2=la+w*(1.+smoothstep(1.9,.9,r)*1.2)+smoothstep(1.9,.8,r)*sign(q.y)*.022;float b=la2*uP.y;float f=.5+.5*sin(b*2.3),g=.5+.5*sin(b*5.1+1.7),h=.5+.5*sin(b*1.1+.6);vec3 jc=mix(vec3(.98,.86,.66),vec3(.62,.29,.13),smoothstep(.42,.62,f)*.85);jc=mix(jc,vec3(1.,.95,.85),smoothstep(.62,.9,g)*.75);jc=mix(jc,vec3(.80,.47,.24),smoothstep(.55,.85,h)*.4);jc*=.86+.3*a2.x+.12*a3.x;float sw=.5+.5*sin(atan(q.y,q.x)*2.+r*9.+a2.x*3.);vec3 rs=mix(vec3(.72,.16,.07),vec3(.93,.42,.22),sw*.7);jc=mix(jc,vec3(1.,.93,.82),smoothstep(1.35,1.05,r)*.8);jc=mix(jc,rs,smoothstep(1.02,.9,r));A=jc*uCol;`},
 // Stoff: feines Gewebe
 cloth:{head:'uniform vec4 uP;',main:'vec4 n1=nz(vL*uP.x);A*=1.-uP.y*(n1.x-.35);N=normalize(N-n1.yzw*uP.z);'},
 // Gesicht: Canvas von vorne projiziert, gewoelbte Augen mit Glanz. uE=(cx,cy,rx,ry) je Auge in Kopfeinheiten
 face:{head:'uniform sampler2D uFace;uniform vec4 uE1,uE2;uniform float uFs;uniform vec3 uHair;uniform vec4 uHl;',main:`
 float hr=smoothstep(-.02,.05,(-vL.z*uHl.x+abs(vL.x)*uHl.y+vL.y*uHl.z-uHl.w)+(nz(vL*vec3(9.,3.,9.)).x-.5)*.16);A=mix(A,uHair*(.75+.5*nz(vL*vec3(14.,3.,14.)).x),hr);
 if(vL.z>0.){vec4 f=texture(uFace,vL.xy/uFs*.5+.5);A=mix(A,f.rgb,f.a);
 for(int i=0;i<2;i++){vec4 e=i==0?uE1:uE2;vec2 q=(vL.xy-e.xy)/max(e.zw,vec2(.001));float d=dot(q,q);if(d<1.&&e.w>.02){vec3 b=normalize(mat3(1.)*vec3(q*.55,1.));vec3 X=normalize(cross(vec3(0.,1.,0.),N)),Y=cross(N,X);N=normalize(X*b.x+Y*b.y+N*b.z);sp=.55;gl=90.;ss=0.;}}}`},
};
export function mat(c='#fff',o={}){const p=PAT[o.pat||'none'],def={...(o.def||{})};if(o.vcol)def.VCOL=1;if(o.map)def.MAP=1;if(o.dbl)def.DBL=1;if(o.nofog)def.NOFOG=1;if(o.sway)def.SWAY=1;if(o.icol)def.ICOL=1;
 const u={...U,uCol:{value:lin(c)},uEm:{value:o.em?lin(o.em,o.emi??1):V()},uMat:{value:new THREE.Vector4(o.sp??.12,o.gl??24,o.rim??.6,o.sss??0)},...(o.u||{})};if(o.p)u.uP={value:new THREE.Vector4(...o.p)};if(o.c2)u.uC2={value:lin(o.c2)};if(o.map)u.uMap={value:o.map};if(o.sway)u.uSway={value:new THREE.Vector4(...o.sway)};
 return new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,defines:def,uniforms:u,vertexShader:VERT,fragmentShader:FRAG(p),side:o.dbl?THREE.DoubleSide:THREE.FrontSide})}
// durchsichtiges Glas (Helm): nur Rand + Glanz
export function glassMat(o={}){return new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthWrite:false,uniforms:{...U,uTint:{value:lin(o.tint||'#cfeaff')},uA:fl(o.a??1),uClip:{value:new THREE.Vector4(...(o.clip||[0,0,0,-9]))}},vertexShader:VERT,fragmentShader:`precision highp float;in vec3 vN,vP,vL;in vec2 vU;out vec4 o;uniform vec3 uTint,uL1,uSun,uRim;uniform float uA;uniform vec4 uClip;
 void main(){float cl=dot(vL,uClip.xyz)-uClip.w;if(cl<0.)discard;vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float nv=max(dot(N,V),0.),f=pow(1.-nv,2.6);f=max(f,smoothstep(.06,.0,cl)*.9);vec3 h=normalize(uL1+V);float s=pow(max(dot(N,h),0.),420.)*1.2;vec3 R=reflect(-V,N);
 float w=smoothstep(.78,.86,dot(R,normalize(vec3(-.55,.62,.56))))*(1.-smoothstep(.93,.95,dot(R,normalize(vec3(-.55,.62,.56)))))*.0+smoothstep(.955,.965,dot(R,normalize(vec3(-.62,.55,.56))))*.55+smoothstep(.985,.99,dot(R,normalize(vec3(.62,.15,.77))))*.3;
 float a=clamp(f*.62+.035+s+w*.6,0.,1.)*uA;o=vec4(uTint*(f*.75+.2)+uSun*s*.6+w*vec3(.9),a);}`})}
export function puffMat(c){return new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthWrite:false,uniforms:{...U,uCol:{value:lin(c)},uA:fl(1)},vertexShader:VERT,fragmentShader:`precision highp float;in vec3 vN,vP,vL;in vec2 vU;out vec4 o;uniform vec3 uCol,uSun,uL1,uFill,uSky2;uniform float uA;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float nv=max(dot(N,V),0.);o=vec4(uCol*(uSun*(.35+.4*max(dot(N,uL1),0.))+uFill*2.+uSky2*.3),pow(nv,1.6)*.62*uA);}`})}
// reine Leuchtfarbe (Billboards, Schweif, Glut)
export function glowMat(c,o={}){return new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthWrite:false,depthTest:o.dt??true,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{uCol:{value:lin(c,o.k??1)},uA:fl(1),uPw:fl(o.pw??2),uT:U.uT,uNz:U.uNz},vertexShader:'out vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`precision highp float;precision highp sampler3D;in vec2 vU;out vec4 o;uniform vec3 uCol;uniform float uA,uPw,uT;uniform sampler3D uNz;void main(){${o.frag||'float d=length(vU-.5)*2.;float a=pow(max(0.,1.-d),uPw);'}o=vec4(uCol*a*uA,1.);}`})}
// ---------- Geometrie
export const geo={
 sph:(r=1,w=32,h=20)=>new THREE.SphereGeometry(r,w,h),cyl:(a,b,h,s=24,o=false)=>new THREE.CylinderGeometry(a,b,h,s,1,o),box:(x,y,z,r=.04,s=2)=>new RoundedBoxGeometry(x,y,z,s,Math.min(r,x/2.01,y/2.01,z/2.01)),cap:(r,l,s=12)=>new THREE.CapsuleGeometry(r,l,6,s),tor:(R,r,a=12,b=36,arc=TAU)=>new THREE.TorusGeometry(R,r,a,b,arc),lathe:(p,s=36,a=0,l=TAU)=>new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(q[0],q[1])),s,a,l),cone:(r,h,s=16)=>new THREE.ConeGeometry(r,h,s),ico:(r,d=3)=>new THREE.IcosahedronGeometry(r,d),plane:(x,y,a=1,b=1)=>new THREE.PlaneGeometry(x,y,a,b),
 ext:(pts,d,o={})=>{const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1])));return new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:!!o.bev,bevelSize:o.bev||0,bevelThickness:o.bev||0,bevelSegments:2,curveSegments:12})}};
// parametrische Flaeche mit exakten Normalen
export function surf(fn,nu,nv){const P=[],N=[],UV=[],I=[],e=1e-3;const f=(u,v)=>{const p=fn(u,v);return V(p[0],p[1],p[2])};for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv,p=f(u,v);const v0=clamp(v,e,1-e);const du=f(u+e,v0).sub(f(u-e,v0)),dv=f(u,v0+e).sub(f(u,v0-e));const n=du.cross(dv).normalize();P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);UV.push(u,v)}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;I.push(a,b,d,a,d,c)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setIndex(I);return g}
const _m=new THREE.Matrix4(),_qq=new THREE.Quaternion(),_e=new THREE.Euler();
export function xf(g,p=[0,0,0],r=[0,0,0],s=1){const S=Array.isArray(s)?s:[s,s,s];_m.compose(V(...p),_qq.setFromEuler(_e.set(...r)),V(...S));g=g.clone();g.applyMatrix4(_m);return g}
// Liste [geom, farbe, pos, rot, scale, leuchten] -> ein Mesh mit Eckenfarben
export function bake(list,o={}){const gs=list.map(([g,c,p,r,s,em])=>{const q=xf(g,p,r,s);for(const k of Object.keys(q.attributes))if(!['position','normal','uv'].includes(k))q.deleteAttribute(k);const n=q.attributes.position.count;if(!q.attributes.uv)q.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(n*2),2));if(!q.index)q.setIndex([...Array(n).keys()]);const k=new THREE.Color(c),a=new Float32Array(n*4);for(let i=0;i<n;i++){a[i*4]=k.r;a[i*4+1]=k.g;a[i*4+2]=k.b;a[i*4+3]=em||0}q.setAttribute('acol',new THREE.BufferAttribute(a,4));return q});
 const g=mergeGeometries(gs);return cast(new THREE.Mesh(g,mat('#fff',{vcol:1,...o})),o.cast!==false)}
export const cast=(o,on=true)=>{o.traverse(q=>{if(on)q.layers.enable(1);else q.layers.disable(1)});return o};
export const mesh=(g,m,p=[0,0,0],r=[0,0,0],s=1,c=true)=>{const o=new THREE.Mesh(g,m);o.position.set(...p);o.rotation.set(...r);Array.isArray(s)?o.scale.set(...s):o.scale.setScalar(s);return cast(o,c)};
export const grp=(...c)=>{const g=new THREE.Group();c.forEach(q=>g.add(q));return g};
// biegsamer Schlauch (Arme, Beine, Ruessel) – quadratische Kurve
export class Tube{
 path(fn,r,ref=V(0,0,1)){const{n,k,P,N}=this,T=V(),B=V(),Q=V(),e=.006;let q=0;for(let j=0;j<=n;j++){const u=j/n,p=fn(u),a=fn(Math.max(0,u-e)),b=fn(Math.min(1,u+e));T.subVectors(b,a).normalize();if(j==0)B.crossVectors(T,ref);else B.crossVectors(T,Q);if(B.lengthSq()<1e-6)B.crossVectors(T,V(1,.1,0));B.normalize();Q.crossVectors(B,T).normalize();const R=r(u);for(let i=0;i<=k;i++){const t=i/k*TAU,cs=Math.cos(t),sn=Math.sin(t),nx=B.x*cs+Q.x*sn,ny=B.y*cs+Q.y*sn,nz=B.z*cs+Q.z*sn;N[q]=nx;N[q+1]=ny;N[q+2]=nz;P[q]=p.x+nx*R;P[q+1]=p.y+ny*R;P[q+2]=p.z+nz*R;q+=3}}this.g.attributes.position.needsUpdate=true;this.g.attributes.normal.needsUpdate=true;return this}
 constructor(m,n=14,k=12){this.n=n;this.k=k;const g=this.g=new THREE.BufferGeometry(),c=(n+1)*(k+1);this.P=new Float32Array(c*3);this.N=new Float32Array(c*3);g.setAttribute('position',new THREE.BufferAttribute(this.P,3));g.setAttribute('normal',new THREE.BufferAttribute(this.N,3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(c*2),2));const I=[];for(let j=0;j<n;j++)for(let i=0;i<k;i++){const a=j*(k+1)+i,b=a+1,d=a+k+1,e=d+1;I.push(a,d,b,b,d,e)}g.setIndex(I);this.o=cast(new THREE.Mesh(g,m));this.o.frustumCulled=false}
 set(a,c,b,r0,r1,ref=V(0,0,1)){const{n,k,P,N}=this,T=V(),B=V(),Q=V(),p=V();let q=0;for(let j=0;j<=n;j++){const u=j/n,w=1-u;p.set(0,0,0).addScaledVector(a,w*w).addScaledVector(c,2*w*u).addScaledVector(b,u*u);T.set(0,0,0).addScaledVector(a,-2*w).addScaledVector(c,2*w-2*u).addScaledVector(b,2*u).normalize();if(j==0)B.crossVectors(T,ref);else B.crossVectors(T,Q);if(B.lengthSq()<1e-6)B.crossVectors(T,V(1,.1,0));B.normalize();Q.crossVectors(B,T).normalize();const r=typeof r1=='function'?r1(u):lerp(r0,r1,u);for(let i=0;i<=k;i++){const t=i/k*TAU,cs=Math.cos(t),sn=Math.sin(t);const nx=B.x*cs+Q.x*sn,ny=B.y*cs+Q.y*sn,nz=B.z*cs+Q.z*sn;N[q]=nx;N[q+1]=ny;N[q+2]=nz;P[q]=p.x+nx*r;P[q+1]=p.y+ny*r;P[q+2]=p.z+nz*r;q+=3}}this.g.attributes.position.needsUpdate=true;this.g.attributes.normal.needsUpdate=true;this.T=T.clone();return this}}
// ---------- Himmel
export function skyMat(o={}){const d={};if(o.stars)d.STARS=1;if(o.clouds)d.CLOUDS=1;if(o.neb)d.NEB=1;return new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:true,depthFunc:THREE.LessEqualDepth,depthWrite:false,defines:d,uniforms:{uNz:U.uNz,uT:U.uT,uI:{value:new THREE.Matrix4()},uZ:{value:lin(o.zen||'#2f86e8')},uHo:{value:lin(o.hor||'#bfe6ff')},uGr:{value:lin(o.gnd||o.hor||'#bfe6ff')},uSd:{value:(o.sun||V(.3,.5,-.8)).clone().normalize()},uSc:{value:lin(o.sunc||'#fff2cc',o.suni??1)},uSz:{value:new THREE.Vector3(o.disc??.9994,o.glow??6,o.gk??.35)},uSt:fl(o.stars||0),uN1:{value:lin(o.n1||'#3a1e78',o.nk??1)},uN2:{value:lin(o.n2||'#0e3a78',o.nk??1)},uCl:{value:lin(o.cloudc||'#ffffff')},uPw:fl(o.pw??.6),uK:fl(1)},
 vertexShader:'out vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:`precision highp float;precision highp sampler3D;in vec2 q;out vec4 o;uniform mat4 uI;uniform vec3 uZ,uHo,uGr,uSd,uSc,uSz,uN1,uN2,uCl;uniform float uSt,uT,uPw,uK;uniform sampler3D uNz;
 vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
 float star(vec3 d,float sc,float th,float k){vec3 a=abs(d);vec2 u;float f;if(a.x>a.y&&a.x>a.z){u=d.yz/a.x;f=d.x>0.?1.:2.;}else if(a.y>a.z){u=d.xz/a.y;f=d.y>0.?3.:4.;}else{u=d.xy/a.z;f=d.z>0.?5.:6.;}vec2 g=u*sc,c=floor(g);vec3 h=h3(vec3(c+300.,f*17.));if(h.z<th)return 0.;vec2 r=g-c-.2-.6*h.xy;float b=(h.z-th)/(1.-th);return exp(-dot(r,r)*k/(.4+b*b*1.6))*(.25+b*b*1.4);}
 float nn(vec3 p){return texture(uNz,p/16.).x;}
 void main(){vec4 w=uI*vec4(q,1.,1.);vec3 d=normalize(w.xyz/w.w-cameraPosition);float y=d.y;vec3 c=y>0.?mix(uHo,uZ,pow(y,uPw)):mix(uHo,uGr,min(1.,-y*6.));
 #ifdef NEB
 float n=nn(d*3.+3.)*.55+nn(d*7.+9.)*.3+nn(d*15.)*.15;float m=nn(d*2.2+20.);c+=uN1*smoothstep(.45,.8,n)*1.3*smoothstep(.3,.7,m)+uN2*smoothstep(.5,.85,1.-n)*smoothstep(.35,.75,1.-m);
 #endif
 #ifdef STARS
 float s=star(d,46.,.72,260.)*1.1+star(d,96.,.7,120.)*.55;c+=uSt*s*mix(vec3(1.,.9,.8),vec3(.75,.88,1.),nn(d*60.))*2.2;
 #endif
 #ifdef CLOUDS
 if(y>.02){vec3 p=d/(y+.12);float n=nn(vec3(p.x*1.4+uT*.03,2.,p.z*1.4))*.55+nn(vec3(p.x*3.2,5.,p.z*3.2))*.3+nn(vec3(p.x*7.,8.,p.z*7.))*.15;c=mix(c,uCl,smoothstep(.5,.72,n)*.85*smoothstep(.02,.2,y));}
 #endif
 float sd=max(dot(d,uSd),0.);c+=uSc*(smoothstep(uSz.x,uSz.x+(1.-uSz.x)*.25,sd)*14.+pow(sd,uSz.y*40.)*uSz.z*2.+pow(sd,uSz.y)*uSz.z*.5);
 o=vec4(c*uK,1.);}`})}
// ---------- Renderer
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
const FSQ='out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Engine{
 constructor(scale=1){this.sc=scale;const w=this.w=Math.round(W*scale),h=this.h=Math.round(H*scale);const r=this.r=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,alpha:false});r.setPixelRatio(1);r.setSize(w,h,false);r.autoClear=false;r.outputColorSpace=THREE.LinearSRGBColorSpace;U.uNz.value=noiseTex();
  const mkS=n=>{const t=new THREE.WebGLRenderTarget(n,n,{depthTexture:new THREE.DepthTexture(n,n,THREE.UnsignedIntType)});t.depthTexture.compareFunction=THREE.LessEqualCompare;t.depthTexture.magFilter=t.depthTexture.minFilter=THREE.LinearFilter;return t};this.n1=2048;this.n2=1024;this.S1=mkS(this.n1);this.S2=mkS(this.n2);U.uS1.value=this.S1.depthTexture;U.uS2.value=this.S2.depthTexture;
  this.c1=new THREE.OrthographicCamera(-1,1,1,-1,.1,100);this.c2=this.c1.clone();this.c1.layers.set(1);this.c2.layers.set(1);
  this.dm=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.DoubleSide,vertexShader:`void main(){vec3 p=position;
  #ifdef USE_INSTANCING
  p=(instanceMatrix*vec4(p,1.)).xyz;
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:'precision lowp float;out vec4 o;void main(){o=vec4(1.);}',polygonOffset:true,polygonOffsetFactor:1.5,polygonOffsetUnits:4});this.dm.colorWrite=false;
  const T=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,...o});
  this.rt=T(w,h,{depthBuffer:true});this.acc=T(w,h);this.b=[4,8,16,32].map(d=>[T(Math.ceil(w/d),Math.ceil(h/d)),T(Math.ceil(w/d),Math.ceil(h/d))]);
  this.cam=new THREE.PerspectiveCamera(35,W/H,.05,6000);this.cam.layers.enable(1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),null);this.q.frustumCulled=false;this.qs=new THREE.Scene();this.qs.add(this.q);this.qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const S=(f,u,o={})=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,uniforms:u,vertexShader:FSQ,fragmentShader:'precision highp float;in vec2 u;out vec4 o;'+f,...o});
  this.mAdd=S('uniform sampler2D t;uniform float k;void main(){vec3 c=texture(t,u).rgb;o=vec4(min(c,vec3(24.))*k,k);}',{t:{value:null},k:fl(1)},{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation});
  this.mBr=S('uniform sampler2D t;uniform float th;void main(){vec3 c=texture(t,u).rgb;float m=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(th,th*2.2,m),1.);}',{t:{value:null},th:fl(1.1)});
  this.mBl=S('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture(t,u).rgb*.227;for(int i=1;i<5;i++){float w=i==1?.1946:i==2?.1216:i==3?.0541:.0162;c+=(texture(t,u+d*float(i)).rgb+texture(t,u-d*float(i)).rgb)*w;}o=vec4(c,1.);}',{t:{value:null},d:{value:new THREE.Vector2()}});
  this.mOut=S(`uniform sampler2D t,b0,b1,b2,b3;uniform float ex,bl,vg,sat,con,fade,sd;uniform vec3 lift,gain,fcol;uniform vec2 res;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec3 c=texture(t,u).rgb;c+=(texture(b0,u).rgb*.4+texture(b1,u).rgb*.5+texture(b2,u).rgb*.6+texture(b3,u).rgb*.7)*bl;c*=ex;
  float m=max(max(c.r,c.g),max(c.b,1e-5)),y=m<.6?m:.6+.4*(1.-exp(-(m-.6)/.4));c*=y/m;c=mix(c,vec3(y),smoothstep(1.2,6.,m)*.6);
  c=pow(max(c,0.),vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=mix(c,c*c*(3.-2.*c),con);c=c*gain+lift*(1.-c);
  vec2 q=(u-vec2(.5,.52))*vec2(.95,1.05);c*=1.-vg*smoothstep(.32,.78,length(q));c=mix(c,fcol,fade);c+=(h(u*res+sd)-.5)*.014;o=vec4(c,1.);}`,
  {t:{value:null},b0:{value:null},b1:{value:null},b2:{value:null},b3:{value:null},ex:fl(1),bl:fl(.5),vg:fl(.35),sat:fl(1.12),con:fl(.35),fade:fl(0),sd:fl(0),lift:v3(),gain:{value:V(1,1,1)},fcol:v3(),res:{value:new THREE.Vector2(w,h)}});
 }
 pass(m,rt,clear=true){this.q.material=m;this.r.setRenderTarget(rt);if(clear)this.r.clear();this.r.render(this.qs,this.qc)}
 shadow(cam,rt,scene,dir,f,R,U1,n){cam.left=-R;cam.right=R;cam.top=R;cam.bottom=-R;cam.near=.1;cam.far=R*6;cam.position.copy(f).addScaledVector(dir,R*3);cam.up.set(Math.abs(dir.y)>.98?1:0,Math.abs(dir.y)>.98?0:1,0);cam.lookAt(f);cam.updateProjectionMatrix();cam.updateMatrixWorld();U1.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);scene.overrideMaterial=this.dm;this.r.setRenderTarget(rt);this.r.clear();this.r.render(scene,cam);scene.overrideMaterial=null}
 // shot: {scene, L (Licht), update(t)->{pos,look,fov,roll,focus,ap,f(Schattenmitte),R(Schattenradius)}}
 frame(shot,times,o={}){const N=times.length,r=this.r,L=shot.L;r.setRenderTarget(this.acc);r.setClearColor(0,0);r.clear();const cam=this.cam;let st;
  
  for(let i=0;i<N;i++){PASS.i=i;PASS.n=N;const t=times[i];U.uT.value=t;U.uSeed.value=((i+1)*.61803398875)%1;st=shot.update(t);const LL=st.L||L;shot.scene.updateMatrixWorld();
   // Kamera
   cam.fov=st.fov||35;cam.near=st.near||.05;cam.far=st.far||6000;cam.position.copy(st.pos);cam.up.set(Math.sin(st.roll||0),Math.cos(st.roll||0),0);cam.lookAt(st.look);cam.updateProjectionMatrix();const jx=N>1?halton(i+1,2)-.5:0,jy=N>1?halton(i+1,3)-.5:0,g=1.25;const pe=cam.projectionMatrix.elements;pe[8]+=jx*g*2/this.w;pe[9]+=jy*g*2/this.h-(st.shift??.14);
   if(st.ap&&N>1){const a=TAU*halton(i+1,5)+i*2.4,q=Math.sqrt((i+.5)/N)*st.ap,F=st.focus||V().subVectors(st.look,st.pos).length(),lx=Math.cos(a)*q,ly=Math.sin(a)*q;cam.updateMatrixWorld();const ax=V().setFromMatrixColumn(cam.matrixWorld,0),ay=V().setFromMatrixColumn(cam.matrixWorld,1);cam.position.addScaledVector(ax,lx).addScaledVector(ay,ly);pe[8]-=pe[0]*lx/F;pe[9]-=pe[5]*ly/F}
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
   // Licht: eine Sonnen- und eine Himmelsrichtung je Durchgang
   const sun=LL.sun.clone().normalize(),sx=V().crossVectors(sun,Math.abs(sun.y)>.9?V(1,0,0):V(0,1,0)).normalize(),sy=V().crossVectors(sx,sun);const sa=TAU*halton(i+1,3)+1.1,sr=Math.sqrt((i+.5)/N)*(LL.ang??.05);const d1=sun.clone().addScaledVector(sx,Math.cos(sa)*sr).addScaledVector(sy,Math.sin(sa)*sr).normalize();
   const k=N>1?((i*0.61803398875)%1):0,yy=N>1?lerp(.16,1,((i+.5)/N)):.8,ph=TAU*k*1+.7+i*2.39996,q=Math.sqrt(1-yy*yy),d2=V(Math.cos(ph)*q,yy,Math.sin(ph)*q);if(LL.up){d2.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),LL.up.clone().normalize()))}
   U.uL1.value.copy(d1);U.uL2.value.copy(d2);U.uSun.value.copy(LL.sunc);U.uSky2.value.copy(LL.hor).lerp(LL.zen,yy).multiplyScalar(N>1?1.72:1.25);U.uFill.value.copy(LL.fill);U.uGnd.value.copy(LL.gnd);U.uRim.value.copy(LL.rim);U.uRd.value.copy(LL.rd||V(-.5,.5,-.7)).normalize();U.uEnv.value.copy(LL.env||LL.hor);U.uFog.value.set(...(LL.fog||[0,0,0,0]));
   const f=st.f||st.look,R=st.R||6;U.uBias.value.set(R*2/this.n1*1.6,R*2/this.n2*1.6);U.uSoft.value.set(1.1/this.n1,2.6/this.n2);
   this.shadow(this.c1,this.S1,shot.scene,d1,f,R,U.uM1,this.n1);this.shadow(this.c2,this.S2,shot.scene,d2,f,R*1.15,U.uM2,this.n2);
   if(shot.sky){shot.sky.material.uniforms.uI.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse)}
   r.setRenderTarget(this.rt);r.clear();r.render(shot.scene,cam);this.mAdd.uniforms.t.value=this.rt.texture;this.mAdd.uniforms.k.value=1/N;this.pass(this.mAdd,this.acc,false)}
  // Bloom
  const G={...((st.L||L).post||{}),...(st.post||{})};this.mBr.uniforms.t.value=this.acc.texture;this.mBr.uniforms.th.value=G.th??1.15;this.pass(this.mBr,this.b[0][0]);let src=this.b[0][0];this.b.forEach(([a,b],i)=>{this.mBl.uniforms.t.value=src.texture;this.mBl.uniforms.d.value.set(1/a.width,0);this.pass(this.mBl,b);this.mBl.uniforms.t.value=b.texture;this.mBl.uniforms.d.value.set(0,1/a.height);this.pass(this.mBl,a);src=a});
  const o2=this.mOut.uniforms;o2.t.value=this.acc.texture;[0,1,2,3].forEach(i=>o2['b'+i].value=this.b[i][0].texture);o2.ex.value=G.ex??1;o2.bl.value=G.bl??.45;o2.vg.value=G.vg??.35;o2.sat.value=G.sat??1.12;o2.con.value=G.con??.35;o2.lift.value.copy(G.lift||V());o2.gain.value.copy(G.gain||V(1,1,1));o2.fade.value=G.fade||0;o2.fcol.value.copy(G.fcol||V());o2.sd.value=(times[0]*30%97)*.37;this.pass(this.mOut,null);return st}
}
export function addSky(scene,o){const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),skyMat(o));m.frustumCulled=false;m.renderOrder=1000;m.layers.disable(1);scene.add(m);return m}
