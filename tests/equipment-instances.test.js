import assert from 'node:assert/strict';
import {BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3} from 'three';
import {createUnderRideAgv, instanceEquipment} from '../src/index.js';

const placements=Array.from({length:100},(_,index)=>({position:[index%10*2,0,Math.floor(index/10)*2]}));
let builds=0;
const agvs=instanceEquipment(()=>{
  builds++;
  return createUnderRideAgv();
},placements);
assert.equal(builds,1);
assert.equal(agvs.children.length,32);
assert(agvs.children.every(part=>part.isInstancedMesh&&part.count===100));
assert.equal(new Set(agvs.children.map(part=>part.geometry)).size,32);
agvs.dispose();

const pose={position:[3,0,8],rotationY:Math.PI/2};
const source=new Group();
const geometry=new BoxGeometry();
const material=new MeshBasicMaterial();
const hiddenGeometry=new BoxGeometry();
let geometryDisposals=0, materialDisposals=0, hiddenDisposals=0;
geometry.addEventListener('dispose',()=>geometryDisposals++);
material.addEventListener('dispose',()=>materialDisposals++);
hiddenGeometry.addEventListener('dispose',()=>hiddenDisposals++);
const hidden=new Mesh(hiddenGeometry,material);
hidden.visible=false;
source.add(hidden);

const repeated=new InstancedMesh(geometry,material,2);
repeated.name='Wheels';
repeated.position.x=1;
repeated.setMatrixAt(1,new Matrix4().makeTranslation(0,0,2));
repeated.setColorAt(1,new Color(0x00ff00));
source.add(repeated);

const scaled=new Group();
scaled.scale.set(2,1,1);
const angle=new Mesh(geometry,material);
angle.name='AngledBracket';
angle.rotation.y=Math.PI/4;
scaled.add(angle);
source.add(scaled);
source.updateMatrixWorld(true);

const batch=instanceEquipment(()=>source,[{position:[0,0,0]},pose]);
assert.equal(batch.children.length,2);
assert.equal(hiddenDisposals,1);
assert.equal(geometryDisposals,0);
assert.equal(materialDisposals,0);
const wheels=batch.getObjectByName('Wheels');
assert.equal(wheels.count,4);
assert.equal(wheels.userData.instancesPerEquipment,2);
const transform=new Matrix4();
wheels.getMatrixAt(3,transform);
assert(new Vector3().setFromMatrixPosition(transform).distanceTo(new Vector3(5,0,7))<1e-6);
const color=new Color();
wheels.getColorAt(3,color);
assert.equal(color.getHex(),0x00ff00);

const bracket=batch.getObjectByName('AngledBracket');
assert.notEqual(bracket.geometry,geometry);
assert.equal(bracket.count,2);
const vertex=new Vector3().fromBufferAttribute(geometry.attributes.position,0).applyMatrix4(angle.matrixWorld);
assert(vertex.distanceTo(new Vector3().fromBufferAttribute(bracket.geometry.attributes.position,0))<1e-6);
batch.dispose();
assert.equal(geometryDisposals,1);
assert.equal(materialDisposals,1);

assert.equal(instanceEquipment(()=>assert.fail('empty batch constructed a model'),[]).children.length,0);
assert.throws(()=>instanceEquipment(createUnderRideAgv,[{position:[0,0,Infinity]}]),TypeError);
console.log('PASS: equipment batching, nested instances, positions, shading transforms, and resource disposal');
