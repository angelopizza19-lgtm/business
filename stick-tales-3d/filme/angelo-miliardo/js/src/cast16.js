// Personaggi: Angelo, Mattia, Cumbandonio + moto + pistola
import {THREE,V,TAU,clamp,lerp,E,seg,wob,rng,mat,glowMat,geo,surf,bake,mesh,grp,cast,Tube,mixc} from './core.js';
import {Hero,mood} from './hero.js';import {mustache,beardFace,txt} from './props.js';import {G,talk,viseme} from './stage.js';
export const sent=id=>G.TL.sents.find(s=>s.id==id);
export const tk=(t,w)=>{const s=G.TL.sents.find(s=>t>=s.s-.05&&t<s.e+.08);return s&&s.who==w?talk(t):0};
const glassesA=()=>{const c='#121018',L=[];for(const s of[-1,1])L.push([geo.tor(.385,.062,12,34),c,[s*.41,.08,1.05],[0,s*.3,0],[1,1.02,1]],[geo.cap(.05,.75,8),c,[s*1.02,.14,.52],[Math.PI/2,0,0]]);L.push([geo.cap(.05,.08,8),c,[0,.14,1.14],[0,0,Math.PI/2]]);
 const g=grp(bake(L,{sp:.8,gl:70,rim:.8})),l=grp(...[-1,1].map(s=>mesh(geo.sph(.385,26,16),mat('#0b0a12',{sp:1.1,gl:120,rim:1.2}),[s*.41,.08,1.05],[0,s*.3,0],[1,1.02,.16])));g.add(l);g.userData.lens=l;return g};
// ciocca: curva sulla testa (direzioni * raggio), punta sottile
const lock=(P,r,tip=.25)=>{const cv=new THREE.CatmullRomCurve3(P.map(([x,y,z,R])=>V(x,y,z).normalize().multiplyScalar(R||1.12))),t=new Tube(null,14,8);t.path(u=>cv.getPoint(clamp(u)),u=>r*(Math.min(1,.55+u*2.2))*(1-(1-tip)*Math.pow(u,2.4)));return t.g};
const cuffia=(c,tilt)=>[surf((u,v)=>{const a=u*TAU,b=v*1.42;return[Math.sin(a)*Math.sin(b)*1.09,Math.cos(b)*1.08,Math.cos(a)*Math.sin(b)*1.09]},44,16),c,[0,0,0],[tilt,0,0]];
export function angelo(sc,o={}){const hc='#4a2a19',h=new Hero({hat:null,hair:hc,top:o.top||'#1fa39a',pants:'#39466e',shoe:'#ffffff',s:.3617,px:1024,seed:1,faceO:{brow:'#38200f',browW:12}});h.fm.uniforms.uHl.value.set(.95,.38,1.05,.66);
 // mod cut: riga laterale aperta sulla fronte, ciocche spesse con volume, lati corti, nuca lunga e sfilata
 const L=[cuffia(hc,-.72)],r=rng(21),J=k=>(r()-.5)*k,C=()=>mixc(hc,r()>.5?'#94602f':'#22110a',r()*.45),X0=-.3;
 // volume sopra
 for(let row=0;row<3;row++)for(const q of[-1,1])for(let i=0;i<4;i++){const w=q<0?.62:1.12,m=(i+.6)/4,z=-.55+row*.38;L.push([lock([[X0+q*.03,1,z,1.14],[X0+q*w*m*.6,1.02,z+.12,1.36+J(.06)],[X0+q*w*m*1.05,.78-m*.12,z+.2,1.36+J(.08)],[X0*.4+q*(.55+m*.5),.42-m*.18+J(.12),z+.24,1.22+J(.08)]],.21,.06),C()])}
 // frangia: si apre dalla riga, curva verso l'esterno (forma a virgola)
 for(const[a,b,c,d,R,k]of[[.1,.5,.62,.52,1.42,.2],[.2,.72,.86,.36,1.44,.2],[.32,.88,1.0,.2,1.42,.19],[.02,.28,.42,.62,1.36,.15],[-.08,-.3,-.46,.5,1.36,.18],[-.14,-.5,-.72,.34,1.36,.18],[-.2,-.68,-.9,.16,1.32,.17]])
  L.push([lock([[X0+a*.3,1,.35,1.18],[X0+a*1.2+.05*Math.sign(b),1.0,.62,R],[X0*.6+b,.8,.84,R-.04],[X0*.25+c,d+.12,.86-Math.abs(c)*.2,1.24],[X0*.25+c*.94,d-.1,.88-Math.abs(c)*.22,1.17]],k,.05),C()]);
 // ciuffi ribelli
 for(const[x,z,dx]of[[-.2,-.1,-.25],[.15,-.25,.3],[.42,.1,.3],[-.05,.25,.25]])L.push([lock([[x,1,z,1.2],[x+dx*.5,1.05,z-.05,1.42],[x+dx*1.3,1,z-.12,1.5]],.1,.05),C()]);
 for(const s of[-1,1])for(let i=0;i<6;i++){const z=.3-i*.18;L.push([lock([[s*.8,.6,z*.8,1.14],[s*1,.25,z,1.13],[s*1,-.08-.08*(i%2),z+.02,1.07]],.12,.15),C()])}
 for(let i=0;i<10;i++){const a=2.1+i*.23;L.push([lock([[Math.sin(a)*.7,.6,Math.cos(a)*.7,1.18],[Math.sin(a),.12,Math.cos(a),1.24],[Math.sin(a),-.42,Math.cos(a),1.12],[Math.sin(a)*1.02,-.72-.14*(i%2),Math.cos(a),1.28]],.19,.06),C()])}
 h.head.add(bake(L,{sp:.24,gl:26,rim:.6}));h.gl=glassesA();h.head.add(h.gl);sc.add(h.g);h.who='A';return h}
