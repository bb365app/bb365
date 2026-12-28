// node joints2.mjs <folder of jpg> <out.json> : reads every picture on its own in several framings, so one bad look can be outvoted
import {createRequire} from "module";import http from "http";import fs from "fs";import path from "path";
const {chromium}=createRequire(import.meta.url)("playwright");const [dir,out]=process.argv.slice(2);const V=new URL("../../preview/vendor/mediapipe",import.meta.url).pathname;
const N=fs.readdirSync(dir).filter(f=>f.endsWith(".jpg")).length;
const srv=http.createServer((q,r)=>{const u=q.url;if(u==="/"){r.writeHead(200,{"content-type":"text/html"});return r.end("<canvas></canvas>")}const f=u.startsWith("/f/")?path.join(dir,u.slice(3)):path.join(V,u);fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{"content-type":f.endsWith("js")?"text/javascript":f.endsWith(".wasm")?"application/wasm":"application/octet-stream"});r.end(b||"")})}).listen(0);
const b=await chromium.launch();
const C=[[0,0,1,1],[.05,.03,.85,.95],[.1,.0,.75,1],[.1,.05,.8,.75],[.15,.08,.7,.62],[0,0,1,.8],[.12,.02,.78,.68]];
const run=async(from,to)=>{const p=await b.newPage();p.setDefaultTimeout(110000);await p.goto(`http://127.0.0.1:${srv.address().port}/`);
return p.evaluate(async([a,z,C])=>{const m=await import("/vision_bundle.mjs"),s=await m.FilesetResolver.forVisionTasks("/wasm");const lm=await m.PoseLandmarker.createFromOptions(s,{baseOptions:{modelAssetPath:"/pose_landmarker_full.task",delegate:"CPU"},runningMode:"IMAGE",numPoses:1});const c=document.querySelector("canvas"),g=c.getContext("2d"),o=[];
for(let i=a;i<=z;i++){const im=new Image();im.src="/f/"+String(i).padStart(4,"0")+".jpg";await im.decode();const L=[];for(const [x,y,w,h] of C){c.width=im.width*w;c.height=im.height*h;g.drawImage(im,-x*im.width,-y*im.height);const q=lm.detect(c).landmarks[0];L.push(q?q.map(k=>[x+k.x*w,y+k.y*h]):null)}o.push(L)}return o},[from,to,C])};
const h=Math.ceil(N/3);const R=(await Promise.all([run(1,h),run(h+1,2*h),run(2*h+1,N)])).flat();fs.writeFileSync(out,JSON.stringify(R));console.log(R.length);await b.close();srv.close();
