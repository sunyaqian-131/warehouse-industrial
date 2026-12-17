import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openPreview} from './open-preview.js';
fs.mkdirSync('docs',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});const errors=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>requests.push(r.url()));
try{
 await openPreview(page);await page.locator('canvas').waitFor();await page.waitForTimeout(1000);assert.equal(await page.locator('.error').count(),0);await page.screenshot({path:'docs/scene-preview.png'});
 const equipment=page.getByRole('combobox',{name:'选择设备'});
 const options=await equipment.locator('option').evaluateAll(os=>os.map(o=>o.value));for(const id of options){await equipment.selectOption(id);await page.waitForTimeout(350);assert.equal(await page.locator('.error').count(),0,id);const stats=await page.locator('.stats').textContent();assert(parseInt(stats)>0,id+' has no triangles');if(['crane','fork','platform'].includes(id))await page.screenshot({path:`docs/${id}-preview.png`});}
 await equipment.selectOption('fork');await page.waitForTimeout(200);await page.getByRole('slider',{name:'货叉',exact:true}).fill('2.1');await page.waitForTimeout(200);assert(Math.abs(Number(await page.getByRole('slider',{name:'货叉',exact:true}).inputValue())-2.1)<.01);await page.getByRole('button',{name:'适配视角',exact:true}).click();await page.waitForTimeout(400);await page.screenshot({path:'docs/fork-extended-preview.png'});
 await equipment.selectOption('scene');await page.getByRole('combobox',{name:'场景视角'}).waitFor();await page.getByRole('button',{name:'顺序演示',exact:true}).click();await page.waitForTimeout(1300);assert(Number(await page.getByRole('slider',{name:'行走',exact:true}).inputValue())>6.9);await page.getByRole('button',{name:'暂停',exact:true}).click();await page.waitForTimeout(250);const x=await page.getByRole('slider',{name:'行走',exact:true}).inputValue();await page.waitForTimeout(400);assert.equal(await page.getByRole('slider',{name:'行走',exact:true}).inputValue(),x);await page.getByRole('button',{name:'复位',exact:true}).click();await page.waitForTimeout(250);assert.equal(Number(await page.getByRole('slider',{name:'行走',exact:true}).inputValue()),6.9);
 assert.equal(requests.filter(r=>/\.(glb|gltf|obj|fbx)(\?|$)/i.test(r)).length,0);assert.deepEqual(errors,[]);
 fs.writeFileSync('docs/browser-report.json',JSON.stringify({passed:true,equipmentViews:options.length,errors,modelFileRequests:0,checks:['All code-created equipment displayed','Fork extension control','Crane travel','Pause','Reset','No external model loading']},null,2));console.log('PASS: 12 browser views, interaction, no model file requests');
}finally{await browser.close();}
