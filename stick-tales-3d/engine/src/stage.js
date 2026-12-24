// gemeinsamer Laufzeit-Teil: Zeitplan, Lippen, Untertitel, HUD, Einzelbild
import {W,H,TAU,INK,clamp,lerp,E,seg,mk,Engine,V} from './core.js';
export const G={};
export function setup(cfg){Object.assign(G,cfg);const TL=G.TL;TL.caps=[];TL.sents.forEach(s=>{let cur=null;s.words.forEach(w=>{const len=cur?cur.w.reduce((a,b)=>a+b.w.length+1,0):0;if(!cur||cur.w.length>=3||len+w.w.length>15||/[,:.!?…]$/.test(cur.w[cur.w.length-1].w)){cur={s:w.s,w:[]};TL.caps.push(cur)}cur.w.push(w)})});
 TL.caps[0].s=0;TL.caps.forEach((k,i)=>{const n=TL.caps[i+1],end=k.w[k.w.length-1].e;k.e=n?Math.min(n.s-.03,end+.45):Math.min(TL.dur,end+.5)});
 G.cue=q=>{if(typeof q=='number')return q;const[si,word,off]=q;const w=TL.sents[si].words;const f=word==null?w[0]:w.find(v=>v.w.toLowerCase().replace(/[^a-z']/g,'').startsWith(word));if(!f)throw Error('cue '+q);return Math.max(0,f.s-.05+(off||0))};
 G.shots=G.SHOTS.map(s=>({...s,a:G.cue(s.at)}));G.shots.forEach((s,i)=>s.b=G.shots[i+1]?G.shots[i+1].a:TL.dur)}
export function talk(t){const r=G.TL.rms,i=t*30,k=Math.floor(i);return clamp(lerp(r[k]||0,r[k+1]||0,i-k))}
const VIS=ch=>/[mbp]/.test(ch)?[.02,1]:/[ouwq]/.test(ch)?[.85,.55]:/[a]/.test(ch)?[1.1,1.05]:/[eiy]/.test(ch)?[.6,1.22]:/[fv]/.test(ch)?[.15,1.05]:[.38,1];
export function viseme(t){const Wd=G.words||(G.words=G.TL.sents.flatMap(s=>s.words));const w=Wd.find(w=>t>=w.s-.03&&t<w.e);if(!w)return[1,1];const L=w.w.toLowerCase().replace(/[^a-z]/g,'');if(!L)return[1,1];const f=clamp((t-w.s+.03)/(w.e-w.s+.03),0,.999)*L.length,i=Math.floor(f),u=f-i,A=VIS(L[i]),B=VIS(L[Math.min(L.length-1,i+1)]),k=u<.5?0:(u-.5);return[lerp(A[0],B[0],k),lerp(A[1],B[1],k)]}
// ---------- 2D
export const at=(c,x,y,rot,sx,sy,fn)=>{c.save();c.translate(x,y);if(rot)c.rotate(rot);c.scale(sx,sy);fn(c);c.restore()};
export function text(c,s,x,y,size,f='#fff',st=INK,lw=0,al='center',wt=700){c.font=`${wt} ${size}px Poppins`;c.textAlign=al;c.textBaseline='middle';c.lineJoin='round';if(lw){c.strokeStyle=st;c.lineWidth=lw;c.strokeText(s,x,y)}c.fillStyle=f;c.fillText(s,x,y)}
export function rr(c,x,y,w,h,r,f,s,lw){c.beginPath();c.roundRect(x,y,w,h,r);if(f){c.fillStyle=f;c.fill()}if(s&&lw){c.strokeStyle=s;c.lineWidth=lw;c.lineJoin='round';c.stroke()}}
export function captions(c,t,y=1395){const TL=G.TL,g=TL.caps.find(k=>t>=k.s-.03&&t<k.e);if(!g)return;const out=G.capHold?1-clamp((t-g.w[g.w.length-1].e-G.capHold)/.08):1;if(out<=0)return;const u=TL.caps[0]===g?1:clamp((t-g.s+.03)/.13),sc=lerp(.78,1,E.back(u))*out;const sp=24;let size=98;c.font=`700 ${size}px Poppins`;let ws=g.w.map(w=>c.measureText(w.w).width),tot=ws.reduce((a,b)=>a+b,0)+sp*(ws.length-1);if(tot>860){size*=860/tot;c.font=`700 ${size}px Poppins`;ws=g.w.map(w=>c.measureText(w.w).width);tot=ws.reduce((a,b)=>a+b,0)+sp*(ws.length-1)}
 at(c,W/2-10,y,0,sc,sc,()=>{for(const pass of[0,1]){let x=-tot/2;g.w.forEach((w,i)=>{const on=t>=w.s-.02&&(i==g.w.length-1||t<g.w[i+1].s-.02);const cx=x+ws[i]/2,k=on?1.07:1;at(c,cx,on?-4:0,0,k,k,()=>{if(!pass){c.save();c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=16;c.shadowOffsetY=8;text(c,w.w,0,0,size,INK,INK,26);c.restore()}else text(c,w.w,0,0,size,on?'#ffe03b':'#fff')});x+=ws[i]+sp})}})}
export function badge(c){rr(c,868,150,152,48,14,'#7d43d6dd');text(c,'FICTION',944,176,29,'#fff')}
let eng,out,oc;
export const shotAt=t=>G.shots.find(q=>t>=q.a&&t<q.b)||G.shots[G.shots.length-1];
export async function init(scale=1){eng=new Engine(scale);out=mk(eng.w,eng.h);oc=out.getContext('2d',{willReadFrequently:true});await document.fonts.load('700 98px Poppins');await document.fonts.load('800 98px Poppins')}
export function render(t,passes=8,shutter=.55){const s=shotAt(t);if(!s.inst){s.inst=s.build(s);s.inst.T=s.b-s.a}const S=s.inst,T=s.b-s.a,times=[];const N=passes>5&&S.fast&&S.fast(t-s.a)?Math.round(passes*1.6):passes;for(let i=0;i<N;i++)times.push(N>1?t+((i+.5)/N-.5)*shutter/30:t);
 const sh={get scene(){return S.scene},get sky(){return S.sky},get L(){return S.L},update:tt=>S.update(clamp(tt-s.a,0,T-1e-4),T,tt,q=>G.cue(q)-s.a)};G.st=eng.frame(sh,times);
 oc.setTransform(1,0,0,1,0,0);oc.drawImage(eng.r.domElement,0,0);oc.setTransform(eng.sc,0,0,eng.sc,0,0);const lt=t-s.a;if(S.hud)S.hud(oc,lt,T,t,q=>G.cue(q)-s.a);if(G.hud)G.hud(oc,t,s,lt,T);captions(oc,t,s.cy||1395);return out}

export const getEng=()=>eng;
export const toScreen=p=>{const q=p.clone().project(eng.cam);return[(q.x*.5+.5)*W,(.5-q.y*.5)*H,q.z]};
export function inst(t){const s=shotAt(t);if(!s.inst){s.inst=s.build(s);s.inst.T=s.b-s.a}const S=s.inst,T=s.b-s.a;return{get scene(){return S.scene},get sky(){return S.sky},get L(){return S.L},update:tt=>S.update(clamp(tt-s.a,0,T-1e-4),T,tt,q=>G.cue(q)-s.a)}}
