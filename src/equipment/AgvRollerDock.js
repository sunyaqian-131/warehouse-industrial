import {CylinderGeometry, Float32BufferAttribute, InstancedMesh, Object3D} from 'three';
import {referenceKit} from './referenceParts.js';
import {clamp, finite} from '../parameters.js';
import {createPallet} from './Pallet.js';
import {createPoweredRollerConveyor} from './PoweredRollerConveyor.js';

export function createAgvRollerDock(options={}){
  const kit=referenceKit('AgvRollerDock',{
    length:1.48,width:1.23,pickupHeight:.16,outfeedHeight:1.66,
    forkSpacing:.54,slotWidth:.17,rollerDiameter:.065,rollerPitch:.108,
    liftSpeed:.34,conveyorSpeed:.34
  },options,{red:0x983338,dark:0x292e34,load:0x424951,steel:0xa7b1b6});
  const {root,group,box,bevel,cyl,materials,parameters:p}=kit;
  const {length:l,width:w,pickupHeight:low,outfeedHeight:high,
    forkSpacing:spacing,slotWidth:slot,rollerDiameter:d,rollerPitch:pitch}=p;
  const stroke=high-low,r=d/2,inner=(spacing-slot)/2,outer=(spacing+slot)/2;
  const count=Math.floor(l*.89/pitch);
  if(l<.95||w<.85||low<d+.047||stroke<.18||stroke>2.6||
     inner<.09||w/2-outer<.105||pitch<d*1.11||count<5||count>26)
    throw new RangeError('辊道高度、辊距或货叉避让槽超出装配范围');
  p.stroke=stroke;
  root.userData.provisional=true;
  root.userData.previewDirection=[-1.35,.85,1.54];
  root.userData.transfer={infeedHeight:low,outfeedHeight:high,direction:'x'};
  materials.red.setValues({roughness:.44,metalness:.12});
  const lift=group('SplitRollerCarriage');
  lift.userData.dynamic=true;

  // Two freestanding columns keep the fork entry and roller exit clear.
  const centerZ=w/2+.151,peak=high+.399;
  bevel('dark',[0,.021,0],[l*.95,.039,w+.556],.007);
  for(const side of [-1,1]){
    const z=side*centerZ;
    bevel('dark',[l*.050,.038,z],[.50,.053,.344],.010);
    bevel('red',[l*.071,(peak+.064)/2,z],[.367,peak-.064,.255],.009);
    bevel('load',[l*.038,(peak+.086)/2,z-side*.095],[.291,peak-.134,.076],.007);
    for(const offset of [-.078,.074]){
      box('steel',[l*.023+offset,(peak+.116)/2,z-side*.140],[.026,peak-.116,.019]);
    }
    box('rubber',[l*.023,(peak+.134)/2,z-side*.131],[.028,peak-.134,.015]);
    bevel('dark',[l*.054,peak+.039,z],[.143,.141,.131],.010);
    cyl('dark',[l*.054,peak+.048,z+side*.133],.073,.159,'z',root,16);
    cyl('load',[l*.054,peak+.048,z+side*.222],.056,.025,'z',root,14);
    for(const y of [peak*.54,peak*.775])
      bevel('dark',[l*.071,y,z+side*.128],[.058,.081,.009],.006);
    bevel('load',[l*.040,low+.021,z-side*.168],[.192,.204,.077],.010,lift);
    bevel('dark',[l*.040,low-d-.018,side*(w/2+.032)],[l*.832,.055,.084],.006,lift);
  }

  // The three roller lanes are separated all the way through the entry end.
  const wings=w/2-outer;
  const lanes=[{center:-(outer+wings/2),width:wings},{center:0,width:inner*2},
    {center:outer+wings/2,width:wings}];
  const rollerLength=l*.887;
  for(const {center,width} of lanes){
    for(const side of [-1,1])
      bevel('dark',[0,low-r-.012,center+side*(width/2-.016)],[rollerLength,.044,.029],.004,lift);
  }
  // Cross braces sit below the forks, leaving open slots above them.
  for(const x of [-l*.253,l*.238])
    bevel('load',[x,low-d-.032,0],[.081,.040,w+.128],.005,lift);
  for(const side of [-1,1]){
    box('dark',[l*.314,low+.032,side*(w/2+.009)],[.045,.045,.038],lift);
    box('red',[l*.293,low+.033,side*(w/2+.009)],[.008,.018,.022],lift);
  }

  const driver=new Object3D();
  const rollers=lanes.map(({center,width})=>{
    const geometry=new CylinderGeometry(r,r,width-.057,12);
    geometry.rotateX(Math.PI/2);
    const normals=geometry.getAttribute('normal'),colors=[];
    for(let i=0;i<normals.count;i++){
      const tint=normals.getX(i)>.88?.58:1;
      colors.push(tint,tint,tint);
    }
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
    const finish=materials.steel.clone();
    finish.vertexColors=true;
    const mesh=new InstancedMesh(geometry,finish,count);
    mesh.name='RollerLane';
    lift.add(mesh);
    return {mesh,center};
  });
  let angle=0;
  function poseRollers(){
    for(const {mesh,center} of rollers){
      for(let i=0;i<count;i++){
        driver.position.set((i-(count-1)/2)*pitch,low-r,center);
        driver.rotation.z=angle;
        driver.updateMatrix();
        mesh.setMatrixAt(i,driver.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  poseRollers();

  root.parts={lift,rollers:rollers.map(({mesh})=>mesh)};
  root.liftHeight=root.targetLift=0;
  root.running=false;
  root.demoRunning=false;
  let pallet,outfeed,phase='idle';
  const outfeedLength=l*.97;
  const outfeedX=(l+outfeedLength)/2+.020;

  function clearDemo(){
    pallet?.dispose();
    outfeed?.dispose();
    pallet=outfeed=undefined;
    phase='idle';
    root.demoRunning=false;
  }
  root.setLift=value=>{
    const target=clamp(finite(value),0,stroke);
    clearDemo();
    root.targetLift=target;
  };
  root.reset=()=>{
    clearDemo();
    root.liftHeight=root.targetLift=lift.position.y=angle=0;
    poseRollers();
  };
  root.demo=()=>{
    root.reset();
    pallet=createPallet({width:l*.66,depth:w*.91,height:.145});
    pallet.name='DockDemoPallet';
    pallet.position.y=low;
    outfeed=createPoweredRollerConveyor({length:outfeedLength,width:w,height:high,radius:r,pitch,speed:p.conveyorSpeed});
    outfeed.position.x=outfeedX;
    pallet.userData.dynamic=outfeed.userData.dynamic=true;
    root.add(pallet,outfeed);
    phase='raise';
    root.targetLift=stroke;
    root.demoRunning=true;
  };
  root.update=delta=>{
    const dt=clamp(finite(delta),0,.1);
    const step=dt*p.liftSpeed;
    root.liftHeight+=clamp(root.targetLift-root.liftHeight,-step,step);
    lift.position.y=root.liftHeight;
    if(phase==='raise'){
      pallet.position.y=low+root.liftHeight;
      if(root.liftHeight===stroke)phase='discharge';
    }else if(phase==='discharge'){
      pallet.position.x=Math.min(outfeedX,pallet.position.x+p.conveyorSpeed*dt);
      outfeed.update(dt);
      if(pallet.position.x===outfeedX){
        phase='return';
        root.targetLift=0;
      }
    }else if(phase==='return'&&root.liftHeight===0){
      phase='complete';
      root.demoRunning=false;
    }
    if(root.running||phase==='discharge'){
      angle=(angle-p.conveyorSpeed/r*dt)%(2*Math.PI);
      poseRollers();
    }
  };
  return root.optimize();
}

