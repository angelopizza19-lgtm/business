import {V} from './core.js';
// Kamera aus Bildmassstab: ppm = Pixel pro Meter in der Motivebene, gy = Bildzeile der Bodenlinie
export const FR=(ppm,o={})=>{const{x=0,z=0,h=1.2,fov=32,gy=1290,yaw=0,roll=0,f=[x,.9,z],R=3.4}=o;const vh=1920/ppm,d=vh/2/Math.tan(fov*Math.PI/360);return{pos:V(x+Math.sin(yaw)*d,h,z+Math.cos(yaw)*d),look:V(x,h,z),fov,roll,shift:1-gy/960+2*h/vh,f:V(...f),R}};
// Massstab so begrenzen, dass die Figur (hoehe = Sprunghoehe in m) unter der Anzeige bleibt
export const fit=(ppm,hoehe,hh=1.97,gy=1290,top=396)=>{const L=(gy-top)/(hoehe+hh),k=ppm*.012;return ppm-k*Math.log(1+Math.exp((ppm-L)/k))};
