import * as equipment from '../src/index.js';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';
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
  {id:'roller-lift',create:createRollerLiftTransfer,meshLimit:30,triangleLimit:90000},
];
for (const {id,create,meshLimit=18,triangleLimit=3600} of [{id:'chain',create:createChainConveyor,meshLimit:22,triangleLimit:90000}, ...transfers, ...referenceEquipment]) {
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

