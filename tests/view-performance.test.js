import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openPreview} from './open-preview.js';
import {referenceEquipment} from '../src/referenceEquipment.js';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:2});const errors=[];page.on('pageerror',e=>errors.push(e.message));await openPreview(page);
 await page.waitForFunction(()=>document.querySelector('#app')._vnode?.component?.exposed?.getModel()?.parts?.crane);
 const metrics=()=>page.evaluate(()=>document.querySelector('#app')._vnode.component.exposed.getPerformance());
 const equipment=page.getByRole('combobox',{name:'选择设备'});
 const areas=page.getByRole('combobox',{name:'场景视角'});
 assert.equal(await equipment.locator('optgroup').count(),6);
 assert.equal(await equipment.locator('optgroup option').count(),25);
 assert.equal(await equipment.locator('optgroup[label="输送与移载"] option[value="chain"]').textContent(),'双链条输送线');
 assert.equal(await equipment.locator('option[value="roller-lift"]').textContent(),'辊筒式顶升移载机');
 assert.equal(await equipment.locator('option[value="transfer"]').textContent(),'链条式顶升移载机（双链）');
 assert.equal(await equipment.locator('option[value="chain-conveyor"]').count(),0);
 await page.waitForTimeout(1000);const active=await metrics();assert(active.drawCalls<150);assert(active.pixelRatio<=1.5);assert(active.far/active.near<20000);
 assert.equal(await areas.locator('option').count(),5);
 for(const id of ['handling','vehicles','totes','storage','']){
  const before=await metrics();
  await areas.selectOption(id);
  await page.waitForFunction(n=>document.querySelector('#app')._vnode.component.exposed.getPerformance().renderedFrames>n,before.renderedFrames);
  const view=await metrics();
  assert(view.drawCalls>0&&view.drawCalls<150,id);
  if(id==='vehicles')assert(view.far<active.far,'Camera should approach the vehicle area');
 }
 assert.equal(await page.evaluate(()=>Object.keys(document.querySelector('#app')._vnode.component.exposed.getModel().parts.equipment).length),referenceEquipment.length);
 await page.getByRole('checkbox').uncheck();await page.waitForTimeout(1700);const stopped=await metrics();await page.waitForTimeout(550);assert.equal((await metrics()).renderedFrames,stopped.renderedFrames,'Static scene must not draw');
 await page.mouse.move(650,450);await page.mouse.wheel(0,-500);await page.waitForTimeout(700);const zoom=await metrics();assert(zoom.renderedFrames>stopped.renderedFrames);assert(zoom.far/zoom.near<20000);await page.screenshot({path:'docs/zoom-preview.png'});
 const memories=[];for(let i=0;i<3;i++){
  await equipment.selectOption('pallet');
  await areas.waitFor({state:'hidden'});
  await equipment.selectOption('scene');
  await areas.waitFor();
  await page.waitForFunction(()=>document.querySelector('#app')._vnode.component.exposed.getPerformance().drawCalls>40);
  memories.push((await metrics()).geometries);
 }assert(Math.max(...memories)-Math.min(...memories)<=2,'GPU geometry count must not grow on switches');
 await page.getByRole('checkbox').check();await page.waitForTimeout(500);await page.evaluate(()=>{document.body.style.minHeight='4000px';window.scrollTo(0,2200);});await page.waitForTimeout(500);const offscreen=await metrics();await page.waitForTimeout(550);assert.equal((await metrics()).renderedFrames,offscreen.renderedFrames,'Offscreen must stop');
 await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(550);assert((await metrics()).renderedFrames>offscreen.renderedFrames);
 for(const [id,name] of [['roller-lift','RollerLiftTransfer'],['transfer','ChainLiftTransfer']]){
  await equipment.selectOption(id);
  await page.waitForFunction(name=>document.querySelector('#app')._vnode.component.exposed.getModel()?.name===name,name);
  const liftButton=page.getByRole('button',{name:'顶升 / 回落'});
  await liftButton.click();
  await page.waitForFunction(()=>{
    const model=document.querySelector('#app')._vnode.component.exposed.getModel();
    return model.liftHeight===model.userData.parameters.stroke;
  });
  await liftButton.click();
  await page.waitForFunction(()=>document.querySelector('#app')._vnode.component.exposed.getModel().liftHeight===0);
 }
 await equipment.selectOption('platform');
 await page.waitForFunction(()=>document.querySelector('#app')._vnode.component.exposed.getModel()?.name==='SteelPlatform');
 const viewport=page.locator('canvas');
 await viewport.scrollIntoViewIfNeeded();
 const box=await viewport.boundingBox();
 const centerX=box.x+box.width*.5,centerY=box.y+box.height*.48;
 const initialPlatform=await metrics();
 await page.mouse.move(centerX,centerY);await page.mouse.down();
 await page.mouse.move(centerX+box.width*.13,centerY+box.height*.105,{steps:15});await page.mouse.up();
 for(let i=0;i<4;i++){await page.mouse.wheel(0,-125);await page.waitForTimeout(120);}
 await page.waitForTimeout(450);
 const platformClose=await metrics();
 assert(platformClose.renderedFrames>initialPlatform.renderedFrames+4);
 assert.equal(platformClose.drawCalls,3);
 assert(platformClose.far/platformClose.near<20000);
 await viewport.screenshot({path:'docs/platform-close-up.png',scale:'css'});
 assert.deepEqual(errors,[]);
 fs.writeFileSync('docs/view-performance-report.json',JSON.stringify({passed:true,active,zoom,platformClose,gpuGeometriesAcrossSwitches:memories,checks:['Draw calls <150','DPR pixel budget','Tight clipping range during zoom','No idle rendering','Interaction wakes rendering','Stable geometry memory across switches','Offscreen suspension and resume','Steep orbit and repeated wheel zoom on platform'],errors},null,2));console.log('PASS: render budget, idle/offscreen suspension, clipping, reuse memory and platform close-up');
}finally{await browser.close();}
