import * as equipment from '../src/index.js';
import assert from 'node:assert/strict';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {createSteelPlatform} from '../src/equipment/SteelPlatform.js';
import {createChainConveyor} from '../src/equipment/ChainConveyor.js';
import {createChainLiftTransfer} from '../src/equipment/ChainLiftTransfer.js';
import {createRollerLiftTransfer} from '../src/equipment/RollerLiftTransfer.js';
import {referenceEquipment} from '../src/referenceEquipment.js';

// Platform joints used to draw two outward faces in the same space. A still
// screenshot can miss this, so check the actual triangles before rendering.
const precision = 1e-5;
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

function intersectionArea(subject, clip) {
  const orientation = Math.sign(cross(...clip));
  let polygon = subject;
  for (let i = 0; i < 3 && polygon.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % 3];
    const output = [];
    for (let j = 0; j < polygon.length; j++) {
      const p = polygon[j];
      const q = polygon[(j + 1) % polygon.length];
      const dp = cross(a, b, p) * orientation;
      const dq = cross(a, b, q) * orientation;
      if (dp >= 0) output.push(p);
      if ((dp >= 0) !== (dq >= 0)) {
        const t = dp / (dp - dq);
        output.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    }
    polygon = output;
  }
  let twiceArea = 0;
  for (let i = 1; i + 1 < polygon.length; i++) twiceArea += cross(polygon[0], polygon[i], polygon[i + 1]);
  return Math.abs(twiceArea) / 2;
}

function findCoplanarOverlap(model) {
  const planes = new Map();
  const a = new Vector3(), b = new Vector3(), instance=new Matrix4(), transform=new Matrix4();
  model.updateMatrixWorld(true);
  model.traverse(mesh => {
    if (!mesh.isMesh || mesh.material.transparent) return;
    const {position} = mesh.geometry.attributes;
    const {index} = mesh.geometry;
    const faceCount = (index?.count ?? position.count) / 3;
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
      transform.copy(mesh.matrixWorld);
      if(mesh.isInstancedMesh){mesh.getMatrixAt(i,instance);transform.multiply(instance);}
      for (let face = 0; face < faceCount; face++) {
        const vertices = [0, 1, 2].map(i => index ? index.getX(3 * face + i) : 3 * face + i);
        const world = vertices.map(i => new Vector3().fromBufferAttribute(position,i).applyMatrix4(transform));
        const direction = a.subVectors(world[1],world[0]).cross(b.subVectors(world[2],world[0])).normalize().toArray();
        const axis = direction.findIndex(n => Math.abs(n) > 1 - precision);
        if (axis < 0) continue;
        const points = world.map(v => v.toArray());
        if (points.some(p => Math.abs(p[axis] - points[0][axis]) > precision)) continue;
        const key = [axis, Math.sign(direction[axis]), Math.round(points[0][axis] / precision)].join(':');
        const triangle = points.map(p => p.filter((_, i) => i !== axis));
        if (!planes.has(key)) planes.set(key, []);
        planes.get(key).push({triangle, material:mesh.material.color.getHexString()});
      }
    }
  });
  const overlaps = [];
  for (const [plane, faces] of planes) {
    for (let a = 0; a < faces.length; a++) {
      for (let b = a + 1; b < faces.length; b++) {
        const area = intersectionArea(faces[a].triangle, faces[b].triangle);
        if (area > 1e-7) overlaps.push({plane, area, materials:[faces[a].material, faces[b].material]});
      }
    }
  }
  return overlaps;
}

for (const options of [{}, {width:4.8, depth:2.4, height:2.6, stairWidth:.9, stairRun:3.8}]) {
  const platform = createSteelPlatform(options);
  const overlaps = findCoplanarOverlap(platform);
  platform.dispose();
  assert.equal(overlaps.length, 0, JSON.stringify(overlaps.slice(0, 30)));
}
console.log('PASS: default and resized steel platforms have no overlapping outward axis-aligned faces');

// These joints previously flickered at oblique viewing angles.
for(const name of ['DoubleDeepRack','Pallet','TopRail','GroundRail','LoadCarriage','DoubleMastStacker','DoubleDeepFork','PoweredRollerConveyor']){
  const model=equipment['create'+name]();
  const overlaps=findCoplanarOverlap(model);
  model.dispose();
  assert.equal(overlaps.length,0,name+' overlapping faces: '+JSON.stringify(overlaps.slice(0,3)));
}
console.log('PASS: storage structure, crane, pallet and roller joints');

