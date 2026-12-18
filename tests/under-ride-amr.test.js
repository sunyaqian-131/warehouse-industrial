import assert from 'node:assert/strict';
import {Box3, Vector3} from 'three';
import {createUnderRideAmr} from '../src/equipment/UnderRideAmr.js';
import {needsMotion} from '../src/viewPerformance.js';

const model = createUnderRideAmr();
const size = () => { model.updateMatrixWorld(true); return new Box3().setFromObject(model.parts.plate).getSize(new Vector3()); };
const near = (a, b) => assert(Math.abs(a-b)<1e-5, a+' != '+b);
const baseMatrix = model.parts.base.matrix.clone();
const initial = size();
model.setRotation(Math.PI/2);
assert(needsMotion(model, false), 'Rotation alone must wake the viewer');
for (let i=0; i<150; i++) model.update(.05);
near(model.rotationAngle, Math.PI/2);
near(size().x, initial.z);
near(size().z, initial.x);
assert(!needsMotion(model, false), 'Settled rotation must stop rendering');
model.setLift(100);
for (let i=0; i<150; i++) model.update(.05);
near(model.liftHeight, model.userData.parameters.stroke);
near(model.parts.lift.position.y, model.userData.parameters.plateHeight+model.liftHeight);
model.parts.base.updateMatrix();
assert(model.parts.base.matrix.equals(baseMatrix), 'Deck motion must leave the base fixed');
model.demo();
let turned = false;
for (let i=0; i<500 && model.demoRunning; i++) {
  model.update(.05);
  if(model.rotationAngle===Math.PI) turned = true;
}
assert(turned && !model.demoRunning, 'Demo must reach 180 degrees and finish');
assert.equal(model.liftHeight, 0);
assert.equal(model.rotationAngle, 0);
for (const options of [{width:0}, {stroke:NaN}, {plateHeight:.21}, {plateThickness:.001}]) {
  assert.throws(()=>createUnderRideAmr(options));
}
assert.throws(()=>model.setRotation(Infinity));
assert.throws(()=>model.setLift(NaN));
model.dispose();
console.log('PASS: AMR plate lift, independent rotation, idle rendering, full demo and input validation');


