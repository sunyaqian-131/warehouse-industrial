import {chromium} from 'playwright';
import fs from 'node:fs';
const baseline=process.argv.includes('--baseline');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:960,height:640}});
 await page.route('**/bench.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"></body></html>'}));await page.goto('http://127.0.0.1:5173/bench.html');
 const result=await page.evaluate(async()=>{const T=await import('/node_modules/three/build/three.module.js'),E=await import('/src/index.js');
  const started=performance.now(),model=E.createWarehouseScene(),createMs=performance.now()-started;const scene=new T.Scene();scene.background=new T.Color('#111e2b');scene.add(model,new T.HemisphereLight(0xd6eeff,0x42546b,2.5));const light=new T.DirectionalLight(0xffffff,3);light.position.set(15,30,20);scene.add(light);
  const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(960,640);document.body.appendChild(renderer.domElement);const camera=new T.PerspectiveCamera(42,1.5,.2,200);camera.position.set(48,34,-40);camera.lookAt(12,9,0);
  let meshes=0;model.traverse(o=>{if(o.isMesh)meshes++;});const times=[];for(let i=0;i<24;i++){await new Promise(requestAnimationFrame);const t=performance.now();model.update(1/60);renderer.render(scene,camera);renderer.getContext().finish();if(i>=6)times.push(performance.now()-t);}
  times.sort((a,b)=>a-b);const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');const data={environment:'Headless Chrome / SwiftShader software rasterizer; not target-machine FPS',viewport:[960,640],createMs,meshes,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,frameMsMedian:times[Math.floor(times.length/2)],frameMsP95:times[Math.floor(times.length*.95)],gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
  E.disposeModel(model);renderer.dispose();return data;
 });fs.mkdirSync('docs',{recursive:true});fs.writeFileSync(`docs/performance-${baseline?'before':'after'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
