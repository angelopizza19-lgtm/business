// Stick Tales lang: Querformat 1920x1080, 30 fps. Szenen-Baukasten: Hintergruende, Requisiten, Beschriftung, Ablauf.
const PAPER='#fdf6e7',HAND='PatrickHand';
const hsh=(i,s=0)=>{const v=Math.sin(i*127.1+s*311.7)*43758.5453;return v-Math.floor(v)};
const sm=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
const pop=(l,a,d=.35)=>E.el(clamp((l-a)/(d*2)));             // Element federt ab Zeit a herein
const fadein=(l,a,d=.3)=>clamp((l-a)/d);
const fmt=n=>Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ');
const alpha=(c,a,fn)=>{if(a<=0)return;c.save();c.globalAlpha*=clamp(a);fn();c.restore()};
// ---------- Himmel und Landschaft
function bg(c,...cols){c.fillStyle=lg(c,0,0,0,H,...cols);c.fillRect(-300,-300,W+600,H+600)}
function sun(c,x,y,r,col='#fff3c4'){glow(c,x,y,r*4,col,.75);circ(c,x,y,r,col,null,0)}
function cloud(c,x,y,s=1,col='#ffffff',sh='#cfe0f2',a=1){at(c,x,y,0,s,s,()=>{c.save();c.globalAlpha*=a;const B=[[-150,10,62],[-85,-34,78],[10,-62,98],[105,-26,76],[165,14,56]];
 c.beginPath();for(const[a1,b,r]of B){c.moveTo(a1+r,b);c.arc(a1,b,r,0,TAU)}c.roundRect(-205,-6,420,76,38);c.fillStyle=sh;c.fill();
 c.beginPath();for(const[a1,b,r]of B){c.moveTo(a1+r*.86-6,b-9);c.arc(a1-6,b-9,r*.86,0,TAU)}c.roundRect(-196,-8,390,52,26);c.fillStyle=col;c.fill();c.restore()})}
function hills(c,y,amp,col,seed=1,off=0,sc=1){c.beginPath();c.moveTo(-300,H+300);for(let x=-300;x<=W+300;x+=30){const q=(x+off)*sc;c.lineTo(x,y+Math.sin(q*.0031+seed)*amp+Math.sin(q*.0073+seed*2.7)*amp*.45+Math.sin(q*.017+seed*5)*amp*.12)}c.lineTo(W+300,H+300);c.closePath();c.fillStyle=col;c.fill()}
function mounts(c,y,h,col,seed=1,off=0,snow){const r=rng(seed);let x=-300+off%400;for(let i=0;i<12;i++){const w=240+r()*260,k=h*(.55+r()*.6);poly(c,[[x-w,y],[x-w*.35,y-k*.62],[x,y-k],[x+w*.3,y-k*.55],[x+w,y]],col,null,0);poly(c,[[x,y-k],[x+w*.3,y-k*.55],[x+w,y],[x+w*.1,y]],dark(col,.13),null,0);if(snow)poly(c,[[x,y-k],[x-w*.16,y-k*.8],[x-w*.05,y-k*.75],[x+w*.03,y-k*.82],[x+w*.13,y-k*.77]],snow,null,0);x+=190+r()*150}c.fillStyle=col;c.fillRect(-300,y-2,W+600,H)}
function ground(c,y,col,o={}){c.fillStyle=lg(c,0,y,0,H,col,dark(col,.22));c.fillRect(-300,y,W+600,H-y+300);line(c,[[-300,y],[W+300,y]],INK,o.lw??7);if(o.grass){const r=rng(o.seed||3);for(let i=0;i<46;i++){const x=r()*W,yy=y+24+r()*(H-y-20),s=.6+(yy-y)/300;curve(c,x,yy,x-4*s,yy-14*s,x-12*s,yy-22*s,dark(col,.3),4);curve(c,x+5,yy,x+7*s,yy-16*s,x+15*s,yy-24*s,dark(col,.3),4)}}if(o.dirt){const r=rng(o.seed||5);for(let i=0;i<34;i++)ell(c,r()*W,y+26+r()*(H-y),5+r()*13,3+r()*5,dark(col,.2),null,0)}}
function tree(c,x,y,s=1,o={}){at(c,x,y,0,s,s,()=>{const w=Math.sin((o.t||0)*1.1+x)*5,g=o.col||'#4fa35a';shadow(c,0,0,120,.25);poly(c,[[-20,0],[-13,-150],[13,-150],[20,0]],o.trunk||'#7d5236',INK,7);
 if(o.pine)for(const[k,q]of[[0,1],[1,.8],[2,.58]]){poly(c,[[-125*q+w*k*.4,-90-k*95],[w*(k+1)*.5,-265-k*95],[125*q+w*k*.4,-90-k*95]],k%2?light(g,.08):g,INK,7)}
 else{const B=[[-70,-190,66],[70,-190,66],[0,-255,84],[0,-180,70]];for(const[a,b,r]of B)circ(c,a+w,b,r,g,INK,14);for(const[a,b,r]of B)circ(c,a+w,b,r,g,null,0);for(const[a,b,r]of B)circ(c,a+w-r*.25,b-r*.28,r*.42,light(g,.18),null,0)}})}
