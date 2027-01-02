// Figuren und Grundformen, uebernommen aus der Toon-Engine des Skills stick-tales-videos (Querformat 1920x1080).
const W=1920,H=1080,INK='#1b1524',TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), lerp=(a,b,u)=>a+(b-a)*u;
const E={lin:u=>u,out:u=>1-Math.pow(1-u,3),in:u=>u*u*u,io:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,
 back:u=>1+2.7*Math.pow(u-1,3)+1.7*Math.pow(u-1,2),
 el:u=>u<=0?0:u>=1?1:Math.pow(2,-10*u)*Math.sin((u*10-.75)*TAU/3)+1,
 bo:u=>{const n=7.5625,d=2.75;return u<1/d?n*u*u:u<2/d?n*(u-=1.5/d)*u+.75:u<2.5/d?n*(u-=2.25/d)*u+.9375:n*(u-=2.625/d)*u+.984375}};
const seg=(t,a,b,e='out')=>E[e](clamp((t-a)/(b-a)));
function key(t,ks){ if(t<=ks[0][0])return ks[0][1]; for(let i=1;i<ks.length;i++){ if(t<ks[i][0]){const [t0,v0]=ks[i-1],[t1,v1,e]=ks[i];const u=E[e||'io']((t-t0)/(t1-t0));return Array.isArray(v0)?v0.map((v,j)=>lerp(v,v1[j],u)):lerp(v0,v1,u);} } return ks[ks.length-1][1]; }
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const wob=(t,f=1,s=0)=>(Math.sin(t*f*TAU+s*7.1)+.6*Math.sin(t*f*1.73*TAU+s*3.3)+.3*Math.sin(t*f*2.9*TAU+s))/1.9;
const hex=(h)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mixc=(a,b,u)=>{a=hex(a);b=hex(b);return '#'+a.map((v,i)=>Math.round(lerp(v,b[i],u)).toString(16).padStart(2,'0')).join('')};
const dark=(c,u=.25)=>mixc(c,'#1b1030',u), light=(c,u=.3)=>mixc(c,'#ffffff',u);
function mk(w,h){const k=document.createElement('canvas');k.width=w;k.height=h;return k}
const cache={}; function once(k,w,h,fn){ if(!cache[k]){const q=mk(w,h);fn(q.getContext('2d'),w,h);cache[k]=q} return cache[k] }
function blurred(k,w,h,px,fn){return once(k,w,h,(c)=>{const q=mk(w,h);fn(q.getContext('2d'),w,h);c.filter=`blur(${px}px)`;c.drawImage(q,-px,-px,w+2*px,h+2*px);})}
// ---------- shapes
function ps(c,fill,stroke=INK,lw=8){ if(fill){c.fillStyle=fill;c.fill()} if(stroke&&lw){c.strokeStyle=stroke;c.lineWidth=lw;c.lineJoin='round';c.lineCap='round';c.stroke()} }
function circ(c,x,y,r,f,s=INK,lw=8){c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);ps(c,f,s,lw)}
function ell(c,x,y,rx,ry,f,s=INK,lw=8,rot=0){c.beginPath();c.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),rot,0,TAU);ps(c,f,s,lw)}
function rr(c,x,y,w,h,r,f,s=INK,lw=8){c.beginPath();c.roundRect(x,y,w,h,r);ps(c,f,s,lw)}
function poly(c,p,f,s=INK,lw=8,close=true){c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));if(close)c.closePath();ps(c,f,s,lw)}
function line(c,p,s=INK,lw=8){poly(c,p,null,s,lw,false)}
function curve(c,x0,y0,cx,cy,x1,y1,s=INK,lw=8){c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(cx,cy,x1,y1);ps(c,null,s,lw)}
function lg(c,x0,y0,x1,y1,...st){const g=c.createLinearGradient(x0,y0,x1,y1);st.forEach((s,i)=>g.addColorStop(i/(st.length-1),s));return g}
function rg(c,x,y,r,...st){const g=c.createRadialGradient(x,y,0,x,y,r);st.forEach((s,i)=>g.addColorStop(i/(st.length-1),s));return g}
function glow(c,x,y,r,col,a=1){c.save();c.globalAlpha*=a;c.globalCompositeOperation='screen';c.fillStyle=rg(c,x,y,r,col,col+'55',col+'00');c.fillRect(x-r,y-r,2*r,2*r);c.restore()}
const at=(c,x,y,rot,sx,sy,fn)=>{c.save();c.translate(x,y);if(rot)c.rotate(rot);c.scale(sx,sy);fn(c);c.restore()};
function shadow(c,x,y,rx,a=.28){c.save();c.fillStyle=rg(c,0,0,1,`rgba(20,10,45,${a})`,`rgba(20,10,45,${a*.8})`,'rgba(20,10,45,0)');c.translate(x,y);c.scale(rx,rx*.22);c.beginPath();c.arc(0,0,1,0,TAU);c.fill();c.restore()}
function text(c,s,x,y,size,f='#fff',st=INK,lw=0,al='center'){c.font=`700 ${size}px Poppins`;c.textAlign=al;c.textBaseline='middle';c.lineJoin='round';if(lw){c.strokeStyle=st;c.lineWidth=lw;c.strokeText(s,x,y)}c.fillStyle=f;c.fillText(s,x,y)}
// ---------- face
const MOOD={ // brow angle(+angry) browY(up) eye lid(0 open..1 shut) pupil smile mw mo
 happy:{b:-.15,by:6,eye:1,lid:0,pu:1,sm:1,mw:34,mo:.25}, joy:{b:-.2,by:16,eye:1.1,lid:0,pu:1.15,sm:1,mw:42,mo:.75},
 neutral:{b:0,by:0,eye:1,lid:.12,pu:1,sm:.15,mw:24,mo:0}, dead:{b:0,by:-6,eye:1,lid:.52,pu:.85,sm:-.05,mw:26,mo:0},
 shock:{b:-.3,by:24,eye:1.32,lid:0,pu:.55,sm:-.1,mw:20,mo:.6}, scream:{b:-.45,by:26,eye:1.38,lid:0,pu:.45,sm:-.25,mw:38,mo:1.15},
 worry:{b:-.6,by:6,eye:1.08,lid:.05,pu:.8,sm:-.75,mw:28,mo:.12}, angry:{b:.6,by:-8,eye:1,lid:.2,pu:.8,sm:-.6,mw:30,mo:.1},
 sleep:{b:0,by:0,eye:1,lid:1,pu:1,sm:.35,mw:16,mo:.12}, smug:{b:.15,by:8,eye:1,lid:.38,pu:1,sm:1,mw:32,mo:0}, focus:{b:.25,by:-2,eye:1,lid:.2,pu:.95,sm:-.1,mw:16,mo:.05}};