export function mattia(sc){const h=new Hero({hat:null,hair:'#e3b84c',top:'#5a2f86',pants:'#1f1d2a',shoe:'#c23a4a',skin:'#f3d3b4',s:.372,seed:4,faceO:{brow:'#9a7228',browW:14,lidc:'#dcb697',under(c){c.fillStyle='rgba(120,85,45,.3)';const r=rng(3);for(let i=0;i<150;i++){const x=(r()*2-1)*78,y=34+r()*60;if(Math.abs(x)<34&&y<72&&y>38)continue;c.beginPath();c.arc(x,y,1.5,0,TAU);c.fill()}}}});h.fm.uniforms.uHl.value.set(.95,.38,1.05,.66);
 {const hc='#e6bd52',r=rng(9),C=()=>mixc(hc,r()>.5?'#fbe08c':'#a87a2a',r()*.42),L=[cuffia(hc,-.55)];// riga in mezzo, tendina ai lati
 for(const q of[-1,1]){for(let i=0;i<8;i++){const z=.62-i*.19,d=i<3?1:0;L.push([lock([[q*.05,1,z*.85,1.14],[q*.42,.95,z+.16*d,1.24],[q*.86,.55,z+.12*d,1.2],[q*1.0,.02+.03*(i%2)-.05*i*.3,z*.85+.02,1.12]],.165,.2),C()])}
  L.push([lock([[q*.04,.9,.7,1.16],[q*.36,.82,.92,1.24],[q*.72,.46,.9,1.19],[q*.92,.1,.66,1.14]],.12,.12),C()])}
 for(let i=0;i<9;i++){const a=2.0+i*.285;L.push([lock([[Math.sin(a)*.6,.7,Math.cos(a)*.6,1.1],[Math.sin(a),.1,Math.cos(a),1.14],[Math.sin(a),-.42,Math.cos(a),1.08]],.19,.25),C()])}
 h.head.add(bake(L,{sp:.3,gl:28,rim:.7}))}
 const g=bake([[geo.box(.17,.62,.2,.04),'#3a3d4a',[0,.34,.0]],[geo.box(.19,.16,.22,.03),'#22242e',[0,.62,0]],[geo.cyl(.055,.055,.06,14),'#0c0c12',[0,.72,-.02]],[geo.box(.15,.2,.4,.05),'#7a4a2c',[0,.08,.22],[-.2,0,0]],[geo.tor(.09,.024,8,18),'#22242e',[0,.27,.17],[0,Math.PI/2,0]]],{sp:.7,gl:60,rim:.7});h.gun=g;h.arms[1].h.add(g);g.visible=false;sc.add(h.g);h.who='M';return h}