function bush(c,x,y,s=1,g='#4fa35a'){at(c,x,y,0,s,s,()=>{for(const q of[0,1])for(const[a,r]of[[-52,38],[0,54],[54,40]])circ(c,a,-r*.6,r,g,q?null:INK,q?0:13);ell(c,-14,-54,20,12,light(g,.2),null,0)})}
function rock(c,x,y,s=1,col='#8d8a93',sd=1){at(c,x,y,0,s,s,()=>{poly(c,[[-90,0],[-74,-46-10*hsh(sd)],[-20,-78],[42,-66-14*hsh(sd,2)],[86,-22],[92,0]],col,INK,7);poly(c,[[-60,-40],[-18,-66],[24,-58],[-10,-44]],light(col,.22),null,0)})}
function stars(c,n=130,seed=4,a=1,t=0,h=H){const r=rng(seed);c.save();for(let i=0;i<n;i++){const x=r()*W,y=r()*h,s=.8+r()*2.3;c.globalAlpha=a*(.45+.55*Math.abs(Math.sin(t*.9+i)));c.fillStyle=i%9==0?'#ffe6b0':'#fff';c.beginPath();c.arc(x,y,s,0,TAU);c.fill()}c.restore()}
function house(c,x,y,s=1,o={}){at(c,x,y,0,s,s,()=>{const w=o.w||240,h=o.h||170,b=o.col||'#f2c879';c.fillStyle=b;rr(c,-w/2,-h,w,h,4,b,INK,7);c.fillStyle=dark(b,.12);c.fillRect(w/2-46,-h+4,42,h-8);poly(c,[[-w/2-34,-h],[-w/2+20,-h-100],[w/2-20,-h-100],[w/2+34,-h]],o.roof||'#d1604d',INK,7);rr(c,-24,-84,48,84,5,o.door||'#7a4b33',INK,6);for(const q of[-1,1]){rr(c,q*w*.31-25,-h+36,50,46,4,o.win||'#bfe6ff',INK,6);line(c,[[q*w*.31,-h+38],[q*w*.31,-h+80]],INK,4)}})}
function tower(c,x,y,w,h,col,o={}){ // Hochhaus mit Fensterraster
 rr(c,x-w/2,y-h,w,h,3,col,INK,o.lw??7);c.fillStyle=dark(col,.14);c.fillRect(x+w*.24,y-h+4,w*.26-4,h-4);const cw=o.cw||42,ch=o.ch||54,n=Math.max(1,Math.floor((w-24)/cw)),m=Math.floor((h-24)/ch),x0=x-(n*cw)/2;for(let i=0;i<n;i++)for(let j=0;j<m;j++){const yy=y-h+20+j*ch;if(yy<-120||yy>H+60)continue;const on=hsh(i*7+j*13,o.seed||1)>.72;c.fillStyle=on?(o.lit||'#ffe28a'):(o.win||'#a9d3ec');c.fillRect(x0+i*cw+7,yy,cw-14,ch-20)}}
