import {V} from './core.js';
// Breitbild 1920x1080. ppm = Pixel pro Meter, gy = Bildzeile der Bodenlinie
export const FR=(ppm,o={})=>{const{x=0,z=0,h=1.1,fov=32,gy=950,yaw=0,roll=0,f=[x,.9,z],R=5}=o;const vh=1080/ppm,d=vh/2/Math.tan(fov*Math.PI/360);return{pos:V(x+Math.sin(yaw)*d,h,z+Math.cos(yaw)*d),look:V(x,h,z),fov,roll,shift:1-gy/540+2*h/vh,f:V(...f),R,post:o.post}};
export const CU=(ppm,x,y,o={})=>FR(ppm,{x,h:y,gy:540+ppm*y,R:2.6,...o});