const mood=(a,b,u=0)=>{const A=MOOD[a];if(!b)return{...A};const B=MOOD[b],o={};for(const k in A)o[k]=lerp(A[k],B[k],clamp(u));return o};
const blink=(t,s=0)=>{const p=2.6+((s*37)%10)/8,q=(t+s*1.37+1.1)%p;return q<.14?Math.sin(q/.14*Math.PI):0};
function brows(c,m,o={}){const tn=o.turn||0,ox=tn*30,ex=37;for(const s of[-1,1]){const ry=33*m.eye,x=ox+s*ex*(1-.12*Math.abs(tn)),by=-8-ry-13-m.by*.55-(o.browUp&&s==o.browUp?14:0),an=-m.b*s*.75;at(c,x,by,an,1,1,()=>{curve(c,-20,4,0,-6,20,4,INK,18);curve(c,-20,4,0,-6,20,4,o.brow||'#8a5636',7)})}}
function face(c,m,o={}){ // unit: head r=105, centre 0,0
 const lk=o.look||[0,0],tn=o.turn||0,lw=o.lw||6.5,skin=o.skin||'#fff4e6',lid=clamp(Math.max(m.lid,o.blink||0));
 const ex=37,ey=-8,ox=tn*30;
 for(const s of[-1,1]){const nar=1-Math.max(0,s*tn)*.28,rx=25*m.eye*nar,ry=33*m.eye,x=ox+s*ex*(1-.12*Math.abs(tn)),y=ey;
  if(lid>.93){curve(c,x-rx,y+4,x,y+20,x+rx,y+4,INK,lw+1.5)}
  else{c.save();c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle='#fff';c.fill();c.clip();
   const px=x+lk[0]*11,py=y+lk[1]*14,pr=16.5*m.pu;circ(c,px,py,pr,INK,null,0);circ(c,px-pr*.33,py-pr*.38,pr*.34,'#fff',null,0);circ(c,px+pr*.35,py+pr*.35,pr*.15,'#ffffffaa',null,0);
   if(lid>.02){const ly=y-ry+2*ry*lid;c.fillStyle=dark(skin,.12);c.fillRect(x-rx-4,y-ry-6,2*rx+8,ly-(y-ry)+6);line(c,[[x-rx-4,ly],[x+rx+4,ly]],INK,lw)}
   c.restore();ell(c,x,y,rx,ry,null,INK,lw)}
}
 if(o.blush!==0){c.save();c.globalAlpha=(o.blush??.55);for(const s of[-1,1])ell(c,ox+s*64,28,17,10,'#ff9d92',null,0);c.restore()}
 // mouth
 const vz=o.talk>.03&&G.vz?G.vz:[1,1],mo=clamp(m.mo*(o.talk>.03?lerp(1,vz[0],.8):1)+(o.talk||0)*vz[0]*1.05,0,1.4),mw=m.mw*vz[1]*(1-.1*(o.talk||0)),my=44+(o.my||0),mx=ox*1.08;
 if(mo<.07){const sk=(o.smirk||0)*13;curve(c,mx-mw,my-m.sm*7+sk*.4,mx,my+m.sm*13,mx+mw,my-m.sm*7-sk,INK,lw+1)}
 else{const up=my-m.sm*8,h=16+mo*44;const c0=c,P=new Path2D();P.moveTo(mx-mw,up);P.quadraticCurveTo(mx,up+m.sm*12-(m.sm<.3?14*mo:0),mx+mw,up);P.bezierCurveTo(mx+mw*1.12,up+h*.95,mx+mw*.5,up+h+4,mx,up+h+4);P.bezierCurveTo(mx-mw*.5,up+h+4,mx-mw*1.12,up+h*.95,mx-mw,up);
  P.closePath();c.fillStyle='#6d1f2e';c.fill(P);c.save();c.clip(P);ell(c,mx,up+h+4,mw*.7,h*.42,'#f2707c',null,0);if(m.sm>.2||mo>.8)rr(c,mx-mw*.72,up-6,mw*1.44,15+(o.gap?4:0),5,'#fff',null,0);if(o.gap)c.fillStyle='#6d1f2e',c.fillRect(mx-7,up-8,15,28);c.restore();c.strokeStyle=INK;c.lineWidth=lw;c.lineJoin='round';c.stroke(P)}
 if(o.sweat){at(c,ox+88,-40+o.sweat*40,0,1,1,()=>{c.beginPath();c.moveTo(0,-20);c.bezierCurveTo(16,4,12,18,0,18);c.bezierCurveTo(-12,18,-16,4,0,-20);ps(c,'#8fd8ff',INK,4)})}
}
// ---------- character rig. origin = feet, up = -y, height ~ 470
function limb(c,x0,y0,x1,y1,len,bend,th,col,lw=8){const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy)||1,sl=Math.sqrt(Math.max(0,len*len-d*d))*.55,mx=(x0+x1)/2-dy/d*bend*sl*1.6,my=(y0+y1)/2+dx/d*bend*sl*1.6;
 for(const[w,s]of[[th+2*lw,INK],[th,col]]){c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(mx,my,x1,y1);c.strokeStyle=s;c.lineWidth=w;c.lineCap='round';c.stroke()} return[mx,my]}
