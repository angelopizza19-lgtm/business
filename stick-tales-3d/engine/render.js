// node render.js bundle.js out/ --t 0,1.2,3  | --range a:b[:step] (Bilder)  --n Durchgaenge --s Skalierung --w Prozesse
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const a=process.argv.slice(2),b=a[0],out=a[1],op=(k,d)=>{const i=a.indexOf('--'+k);return i<0?d:a[i+1]};
(async()=>{fs.mkdirSync(out,{recursive:true});const n=+op('n',8),s=+op('s',1),w=+op('w',1),q=+op('q',.93),fps=30;let L=[];
 if(op('t'))L=op('t').split(',').map(x=>[+x,'t'+(+x).toFixed(2).padStart(5,'0')]);else{const[x,y,z=1]=op('range').split(':').map(Number);for(let i=x;i<y;i+=z)L.push([i/fps,'f'+String(i).padStart(5,'0')])}
 L=L.filter(l=>!(a.includes('--skip')&&fs.existsSync(path.join(out,l[1]+'.jpg'))));
 const f=k=>`@font-face{font-family:Poppins;font-weight:${k};src:url(data:font/woff2;base64,${fs.readFileSync(__dirname+'/pop'+k+'.b64')})}`;const html=`<html><style>${f(700)}${f(800)}body{margin:0}</style><body>`;const t0=Date.now();let k=0,ms=0;
 await Promise.all([...Array(w).keys()].map(async()=>{const br=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog']});const p=await br.newPage();p.setDefaultTimeout(600000);let bad=0;p.on('pageerror',e=>{bad++;console.log('ERR',e.message.slice(0,600))});p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|swiftshader|WebGL-0x/i.test(m.text())&&bad++<6&&console.log('C',m.text().slice(0,900)));
  await p.setContent(html);await p.addScriptTag({content:fs.readFileSync(b,'utf8')});const info=await p.evaluate(s=>window.boot(s),s);if(k==0&&op('info','1')=='1'&&w==1)console.log(JSON.stringify(info));
  while(k<L.length){const[t,nm]=L[k++];const q0=Date.now();const d=await p.evaluate(([t,n,q])=>window.shot(t,n,q),[t,n,q]);ms+=Date.now()-q0;fs.writeFileSync(path.join(out,nm+'.jpg'),Buffer.from(d.slice(d.indexOf(',')+1),'base64'))}await br.close()}));
 console.log(`${L.length} Bilder, ${((Date.now()-t0)/1000).toFixed(1)} s, ${(ms/L.length/1000).toFixed(2)} s/Bild/Prozess`)})().catch(e=>{console.log('FAIL',e.message.slice(0,1500));process.exit(1)});
