"""Baut Impressum_eintragen.html: setzt Name und Adresse lokal im Browser ins PDF. Nichts wird hochgeladen.
Aufruf: python3 impressum.py <pdf-lib.min.js> <schrift.ttf> <fontkit.umd.min.js> <ziel.html>"""
import base64, sys
lib, ttf, fk, ziel = sys.argv[1:5]
js = open(lib, encoding='utf-8').read().replace('</script', '<\\/script')
fkjs = open(fk, encoding='utf-8').read().replace('</script', '<\\/script')
f = base64.b64encode(open(ttf, 'rb').read()).decode()
open(ziel, 'w', encoding='utf-8').write('''<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Impressum eintragen</title>
<style>body{font:17px/1.5 system-ui,sans-serif;max-width:620px;margin:32px auto;padding:0 18px;color:#23264a;background:#fdf6e6}h1{font-size:26px;margin:0 0 6px}label{display:block;margin:18px 0 6px;font-weight:600}input,button{font:inherit;width:100%;box-sizing:border-box;padding:12px;border:1px solid #b9b3cf;border-radius:10px;background:#fff}button{margin-top:22px;background:#2f4a9c;color:#fff;border:0;font-weight:700;cursor:pointer}button:disabled{opacity:.5}#m{margin-top:16px;font-weight:600}small{color:#5a5877}</style></head><body>
<h1>Impressum eintragen</h1><p>Diese Seite arbeitet nur auf deinem Gerät. Deine Adresse wird <b>nirgends hochgeladen</b>.</p>
<label for="p">1. Datei 1_innenteil.pdf wählen</label><input id="p" type="file" accept="application/pdf">
<label for="a">2. Vorname und Name (Person mit dem KDP-Konto)</label><input id="a" autocomplete="name" placeholder="Vorname Nachname">
<label for="b">3. Strasse, PLZ Ort, Land</label><input id="b" placeholder="Musterweg 1, 4000 Musterort, Schweiz">
<button id="k">Fertige Datei speichern</button><div id="m" role="status"></div><small>Du bekommst 1_innenteil_mit_impressum.pdf. Diese Datei lädst du bei KDP hoch. Kontrolliere vorher Seite 2.</small>
<script>''' + js + '''</script><script>''' + fkjs + '''</script><script>
const F="''' + f + '''",$=i=>document.getElementById(i);
const PLAN={32:{mitte:430*.72,y:[(875-728)*.72,(875-760)*.72],g:12,c:()=>PDFLib.rgb(.165,.137,.314),b:440},112:{links:36,y:[276,261],g:10,c:()=>PDFLib.grayscale(0),b:520}};   // Seitenzahl -> Platz auf Seite 2 (Nino, Commissario Tasso)
async function stempel(bytes,name,adresse){const d=await PDFLib.PDFDocument.load(bytes),P=PLAN[d.getPageCount()];if(!P)throw Error("Das ist weder «Nino» (32 Seiten) noch «Commissario Tasso» (112 Seiten).");d.registerFontkit(fontkit);const f=await d.embedFont(Uint8Array.from(atob(F),c=>c.charCodeAt(0)),{subset:true}),s=d.getPage(1);[name,adresse].forEach((t,i)=>{let g=P.g;while(f.widthOfTextAtSize(t,g)>P.b&&g>7.5)g-=.25;if(f.widthOfTextAtSize(t,g)>P.b)throw Error("Diese Zeile ist zu lang: "+t);s.drawText(t,{x:P.mitte?P.mitte-f.widthOfTextAtSize(t,g)/2:P.links,y:P.y[i],size:g,font:f,color:P.c()})});return d.save()}
$("k").onclick=async()=>{const p=$("p").files[0],a=$("a").value.trim(),b=$("b").value.trim();if(!p||!a||!b){$("m").textContent="Bitte Datei, Name und Adresse angeben.";return}$("k").disabled=true;$("m").textContent="Einen Moment …";try{const o=await stempel(await p.arrayBuffer(),a,b),l=document.createElement("a");l.href=URL.createObjectURL(new Blob([o],{type:"application/pdf"}));l.download="1_innenteil_mit_impressum.pdf";l.click();$("m").textContent="Fertig. Die Datei liegt in deinen Downloads."}catch(e){$("m").textContent="Hat nicht geklappt: "+e.message}$("k").disabled=false};
</script></body></html>''')
