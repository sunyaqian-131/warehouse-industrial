import {Box3,InstancedMesh,Matrix4,Vector3} from 'three';
import {kit} from './core.js';
import {PARAMETERS,clamp} from './parameters.js';
import {createDoubleDeepRack} from './equipment/DoubleDeepRack.js';
import {createTopRail} from './equipment/TopRail.js';
import {createGroundRail} from './equipment/GroundRail.js';
import {createDoubleMastStacker} from './equipment/DoubleMastStacker.js';
import {createChainConveyor} from './equipment/ChainConveyor.js';
import {createPoweredRollerConveyor} from './equipment/PoweredRollerConveyor.js';
import {createChainLiftTransfer} from './equipment/ChainLiftTransfer.js';
import {createRollerLiftTransfer} from './equipment/RollerLiftTransfer.js';
import {createSteelPlatform} from './equipment/SteelPlatform.js';
import {createPallet} from './equipment/Pallet.js';
import {addCarton,createStoredLoads} from './StoredLoads.js';
import {buildEquipmentAreas} from './WarehouseEquipmentAreas.js';

// Repeat each source mesh in local coordinates, keeping one set of moving
// groups and one draw per component for the synchronized demonstration.
function repeatAisles(source,count,pitch){
  if(count===1) return;
  source.updateMatrixWorld(true);
  const meshes=[];
  source.traverse(part=>{if(part.isMesh&&!part.isInstancedMesh) meshes.push(part);});
  for(const mesh of meshes){
    const repeated=new InstancedMesh(mesh.geometry,mesh.material,count);
    repeated.name=mesh.name;
    repeated.userData={...mesh.userData};
    repeated.position.copy(mesh.position);
    repeated.quaternion.copy(mesh.quaternion);
    repeated.scale.copy(mesh.scale);
    const inverse=mesh.matrixWorld.clone().invert();
    const step=new Vector3(0,0,pitch).applyMatrix4(inverse).sub(new Vector3().applyMatrix4(inverse));
    for(let i=0;i<count;i++) repeated.setMatrixAt(i,new Matrix4().makeTranslation(step.x*i,step.y*i,step.z*i));
    const ropes=source.parts.ropes;
    if(ropes?.includes(mesh)) ropes[ropes.indexOf(mesh)]=repeated;
    mesh.parent.add(repeated);
    mesh.removeFromParent();
  }
}

function addInfeed({box,cyl},count,pitch,height,entryX,entryZ,branchOffset){
  const trunk=-2;
  const end=(count-1)*pitch+branchOffset+.72;
  const start=entryZ-.72;
  for(const side of [-1,1]){
    const x=trunk+side*.69;
    box('blue',[x,height-.098,(start+end)/2],[.078,.16,end-start]);
    for(let z=start+.15;z<end;z+=2.1) box('blue',[x,(height-.178)/2,z],[.078,height-.178,.082]);
  }
  for(let z=start+.08;z<end-.04;z+=.155) cyl('steel',[trunk,height-.048,z],.048,1.31,'x');
  for(let i=-1;i<count;i++){
    const z=i<0?entryZ:i*pitch+branchOffset;
    const left=trunk+.76,right=i<0?entryX-.035:1.65;
    for(const side of [-1,1]){
      box('blue',[(left+right)/2,height-.098,z+side*.69],[right-left,.16,.078]);
      for(const x of [left+.15,right-.15]) box('blue',[x,(height-.178)/2,z+side*.69],[.08,height-.178,.078]);
    }
    for(let x=left+.08;x<right-.04;x+=.155) cyl('steel',[x,height-.048,z],.048,1.31,'z');
    for(const offset of [-.41,.41]) box('dark',[trunk,height-.04,z+offset],[1.31,.038,.047]);
  }
}