const patch=(w,h,fn)=>txt(w,h,fn);
export function cumba(sc){const hc='#5b4a42',sk='#f2c7a2';const h=new Hero({hat:null,bald:true,notorso:true,sleeve:sk,top:'#d9d9de',pants:'#34466b',shoe:'#2a2026',skin:sk,s:.47,seed:7,faceO:{...beardFace('#6b5a50'),brow:'#4a3a33',browW:17,lidc:'#dba988',blush:.35},torso(T,H){
  T.scale.set(1.24,1,1.18);T.add(mesh(geo.sph(.66,34,24),H.mTop,[0,.3,.2],[0,0,0],[.98,.82,.92]));
  const lm=mat('#1c1a22',{sp:.5,gl:34,rim:.9,dbl:1}),pr=(y)=>.6+.13*Math.exp(-Math.pow((y-.3)/.34,2)*1.6)-(y>.85?(y-.85)*.7:0);
  T.add(mesh(surf((u,v)=>{const y=lerp(-.14,1.18,v),a=lerp(.62+.12*(1-v),TAU-.62-.12*(1-v),u),R=pr(y)+.02;return[Math.sin(a)*R,y,Math.cos(a)*R*(Math.cos(a)>0?1.22-.4*v:.88)]},54,20),lm));
  const tb=patch(512,512,(x,w)=>{x.fillStyle='#1c1a22';x.fillRect(0,0,w,w);x.textAlign='center';x.textBaseline='middle';x.fillStyle='#ff8a1f';x.beginPath();x.roundRect(20,40,472,110,40);x.fill();x.beginPath();x.roundRect(80,390,352,84,34);x.fill();x.fillStyle='#17121d';x.font='800 78px Poppins';x.fillText('EASY RIDER',256,98,440);x.font='800 50px Poppins';x.fillText('MOTOCLUB',256,434);x.fillStyle='#f3f0ea';x.beginPath();x.arc(256,268,96,0,TAU);x.fill();x.strokeStyle='#1c1a22';x.lineWidth=16;for(const q of[-44,44]){x.beginPath();x.arc(256+q,288,30,0,TAU);x.stroke()}x.lineWidth=12;x.beginPath();x.moveTo(212,288);x.lineTo(240,240);x.lineTo(282,240);x.lineTo(300,288);x.moveTo(282,240);x.lineTo(292,214);x.lineTo(270,208);x.stroke()});
  T.add(mesh(surf((u,v)=>{const y=lerp(.12,1.02,v),a=Math.PI+(.5-u)*-1.5,R=pr(y)+.045;return[Math.sin(a)*R,y,Math.cos(a)*R*.88]},16,12),mat('#fff',{map:tb,sp:.1,dbl:1})));
  const tp=patch(256,72,(x)=>{x.fillStyle='#ff8a1f';x.fillRect(0,0,256,72);x.fillStyle='#17121d';x.font='800 38px Poppins';x.textAlign='center';x.textBaseline='middle';x.fillText('PRESIDENTE',128,40,236)});
  T.add(mesh(surf((u,v)=>{const y=lerp(.74,.88,v),a=lerp(.8,1.42,u),R=pr(y)+.05;return[Math.sin(a)*R,y,Math.cos(a)*R*(1.22-.4*(y+.14)/1.32)]},10,3),mat('#fff',{map:tp,sp:.1,dbl:1})));
  T.add(bake([[geo.sph(.6,30,16),'#34466b',[0,-.16,0],[0,0,0],[.97,.42,.94]],[geo.tor(.56,.07,10,40),'#17121d',[0,-.05,.02],[Math.PI/2,0,0],[1.02,1,1.3]],[geo.box(.24,.17,.07,.03),'#f0c040',[0,-.05,.62]]],{sp:.6,gl:50}))}});
 // taglio boxer: cortissimo, attaccatura netta, lati sfumati verso la barba
 const cap=(F,S,B,R,c,p)=>mesh(surf((u,v)=>{const a=u*TAU,d=Math.min(a,TAU-a),k=clamp((d-.62)/.22),e=lerp(F,S,k*k*(3-2*k)),lim=lerp(e,B,clamp((d-1.12)/.4)),b=Math.pow(v,.8)*lim,q=R-.05*Math.pow(v,10);return[Math.sin(a)*Math.sin(b)*q,Math.cos(b)*q,Math.cos(a)*Math.sin(b)*q]},140,26),mat(c,{pat:'cloth',p:[p,.4,.3,0],sp:.12,rim:.6,dbl:1}));
 h.head.add(cap(.84,1.72,1.95,1.062,'#8f705d',12),cap(.8,1.4,1.7,1.085,'#6a5145',12),cap(.76,.98,1.3,1.115,'#3f302a',10));
 const L=[];
 h.head.add(mesh(surf((u,v)=>{const a=lerp(1.38,TAU-1.38,u),e=Math.min(1,Math.min(u,1-u)*9),f=Math.abs(u-.5)*2,y=lerp(lerp(-.55,-.86,f*f),lerp(.32,.2,f),v),R=Math.sqrt(1.05*1.05-y*y)+.075*Math.sin(Math.PI*Math.min(1,Math.max(0,v)))**.4*e+.012*Math.sin(a*34);return[Math.sin(a)*R*1.02,y,Math.cos(a)*R]},120,14),mat('#5f4e45',{pat:'cloth',p:[8,.4,.25,0],sp:.1,rim:.6,dbl:1})));
 for(const[x,y,z,r]of[[0,-1.02,.74,.24],[-.13,-.95,.76,.2],[.13,-.95,.76,.2],[0,-1.24,.74,.17],[0,-1.42,.7,.1]])L.push([geo.sph(r,14,10),mixc(hc,'#2a1f1c',.25),[x,y,z],[0,0,0],[.9,1.15,.8]]);
 h.head.add(bake(L,{sp:.12,rim:.7}));h.head.add(mustache(mixc(hc,'#2a1f1c',.2),{droop:1,r:.13}));// braccia muscolose: ricalcolate sulla curva delle braccia dopo ogni posa
 const ctr=t=>{const o=[];for(let j=0;j<=t.n;j++){const p=V();for(let i=0;i<t.k;i++){const q=(j*(t.k+1)+i)*3;p.x+=t.P[q];p.y+=t.P[q+1];p.z+=t.P[q+2]}o.push(p.multiplyScalar(1/t.k))}return new THREE.CatmullRomCurve3(o)},G=(u,m,w)=>Math.exp(-Math.pow((u-m)/w,2));
 const dl=h.arms.map(()=>{const m=mesh(geo.sph(.3,20,14),h.mSkin);h.sq.add(m);return m}),tat=h.arms.map(()=>{const t=new Tube(mat('#2c3a5c',{sp:.15,rim:.5}),2,16);h.sq.add(t.o);return t}),P0=h.pose.bind(h);
 const rb=u=>.17+.2*G(u,.31,.17)+.11*G(u,.7,.15)-.035*u;
 h.pose=p=>{P0(p);if(!h.ready)return h;h.arms.forEach((a,i)=>{const c=ctr(a.t);a.t.path(u=>c.getPoint(clamp(u)),rb);dl[i].position.copy(c.getPoint(.03));for(const[t,x]of[[tat[i],.44]])t.path(u=>c.getPoint(x+u*.05),u=>rb(x+u*.05)+.008)});return h};h.ready=1;h.pose({});
 // aura dorata con raggi lenti
 h.aura=mesh(geo.plane(13,13),glowMat('#ffc23a',{k:1.5,frag:'vec2 q=vU-.5;float r=length(q)*2.,an=atan(q.y,q.x);float ry=.62+.38*sin(an*14.+uT*1.1)*sin(an*5.-uT*.7);float a=pow(max(0.,1.-r),1.5)*ry*(.9+.1*sin(uT*5.));'}),[0,2.6,-1.6],[0,0,0],1,false);h.g.add(h.aura);sc.add(h.g);h.who='C';return h}
