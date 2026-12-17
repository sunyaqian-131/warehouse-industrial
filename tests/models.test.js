import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Box3,Vector3,Group} from 'three';
import * as E from '../src/index.js';
import {createWarehouseSceneAsync} from '../src/WarehouseScene.js';
import {referenceEquipment} from '../src/referenceEquipment.js';
const report=[];
for(const [name,create] of Object.entries(E).filter(([n])=>/^create/.test(n))){const o=create();assert(o instanceof Group);o.updateMatrixWorld(true);const size=new Box3().setFromObject(o).getSize(new Vector3());assert(size.toArray().every(n=>Number.isFinite(n)&&n>0));let meshes=0;let triangles=0;o.traverse(m=>{if(m.isMesh){meshes++;const g=m.geometry;for(const v of g.attributes.position.array)assert(Number.isFinite(v));triangles+=(g.index?g.index.count:g.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);}});report.push({name,meshes,triangles,sizeMetres:size.toArray()});E.disposeModel(o);}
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
assert.equal(scene.parts.lifts.length,3);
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
chain.running=false;chain.update(.1);
assert(chain.parts.flights.every(flight=>flight.position.x===phase));
const transfer=E.createLiftTransfer();transfer.setLift(999);for(let i=0;i<100;i++)transfer.update(.1);assert.equal(transfer.liftHeight,.12);assert.throws(()=>E.createDoubleDeepRack({height:15}));const low=E.createDoubleDeepRack({height:15,levels:6});assert.equal(low.slots.length,144);const tall=E.createWarehouseScene({rack:{height:20,levels:8,levelPitch:2.4}});assert.equal(tall.parts.crane.userData.parameters.height,20.35);
assert(crane.parts.ropes.every(r=>r.parent===crane.parts.travel&&r.userData.dynamic));
const asyncScene=await createWarehouseSceneAsync();assert.equal(asyncScene.slots.length,336);let batches=0;asyncScene.traverse(o=>{if(o.isInstancedMesh&&o.userData.slotIds){batches++;assert.equal(o.count,o.userData.slotIds.length);}});assert.equal(batches,6);E.disposeModel(asyncScene);
for(const obj of[pal,fork,crane,scene,roller,chain,transfer,low,tall])E.disposeModel(obj);
fs.mkdirSync('docs',{recursive:true});fs.writeFileSync('docs/test-report.json',JSON.stringify({passed:true,checks:['All factories return THREE.Group','All mesh vertices finite','Finite nonzero world bounds','Pallet dimensions configurable','Fork three-stage positive/negative travel','Crane limits and retract interlock','Pause','336 unique storage locations','Sequential motion completes','Two-strand chain conveyor with synchronized links','Two distinct lift transfer stations aligned with their infeed conveyors','Conveyor and transfer movement','15m/20m configurations','All reference equipment laid out with separated bounds','Scene lift animation and reset','Safe disposal'],models:report},null,2));console.log(`PASS: ${report.length} exported factories, 29 equipment types in the combined scene, and motion checks`);
