import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {openPreview} from './open-preview.js';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await openPreview(page);
  await page.getByRole('combobox',{name:'选择设备'}).selectOption('under-ride-agv');
  await page.waitForFunction(()=>document.querySelector('#app')._vnode.component.exposed.getModel()?.name==='UnderRideAgv');
  await page.waitForTimeout(700);
  await page.screenshot({path:'docs/under-ride-agv-hybrid-preview.png'});
  const canvas=await page.locator('canvas').boundingBox();
  await page.screenshot({path:'docs/under-ride-agv-reference-model.png',clip:{x:canvas.x+canvas.width*.02,y:canvas.y+canvas.height*.05,width:canvas.width*.96,height:canvas.height*.85}});
  for (const [name,dir] of Object.entries({front:[1,.08,0],side:[0,.08,1],top:[0,1,.001],bottom:[0,-1,.001],underside:[.6,-1,.6]})) {
    await page.evaluate(dir=>{
      const v=document.querySelector('#app')._vnode.component.exposed,m=v.getModel();
      const V=m.position.constructor, Q=m.quaternion.constructor;
      const view=new V(...m.userData.previewDirection).normalize();
      const angles=d=>new Q().setFromAxisAngle(new V(0,1,0),Math.atan2(d.x,d.z))
        .multiply(new Q().setFromAxisAngle(new V(1,0,0),-Math.asin(d.y)));
      m.quaternion.copy(angles(view).multiply(angles(new V(...dir).normalize()).invert()));
      const center=new V(0,m.userData.parameters.height/2,0);
      // Keep the entire footprint in frame even when looking straight up.
      const vertical=Math.abs(dir[1])>.99;
      m.scale.setScalar(vertical || dir[1]<0 ? .87 : 1);
      const up=new V(0,1,0).applyQuaternion(angles(view));
      m.position.copy(center).addScaledVector(up,-.07).sub(center.clone().multiplyScalar(m.scale.x).applyQuaternion(m.quaternion));
      v.invalidate();
    },dir);
    await page.waitForTimeout(300);
    await page.locator('canvas').screenshot({path:'docs/under-ride-agv-hybrid-'+name+'.png'});
  }
  await page.goto(new URL('../工业设备精细版.html',import.meta.url).href);
  await page.getByRole('combobox',{name:'选择设备'}).selectOption('under-ride-agv');
  await page.waitForFunction(()=>document.querySelector('#app')._vnode.component.exposed.getModel()?.userData.construction==='blender-hybrid');
  assert.deepEqual(errors,[]);
  console.log('PASS: production and offline hybrid AGV; screenshots saved');
} finally {await browser.close();}
