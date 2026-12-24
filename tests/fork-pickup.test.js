import assert from 'node:assert/strict';
import {createUnderRideForkAgv} from '../src/index.js';
import {needsMotion} from '../src/viewPerformance.js';

const model=createUnderRideForkAgv();
function finishDemo(onFrame){
  for(let i=0;i<500&&model.demoRunning;i++){
    model.update(.04);
    onFrame(model.getObjectByName('DemoPallet'));
  }
  assert(!model.demoRunning,'The selected pickup demo settles');
  assert(!needsMotion(model,false),'The viewer idles once the demo ends');
}
model.demo();
let reached=false;
const startingX=model.getObjectByName('DemoPallet').position.x;
finishDemo(pallet=>{
  assert.equal(model.travelPosition,0,'The robot stays parked during pull-in');
  if(model.extension===model.maxExtension)reached=true;
  if(!reached)assert.equal(pallet.position.x,startingX,'The pallet waits for fork engagement');
});
assert(reached);
assert.equal(model.extension,0);
assert.equal(model.getObjectByName('DemoPallet').position.x,0);

model.setPickupMode('drive-in');
assert.equal(model.getObjectByName('DemoPallet'),undefined);
model.demo();
let underneath=false,raised=false;
const startHeight=model.getObjectByName('DemoPallet').position.y;
finishDemo(pallet=>{
  assert.equal(model.extension,0,'Drive-in pickup keeps the forks retracted');
  if(model.travelPosition===0)underneath=true;
  if(pallet.position.y>startHeight){
    assert(underneath,'The robot drives under before lifting');
    raised=true;
  }
  if(raised&&model.travelPosition<0)assert.equal(pallet.position.x,model.travelPosition);
});
assert(underneath&&raised);
assert(model.travelPosition<0);
assert.equal(model.getObjectByName('DemoPallet').position.x,model.travelPosition);
model.reset();
assert.equal(model.parts.pads.position.y,0);
assert.equal(model.getObjectByName('ForkPickupDemo'),undefined);
model.dispose();
console.log('PASS: independent pull-in and drive-in pickup sequences and cleanup');