function skyline(c,y,sc,col,seed,off=0){const r=rng(seed);let x=-200+off;c.fillStyle=col;while(x<W+300){const w=(60+r()*90)*sc,h=(120+r()*330)*sc;c.fillRect(x,y-h,w,h+400);if(r()>.7)c.fillRect(x+w*.45,y-h-46*sc,5*sc,50*sc);x+=w+4*sc}}
// ---------- Beschriftung
let _f=(c,z,f)=>{c.font=f===HAND||!f?`${z}px ${HAND}`:`${f} ${z}px Poppins`};
function schrift(c,s,x,y,size=54,col=INK,o={}){if(size<3)return;_f(c,size,o.f);c.textAlign=o.al||'center';c.textBaseline='middle';c.lineJoin='round';const L=s.split('\n');L.forEach((q,i)=>{const yy=y+(i-(L.length-1)/2)*size*1.05;if(o.st){c.strokeStyle=o.st;c.lineWidth=o.lw||12;c.strokeText(q,x,yy)}c.fillStyle=col;c.fillText(q,x,yy)})}


function tag(c,s,x,y,k=1,o={}){ // Zettel mit Text, wackelt leicht wie von Hand gelegt
 if(k<=.01)return;const z=o.size||56,bo=Math.floor((o.t||0)*5),r=(o.rot||0)+(hsh(bo,x)-.5)*.006;at(c,x,y,r,k,k,()=>{_f(c,z,o.f);const L=s.split('\n'),w=Math.max(...L.map(q=>c.measureText(q).width))+z*.9,h=L.length*z*1.05+z*.5;
 rr(c,-w/2+7,-h/2+10,w,h,16,'#1b152440',null,0);rr(c,-w/2,-h/2,w,h,16,o.bg||PAPER,INK,6);schrift(c,s,0,z*.04,z,o.fg||INK,{f:o.f})})}
function arrow(c,x0,y0,x1,y1,k=1,o={}){if(k<=0)return;const b=o.bend||0,mx=(x0+x1)/2-(y1-y0)*b,my=(y0+y1)/2+(x1-x0)*b,n=22,p=[];for(let i=0;i<=n*k;i++){const u=i/n;p.push([(1-u)*(1-u)*x0+2*u*(1-u)*mx+u*u*x1,(1-u)*(1-u)*y0+2*u*(1-u)*my+u*u*y1])}if(p.length<2)return;const w=o.lw||12,col=o.col||'#ff5d4a';line(c,p,INK,w+9);line(c,p,col,w);const[e,q]=[p[p.length-1],p[p.length-2]],a=Math.atan2(e[1]-q[1],e[0]-q[0]),z=w*2.6;at(c,e[0],e[1],a,1,1,()=>poly(c,[[z*1.1,0],[-z*.5,-z*.8],[-z*.5,z*.8]],col,INK,5))}
function paper(c,col=PAPER){c.fillStyle=col;c.fillRect(-300,-300,W+600,H+600);c.save();c.strokeStyle=dark(col,.09);c.lineWidth=2;for(let y=60;y<H+60;y+=64){c.beginPath();c.moveTo(-50,y);c.lineTo(W+50,y);c.stroke()}c.restore()}
function speed(c,l,a,dir=1,col='#ffffff',n=26){if(a<=0)return;c.save();c.globalAlpha*=a;c.strokeStyle=col;c.lineCap='round';for(let i=0;i<n;i++){const x=hsh(i,1)*W,q=((hsh(i,2)+l*(1.6+hsh(i,3))*dir)%1+1)%1,y=q*(H+500)-250;c.lineWidth=4+hsh(i,4)*5;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+130+hsh(i,5)*170);c.stroke()}c.restore()}
// ---------- Figuren-Zusaetze
const hairDo=(col,st)=>(c,p)=>{const tn=p.turn||0;c.save();c.translate(tn*6,0);
 if(st=='long'||st=='bun'){if(st=='bun')circ(c,0,-126,36,col,INK,8);c.beginPath();c.moveTo(-112,-6);c.bezierCurveTo(-124,-128,-40,-128,0,-122);c.bezierCurveTo(44,-128,126,-124,112,-6);c.bezierCurveTo(96,-58,60,-74,18,-72);c.bezierCurveTo(-20,-66,-84,-62,-112,-6);c.closePath();ps(c,col,INK,8)}
 else if(st=='bald'){c.beginPath();for(const s of[-1,1]){c.moveTo(s*106,-10);c.quadraticCurveTo(s*126,10,s*100,44)}c.strokeStyle=INK;c.lineWidth=26;c.stroke();c.strokeStyle=col;c.lineWidth=14;c.stroke()}
 else if(st=='side'){c.beginPath();c.moveTo(-110,-14);c.bezierCurveTo(-128,-130,-20,-140,30,-122);c.bezierCurveTo(110,-120,122,-60,110,-16);c.bezierCurveTo(98,-50,84,-62,58,-68);c.bezierCurveTo(10,-46,-70,-50,-110,-14);c.closePath();ps(c,col,INK,8)}
 else{const pts=[[-114,2],[-128,-34],[-108,-46],[-122,-86],[-88,-88],[-84,-126],[-48,-112],[-26,-146],[4,-118],[38,-144],[52,-108],[92,-116],[90,-82],[124,-72],[108,-40],[126,-18],[110,4],[92,-40],[66,-54],[44,-40],[14,-62],[-18,-42],[-48,-60],[-78,-40]];poly(c,pts,col,INK,8)}
 c.restore()};
