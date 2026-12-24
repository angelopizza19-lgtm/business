// Der Stick-Tales-Held in 3D. Einheiten der Figur: Kopf-Radius 1.05, Gesamthoehe 4.7 -> Gruppe skaliert auf Meter
import {THREE,V,TAU,INK,clamp,lerp,E,seg,wob,rng,mk,mat,glassMat,geo,surf,bake,mesh,grp,cast,Tube,lin,mixc,U,PASS} from './core.js';
export const MOOD={happy:{b:-.15,by:6,eye:1,lid:0,pu:1,sm:1,mw:34,mo:.25},joy:{b:-.2,by:16,eye:1.1,lid:0,pu:1.15,sm:1,mw:42,mo:.75},grin:{b:-.1,by:10,eye:1.04,lid:.08,pu:1.1,sm:1,mw:40,mo:.32},
 neutral:{b:0,by:0,eye:1,lid:.1,pu:1,sm:.15,mw:24,mo:0},dead:{b:0,by:-6,eye:1,lid:.52,pu:.85,sm:-.05,mw:26,mo:0},shock:{b:-.3,by:24,eye:1.3,lid:0,pu:.55,sm:-.1,mw:20,mo:.6},scream:{b:-.45,by:26,eye:1.34,lid:0,pu:.45,sm:-.25,mw:38,mo:1.15},
 worry:{b:-.6,by:6,eye:1.08,lid:.05,pu:.8,sm:-.75,mw:28,mo:.12},angry:{b:.6,by:-8,eye:1,lid:.2,pu:.8,sm:-.6,mw:30,mo:.1},strain:{b:.55,by:-10,eye:.95,lid:.22,pu:.78,sm:-.45,mw:24,mo:.05},sleep:{b:0,by:0,eye:1,lid:1,pu:1,sm:.35,mw:16,mo:.12},smug:{b:.15,by:8,eye:1,lid:.38,pu:1,sm:1,mw:32,mo:0},focus:{b:.25,by:-2,eye:1,lid:.2,pu:.95,sm:-.1,mw:16,mo:.05},pre:{b:-.35,by:14,eye:1.05,lid:.45,pu:.9,sm:-.3,mw:20,mo:.45}};
