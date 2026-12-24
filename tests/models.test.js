import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Box3,Vector3,Group} from 'three';
import * as E from '../src/index.js';
import {createWarehouseSceneAsync} from '../src/WarehouseScene.js';
import {referenceEquipment} from '../src/referenceEquipment.js';
const report=[];
for(const [name,create] of Object.entries(E).filter(([n])=>/^create/.test(n))){const o=create();assert(o instanceof Group);o.updateMatrixWorld(true);const size=new Box3().setFromObject(o).getSize(new Vector3());assert(size.toArray().every(n=>Number.isFinite(n)&&n>0));let meshes=0;let triangles=0;o.traverse(m=>{if(m.isMesh){meshes++;const g=m.geometry;for(const v of g.attributes.position.array)assert(Number.isFinite(v));triangles+=(g.index?g.index.count:g.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);}});report.push({name,meshes,triangles,sizeMetres:size.toArray()});E.disposeModel(o);}
const shuttle=E.createFourWayShuttle();
const {longitudinal,transverse,lights}=shuttle.parts;
assert.equal(longitudinal.children[0].count,8);
const lens=lights.children[0].material;
const white=lens.color.getHex();
assert(lens.color.r>.9&&lens.color.b>.9);
shuttle.setStatus('running');
assert(lens.color.g>lens.color.r);
shuttle.position.set(4,0,-2);
shuttle.drive(.3);
shuttle.setDirection('z');
assert(longitudinal.position.y>0&&transverse.position.y===0);
assert.equal(longitudinal.position.y,shuttle.parts.shell.position.y,'Side axles stay centered in the wheel wells during switching');
shuttle.drive(-.2);
assert.deepEqual(shuttle.position.toArray(),[4.3,0,-2.2]);
shuttle.reset();
assert.equal(lens.color.getHex(),white);
shuttle.demo();
let switched=false;
for(let i=0;i<200&&shuttle.demoRunning;i++){
 shuttle.update(.05);
 if(shuttle.direction==='z'&&shuttle.position.z>-2)switched=true;
}
assert(switched&&!shuttle.demoRunning&&shuttle.liftHeight===0);
assert(shuttle.position.distanceTo(new Vector3(4,0,-2))<1e-8);
shuttle.dispose();
const robot=E.createToteRobot({shelfCount:5,height:3.4});
assert.equal(robot.parts.shelfHeights.length,5);
robot.goToShelf(3);
assert.throws(()=>robot.setExtension(.2),/升降到位/);
for(let i=0;i<80;i++)robot.update(.05);
assert(Math.abs(robot.parts.gripper.position.y+.0755-robot.parts.shelfHeights[2])<1e-6);
robot.setExtension(1);
assert.equal(robot.extension,robot.maxExtension);
assert.throws(()=>robot.goToShelf(1),/收回/);
robot.demo();
let reached=false;
for(let i=0;i<400&&robot.demoRunning;i++){
 robot.update(.05);
 if(robot.extension===robot.maxExtension)reached=true;
}
assert(reached&&!robot.demoRunning&&robot.extension===0&&robot.liftHeight===0);
robot.dispose();
const pal=E.createPallet({width:1.1,depth:1.1,height:.16});assert.deepEqual(new Box3().setFromObject(pal).getSize(new Vector3()).toArray().map(n=>Math.round(n*1000)),[1100,160,1100]);
const fork=E.createDoubleDeepFork();fork.setExtension(3.15);fork.updateMatrixWorld(true);assert(Math.abs(fork.parts.tip.getWorldPosition(new Vector3()).z-3.15)<1e-9);fork.setExtension(-999);assert(Math.abs(fork.extension+3.15)<1e-9);assert.throws(()=>fork.setExtension(NaN));
const crane=E.createDoubleMastStacker();crane.setTarget({x:999,y:999});for(let i=0;i<3000;i++)crane.update(1/60);assert.equal(crane.state.x,22);assert.equal(crane.state.y,16.1);crane.setTarget({fork:3.15});for(let i=0;i<500;i++)crane.update(1/60);assert.equal(crane.state.fork,3.15);assert.throws(()=>crane.setTarget({x:3}),/先收回/);crane.setTarget({fork:0});for(let i=0;i<500;i++)crane.update(1/60);crane.setTarget({x:4,y:5});crane.state.paused=true;const prev=crane.state.x;crane.update(.1);assert.equal(crane.state.x,prev);
const scene=E.createWarehouseScene();assert.equal(scene.slots.length,336);assert.equal(new Set(scene.slots.map(s=>s.id)).size,336);scene.demo();for(let i=0;i<12000&&scene.demoRunning;i++)scene.update(1/60);assert.equal(scene.demoRunning,false);assert.equal(scene.parts.crane.state.fork,0);scene.paused=true;const before=scene.parts.roller.parts.rollers[0].rotation.z;scene.update(.1);assert.equal(scene.parts.roller.parts.rollers[0].rotation.z,before);
const devices=Object.values(scene.parts.equipment);
assert.deepEqual(Object.keys(scene.parts.equipment).sort(),referenceEquipment.map(({id})=>id).sort());
assert.equal(new Set(scene.zones.map(zone=>zone.id)).size,4);
assert(devices.every(device=>device.parent.parent===scene&&scene.zones.some(zone=>zone.bounds.containsBox(device.userData.sceneBounds))));
for(const [i,device] of devices.entries()) for(const other of devices.slice(i+1)){
 assert(!device.userData.sceneBounds.intersectsBox(other.userData.sceneBounds),`${device.name} intersects ${other.name}`);
}
assert.equal(scene.parts.lifts.length,12);
assert(scene.parts.lifts.every(lift=>lift.liftHeight>0));
scene.reset();
assert(scene.parts.lifts.every(lift=>lift.liftHeight===0));
const roller=E.createPoweredRollerConveyor();const r0=roller.parts.rollers[0];roller.update(.1);assert(r0.rotation.z<0);
const chain=E.createChainConveyor();
assert.equal(E.createDualChainConveyor,E.createChainConveyor);
assert.equal(chain.parts.chains.length,2);
const sceneChains=scene.children.filter(child=>child.name==='ChainConveyor');
assert.deepEqual(sceneChains,[scene.parts.chain]);
assert.equal(scene.parts.chain.userData.parameters.height,scene.parts.roller.userData.parameters.height);
for(const [station,feed] of [[scene.parts.rollerLift,scene.parts.chain],[scene.parts.transfer,scene.parts.roller]]){
 const p=station.userData.parameters,q=feed.userData.parameters;
 assert.equal(station.position.z,feed.position.z);
 assert.equal(p.height,q.height);
 assert.equal(p.width,q.width);
 const joint=Math.abs(station.position.x-feed.position.x)-(p.length+q.length)/2;
 assert(Math.abs(joint-.032)<1e-8);
 assert.equal(station.userData.transfer.crossAxis,'z');
 assert(station.userData.transfer.outfeedHeight>p.height);
}
assert.equal(scene.parts.rollerLift.parts.chain.userData.parameters.chainSpacing,scene.parts.chain.userData.parameters.chainSpacing);
assert(scene.parts.rollerLift.parts.sprockets.isInstancedMesh);
assert.equal(scene.parts.transfer.parts.chains.length,2);
chain.update(.1);
const phase=chain.parts.flights[0].position.x;
assert(phase>0);
assert.equal(chain.parts.flights[1].position.x,phase);
assert(chain.parts.flights.every(flight=>flight.children.length===1&&flight.children[0].isMesh&&!flight.children[0].isInstancedMesh));
chain.running=false;chain.update(.1);
assert(chain.parts.flights.every(flight=>flight.position.x===phase));
const transfer=E.createLiftTransfer();transfer.setLift(999);for(let i=0;i<100;i++)transfer.update(.1);assert.equal(transfer.liftHeight,.12);assert.throws(()=>E.createDoubleDeepRack({height:15}));const low=E.createDoubleDeepRack({height:15,levels:6});assert.equal(low.slots.length,144);const tall=E.createWarehouseScene({rack:{height:20,levels:8,levelPitch:2.4}});assert.equal(tall.parts.crane.userData.parameters.height,20.35);
assert(crane.parts.ropes.every(r=>r.parent===crane.parts.travel&&r.userData.dynamic));
const asyncScene=await createWarehouseSceneAsync();assert.equal(asyncScene.slots.length,336);let batches=0;asyncScene.traverse(o=>{if(o.isInstancedMesh&&o.userData.slotIds){batches++;assert.equal(o.count,o.userData.slotIds.length);}});assert.equal(batches,6);E.disposeModel(asyncScene);
for(const obj of[pal,fork,crane,scene,roller,chain,transfer,low,tall])E.disposeModel(obj);
fs.mkdirSync('docs',{recursive:true});fs.writeFileSync('docs/test-report.json',JSON.stringify({passed:true,checks:['All factories return THREE.Group','All mesh vertices finite','Finite nonzero world bounds','Pallet dimensions configurable','Fork three-stage positive/negative travel','Crane limits and retract interlock','Pause','336 unique storage locations','Sequential motion completes','Two-strand chain conveyor with synchronized links','Two distinct lift transfer stations aligned with their infeed conveyors','Conveyor and transfer movement','15m/20m configurations','All reference equipment laid out with separated bounds','Scene lift animation and reset','Safe disposal'],models:report},null,2));console.log(`PASS: ${report.length} exported factories, 25 equipment types in the combined scene, and motion checks`);

