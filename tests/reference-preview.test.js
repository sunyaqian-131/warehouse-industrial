import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {referenceEquipment} from '../src/referenceEquipment.js';
import {openPreview} from './open-preview.js';

const browser = await chromium.launch({
  channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({viewport:{width:1060,height:710}});
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  await openPreview(page);
  const metrics = () => page.evaluate(() => document.querySelector('#app')._vnode.component.exposed.getPerformance());
  const canvas = page.locator('canvas');
  const bounds = await canvas.boundingBox();
  assert(bounds);
  const x = bounds.x+bounds.width*.49, y = bounds.y+bounds.height*.5;
  const select = page.getByRole('combobox',{name:'选择设备'});
  let worstDrawCalls=0;
  for (const {id,drawLimit=16} of referenceEquipment) {
    const previous = await metrics();
    await select.selectOption(id);
    await page.waitForFunction(({count,drawLimit})=>{
      const viewer=document.querySelector('#app')._vnode.component.exposed;
      const model=viewer.getModel();
      const stats=viewer.getPerformance();
      return !!model && !model.parts.crane && stats.renderedFrames>count && stats.drawCalls<=drawLimit
        && document.querySelector('.status').textContent.includes('加载完成');
    },{count:previous.renderedFrames,drawLimit});
    const fit = await metrics();
    worstDrawCalls=Math.max(worstDrawCalls,fit.drawCalls);
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+38,y+26,{steps:5});
    await page.mouse.up();
    await page.mouse.wheel(0,-780);
    await page.waitForFunction(({renderedFrames,far})=>{
      const m=document.querySelector('#app')._vnode.component.exposed.getPerformance();
      return m.renderedFrames>renderedFrames+2 && m.far<far;
    },fit);
    const zoom = await metrics();
    assert(zoom.drawCalls>0&&zoom.drawCalls<=drawLimit,id);
    assert(zoom.far<fit.far&&zoom.far/zoom.near<3000,id);
    assert(zoom.geometries<=drawLimit,id);
  }
  // OrbitControls keeps rendering while damping settles, including on slower GPUs.
  let stopped = false;
  for(let i=0;i<12&&!stopped;i++){
    const prior=await metrics();
    await page.waitForTimeout(350);
    stopped=(await metrics()).renderedFrames===prior.renderedFrames;
  }
  assert(stopped,'Viewer kept drawing after orbit damping settled');
  await select.selectOption('goods-lift');
  await page.getByRole('button',{name:'顶升 / 回落'}).click();
  await page.waitForFunction(()=>{
    const model=document.querySelector('#app')._vnode.component.exposed.getModel();
    return model.liftHeight===model.userData.parameters.stroke;
  });
  await page.getByRole('button',{name:'顶升 / 回落'}).click();
  await page.waitForFunction(()=>document.querySelector('#app')._vnode.component.exposed.getModel().liftHeight===0);
  assert.deepEqual(errors,[]);
  console.log(`PASS: all ${referenceEquipment.length} reference models load, orbit and zoom in Chrome (max ${worstDrawCalls} draws); no idle rendering; lift control works`);
} finally {
  await browser.close();
}