// Moto custom stile Harley, muso verso +x
export function moto(sc){const g=new THREE.Group(),CH='#dfe5ee',K='#1a1820',OR='#ff6a13',L=[];const tb=(P,r,c)=>L.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p=>V(...p))),24,r,8),c]);
 for(const s of[-1,1]){tb([[.98,.37,s*.12],[.74,.8,s*.12],[.6,1.06,s*.1]],.032,CH);tb([[.6,1.06,s*.06],[.55,1.3,s*.12],[.5,1.42,s*.26],[.32,1.38,s*.44]],.022,CH);L.push([geo.cap(.034,.13,10),K,[.27,1.365,s*.46],[Math.PI/2,0,1.2]]);tb([[.6,.98,s*.05],[.4,.45,s*.13],[.0,.26,s*.13],[-.45,.3,s*.13],[-.74,.37,s*.14]],.028,K)}
 tb([[.6,1.0,0],[.2,.86,0],[-.3,.74,0],[-.6,.72,0]],.045,K);
 L.push([geo.sph(1,30,18),OR,[.24,.93,0],[0,0,-.16],[.36,.155,.17]],[geo.sph(1,20,12),K,[.24,.965,0],[0,0,-.16],[.3,.14,.06]],[geo.sph(.05,12,8),CH,[.3,1.09,0]]);
 L.push([geo.sph(1,24,14),K,[-.24,.8,0],[0,0,.12],[.27,.085,.18]],[geo.sph(1,24,14),K,[-.66,.93,0],[0,0,.06],[.22,.07,.15]],[geo.cap(.02,.34,8),CH,[-.9,1.12,.12],[0,0,.15]],[geo.cap(.02,.34,8),CH,[-.9,1.12,-.12],[0,0,.15]],[geo.box(.06,.22,.28,.03),K,[-.91,1.2,0],[0,0,.15]]);
 L.push([geo.tor(.44,.13,10,30,2.6),OR,[-.74,.38,0],[0,0,.35],[1,1,1.05]],[geo.tor(.42,.09,10,26,1.7),OR,[.98,.37,0],[0,0,.65]]);
 L.push([geo.sph(1,20,14),'#8a909c',[.08,.42,0],[0,0,0],[.26,.17,.16]],[geo.cyl(.12,.12,.06,24),CH,[.1,.42,.17],[Math.PI/2,0,0]],[geo.cyl(.13,.13,.07,26),CH,[.12,.68,.18],[Math.PI/2,0,0]],[geo.cyl(.08,.08,.08,20),OR,[.12,.68,.19],[Math.PI/2,0,0]]);
 for(const a of[-.42,.42]){const ax=.1-Math.sin(a)*.24,ay=.45+Math.cos(a)*.24;L.push([geo.cyl(.095,.095,.28,18),'#5a606c',[ax,ay,0],[0,0,a]]);for(let i=-3;i<=3;i++)L.push([geo.cyl(.125,.125,.016,20),CH,[ax-Math.sin(a)*i*.038,ay+Math.cos(a)*i*.038,0],[0,0,a]])}
 for(const y of[.25,.36])tb([[.24,.55,.12],[.3,.38,.2],[.1,y,.23],[-.5,y,.24],[-1.12,y+.05,.24]],.045,CH);
 L.push([geo.box(.46,.3,.16,.07,3),'#3a241a',[-.72,.55,-.26]],[geo.sph(.15,22,16),CH,[.72,1.08,0],[0,0,0],[1,1,1]],[geo.sph(.125,20,14),'#fff6d8',[.78,1.08,0],[0,0,0],[.9,1,1],1.1],[geo.sph(.06,12,8),'#ff3326',[-1.2,.62,0],[0,0,0],1,.8]);for(const s of[-1,1])L.push([geo.cap(.03,.12,8),K,[.42,.34,s*.24],[Math.PI/2,0,0]],[geo.sph(.075,14,10),CH,[.42,1.52,s*.4],[0,0,0],[.4,1,1.3]]);
 g.add(bake(L,{sp:.75,gl:60,rim:.9}));
 g.wh=[[.98,.075],[-.74,.105]].map(([x,r])=>{const Q=[[geo.tor(.29,r,14,40),'#16141c'],[geo.tor(.215,.028,8,36),CH],[geo.cyl(.06,.06,.2,16),CH,[0,0,0],[Math.PI/2,0,0]]];for(let i=0;i<10;i++)Q.push([geo.cyl(.009,.009,.42,6),CH,[0,0,(i%2-.5)*.05],[0,0,i/10*Math.PI]]);const w=bake(Q,{sp:.7,gl:60,rim:.6});w.position.set(x,.37,0);g.add(w);return w});
 const gl=mesh(geo.plane(1.6,1.6),glowMat('#ffe9b0',{k:1.4,pw:2.4}),[.95,1.08,0],[0,Math.PI/2,0],1,false);g.add(gl);g.glow=gl;sc.add(g);return g}