const HERO={skin:'#fff4e6',top:'#8b8e9c',pants:'#39405e',shoe:'#ff7a45',hat:'#1fa39a',pom:'#ff7a45',hair:'#6b4128'};
function hand(c,x,y,col,open,ang=0,lw=7){at(c,x,y,ang,1,1,()=>{if(open)for(const a of[-.8,-.25,.3,.85])limb(c,0,0,Math.sin(a)*27,-Math.cos(a)*27,0,0,10,col,lw*.75);circ(c,0,0,17,col,INK,lw);if(open)circ(c,0,0,13,col,null,0)})}
function shoe(c,x,y,rot,col,dir){at(c,x,y,rot,dir,1,()=>{c.beginPath();c.moveTo(-20,-24);c.lineTo(12,-24);c.quadraticCurveTo(46,-20,44,2);c.lineTo(-22,2);c.closePath();ps(c,col,INK,7);rr(c,-24,-5,70,11,5,'#fff',INK,6);line(c,[[8,-20],[16,-12]],'#fff',5)})}
let L0,L1,L2;
function body(c,p){ // draws the rig on its own layer, then lights it with the scene light G.lit=[rim colour, shade colour, dir -1|1, strength]
 const lt=p.lit===undefined?G.lit:p.lit; if(!lt||G.inLit)return body0(c,p);
 L0=L0||mk(W,H);L1=L1||mk(W,H);L2=L2||mk(W,H);const a=L0.getContext('2d'),b=L1.getContext('2d'),e=L2.getContext('2d'),M=c.getTransform(),k=Math.hypot(M.a,M.b)*(p.s||1),[rim,shd,dir,st=1]=lt;
 a.setTransform(1,0,0,1,0,0);a.clearRect(0,0,W,H);a.setTransform(M);G.inLit=1;body0(a,p);G.inLit=0;a.setTransform(1,0,0,1,0,0);
 const cres=(q,dx,dy,col,bl)=>{q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='copy';q.drawImage(L0,0,0);q.globalCompositeOperation='destination-out';q.filter=`blur(${bl*k}px)`;q.drawImage(L0,dx,dy);q.filter='none';q.globalCompositeOperation='source-in';q.fillStyle=col;q.fillRect(0,0,W,H)};
 cres(b,dir*30*k,-14*k,shd,11);cres(e,-dir*20*k,13*k,rim,4);
 a.globalCompositeOperation='multiply';a.globalAlpha=.38*st;a.drawImage(L1,0,0);a.globalCompositeOperation='color-dodge';a.globalAlpha=.55*st;a.drawImage(L2,0,0);a.globalAlpha=1;a.globalCompositeOperation='source-over';
 c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(L0,0,0);c.restore();
}
function body0(c,p){
 const o={...HERO,...(p.o||{})},t=p.t||0,s=p.s||1,sq=p.sq||0,m=p.m||mood('neutral');
 const br=Math.sin(t*3.1+(p.seed||0))*2.2;
 c.save();c.translate(p.x,p.y);c.scale(s*(p.flip?-1:1)*(1+sq*.55),s*(1-sq*.75));
 if(p.rot){c.translate(0,-210);c.rotate(p.rot);c.translate(0,210)}
 const hip=[0,-92+(p.hip||0)],ln=p.lean||0,sh=[ln*70,-212+(p.hip||0)-br],hd=[ln*95+(p.hx||0),-322+(p.hip||0)-br*1.4+(p.hy||0)];
 const lf=p.lf||[-26,0],rf=p.rf||[26,0],lh=p.lh||[-72,-104+br],rh=p.rh||[72,-104+br];
 limb(c,hip[0]-20,hip[1],lf[0],lf[1]-16,96,p.lk??-.5,25,o.pants);shoe(c,lf[0],lf[1],lf[2]||0,o.shoe,p.fd??-1);
 limb(c,hip[0]+20,hip[1],rf[0],rf[1]-16,96,p.rk??.5,25,o.pants);shoe(c,rf[0],rf[1],rf[2]||0,o.shoe,p.fd??1);
 const arm=(sd)=>{const h=sd<0?lh:rh,x=sh[0]+sd*45,y=sh[1]+10;limb(c,x,y,h[0],h[1],124,(sd<0?(p.le??1):(p.re??-1)),27,o.sleeve||o.top);hand(c,h[0],h[1],o.skin,p.open,h[2]||0)};
 const hiL=lh[1]<-255&&!p.under,hiR=rh[1]<-255&&!p.under; if(!hiL)arm(-1); if(!hiR)arm(1);
 // torso
 c.beginPath();c.moveTo(sh[0]-48,sh[1]+4);c.bezierCurveTo(sh[0]-62,sh[1]+50,hip[0]-60,hip[1]-20,hip[0]-54,hip[1]+12);c.quadraticCurveTo(hip[0],hip[1]+24,hip[0]+54,hip[1]+12);c.bezierCurveTo(hip[0]+60,hip[1]-20,sh[0]+62,sh[1]+50,sh[0]+48,sh[1]+4);c.quadraticCurveTo(sh[0],sh[1]-14,sh[0]-48,sh[1]+4);c.closePath();
 c.fillStyle=lg(c,-60,0,60,0,light(o.top,.16),o.top,dark(o.top,.3));c.fill();ps(c,null,INK,8);
 if(o.torso)o.torso(c,hip,sh);else{rr(c,hip[0]-30,hip[1]-38,60,34,10,dark(o.top,.1),INK,5);ell(c,sh[0],sh[1]+2,62,24,dark(o.top,.12),INK,7);for(const q of[-1,1]){line(c,[[sh[0]+q*14,sh[1]+20],[sh[0]+q*15+(p.str||0)*8,sh[1]+52]],INK,8);line(c,[[sh[0]+q*14,sh[1]+20],[sh[0]+q*15+(p.str||0)*8,sh[1]+50]],'#fff',4)}}
 if(p.pre)p.pre(c,sh,hip);
 at(c,hd[0],hd[1],(p.hr||0)+ln*.25,1,1,()=>{headShape(c,o,p,t,m)});
 if(hiL)arm(-1); if(hiR)arm(1);
 if(p.post)p.post(c,lh,rh,hd);
 c.restore();
}
function headShape(c,o,p,t,m){
 const tn=p.turn||0;
 if(o.back)o.back(c,p);
 c.beginPath();c.ellipse(0,0,107,102,0,0,TAU);c.fillStyle=o.skin;c.fill();c.save();c.clip();c.fillStyle=lg(c,-20,-40,120,50,'#00000000','#00000000',mixc(o.skin,'#8a5a8e',.38));c.fillRect(-120,-120,240,240);c.restore();ps(c,null,INK,8.5);
 face(c,m,{look:p.look,turn:tn,skin:o.skin,blink:p.noblink?0:blink(t,p.seed||0),talk:p.talk,brow:o.browc,blush:o.blush,browUp:p.browUp,sweat:p.sweat,gap:o.gap,smirk:p.smirk});
 if(o.front)o.front(c,p);
 else{c.save();c.translate(0,-20); // teal beanie + spring pompom
  const pm=p.pom||[0,0];c.save();
  curve(c,-88+tn*8,-30,-70+tn*10,-38,-66+tn*10,-18,o.hair,13);curve(c,88+tn*8,-30,76+tn*6,-38,74+tn*8,-20,o.hair,13);
  at(c,tn*6+pm[0]*14,-162+pm[1]*10,pm[0]*.3,1,1,()=>{for(let k=0;k<9;k++){const a=k/9*TAU;circ(c,Math.cos(a)*19,Math.sin(a)*19,15,o.pom,INK,7)}circ(c,0,0,28,o.pom,null,0);circ(c,-9,-9,9,light(o.pom,.4),null,0)});
  c.beginPath();c.moveTo(-108,-44);c.bezierCurveTo(-106,-128,-52,-156,tn*4,-156);c.bezierCurveTo(56,-156,106,-128,108,-44);c.closePath();c.fillStyle=lg(c,-100,-120,100,-60,light(o.hat,.28),o.hat,dark(o.hat,.35));c.fill();ps(c,null,INK,8.5);
  c.beginPath();c.moveTo(-114,-62);c.quadraticCurveTo(tn*10,-92,114,-62);c.quadraticCurveTo(122,-42,112,-30);c.quadraticCurveTo(tn*10,-58,-112,-30);c.quadraticCurveTo(-122,-42,-114,-62);c.closePath();ps(c,light(o.hat,.1),INK,8);
  for(let k=-5;k<=5;k++){const x=k*19+tn*8,q=1-(x/114)**2;line(c,[[x,-60-13*q],[x,-36-13*q]],dark(o.hat,.45),4)}
  c.restore();c.restore()}
 brows(c,m,{turn:tn,brow:o.browc,browUp:p.browUp});
}
// ---------- fx
function flakes(c,n,seed,fn,a=1){const r=rng(seed);c.save();c.globalAlpha*=a;for(let i=0;i<n;i++){const v=fn(i,r);if(v)circ(c,v[0],v[1],v[2],'#fff',v[3]?INK:null,v[3]||0)}c.restore()}
function speedlines(c,x,y,a,seed,col='#fff'){const r=rng(seed);c.save();c.globalAlpha=a;for(let i=0;i<46;i++){const an=r()*TAU,d0=520+r()*260,d1=1500,w=.008+r()*.02;poly(c,[[x+Math.cos(an)*d0,y+Math.sin(an)*d0*1.25],[x+Math.cos(an-w)*d1,y+Math.sin(an-w)*d1],[x+Math.cos(an+w)*d1,y+Math.sin(an+w)*d1]],col,null,0)}c.restore()}
function burst(c,x,y,r,rot,f='#ffd83d',f2='#fff',n=13){at(c,x,y,rot,1,1,()=>{for(const[k,q,s]of[[1,f,INK],[.68,f2,null]]){const p=[];for(let i=0;i<n*2;i++){const a=i/(n*2)*TAU,rr=(i%2?.62:1)*r*k*(1+.12*Math.sin(i*5.1));p.push([Math.cos(a)*rr,Math.sin(a)*rr])}poly(c,p,q,s,10)}})}
function puff(c,x,y,u,n=9,sz=60,col='#fff',seed=1){if(u<=0||u>=1)return;const r=rng(seed);c.save();for(let i=0;i<n;i++){const a=r()*TAU,d=(.3+.7*r())*sz*3.4*E.out(u);circ(c,x+Math.cos(a)*d,y+Math.sin(a)*d*.55-u*30,sz*(.5+r()*.6)*(1-u),col,INK,6*(1-u))}c.restore()}
function bubble(c,x,y,s,txt,size,tail=[0,1],rot=0){if(s<=0)return;at(c,x,y,rot,s,s,()=>{c.font=`700 ${size}px Poppins`;const w=c.measureText(txt).width+size*1.1,h=size*1.75;c.beginPath();c.roundRect(-w/2,-h/2,w,h,h*.42);ps(c,'#fff',INK,10);c.beginPath();c.moveTo(tail[0]*w*.2-24,h/2*tail[1]-tail[1]*6);c.lineTo(tail[0]*w*.42,h/2*tail[1]+tail[1]*62);c.lineTo(tail[0]*w*.2+30,h/2*tail[1]-tail[1]*6);ps(c,'#fff',INK,10);c.fillStyle='#fff';c.fillRect(tail[0]*w*.2-22,tail[1]>0?h/2-22:-h/2+2,50,16);text(c,txt,0,size*.06,size,INK)})}
const G={};
// visemes from the letters of the spoken word (mouth-shape groups as in Preston Blair / Rhubarb): m b p closed, o u w round, e i y wide, a open
const VIS=ch=>/[mbp]/.test(ch)?[.02,1]:/[ouwq]/.test(ch)?[.85,.55]:/[a]/.test(ch)?[1.1,1.05]:/[eiy]/.test(ch)?[.6,1.22]:/[fv]/.test(ch)?[.15,1.05]:[.38,1];
function viseme(t){const W=G.words||(G.words=G.TL.sents.flatMap(s=>s.words));const w=W.find(w=>t>=w.s-.03&&t<w.e);if(!w)return[1,1];const L=w.w.toLowerCase().replace(/[^a-z]/g,'');if(!L)return[1,1];const f=clamp((t-w.s+.03)/(w.e-w.s+.03),0,.999)*L.length,i=Math.floor(f),u=f-i,A=VIS(L[i]),B=VIS(L[Math.min(L.length-1,i+1)]),k=u<.5?0:(u-.5);return[lerp(A[0],B[0],k),lerp(A[1],B[1],k)]}
