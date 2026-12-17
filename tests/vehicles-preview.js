import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {openPreview} from './open-preview.js';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1200,height:820}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await openPreview(page);
 for(const id of ['heavy-agv','carrier-agv','lift-agv','forklift-agv','tugger-agv','under-ride-amr']) {
   await page.getByRole('combobox',{name:'选择设备'}).selectOption(id);
   await page.waitForFunction(()=>document.querySelector('.status').textContent.includes('加载完成'));
   await page.waitForTimeout(350);
   await page.screenshot({path:'docs/'+id+'-parametric-preview.png'});
 }
 assert.deepEqual(errors,[]);console.log('PASS: six parameterized vehicles render; previews saved');
}finally{await browser.close();}