/** 所有几何由设备工厂现场构建；不读外部模型、图片或字体。 */
function* buildWarehouseScene(options={}){
 const r={...PARAMETERS.rack,...options.rack},pal={...PARAMETERS.pallet,...options.pallet},rail={...PARAMETERS.groundRail,...options.groundRail};
 const c={...PARAMETERS.crane,height:r.height+.35,liftMax:r.firstLevel+(r.levels-1)*r.levelPitch-.3,...options.crane};
 const kitParts=kit('WarehouseScene');
 const {root,box}=kitParts,firstX=2;
 const aisleCount=options.aisles??1;
 if(!Number.isInteger(aisleCount)||aisleCount<1||aisleCount>4) throw Error('巷道数应为 1 至 4');
 const pitch=2*(r.frontFace+2*r.depthPitch)+.34;
 root.userData.aisles=aisleCount;
 const racks=[],slots=[];yield root;
 for(const side of[-1,1]){const rack=createDoubleDeepRack({...r,pallet:pal});rack.name=side>0?'RackRight':'RackLeft';rack.position.x=side>0?firstX:firstX+r.bays*r.bayPitch;if(side<0)rack.rotation.y=Math.PI;root.add(rack);racks.push(rack);
  repeatAisles(rack,aisleCount,pitch);
  const occupied=[];
  for(let aisle=0;aisle<aisleCount;aisle++){
    for(const source of rack.slots){
      const [bay,level,depth,column]=source.id.split('-').map(Number);
      const demoLane=side>0&&bay===Math.min(2,r.bays)&&level===2&&column===2;
      const seed=bay*271+level*83+column*113+aisle*137+side*37;
      const score=Math.sin(seed*12.9898)*43758.5453;
      const filled=!demoLane && score-Math.floor(score)<(depth===2?.94:.70);
      const position=[...source.position];
      position[2]+=side*aisle*pitch;
      const prefix=aisle===0?'':'A'+(aisle+1)+'-';
      const slot={...source,position,aisle:aisle+1,id:prefix+(side>0?'R-':'L-')+source.id,occupied:filled,rackName:rack.name};
      slots.push(slot);
      if(filled) occupied.push(slot);
    }
  }
  rack.add(createStoredLoads(occupied,pal));
  yield root;
 }
 const ground=createGroundRail(rail),top=createTopRail({...options.topRail,length:rail.length,height:r.height+.35}),crane=createDoubleMastStacker({...c,fork:{palletHeight:pal.height,...options.fork}});root.add(ground,top,crane);
 const payload=createPallet(pal);payload.name='CranePayload';payload.position.y=crane.parts.fork.userData.parameters.palletBottomY;crane.parts.fork.parts.tip.add(payload);addCarton(payload,pal,1.1);
 for(const source of [ground,top,crane]) repeatAisles(source,aisleCount,pitch);
 yield root;
 for(const rack of racks) rack.traverse(mesh=>{
   if(mesh.isMesh) mesh.userData.fixedStorage=true;
 });
 const roller=createPoweredRollerConveyor(options.roller),platform=createSteelPlatform(options.platform);
 const {length,width,speed}=PARAMETERS.chain;
 const chain=createChainConveyor({length,width,speed,height:roller.userData.parameters.height,...options.chain});
 const rollerP=roller.userData.parameters,chainP=chain.userData.parameters;
 const transfer=createChainLiftTransfer({width:rollerP.width,height:rollerP.height,...options.transfer});
 const rollerLift=createRollerLiftTransfer({width:chainP.width,height:chainP.height,chainSpacing:chainP.chainSpacing,...options.rollerLift});
 const couplingGap=.032;
 roller.position.set(8,0,-6);
 chain.position.set(8-(rollerP.length+chainP.length)/2-couplingGap,0,-6);
 transfer.position.set(8+(rollerP.length+transfer.userData.parameters.length)/2+couplingGap,0,-6);
 rollerLift.position.set(chain.position.x-(chainP.length+rollerLift.userData.parameters.length)/2-couplingGap,0,-6);
 platform.position.set(19,0,-6);
 root.add(rollerLift,chain,roller,transfer,platform);
 const conveyorLoad=createPallet(pal);conveyorLoad.name='ConveyorPayload';conveyorLoad.position.set(8,rollerP.height,-6);root.add(conveyorLoad);addCarton(conveyorLoad,pal,.8);
 if(aisleCount>1) addInfeed(kitParts,aisleCount,pitch,rollerP.height,rollerLift.position.x-rollerLift.userData.parameters.length/2,roller.position.z,r.frontFace+r.depthPitch/2);
 yield root;
 root.updateMatrixWorld(true);root.slots=slots.map(s=>{const rack=root.getObjectByName(s.rackName);const v=rack.position.clone().set(...s.position);rack.localToWorld(v);return {...s,position:v.toArray()};});
 const storage=new Box3().setFromObject(root);
 const {zones,equipment,lifts}=yield* buildEquipmentAreas(root,storage,options.equipment??{});
 const handling=zones.find(zone=>zone.id==='handling');
 for(const conveyor of [rollerLift,chain,roller,transfer,conveyorLoad]) handling.bounds.expandByObject(conveyor);
 root.zones=[{id:'storage',label:'堆垛机与立库',bounds:storage,direction:[-1.6,1.15,-1.1]},...zones];
 const limits=root.zones.reduce((bounds,zone)=>bounds.union(zone.bounds),new Box3());
 const floor=box('concrete',[(limits.min.x+limits.max.x)/2,-.12,(limits.min.z+limits.max.z)/2],
  [limits.max.x-limits.min.x+4,.2,limits.max.z-limits.min.z+4]);floor.name='Floor';
 // Paint the perimeter directly above the concrete slab.
 {
   const {min,max}=limits;
   for(const x of [min.x-.36,max.x+.36]){
     box('yellow',[x,-.018,(min.z+max.z)/2],[.055,.004,max.z-min.z+.72]);
   }
   for(const z of [min.z-.3325,max.z+.3325]){
     box('yellow',[(min.x+max.x)/2,-.018,z],[max.x-min.x+.665,.004,.055]);
   }
 }
 root.userData.previewDirection=aisleCount>1?[-1.45,1.24,-1.12]:[1.24,1.15,-1.6];
 const transfers=[transfer,rollerLift];
 const conveyors=[chain,roller,...transfers];
 root.parts={racks,ground,top,crane,chain,roller,transfer,rollerLift,platform,payload,conveyorLoad,equipment,lifts};root.paused=false;root.conveyorsRunning=true;root.demoRunning=false;let time=0,step=0,hold=0;
 const targetX=clamp(firstX+(Math.min(1,r.bays-1)+.75)*r.bayPitch,c.travelMin,c.travelMax),targetY=clamp(r.firstLevel+r.levelPitch-.3,c.liftMin,c.liftMax);
 const route=[{x:clamp(targetX+5.6,c.travelMin,c.travelMax),y:c.initialLift,fork:0},{x:targetX,y:c.initialLift,fork:0},{x:targetX,y:targetY,fork:0},{x:targetX,y:targetY,fork:Math.min(crane.parts.fork.maxExtension,r.frontFace+1.5*r.depthPitch)},{x:targetX,y:targetY,fork:0},{x:targetX,y:c.initialLift,fork:0}];
 root.demo=()=>{crane.reset();root.paused=false;root.demoRunning=true;step=0;hold=0;crane.setTarget(route[0]);};
 root.reset=()=>{crane.reset();root.paused=false;root.demoRunning=false;time=0;for(const lift of [...transfers,...lifts]) lift.reset();};
 root.update=dt=>{dt=clamp(dt,0,.1);if(root.paused)return;time+=dt;crane.update(dt);
  if(root.demoRunning){const t=route[step],s=crane.state;if(['x','y','fork'].every(k=>Math.abs(s[k]-t[k])<.005)){hold+=dt;if(hold>1){hold=0;step++;if(step===route.length)root.demoRunning=false;else crane.setTarget(route[step]);}}}
  if(root.conveyorsRunning){
   for(const [index,lift] of transfers.entries()){
    lift.setLift((.5-.5*Math.cos(time+index*Math.PI))*lift.userData.parameters.stroke);
   }
   conveyorLoad.position.x=8+Math.sin(time*.3)*Math.max(0,(rollerP.length-pal.width)/2-.1);
   for(const [index,lift] of lifts.entries()){
    lift.setLift((.5-.5*Math.cos(time*.7+index*.8))*lift.userData.parameters.stroke);
   }
  }
  for(const lift of lifts) lift.update(dt);
  for(const conveyor of conveyors){conveyor.running=root.conveyorsRunning;conveyor.update(dt);}
 };return root.optimize();
}
export function createWarehouseScene(options={}){const iterator=buildWarehouseScene(options);let next;do{next=iterator.next();}while(!next.done);return next.value;}
/** 分批构建，批次之间让出主线程；用于嵌入业务页面时的首次加载。 */
export async function createWarehouseSceneAsync(options={}, {signal}={}){
 const iterator=buildWarehouseScene(options);let root;
 try{
  for(;;){
   await new Promise(resolve=>setTimeout(resolve,0));
   signal?.throwIfAborted();
   const next=iterator.next();
   if(next.done)return next.value;
   root=next.value;
  }
 }catch(e){root?.dispose();throw e;}
}
export default createWarehouseScene;