const backHair=(col)=>(c)=>{c.beginPath();c.moveTo(-104,-40);c.bezierCurveTo(-150,60,-120,150,-84,160);c.lineTo(84,160);c.bezierCurveTo(120,150,150,60,104,-40);c.closePath();ps(c,col,INK,8)};
const fur=(col,o={})=>(c,hip,sh)=>{const d=dark(col,.35);line(c,[[sh[0]-40,sh[1]+4],[sh[0]+20,sh[1]+58],[hip[0]+46,hip[1]-18]],d,8);for(let i=-2;i<=2;i++)poly(c,[[hip[0]+i*22-13,hip[1]+8],[hip[0]+i*22,hip[1]+36],[hip[0]+i*22+13,hip[1]+8]],col,INK,6);c.fillStyle=col;c.fillRect(hip[0]-50,hip[1]-2,100,12);for(let i=0;i<6;i++){const x=sh[0]-30+hsh(i,2)*60,y=sh[1]+26+hsh(i,5)*64;line(c,[[x,y],[x-4,y+11]],d,4)}if(o.beads)for(let i=-3;i<=3;i++)circ(c,sh[0]+i*13,sh[1]+22-Math.abs(i)*5,7,i%2?'#fff7e0':'#d9763f',INK,4)};
const coat=(c,hip,sh)=>{c.save();line(c,[[sh[0],sh[1]+6],[hip[0],hip[1]+14]],INK,5);poly(c,[[sh[0]-30,sh[1]],[sh[0],sh[1]+44],[sh[0]+30,sh[1]]],'#7fb7d6',INK,6);rr(c,hip[0]+14,hip[1]-52,28,24,4,'#fff',INK,4);c.restore()};
const beard=(col)=>(c,p)=>{const x=(p.turn||0)*18;c.beginPath();c.moveTo(-88,24);c.bezierCurveTo(-96,120,-30,140,x,138);c.bezierCurveTo(40,140,98,118,88,24);c.bezierCurveTo(66,64,50,28,x,26);c.bezierCurveTo(-46,28,-66,64,-88,24);c.closePath();ps(c,col,INK,8);c.beginPath();c.ellipse(x,56,26,11,0,0,TAU);ps(c,'#6d1f2e',INK,5)};
const both=(...f)=>(c,p)=>f.forEach(q=>q(c,p));
const glasses=(c,p)=>{const x=(p.turn||0)*30;for(const s of[-1,1])circ(c,x+s*38,-8,38,'#ffffff30',INK,7);line(c,[[x-4,-10],[x+4,-10]],INK,7)};
const C={
 cave:{skin:'#f2c79c',top:'#b9804a',sleeve:'#f2c79c',pants:'#f2c79c',shoe:'#8a5a38',torso:fur('#b9804a'),front:hairDo('#5b3a26'),browc:'#5b3a26'},
 medic:{skin:'#d99e70',top:'#a8643c',sleeve:'#d99e70',pants:'#d99e70',shoe:'#6d452b',torso:fur('#a8643c',{beads:1}),front:hairDo('#2e2430','long'),back:backHair('#2e2430'),browc:'#2e2430'},
 kid:{skin:'#d99e70',top:'#c98d54',sleeve:'#d99e70',pants:'#d99e70',shoe:'#6d452b',torso:fur('#c98d54'),front:hairDo('#2e2430'),browc:'#2e2430'},
 elder:{skin:'#c98e66',top:'#8f6d56',sleeve:'#c98e66',pants:'#c98e66',shoe:'#5b4030',torso:fur('#8f6d56',{beads:1}),front:hairDo('#d8d4d0','bun'),browc:'#bdb7b2'},
 nean:{skin:'#eebf9a',top:'#7c5a45',sleeve:'#eebf9a',pants:'#eebf9a',shoe:'#54392a',torso:fur('#7c5a45'),front:both(hairDo('#a5532e'),beard('#a5532e')),browc:'#7a3b1e'},
 sci:{skin:'#f3cda8',top:'#f7f7f4',pants:'#4d5a78',shoe:'#3a3346',torso:coat,front:both(hairDo('#3c2a2a','bun'),glasses),browc:'#3c2a2a'},
 sci2:{skin:'#a86f4a',top:'#d9c08a',pants:'#6c5a44',shoe:'#4a3626',torso:(c,h,s)=>{rr(c,h[0]-38,h[1]-46,30,30,4,'#c5a96e',INK,5);rr(c,h[0]+8,h[1]-46,30,30,4,'#c5a96e',INK,5);line(c,[[s[0],s[1]+8],[h[0],h[1]+12]],INK,4)},front:hairDo('#211a20','side'),browc:'#211a20'},
 man:{skin:'#f3cda8',top:'#5d8fd6',pants:'#3f4663',shoe:'#3a3346',torso:()=>{},front:hairDo('#c48a3f','side'),browc:'#8a5a28'},
 wom:{skin:'#c98e66',top:'#e2737f',pants:'#4d4a78',shoe:'#3a3346',torso:()=>{},front:hairDo('#3c2430','long'),back:backHair('#3c2430'),browc:'#3c2430'},
 surgeon:{skin:'#f3cda8',top:'#4c5f86',pants:'#39415c',shoe:'#2c2836',torso:(c,h,s)=>{poly(c,[[s[0]-30,s[1]+20],[s[0]+30,s[1]+20],[h[0]+44,h[1]+14],[h[0]-44,h[1]+14]],'#f1ead9',INK,6);for(let i=0;i<5;i++)ell(c,h[0]-24+i*12,h[1]-20-20*hsh(i),6,5,'#b9685a',null,0)},front:both(hairDo('#6a4a33','side'),beard('#6a4a33')),browc:'#5a3a26'},
};
const person=(c,k,o)=>body(c,{o:C[k]||{},...o});
// Laufzyklus: gibt Fuss- und Handposen
const walk=(t,f=1.6,a=44)=>{const p=t*f*TAU,s=Math.sin(p),q=Math.cos(p);return{lf:[-10+s*a,-Math.max(0,q)*26],rf:[10-s*a,-Math.max(0,-q)*26],lh:[-52-s*34,-118],rh:[52+s*34,-118],hip:Math.abs(q)*-6}};
function cat(c,x,y,s=1,o={}){const t=o.t||0,col=o.col||'#f0a04b';at(c,x,y,0,s*(o.flip?-1:1),s,()=>{const w=Math.sin(t*2.2)*18;shadow(c,0,0,90,.25);c.save();line(c,[[52,-26],[104,-40],[118,-90+w*.4],[104+w,-126]],INK,26);line(c,[[52,-26],[104,-40],[118,-90+w*.4],[104+w,-126]],col,13);c.restore();
 c.beginPath();c.moveTo(-50,0);c.bezierCurveTo(-58,-90,-34,-120,0,-120);c.bezierCurveTo(44,-120,70,-70,62,0);c.closePath();ps(c,col,INK,7);for(const q of[-24,8])rr(c,q-14,-16,30,18,9,light(col,.25),INK,5);
 at(c,-6,-142+(o.hy||0),o.hr||0,1,1,()=>{for(const q of[-1,1])poly(c,[[q*20,-44],[q*54,-88],[q*62,-26]],col,INK,7);ell(c,0,0,68,56,col,INK,7);for(const q of[-1,0,1])line(c,[[q*14,-52],[q*11,-34]],dark(col,.35),6);const lk=o.look||[0,0],b=o.shut||blink(t,3)>.5;for(const q of[-1,1]){if(b)curve(c,q*28-12,-4,q*28,6,q*28+12,-4,INK,6);else{ell(c,q*28,-4,15,(o.flat?9:17),'#e9f7b8',INK,5);ell(c,q*28+lk[0]*6,-4+lk[1]*6,o.wide?9:5,o.flat?7:12,INK,null,0)}}poly(c,[[-7,14],[7,14],[0,21]],'#e8707c',INK,4);curve(c,0,21,-8,32,-17,26,INK,4);curve(c,0,21,8,32,17,26,INK,4);for(const q of[-1,1])for(const j of[-1,1])line(c,[[q*42,18+j*5],[q*84,14+j*12]],INK,3.5)})})}