const transfers=[
  {id:'chain-lift',create:createChainLiftTransfer,meshLimit:28},
  {id:'roller-lift',create:createRollerLiftTransfer,meshLimit:20,triangleLimit:3500},
];
for (const {id,create,meshLimit=18,triangleLimit=3600} of [{id:'chain',create:createChainConveyor,meshLimit:12,triangleLimit:2000}, ...transfers, ...referenceEquipment]) {
  const model = await create();
  assert.equal(model.isGroup,true,id);
  let meshes=0,triangles=0;
  model.traverse(mesh=>{
    if (!mesh.isMesh) return;
    meshes++;
    triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3*(mesh.isInstancedMesh?mesh.count:1);
  });
  assert(meshes>0&&meshes<=meshLimit&&triangles<=triangleLimit,`${id}: ${meshes} meshes, ${triangles} triangles`);
  const check = pose => {
    const overlaps = findCoplanarOverlap(model);
    assert.equal(overlaps.length,0,`${id} (${pose}): ${JSON.stringify(overlaps.slice(0,5))}`);
  };
  check('rest');
  if (model.setLift) {
    const {stroke} = model.userData.parameters;
    for (const target of [stroke/2,stroke,0]) {
      model.setLift(target);
      for(let i=0;i<180&&model.liftHeight!==target;i++) model.update(.1);
      assert.equal(model.liftHeight,target,id);
      check(`lift ${target}`);
    }
  }
  model.dispose();
}
console.log('PASS: reference equipment, conveyor and both transfer stations meet geometry budgets and pass the checked poses');

const overviewOptions={detail:'overview'};
const defaultBudgets=[
  [equipment.createDoubleDeepRack,4700],
  [equipment.createDoubleMastStacker,1500],
  [createChainConveyor,2000],
  [equipment.createPoweredRollerConveyor,1200],
  [createSteelPlatform,1800],
];
for(const [create,limit] of defaultBudgets){
  const model=create();
  let triangles=0;
  model.traverse(mesh=>{
    if(mesh.isMesh)triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3*(mesh.isInstancedMesh?mesh.count:1);
  });
  assert(triangles>0&&triangles<=limit,`${model.name} default model has ${triangles} triangles`);
  const overlaps=findCoplanarOverlap(model);
  assert.equal(overlaps.length,0,model.name+' default: '+JSON.stringify(overlaps.slice(0,5)));
  model.dispose();
}

const rackOptions={bays:4,levels:5};
const fullRack=equipment.createDoubleDeepRack({...rackOptions,detail:'full'});
const overviewRack=equipment.createDoubleDeepRack({...rackOptions,...overviewOptions});
assert.deepEqual(overviewRack.slots,fullRack.slots);
fullRack.dispose();
overviewRack.dispose();

const overviewCrane=equipment.createDoubleMastStacker(overviewOptions);
overviewCrane.setTarget({x:9,y:4});
for(let i=0;i<100;i++)overviewCrane.update(.1);
assert.equal(overviewCrane.parts.travel.position.x,9);
assert.equal(overviewCrane.parts.lift.position.y,4);
overviewCrane.setTarget({fork:1.2});
for(let i=0;i<30;i++)overviewCrane.update(.1);
assert.equal(overviewCrane.parts.fork.extension,1.2);
overviewCrane.dispose();

const overviewChain=createChainConveyor(overviewOptions);
overviewChain.update(.1);
const phase=overviewChain.parts.flights[0].position.x;
assert(phase>0&&overviewChain.parts.flights[1].position.x===phase);
assert(overviewChain.parts.shafts.every(shaft=>shaft.rotation.z<0));
overviewChain.running=false;
overviewChain.update(.1);
assert.equal(overviewChain.parts.flights[0].position.x,phase);
overviewChain.dispose();

const overviewRoller=equipment.createPoweredRollerConveyor(overviewOptions);
overviewRoller.update(.1);
assert(overviewRoller.parts.rollers.every(roller=>roller.rotation.z<0));
assert(!overviewRoller.getObjectByName('RollerMarks'));
overviewRoller.dispose();
console.log('PASS: five overview budgets, joints, rack slots and equipment movement');