export const mood=(a,b,u=0)=>{const A=typeof a=='string'?MOOD[a]:a;if(!b)return{...A};const B=typeof b=='string'?MOOD[b]:b,o={};for(const k in A)o[k]=lerp(A[k],B[k],clamp(u));return o};
export const blinkAt=(t,s=0)=>{const p=2.6+((s*37)%10)/8,q=(((t+s*1.37+1.1)%p)+p)%p;return q<.14?Math.sin(q/.14*Math.PI):0};
const FS=1.3,PX=1024,K=PX/(FS*200); // 100 Einheiten = 1.0 Kopfeinheit
function drawFace(c,m,o){const PX=c.canvas.width,K=PX/(FS*200);c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,PX,PX);c.setTransform(K,0,0,K,PX/2,PX/2);c.lineCap=c.lineJoin='round';const lk=o.look||[0,0],lw=5.2,lid=clamp(Math.max(m.lid,o.blink||0)),ex=37,ey=-8,ink=o.ink||'#2a1b22';
 const EL=[];for(const s of[-1,1]){const rx=25*m.eye,ry=33*m.eye,x=s*ex,y=ey;let L=lid;if(o.wink===s)L=1;EL.push([x/100,-y/100,rx/100,L>.9?0:ry/100]);
  if(o.bags){c.strokeStyle='#c99a90';c.lineWidth=3.5;for(let k=0;k<o.bags;k++){c.beginPath();c.arc(x,y+ry*.55+k*6,rx*.9,.25*Math.PI,.75*Math.PI);c.stroke()}}
  if(L>.93){c.beginPath();c.moveTo(x-rx,y+4);c.quadraticCurveTo(x,y+20,x+rx,y+4);c.strokeStyle=ink;c.lineWidth=lw+2;c.stroke()}
  else{c.save();c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=o.red?mixc('#ffffff','#ffc4c0',o.red):'#fff';c.fill();c.clip();if(o.red){c.strokeStyle='#e0463e';c.lineWidth=1.6;c.globalAlpha=o.red;for(let k=0;k<7;k++){const a=k/7*TAU+s;c.beginPath();c.moveTo(x+Math.cos(a)*rx,y+Math.sin(a)*ry);c.quadraticCurveTo(x+Math.cos(a+.2)*rx*.8,y+Math.sin(a+.2)*ry*.8,x+Math.cos(a-.05)*rx*.62,y+Math.sin(a-.05)*ry*.62);c.stroke()}c.globalAlpha=1}
   const px=x+lk[0]*11-s*(o.cross||0)*10*m.eye,py=y-lk[1]*14*Math.max(1,m.eye*.85),pr=16.5*m.pu;const D=(X,Y,R,f)=>{c.beginPath();c.arc(X,Y,R,0,TAU);c.fillStyle=f;c.fill()};D(px,py,pr,'#17121d');D(px,py+pr*.25,pr*.72,'#2b2338');D(px,py,pr*.55,'#17121d');D(px-pr*.33,py-pr*.38,pr*.34,'#fff');D(px+pr*.35,py+pr*.35,pr*.15,'#ffffffaa');
   if(L>.02){const ly=y-ry+2*ry*L;c.fillStyle=o.lidc||'#f0cdb2';c.fillRect(x-rx-4,y-ry-6,2*rx+8,ly-(y-ry)+6);c.beginPath();c.moveTo(x-rx-4,ly);c.lineTo(x+rx+4,ly);c.strokeStyle=ink;c.lineWidth=lw+1;c.stroke()}
   if(o.lowlid){const ly=y+ry-2*ry*o.lowlid;c.fillStyle=o.lidc||'#f0cdb2';c.fillRect(x-rx-4,ly,2*rx+8,2*ry);c.beginPath();c.moveTo(x-rx-4,ly);c.lineTo(x+rx+4,ly);c.strokeStyle=ink;c.lineWidth=lw;c.stroke()}
   c.restore();c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.strokeStyle=ink;c.lineWidth=lw;c.stroke()}}
 if(o.blush!==0){for(const s of[-1,1]){const g=c.createRadialGradient(s*66,30,0,s*66,30,22);g.addColorStop(0,`rgba(255,120,100,${o.blush??.5})`);g.addColorStop(1,'rgba(255,120,100,0)');c.fillStyle=g;c.fillRect(s*66-24,6,48,48)}}
 if(o.under)o.under(c,m,o);
 // Mund
 const vz=(o.talk>.03&&o.vz)||[1,1],mo=clamp(m.mo*(o.talk>.03?lerp(1,vz[0],.8):1)+(o.talk||0)*vz[0]*1.05,0,1.4),mw=m.mw*vz[1]*(1-.1*(o.talk||0)),my=44+(o.my||0),mx=(o.mx||0);c.strokeStyle=ink;
 if(mo<.07){const sk=(o.smirk||0)*13;c.beginPath();c.moveTo(mx-mw,my-m.sm*7+sk*.4);c.quadraticCurveTo(mx,my+m.sm*13,mx+mw,my-m.sm*7-sk);c.lineWidth=lw+1;c.stroke()}
 else{const up=my-m.sm*8,h=14+mo*42,P=new Path2D();P.moveTo(mx-mw,up);P.quadraticCurveTo(mx,up+m.sm*12-(m.sm<.3?14*mo:0),mx+mw,up);P.bezierCurveTo(mx+mw*1.12,up+h*.95,mx+mw*.5,up+h+4,mx,up+h+4);P.bezierCurveTo(mx-mw*.5,up+h+4,mx-mw*1.12,up+h*.95,mx-mw,up);P.closePath();c.fillStyle='#5b1322';c.fill(P);c.save();c.clip(P);c.beginPath();c.ellipse(mx,up+h+4,mw*.7,h*.42,0,0,TAU);c.fillStyle='#f2707c';c.fill();if((m.sm>.2||mo>.8)&&!o.noteeth){c.fillStyle='#fff';c.beginPath();c.roundRect(mx-mw*.72,up-6,mw*1.44,15+(o.gap?4:0),5);c.fill();if(o.gap){c.fillStyle='#5b1322';c.fillRect(mx-7,up-8,15,28)}}c.restore();c.lineWidth=lw;c.stroke(P)}
 // Brauen
 for(const s of[-1,1]){const ry=33*m.eye,x=s*ex,by=-8-ry-11-m.by*.5-(o.browUp&&s==o.browUp?13:0),an=-m.b*s*.75;c.save();c.translate(x,by);c.rotate(an);c.beginPath();c.moveTo(-20,4);c.quadraticCurveTo(0,-6,20,4);c.strokeStyle=o.brow||'#6b3f27';c.lineWidth=o.browW||10;c.stroke();c.restore()}
 if(o.mustache)o.mustache(c,my);if(o.over)o.over(c,m,o);
 if(o.sweat){for(const[X,Y,k]of[[88,-30,1],[-90,-8,.75]]){c.save();c.translate(X,Y+((o.sweat*1.3+k)%1)*46);c.scale(k,k);c.beginPath();c.moveTo(0,-16);c.bezierCurveTo(13,4,10,15,0,15);c.bezierCurveTo(-10,15,-13,4,0,-16);c.fillStyle='#8fd8ff';c.fill();c.strokeStyle='#3d8fc4';c.lineWidth=2.5;c.stroke();c.restore()}}
 return EL}