// ---------- Erde (echte Kuestenlinien, orthografisch)
function earth(c,x,y,r,lon=0,lat=20,o={}){ if(o.glow!==0){c.save();c.fillStyle=rg(c,x,y,r*1.22,'#7cc8ff00','#7cc8ff00','#7cc8ff00','#7cc8ff00','#8fd4ffcc','#7cc8ff00');c.fillRect(x-r*1.3,y-r*1.3,r*2.6,r*2.6);c.restore()}
 circ(c,x,y,r,rg(c,x-r*.3,y-r*.3,r*1.5,'#4aa3e0','#2c78c4','#1d4f96'),INK,o.lw??7);c.save();c.beginPath();c.arc(x,y,r-1,0,TAU);c.clip();const D=Math.PI/180,l0=lon*D,sp=Math.sin(lat*D),cp=Math.cos(lat*D);
 c.beginPath();for(const ring of G.LAND||[]){let any=0;const P=ring.map(([a,b])=>{const la=a*D-l0,ph=b*D,cs=Math.cos(ph),z=sp*Math.sin(ph)+cp*cs*Math.cos(la);let u=cs*Math.sin(la),v=cp*Math.sin(ph)-sp*cs*Math.cos(la);if(z<0){const d=Math.hypot(u,v)||1;u/=d;v/=d}else any=1;return[x+u*r,y-v*r]});if(!any)continue;P.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath()}c.fillStyle='#6fbf6a';c.fill();c.strokeStyle='#2f7d53';c.lineWidth=Math.max(1.5,r*.008);c.stroke();
 if(o.clouds!==0){c.globalAlpha=.5;c.fillStyle='#fff';for(let i=0;i<16;i++){const a=((hsh(i,3)*360-lon*1.1)%360+360)%360-180,b=(hsh(i,7)-.5)*130;if(Math.abs(a)>88)continue;const u=Math.sin(a*D)*Math.cos(b*D),v=Math.sin(b*D);c.beginPath();c.ellipse(x+u*r,y-v*r,r*.16*Math.cos(a*D)+2,r*.03,0,0,TAU);c.fill()}c.globalAlpha=1}
 c.fillStyle=rg(c,x-r*.45,y-r*.45,r*1.9,'#0a103000','#0a103000','#0a1030aa');c.fillRect(x-r,y-r,2*r,2*r);c.restore()}