for(const create of [createChainConveyor,equipment.createPoweredRollerConveyor]){
  for(const options of [{},{detail:'full'},{length:1.6,width:.7,height:.36,chainSpacing:.64}]){
    const model=create(options);
    const {length,width,height}=model.userData.parameters;
    model.updateMatrixWorld(true);
    const drive=new Box3().setFromObject(model.parts.drive);
    assert(!drive.isEmpty()&&drive.min.y>0&&drive.max.y<height,model.name+' drive must fit below the conveying surface');
    assert(drive.min.x>-length/2&&drive.max.x<length/2,model.name+' drive must clear both ends');
    assert(drive.min.z>-width/2&&drive.max.z<width/2,model.name+' drive must clear both sides');
    for(const shaft of model.parts.shafts??[]){
      const bounds=new Box3().setFromObject(shaft);
      assert(bounds.min.z>-width/2&&bounds.max.z<width/2,'shaft ends must clear both sides');
    }
    if(model.parts.shafts){
      const shaft=model.parts.shafts[1];
      const motor=model.parts.drive.getObjectByName('Motor');
      const motorBounds=new Box3().setFromObject(motor);
      const mount=model.parts.drive.position;
      const ray=new Raycaster(mount.clone().add(new Vector3(0,-.01,0)),new Vector3(0,1,0));
      const [beam]=ray.intersectObject(model.parts.frame,true);
      assert(beam&&Math.abs(beam.point.y-drive.max.y)<1e-6,'drive mount must touch the underside of the beam');
      assert(motorBounds.max.y<mount.y&&mount.y<shaft.position.y,'motor and mount must sit below the drive shaft');
    }
    model.dispose();
  }
}
for(const options of [{},{length:1.4,width:1.05,height:.63,stroke:.14,chainSpacing:.77}]){
  const transfer=createRollerLiftTransfer(options);
  const {length,width,stroke}=transfer.userData.parameters;
  const {drive}=transfer.parts.chain.parts;
  const bounds=new Box3().setFromObject(drive);
  assert(bounds.min.x>-length/2&&bounds.max.x<length/2);
  assert(bounds.min.z>-width/2&&bounds.max.z<width/2);
  for(const target of [0,stroke/2,stroke]){
    transfer.setLift(target);
    for(let i=0;i<180&&transfer.liftHeight!==target;i++)transfer.update(.1);
    assert.equal(transfer.liftHeight,target);
    const liftBounds=new Box3().setFromObject(transfer.parts.lift);
    for(const part of drive.children){
      assert(!new Box3().setFromObject(part,true).intersectsBox(liftBounds),'each drive component must clear the moving roller bed');
    }
  }
  transfer.dispose();
}
console.log('PASS: conveyor gearmotors clear the joining edges and roller lift travel');

for(const model of [equipment.createPoweredRollerConveyor(),createChainLiftTransfer()]){
  const roller=model.parts.roller??model;
  const {length,width,height}=roller.userData.parameters;
  const plateTop=Math.min(.04,height*.1)*.46;
  model.updateMatrixWorld(true);
  for(const x of [-length/2+.18,length/2-.18])for(const z of [-width/2+.1,width/2-.1]){
    const ray=new Raycaster(new Vector3(x,plateTop-.0001,z),new Vector3(0,1,0));
    const [leg]=ray.intersectObject(roller,true);
    assert(leg&&Math.abs(leg.point.y-plateTop)<1e-6,model.name+' leg must touch its foot plate');
  }
  model.dispose();
}

for(const options of [{},{length:1.55,width:.45,height:.42}]){
  const belt=equipment.createBeltConveyor(options);
  const {length,width,height}=belt.userData.parameters;
  const {drive}=belt.parts;
  belt.updateMatrixWorld(true);
  const bounds=new Box3().setFromObject(drive,true);
  assert(bounds.min.y>0&&bounds.max.y<height);
  assert(bounds.min.x>-length/2&&bounds.max.x<length/2);
  assert(bounds.min.z>-width/2&&bounds.max.z<width/2);
  assert(bounds.max.z-bounds.min.z<.20,'belt gearmotor assembly must be compact');
  const ray=new Raycaster(new Vector3(drive.position.x,bounds.max.y-.001,width*.49),new Vector3(0,1,0));
  const [rail]=ray.intersectObjects(belt.children.filter(part=>part!==drive),true);
  assert(rail&&Math.abs(rail.point.y-bounds.max.y)<1e-6,'belt gearmotor mount must meet the rail underside');
  const overlaps=findCoplanarOverlap(belt);
  assert.equal(overlaps.length,0,JSON.stringify(overlaps.slice(0,5)));
  belt.dispose();
}
console.log('PASS: roller foot plates and belt motor mount make contact');

