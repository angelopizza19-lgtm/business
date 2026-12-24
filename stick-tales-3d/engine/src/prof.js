import {THREE,V,Engine,U} from './core.js';
// Zeit pro Abschnitt messen (readPixels erzwingt Fertigstellung)
export function prof(eng,sh,t){const r=eng.r,px=new Uint16Array(4),sync=()=>r.readRenderTargetPixels(eng.rt,0,0,1,1,px);const o={};const T=(n,k,f)=>{f();sync();const a=performance.now();for(let i=0;i<k;i++)f();sync();o[n]=Math.round((performance.now()-a)/k)};
 const st=sh.update(t);sh.scene.updateMatrixWorld();T('update',3,()=>{sh.update(t);sh.scene.updateMatrixWorld()});eng.frame(sh,[t]);
 T('s1',3,()=>eng.shadow(eng.c1,eng.S1,sh.scene,V(.5,.7,.5).normalize(),st.f,st.R,U.uM1,eng.n1));o.tris=r.info.render.triangles;o.calls=r.info.render.calls;T('s2',3,()=>eng.shadow(eng.c2,eng.S2,sh.scene,V(-.5,.7,.5).normalize(),st.f,st.R,U.uM2,eng.n2));
 T('main',3,()=>{r.setRenderTarget(eng.rt);r.clear();r.render(sh.scene,eng.cam)});o.trisMain=r.info.render.triangles;
 T('mainNoGeom',3,()=>{r.setRenderTarget(eng.rt);r.clear();const v=sh.scene.children.filter(c=>c!==sh.sky);v.forEach(c=>c.visible=false);r.render(sh.scene,eng.cam);v.forEach(c=>c.visible=true)});
 T('add',3,()=>eng.pass(eng.mAdd,eng.acc,false));T('frame1',2,()=>eng.frame(sh,[t]));return o}