function moon(c,x,y,r,o={}){glow(c,x,y,r*2,'#e8ecff',.35);circ(c,x,y,r,rg(c,x-r*.3,y-r*.3,r*1.5,'#f3f1ea','#cfccc6','#94909c'),INK,o.lw??7);for(const[a,b,q]of[[-.35,-.2,.2],[.25,.3,.26],[.38,-.35,.13],[-.15,.5,.12],[-.55,.3,.1],[.05,-.6,.1]])circ(c,x+a*r,y+b*r,q*r,'#b3afb3',null,0),ell(c,x+a*r+q*r*.1,y+b*r+q*r*.14,q*r*.8,q*r*.75,'#c3bfc0',null,0)}
// Nahsicht der Erdkruemmung aus der Hoehe
function limbEarth(c,y,r,lon=0,o={}){earth(c,W/2,y+r,r,lon,o.lat??25,{lw:o.lw??0,clouds:1})}
// ---------- Ablauf
const _g=mk(256,256);{const q=_g.getContext('2d'),r=rng(9),d=q.createImageData(256,256);for(let i=0;i<256*256;i++){const v=118+r()*20;d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v;d.data[i*4+3]=255}q.putImageData(d,0,0)}
let GR;function finish(c){if(!GR){GR=mk(W,H);const g=GR.getContext('2d'),v=g.createRadialGradient(W/2,H/2,H*.55,W/2,H/2,W*.62);v.addColorStop(0,'rgba(20,8,40,0)');v.addColorStop(1,'rgba(20,8,40,.26)');g.globalAlpha=.055;g.fillStyle=g.createPattern(_g,'repeat');g.fillRect(0,0,W,H);g.globalAlpha=1;g.fillStyle=v;g.fillRect(0,0,W,H)}c.drawImage(GR,0,0)}
function start(cfg){Object.assign(G,cfg);const TL=G.TL,I={};TL.sents.forEach((s,i)=>I[s.k]=i);
 G.cue=q=>{if(typeof q=='number')return q;if(typeof q=='string')q=[q];const[k,w,o]=q,s=TL.sents[I[k]];if(!s)throw Error('Satz fehlt: '+k);const f=w==null?s.words[0]:s.words.find(v=>v.w.toLowerCase().replace(/[^a-z']/g,'').startsWith(w));if(!f)throw Error('Wort fehlt: '+q);return Math.max(0,f.s-.08+(o||0))};
 G.shots=G.SHOTS.map(s=>({...s,a:G.cue(s.at)}));for(let i=1;i<G.shots.length;i++)if(G.shots[i].a<G.shots[i-1].a)throw Error('Reihenfolge '+G.shots[i].at);G.shots.forEach((s,i)=>s.b=G.shots[i+1]?G.shots[i+1].a:TL.dur)}
function talkAt(t){const r=G.TL.rms,k=Math.floor(t*30);return clamp(lerp(r[k]||0,r[k+1]||0,t*30-k))}
function drawShot(c,s,t){const l=t-s.a,T=s.b-s.a,q=(k,w,o)=>G.cue([k,w,o])-s.a,cam=s.cam?s.cam(l,T,q):{};c.save();const z=(cam.z||1)*(1+(s.creep??.012)*l/Math.max(1,T)*3);let sx=0,sy=0;for(const h of s.hits||[]){const u=l-(typeof h=='number'?h:G.cue(h)-s.a);if(u>=0&&u<.4){const a=24*(1-u/.4)**2;sx+=Math.sin(u*95)*a;sy+=Math.cos(u*83)*a}}
 c.translate(W/2+sx,H/2+sy);c.rotate(cam.r||0);c.scale(z,z);c.translate(-(cam.x??W/2),-(cam.y??H/2));s.d(c,l,T,t,q);c.restore();if(s.hud)s.hud(c,l,T,t,q)}
let X2;function render(c,t){const S=G.shots;let i=S.findIndex(s=>t>=s.a&&t<s.b);if(i<0)i=S.length-1;const s=S[i];c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.filter='none';G.vz=viseme(t);G.t=t;drawShot(c,s,t);
 const l=t-s.a;if(s.tr=='fade'&&l<.6&&i){X2=X2||mk(W,H);const x=X2.getContext('2d');x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;drawShot(x,S[i-1],Math.min(t,S[i-1].b+.6));c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1-sm(l,0,.6);c.drawImage(X2,0,0);c.restore()}
 if(s.tr=='ink'&&l<.42){const u=l/.42;c.fillStyle=s.ink||INK;c.beginPath();const x=lerp(-400,W+500,E.out(u)*.9+u*.1);c.moveTo(x,-10);for(let k=0;k<=12;k++)c.quadraticCurveTo(x+(k%2?70:-50),k*90+45,x+(k%2?10:20),k*90+90);c.lineTo(W+900,H+10);c.lineTo(W+900,-10);c.closePath();c.fill()}
 if(G.hud)G.hud(c,t,s);finish(c);const e=G.TL.dur-t;if(G.endfade&&e<.5){c.fillStyle=`rgba(15,10,25,${1-e/.5})`;c.fillRect(0,0,W,H)}}
