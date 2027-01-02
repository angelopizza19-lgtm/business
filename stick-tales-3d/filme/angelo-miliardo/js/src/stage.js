// gemeinsamer Laufzeit-Teil: Zeitplan, Lippen, Untertitel, HUD, Einzelbild
import {W,H,TAU,INK,clamp,lerp,E,seg,mk,Engine,V} from './core.js';
export const G={};
export function setup(cfg){Object.assign(G,cfg);const TL=G.TL;G.shots=G.SHOTS.map(s=>({...s,a:s.at}));G.shots.forEach((s,i)=>s.b=G.shots[i+1]?G.shots[i+1].a:TL.dur)}
export function talk(t){const r=G.TL.rms,i=t*30,k=Math.floor(i);return clamp(lerp(r[k]||0,r[k+1]||0,i-k))}
const VIS=ch=>/[mbp]/.test(ch)?[.02,1]:/[ouwq]/.test(ch)?[.85,.55]:/[a]/.test(ch)?[1.1,1.05]:/[eiy]/.test(ch)?[.6,1.22]:/[fv]/.test(ch)?[.15,1.05]:[.38,1];
export function viseme(t){const Wd=G.words||(G.words=G.TL.sents.flatMap(s=>s.words));const w=Wd.find(w=>t>=w.s-.03&&t<w.e);if(!w)return[1,1];const L=w.w.toLowerCase().replace(/[^a-z]/g,'');if(!L)return[1,1];const f=clamp((t-w.s+.03)/(w.e-w.s+.03),0,.999)*L.length,i=Math.floor(f),u=f-i,A=VIS(L[i]),B=VIS(L[Math.min(L.length-1,i+1)]),k=u<.5?0:(u-.5);return[lerp(A[0],B[0],k),lerp(A[1],B[1],k)]}
// ---------- 2D
export const at=(c,x,y,rot,sx,sy,fn)=>{c.save();c.translate(x,y);if(rot)c.rotate(rot);c.scale(sx,sy);fn(c);c.restore()};
export function text(c,s,x,y,size,f='#fff',st=INK,lw=0,al='center',wt=700){c.font=`${wt} ${size}px Poppins`;c.textAlign=al;c.textBaseline='middle';c.lineJoin='round';if(lw){c.strokeStyle=st;c.lineWidth=lw;c.strokeText(s,x,y)}c.fillStyle=f;c.fillText(s,x,y)}
export function rr(c,x,y,w,h,r,f,s,lw){c.beginPath();c.roundRect(x,y,w,h,r);if(f){c.fillStyle=f;c.fill()}if(s&&lw){c.strokeStyle=s;c.lineWidth=lw;c.lineJoin='round';c.stroke()}}
const CC={N:'#ffe03b',A:'#5df0c4',M:'#d79bff',C:'#ffa040'};
export function captions(c,t,y=1010){const S=G.TL.sents.find(s=>t>=s.s-.04&&t<s.e+.28);if(!S)return;if(!S.cp){S.cp=[];let k=null;c.font='700 58px Poppins';const tw=c.measureText(S.words.map(v=>v.w).join(' ')).width,lim=tw>1500?Math.max(tw*.63,700):1500;for(const w of S.words){if(!k||c.measureText([...k.w,w].map(v=>v.w).join(' ')).width>lim||(/[.!?]$/.test(k.w[k.w.length-1].w)&&k.w.length>1)){k={s:w.s,w:[]};S.cp.push(k)}k.w.push(w)}}
 let k=S.cp[0];for(const q of S.cp)if(t>=q.s-.03)k=q;const u=clamp((t-k.s+.04)/.12),sc=lerp(.88,1,E.back(u)),size=58,sp=16;c.font=`700 ${size}px Poppins`;const ws=k.w.map(w=>c.measureText(w.w).width),tot=ws.reduce((a,b)=>a+b,0)+sp*(ws.length-1);
 at(c,W/2,y,0,sc,sc,()=>{for(const pass of[0,1]){let x=-tot/2;k.w.forEach((w,i)=>{const on=t>=w.s-.02&&(i==k.w.length-1||t<k.w[i+1].s-.02),cx=x+ws[i]/2;if(!pass){c.save();c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=12;c.shadowOffsetY=5;text(c,w.w,cx,0,size,INK,INK,16);c.restore()}else text(c,w.w,cx,0,size,on?CC[S.who]:'#fff');x+=ws[i]+sp})}})}
export function badge(c){rr(c,868,150,152,48,14,'#7d43d6dd');text(c,'FICTION',944,176,29,'#fff')}
let eng,out,oc;
export const shotAt=t=>G.shots.find(q=>t>=q.a&&t<q.b)||G.shots[G.shots.length-1];
export async function init(scale=1){eng=new Engine(scale);out=mk(eng.w,eng.h);oc=out.getContext('2d',{willReadFrequently:true});await document.fonts.load('700 98px Poppins');await document.fonts.load('800 98px Poppins')}
export function render(t,passes=8,shutter=.55){const s=shotAt(t);if(!s.inst){s.inst=s.build(s);s.inst.T=s.b-s.a}const S=s.inst,T=s.b-s.a,times=[];const N=passes>5&&S.fast&&S.fast(t-s.a)?Math.round(passes*1.6):passes;for(let i=0;i<N;i++)times.push(N>1?t+((i+.5)/N-.5)*shutter/30:t);
 const sh={get scene(){return S.scene},get sky(){return S.sky},get L(){return S.L},update:tt=>S.update(clamp(tt-s.a,0,T-1e-4),T,tt)};G.st=eng.frame(sh,times);
 oc.setTransform(1,0,0,1,0,0);oc.drawImage(eng.r.domElement,0,0);oc.setTransform(eng.sc,0,0,eng.sc,0,0);const lt=t-s.a;if(S.hud)S.hud(oc,lt,T,t);if(G.hud)G.hud(oc,t,s,lt,T);captions(oc,t);return out}

export const getEng=()=>eng;
export const toScreen=p=>{const q=p.clone().project(eng.cam);return[(q.x*.5+.5)*W,(.5-q.y*.5)*H,q.z]};
export function inst(t){const s=shotAt(t);if(!s.inst){s.inst=s.build(s);s.inst.T=s.b-s.a}const S=s.inst,T=s.b-s.a;return{get scene(){return S.scene},get sky(){return S.sky},get L(){return S.L},update:tt=>S.update(clamp(tt-s.a,0,T-1e-4),T,tt)}}
