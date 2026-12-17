import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {Box3,Vector3,Raycaster} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createUnderRideAgv,underRideAgvDefaults as defaults} from '../src/equipment/UnderRideAgv.js';
const binary=await fs.readFile(new URL('../src/assets/under-ride-agv.glb',import.meta.url));
const imported=await new GLTFLoader().parseAsync(binary.buffer.slice(binary.byteOffset,binary.byteOffset+binary.byteLength),'');
const model=createUnderRideAgv(),second=createUnderRideAgv();
const size=o=>new Box3().setFromObject(o).getSize(new Vector3()).toArray();
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' differs from '+b);
size(imported.scene).forEach((v,i)=>near(v,size(model)[i]));
assert(imported.scene.getObjectByName('FrontSensor'));
assert.equal(model.userData.construction,'blender-hybrid');
assert.equal(model.userData.precision,'authored');
// The previous perimeter-only skirt let the viewer see the back of the load
// plate. Verify the first visible surface from below across the whole pan.
function checkFloor(obj,p){
  obj.updateMatrixWorld(true);
  const ray=new Raycaster(new Vector3(),new Vector3(0,1,0));
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    ray.ray.origin.set(i*p.length*.077,-.1,j*p.width*.077);
    const hit=ray.intersectObject(obj,true)[0];
    assert(hit&&hit.point.y<p.groundClearance+.047,'Open bottom at '+[i,j]);
  }
  ray.ray.origin.set(0,p.height+.1,0);
  ray.ray.direction.set(0,-1,0);
  const top=ray.intersectObject(obj,true)[0];
  near(top.point.y,p.height-p.recessDepth+.004);
}
checkFloor(model,defaults);
checkFloor(imported.scene,defaults);
// Regression: a rounded square enclosure must extend beyond the inscribed
// circle at its corners; only the load plate remains circular.
const shell=model.parts.body.children[0].geometry.attributes.position.array;
let hasSquareCorner=false,hasFlatFront=false;
for(let i=0;i<shell.length;i+=3){
  if(Math.abs(shell[i])>.40&&Math.abs(shell[i+2])>.40)hasSquareCorner=true;
  if(Math.abs(shell[i]-defaults.length/2)<.001&&Math.abs(shell[i+2])>.20)hasFlatFront=true;
}
assert(hasSquareCorner&&hasFlatFront,'Enclosure must have four broad corners and straight sides, not a circular outline');
for(const mesh of model.parts.loadPlate.children){const a=mesh.geometry.attributes.position.array;for(let i=0;i<a.length;i+=3)assert(Math.hypot(a[i],a[i+2])<=defaults.loadPlateDiameter/2+1e-6);}
const nominal=createUnderRideAgv({length:1.15,width:1.1,height:.34});
assert.equal(nominal.userData.precision,'preview-deformation');
// Attachments keep physical size; enclosure-only deformation is explicitly marked.
for(const key of ['sensors','controlPanels','driveWheels'])size(nominal.parts[key][0]).forEach((v,i)=>near(v,size(model.parts[key][0])[i]));
assert(nominal.parts.controlPanels[0].position.x>model.parts.controlPanels[0].position.x);
assert(Math.abs(nominal.parts.casters[0].position.x)>Math.abs(model.parts.casters[0].position.x));
const changed=createUnderRideAgv({length:1.15,width:1.1,height:.34,wheelDiameter:.26,wheelTrack:.98,wheelBase:.8,loadPlateDiameter:.90,centerHoleDiameter:.17,recessDepth:.05});
near(size(changed.parts.driveWheels[0])[1],.26);
near(Math.abs(changed.parts.driveWheels[0].position.z),.49);
near(Math.abs(changed.parts.casters[0].position.x),.4);
near(size(changed.parts.loadPlate)[0],.9);
near(new Box3().setFromObject(changed).max.y,.34);
const bore=changed.parts.loadPlate.children.find(m=>m.material.name==='Trim').geometry.attributes.position.array;
assert(Array.from({length:bore.length/3},(_,i)=>[bore[i*3],bore[i*3+1],bore[i*3+2]]).some(([x,y,z])=>Math.abs(Math.hypot(x,z)-.085)<.002&&y<.31),'Centre hole has a recessed wall, not a solid disk');
for(const obj of [model,nominal,changed])obj.traverse(o=>{if(o.isMesh)for(const v of o.geometry.attributes.position.array)assert(Number.isFinite(v));if(o.isGroup)assert(o.scale.toArray().every(v=>v===1));});
for(const options of [{length:0},{width:NaN},{wheelTrack:2},{wheelBase:3},{wheelDiameter:.5},{loadPlateDiameter:2},{centerHoleDiameter:1},{recessDepth:1},{cornerRadius:.6}])assert.throws(()=>createUnderRideAgv(options));
assert.notEqual(model.parts.body.children[0].geometry,second.parts.body.children[0].geometry);
assert.notEqual(model.parts.body.children[0].material,second.parts.body.children[0].material);
model.dispose();assert(second.parts.body.children[0].geometry.attributes.position.count>0);
for(const obj of [second,nominal,changed,imported.scene]){if(obj.dispose)obj.dispose();}
const blend=await fs.readFile(new URL('../models/under-ride-agv.blend',import.meta.url));
assert(blend.subarray(0,7).toString()==='BLENDER','Editable Blender source was saved');
assert(defaults.width>0);
console.log('PASS: Blender source, standard GLB parity, named assemblies, fixed attachments, independent wheels/plate/bore, explicit preview precision and validation');