// ---- pose base
export const walk=(t,f=1.6,st=.42,lf=.28)=>{const F=p=>{const c=((p%1)+1)%1,sw=c<.5;const z=sw?lerp(st,-st,c*2):lerp(-st,st,E.io2(c*2-1));return[z,sw?0:Math.sin((c*2-1)*Math.PI)*lf,sw?0:Math.sin((c*2-1)*Math.PI)*.5]};const p=t*f,a=F(p),b=F(p+.5),sw=Math.sin(p*TAU+1.57);return{lf:[-.27,a[1],a[0],a[2]],rf:[.27,b[1],b[0],b[2]],hip:-.05+.05*Math.abs(Math.sin(p*TAU)),lh:[-.72,1.1,.1-sw*.55],rh:[.72,1.1,.1+sw*.55],lean:[0,.07]}};
export function play(h,t,p,m,f={}){if(h.aura)h.aura.position.z=(h.g.parent&&Math.abs(h.g.parent.rotation.y)>2)?1.6:-1.6;h.g.visible=true;h.pose({t,...p});const T=tk(t,h.who);h.face({t,m:typeof m=='string'?mood(m):m,talk:T,vz:viseme(t),...f})}
export const ride=(t,o={})=>({pos:[-.27,.47,0],ry:Math.PI/2,hip:0,lh:[-.92,1.93,1.18],rh:[.92,1.93,1.18],lo:0,ro:0,lb:[-1,-.4,0],rb:[1,-.4,0],lf:[-.5,-.2,1.0,-.1],rf:[.5,-.2,1.0,-.1],lk:[-1,.6,.5],rk:[1,.6,.5],lean:[0,-.04],...o});
