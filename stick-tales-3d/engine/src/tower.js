import {THREE,V,TAU,clamp,lerp,sstep,mat,geo,surf,bake,mesh,grp,cast,rng,mixc,fbm} from './core.js';import {craters} from './models.js';
const GLASS=(n=22)=>mat('#2c5f9c',{pat:'win',p:[5.6,n,.13,.07],c2:'#a9bfd6',sp:.8,gl:60,rim:.7,nofog:1});
// Fassade zum Vorbeirauschen
export function facade(R=38,h=700){const g=new THREE.Group();g.add(mesh(geo.cyl(R,R,h,90),GLASS(24),[0,h/2,0],[0,0,0],1,false));return g}
// Kleiner Himmelskoerper von oben: Kugelkappe mit Kratern
export function cap(R=4000){const r=rng(21),L=[];for(let i=0;i<46;i++){const a=r()*TAU,d=180+Math.sqrt(r())*2500,q=45+Math.pow(r(),2.2)*430;L.push([Math.cos(a)*d,Math.sin(a)*d,q,q*.24])}L.push([330,-420,210,60],[-520,-760,300,80],[90,-190,70,22]);const C=craters(L);const f=(x,z)=>C(x,z)+(fbm(x*.004+3,z*.004)-.5)*70*sstep(90,400,Math.hypot(x,z));
 const g=surf((u,v)=>{const th=Math.pow(v,1.35)*1.05,a=-u*TAU,d=R*th,x=Math.sin(a)*d,z=Math.cos(a)*d,h=R+f(x,z);return[Math.sin(a)*Math.sin(th)*h,Math.cos(th)*h-R,Math.cos(a)*Math.sin(th)*h]},260,170);const m=mesh(g,mat('#75665c',{pat:'ground',p:[.011,.6,.8,4.4],c2:'#a39080',sp:.02,rim:.35,nofog:1}),[0,0,0],[0,0,0],1,false);m.renderOrder=60;return{m,f}}
// Superturm 828 m, dreifluegelig, Ruecksprünge
export function tower(){const g=new THREE.Group(),HT=828,top=650;const R=(a,y)=>{const u=y/top;let r=0;for(let k=0;k<3;k++){const st=Math.floor(clamp(u*9+k/3,0,9))/9,w=lerp(46,7,Math.pow(st,.9));const c=Math.cos(a-k*TAU/3);if(c>0){const q=w*Math.pow(c,2.6);r=Math.max(r,q)}}return Math.max(r,lerp(19,6.5,u))};
 const body=surf((u,v)=>{const a=u*TAU,y=v*top,r=R(a,y);return[Math.sin(a)*r,y,Math.cos(a)*r]},120,190);g.add(mesh(body,GLASS(),[0,0,0],[0,0,0],1,false));
 const sp=[];sp.push([geo.cyl(6.2,7.4,40,24),'#dfe6f0',[0,668,0]],[geo.cyl(4.6,5.6,44,24),'#cfd8e6',[0,708,0]],[geo.cyl(2.9,3.9,40,20),'#e6ecf5',[0,748,0]],[geo.cyl(1.5,2.3,34,16),'#cfd8e6',[0,783,0]],[geo.cyl(.35,1.1,28,12),'#eef2f8',[0,812,0]],[geo.sph(.75,14,10),'#ff3b30',[0,827.4,0],[0,0,0],1,1.2]);for(const[y,r]of[[650,8.6],[688,7],[730,5.4],[767,3.5],[800,2]])sp.push([geo.cyl(r,r,1.4,28),'#8fa0b6',[0,y,0]]);g.add(bake(sp,{sp:.6,gl:50,rim:.9,cast:false}));return g}