const ribs=(R,y,th,h,n,amp)=>surf((u,v)=>{const a=u*TAU,b=v*TAU,k=1-amp*(.5-.5*Math.cos(a*n));const r=R+Math.cos(b)*th*k;return[Math.sin(a)*r,y+Math.sin(b)*h,Math.cos(a)*r]},n*6,12);
const pomG=(c,seed=4,n=54)=>{const r=rng(seed),L=[];for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,q=Math.sqrt(1-y*y),a=i*2.39996,k=.2+r()*.03;L.push([geo.sph(.085+r()*.03,8,6),mixc(c,'#ffffff',r()*.22),[Math.cos(a)*q*k,y*k,Math.sin(a)*q*k]])}L.push([geo.sph(.2,12,8),c]);return L};
export class Hero{
 constructor(o={}){o=this.o={skin:'#ffe9d3',top:'#8f93a6',pants:'#39405e',shoe:'#ff6f3a',hat:'#12a090',pom:'#ff6f3a',hair:'#6b3f27',s:.3617,rim:.7,...o};const R=o.rim;
  const g=this.g=new THREE.Group(),sq=this.sq=new THREE.Group();g.add(sq);g.scale.setScalar(o.s);
  const cl=(c,p=[7,.35,.16,0])=>mat(c,{pat:'cloth',p,sp:.05,gl:12,rim:R}),skin=c=>mat(c,{sp:.18,gl:26,rim:R*.8,sss:.55});this.mSkin=skin(o.skin);const mTop=this.mTop=cl(o.top),mPant=this.mPant=cl(o.pants),mD=cl(mixc(o.top,'#1b1030',.22));
  // Rumpf
  const T=this.torso=new THREE.Group();sq.add(T);const prof=[[0,-.2],[.3,-.19],[.47,-.13],[.55,0],[.585,.2],[.57,.5],[.53,.8],[.47,1.02],[.38,1.16],[.22,1.25],[0,1.28]];
  T.add(mesh(geo.lathe(prof,32),mTop,[0,0,0],[0,0,0],[1,1,.82]));T.add(mesh(ribs(.505,-.1,.075,.11,34,.3),mD,[0,0,0],[0,0,0],[1.02,1,.86]));
  if(!o.notorso){const tr=y=>{for(let i=1;i<prof.length;i++)if(y<=prof[i][1]){const[a,b]=[prof[i-1],prof[i]];return lerp(a[0],b[0],(y-a[1])/(b[1]-a[1]))}return 0};
   const pocket=(x0,x1,y0,y1,out)=>surf((u,v)=>{const y=lerp(y0,y1,v),ha=v<.4?x0:lerp(x0,x1,E.io2((v-.4)/.6)),q=(u*2-1),a=q*ha,ed=Math.min(1,(1-Math.abs(q))*7,(1-v)*7,v*7),r=tr(y)+out*Math.sin(clamp(ed)*Math.PI/2)-.004;return[Math.sin(a)*r,y,Math.cos(a)*r*.82]},24,14);
   T.add(mesh(pocket(.66,.4,-.02,.5,.05),mTop));T.add(mesh(pocket(.69,.43,-.045,.525,.022),mD));
   T.add(mesh(geo.tor(.44,.17,12,30),mTop,[0,1.2,-.04],[Math.PI/2+.16,0,0],[1.08,.95,.95]));T.add(mesh(geo.sph(.42,20,14),mTop,[0,1.02,-.42],[.35,0,0],[1.05,.95,.5]));
   this.str=[-1,1].map(s=>{const q=grp(mesh(geo.cap(.028,.42,8),mat('#ffffff',{sp:.1}),[0,-.24,0]),mesh(geo.sph(.045,10,8),mat('#ffffff'),[0,-.48,0]));q.position.set(s*.15,1.08,.45);q.rotation.x=-.1;T.add(q);return q})}
  if(o.torso)o.torso(T,this);
  // Glieder
  this.arms=[-1,1].map(s=>{const t=new Tube(o.sleeve?cl(o.sleeve):mTop,12,12);sq.add(t.o);const cu=mesh(geo.tor(.125,.055,10,20),mD);sq.add(cu);const h=this.hand(s);sq.add(h);return{t,cu,h,s}});
  this.legs=[-1,1].map(s=>{const t=new Tube(mPant,10,12);sq.add(t.o);const sh=this.shoe(s,o.shoe);sq.add(sh);return{t,sh,s}});
  // Kopf
  const Hd=this.head=new THREE.Group();sq.add(Hd);this.cv=mk(o.px||PX,o.px||PX);this.cx=this.cv.getContext('2d',{willReadFrequently:true});this.ft=new THREE.CanvasTexture(this.cv);this.ft.colorSpace=THREE.SRGBColorSpace;this.ft.generateMipmaps=true;this.ft.minFilter=THREE.LinearMipmapLinearFilter;this.ft.anisotropy=4;
  const e=()=>({value:new THREE.Vector4(0,0,.2,.2)});this.fm=mat(o.skin,{pat:'face',sp:.16,gl:22,rim:R,sss:.55,u:{uFace:{value:this.ft},uE1:e(),uE2:e(),uFs:{value:FS},uHair:{value:lin(o.hair)},uHl:{value:new THREE.Vector4(...(o.bald?[0,0,0,9]:[1.1,.32,.55,.62]))}}});Hd.add(mesh(geo.sph(1.05,56,40),this.fm,[0,0,0],[0,0,0],[1.02,.98,1]));
  if(!o.bald)for(const s of[-1,1])for(const[x,y,z,r]of[[.93,.36,.3,.5],[.98,.28,.12,.25],[.97,.24,-.1,0]])Hd.add(mesh(geo.sph(.12,10,8),mat(o.hair,{rim:R*.6}),[s*x,y,z],[.2,0,s*(r+.2)],[.7,1.7,1]));
  this.hatG=new THREE.Group();Hd.add(this.hatG);if(o.makeHat)o.makeHat(this.hatG,this);else if(o.hat){const H=this.hatG;H.rotation.x=-.2;H.position.y=.04;const hm=this.mHat=mat(o.hat,{pat:'knit',p:[20,.35,26,.3],sp:.03,gl:8,rim:R});
   H.add(mesh(surf((u,v)=>{const a=u*TAU,b=v*Math.PI/2,r=1.1*Math.pow(Math.cos(b),.72)*(1-.012*(.5-.5*Math.cos(a*20))),y=.52+1.12*Math.pow(Math.sin(b),1.05);return[Math.sin(a)*r,y,Math.cos(a)*r]},80,16),hm));H.add(mesh(ribs(1.09,.55,.1,.19,40,.3),mat(mixc(o.hat,'#ffffff',.1),{pat:'knit',p:[40,.5,4,.3],sp:.03,rim:R})));this.pom=bake(pomG(o.pom),{sp:.04,rim:R});this.pom.position.set(0,1.78,0);this.pom.scale.setScalar(1.22);H.add(this.pom)}
  if(o.front)o.front(Hd,this);
  if(o.helmet){this.glass=mesh(geo.sph(1.72,48,32),glassMat(),[0,.42,0],[0,0,0],1,false);this.glass.renderOrder=20;Hd.add(this.glass);sq.add(this.ring=mesh(geo.tor(.74,.11,12,36),mat('#e8ecf4',{sp:.6,gl:60,rim:R}),[0,2.18,0],[Math.PI/2,0,0]))}
  if(o.pack){T.add(bake([[geo.box(.8,.9,.4,.12,3),'#e9edf5',[0,.62,-.68]],[geo.cap(.15,.6,14),'#ff6f3a',[-.24,.66,-.92]],[geo.cap(.15,.6,14),'#ff6f3a',[.24,.66,-.92]],[geo.box(.5,.08,.1),'#39405e',[0,.95,-.93]]],{sp:.4,gl:40,rim:R}))}
  this.pose({})}
 hand(s){const L=[[geo.sph(.165,16,12),'#fff',[0,.06,0],[0,0,0],[1,1.05,.72]]];const g=new THREE.Group();g.add(mesh(geo.sph(.165,18,14),this.mSkin,[0,.07,0],[0,0,0],[1,1.05,.74]));const f=this.f=[];const F=[];for(const[a,l,x]of[[-.42,.17,-.09],[0,.2,0],[.42,.17,.09]]){const q=mesh(geo.cap(.054,l,10),this.mSkin,[0,l*.5,0]);const w=grp(q);w.position.set(x,.17,0);w.userData.a=a;g.add(w);F.push(w)}const th=grp(mesh(geo.cap(.054,.12,10),this.mSkin,[0,.07,0]));th.position.set(-s*.13,.05,.03);th.userData.a=s*.95;th.userData.th=1;g.add(th);F.push(th);g.userData.F=F;return g}
 shoe(s,c){const g=new THREE.Group();g.add(bake([[surf((u,v)=>{const a=u*TAU,y=v,fr=Math.cos(a)>0?1:0;const lx=.2*Math.pow(Math.max(0,1-Math.pow(y,2.6)),.5)+.012,lz=(fr?.36*Math.pow(Math.max(0,1-Math.pow(y,1.5)),.62)+.02:.19*Math.pow(Math.max(0,1-Math.pow(y,4)),.5)+.01);return[Math.sin(a)*lx,.05+y*.29,Math.cos(a)*lz]},28,10),c],[geo.sph(.2,20,8),'#ffffff',[0,.05,.09],[0,0,0],[1.1,.32,1.95]],[geo.box(.17,.03,.035,.012),'#ffffff',[0,.285,.1],[.55,0,0]],[geo.box(.17,.03,.035,.012),'#ffffff',[0,.24,.17],[.6,0,0]],[geo.tor(.13,.035,8,16),mixc(c,'#1b1030',.25),[0,.31,-.02],[Math.PI/2,0,0]]],{sp:.28,gl:34,rim:this.o.rim}));return g}
 face(p){if(PASS.i!==0&&this.faced)return;this.faced=1;const m=p.m||mood('neutral'),o={...(this.o.faceO||{}),look:p.look,blink:p.noblink?0:(p.blink??blinkAt(p.t||0,this.o.seed||0)),talk:p.talk,vz:p.vz,sweat:p.sweat,smirk:p.smirk,browUp:p.browUp,wink:p.wink,...(p.fo||{})};const E=drawFace(this.cx,m,o);this.ft.needsUpdate=true;const u=this.fm.uniforms;u.uE1.value.set(...E[0]);u.uE2.value.set(...E[1])}
 pose(p){this.p=p;const{g,sq}=this,o=this.o,q=p.sq||0,br=Math.sin((p.t||0)*3.1+(o.seed||0))*.02;if(p.pos)g.position.set(...p.pos);
  const pv=p.piv??2.1;sq.position.set(0,pv,0);sq.rotation.set(p.rx||0,p.ry||0,p.rz||0,'YXZ');sq.scale.set(1+q*.5,1-q*.7,1+q*.5);
  // alles relativ zum Drehpunkt
  const L=p.lean||[0,0],hy=.92+(p.hip||0),hp=V(p.hx||0,hy-pv,p.hz||0),sh=V(hp.x+L[0]*1.1,hp.y+1.2+br,hp.z+L[1]*1.1),hd=V(hp.x+L[0]*1.55+(p.hdx||0),hp.y+2.3+br*1.4+(p.hdy||0),hp.z+L[1]*1.7+(p.hdz||0));
  this.torso.position.copy(hp);this.torso.rotation.set(Math.atan2(sh.z-hp.z,1.2),p.ty||0,-Math.atan2(sh.x-hp.x,1.2));
  this.head.position.copy(hd);const hr=p.hr||[0,0,0];this.head.rotation.set(hr[0]+L[1]*.2,hr[1],hr[2]-L[0]*.2,'YXZ');if(this.ring){this.ring.position.set(lerp(sh.x,hd.x,.35),hp.y+1.3,lerp(sh.z,hd.z,.3));this.ring.rotation.set(Math.PI/2+hr[0]*.4,hr[2]*.4,0)}
  if(this.pom){const w=p.pom||[0,0,0];this.pom.position.set(w[0]*.25,1.78+w[1]*.16,w[2]*.25);this.pom.rotation.set(w[2]*.5,0,-w[0]*.5)}
  if(this.str)this.str.forEach((s,i)=>{s.rotation.x=-.12-(p.str||0)*1.4;s.rotation.z=(p.strx||0)});
  const cs=Math.cos(p.ty||0),sn=Math.sin(p.ty||0);
  this.arms.forEach((a,i)=>{const s=a.s,h=(s<0?p.lh:p.rh)||[s*.74,1.04+br,.12],S=V(sh.x+s*.43*cs,sh.y-.06,sh.z-s*.43*sn),Hn=V(h[0],h[1]-pv,h[2]||0),d=V().subVectors(Hn,S),ln=d.length()||1e-3,len=1.28,sl=Math.sqrt(Math.max(0,len*len-ln*ln))*.62+.04;const bd=V(...((s<0?p.lb:p.rb)||[s*.75,-.35,-.6])).normalize();bd.addScaledVector(d,-bd.dot(d)/(ln*ln)).normalize();const C=V().addVectors(S,Hn).multiplyScalar(.5).addScaledVector(bd,sl);
   const wr=V().subVectors(Hn,C).normalize();const W2=Hn.clone().addScaledVector(wr,-.06);a.t.set(S,C,W2,.155,.12,V(0,.2,1));a.cu.position.copy(W2);a.cu.quaternion.setFromUnitVectors(V(0,0,1),a.t.T);a.h.position.copy(Hn);
   const Q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),wr);const tw=(s<0?p.lt:p.rt)||0;a.h.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,1,0),tw));if((s<0?p.lq:p.rq)){a.h.rotation.set(...(s<0?p.lq:p.rq))}const op=(s<0?p.lo:p.ro)??p.open??.35;for(const f of a.h.userData.F){const A=f.userData.a;f.rotation.set(f.userData.th?.1:(1-op)*1.9,0,-A*(.25+op*1.15));f.scale.setScalar(f.userData.th?1:lerp(.82,1,op))}});
  this.legs.forEach(l=>{const s=l.s,f=(s<0?p.lf:p.rf)||[s*.27,0,0],An=V(f[0],f[1]+.3-pv,(f[2]||0)-.02),Hp=V(hp.x+s*.21,hp.y+.02,hp.z),d=V().subVectors(An,Hp),ln=d.length(),len=1.0,sl=Math.sqrt(Math.max(0,len*len-ln*ln))*.72;const bd=V(...((s<0?p.lk:p.rk)||[s*.28,.1,1])).normalize();bd.addScaledVector(d,-bd.dot(d)/(ln*ln)).normalize();const C=V().addVectors(Hp,An).multiplyScalar(.5).addScaledVector(bd,sl);l.t.set(Hp,C,An,.2,.14,V(1,0,.2));l.sh.position.set(f[0],f[1]-pv,f[2]||0);l.sh.rotation.set(f[3]||0,(f[4]??s*.28),f[5]||0,'YXZ')});return this}
}
