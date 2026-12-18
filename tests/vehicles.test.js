import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import * as E from '../src/index.js';
const size=o=>new Box3().setFromObject(o).getSize(new Vector3()).toArray();
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const truck=E.createPalletTruckAgv();
const longer=E.createPalletTruckAgv({forkLength:1.38,forkSpacing:.54,width:.75,height:2.2});
near(size(longer.parts.forks)[0]-size(truck.parts.forks)[0],.2);
near(size(longer.parts.forks)[2]-size(truck.parts.forks)[2],.08);
near(size(longer)[1],2.2);
size(truck.parts.handle).forEach((v,i)=>near(v,size(longer.parts.handle)[i]));
assert.throws(()=>E.createPalletTruckAgv({forkSpacing:.6}));
truck.dispose();longer.dispose();
const low=E.createHeavyDutyAgv({length:3.7,width:2,height:.52});
assert.equal(low.parts.lights.length,4);
const [main,opposite]=low.parts.controlPanels;
assert(main.position.x>0&&opposite.position.x<0);
assert(main.getObjectByName('Display')&&opposite.getObjectByName('Display'));
assert(!low.parts.lift);
low.dispose();
const records=[
 ['createHeavyDutyAgv',{wheelDiameter:.32,wheelBase:1.8,wheelTrack:1.5,deckThickness:.06}],
];
for(const [name,custom] of records) {
 const create=E[name],base=create(),p=base.userData.parameters;
 const changed=create({length:p.length*1.2,width:p.width*1.12,height:p.height*1.1});
 assert.equal(changed.userData.construction,'blender-hybrid');
 changed.traverse(o=>{if(o.isGroup)assert(o.scale.toArray().every(v=>v===1),'assemblies rebuilt, not stretched');if(o.isMesh)for(const v of o.geometry.attributes.position.array)assert(Number.isFinite(v));});
 if(base.parts.wheels)size(base.parts.wheels[0]).forEach((v,i)=>near(v,size(changed.parts.wheels[0])[i]));
 if(base.parts.sensors?.length)size(base.parts.sensors[0]).forEach((v,i)=>near(v,size(changed.parts.sensors[0])[i]));
 if(base.parts.console)size(base.parts.console).forEach((v,i)=>near(v,size(changed.parts.console)[i]));
 if(base.parts.controlPanels) {
   const screen=o=>o.parts.controlPanels[0].getObjectByName('Display');
   assert(screen(base));size(screen(base)).forEach((v,i)=>near(v,size(screen(changed))[i]));
 }
 const configured=create(custom);
 for(const [key,value] of Object.entries(custom))assert.equal(configured.userData.parameters[key],value);
 if(configured.parts.hitch)near(size(configured.parts.hitch)[0],custom.towBarLength);

 for(const invalid of [{length:NaN},{width:0},{wheelDiameter:100}])assert.throws(()=>create(invalid),name);
 for(const m of [base,changed,configured])m.dispose();
}
console.log('PASS: heavy-duty AGV retain fixed accessories, accept independent dimensions, reject invalid assemblies');
