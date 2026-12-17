import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import * as E from '../src/index.js';
const size=o=>new Box3().setFromObject(o).getSize(new Vector3()).toArray();
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const records=[
 ['createHeavyDutyAgv',{wheelDiameter:.32,wheelBase:1.8,wheelTrack:1.5,deckThickness:.06}],
 ['createCarrierAgv',{rollerDiameter:.06,rollerPitch:.14,rollerHeight:.61}],
 ['createLiftAgv',{deckLength:.90,deckWidth:.75,stroke:.65}],
 ['createTuggerAgv',{towBarLength:.5,towPinDiameter:.07,towHeight:.26}],
 ['createUnderRideAmr',{loadPlateDiameter:.45,deckThickness:.04}],
 ['createForkliftAgv',{mastHeight:2.8,forkLength:1.3,forkSpacing:.46,forkHeight:1.2}],
];
for(const [name,custom] of records) {
 const create=E[name],base=create(),p=base.userData.parameters;
 const changed=create({length:p.length*1.2,width:p.width*1.12,height:p.height*1.1});
 assert.equal(changed.userData.construction,'parametric-parts');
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
 if(name==='createUnderRideAmr')near(size(configured.parts.loadPlate)[0],custom.loadPlateDiameter);
 if(name==='createLiftAgv') {
   configured.setLift(custom.stroke);for(let i=0;i<200;i++)configured.update(.1);
   near(configured.liftHeight,custom.stroke);near(configured.parts.lift.position.y,custom.stroke);
   configured.reset();near(configured.liftHeight,0);near(configured.parts.actuator.scale.y,1);
 }
 for(const invalid of [{length:NaN},{width:0},{wheelDiameter:100}])assert.throws(()=>create(invalid),name);
 for(const m of [base,changed,configured])m.dispose();
}
assert.throws(()=>E.createCarrierAgv({rollerPitch:.01}));
assert.throws(()=>E.createLiftAgv({deckWidth:3}));
assert.throws(()=>E.createTuggerAgv({towHeight:3}));
assert.throws(()=>E.createForkliftAgv({forkSpacing:3}));
console.log('PASS: six vehicle types retain fixed accessories, accept independent dimensions, reject invalid assemblies and preserve lift motion');
