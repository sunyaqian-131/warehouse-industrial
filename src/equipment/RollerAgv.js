import {CylinderGeometry, Float32BufferAttribute, InstancedMesh, Object3D, LatheGeometry, Vector2, Mesh} from 'three';
import {referenceKit, roundedDeck} from './referenceParts.js';
import {finite, clamp} from '../parameters.js';

export function createRollerAgv(options={}) {
  const kit=referenceKit('RollerAgv',{length:.94,width:.74,height:1.02,rollerPitch:.092,
    rollerDiameter:.051,travelRange:1.2,travelSpeed:.38},options,{load:0xf1f1ee,dark:0x34383b});
  const {root,group,box,bevel,cyl,materials,parameters:p}=kit;
  const {length:l,width:w,height:h,rollerDiameter:d}=p;
  const count=Math.floor(l*.86/p.rollerPitch)+1;
  if(l<.6||w<.46||h<.68||count<4||count>32||d>=p.rollerPitch*.88||d>h*.10)
    throw new RangeError('辊筒或车架尺寸超出装配范围');
  const cart=group('Chassis');cart.userData.dynamic=true;
  root.userData.provisional=true;
  root.userData.previewDirection=[1.4,.85,1.15];
  const wheelRadius=h*.058;
  const wheels=[];
  for(const x of [-.32,.32])for(const side of [-1,1]){
    const wheel=group('Wheel',cart,[x*l,wheelRadius,w*.36*side]);
    cyl('rubber',[0,0,0],wheelRadius,w*.055,'z',wheel);
    wheels.push(wheel);
  }
  roundedDeck(kit,'rubber',[0,h*.026,0],[l,h*.036,w],w*.135,cart);
  roundedDeck(kit,'load',[0,h*.061,0],[l*.996,h*.179,w*.996],w*.132,cart);
  roundedDeck(kit,'dark',[0,h*.241,0],[l*.93,h*.035,w*.90],w*.08,cart);
  bevel('dark',[l*.498,h*.147,0],[.007,h*.086,w*.19],.003,cart);
  box('steel',[l*.504,h*.145,0],[.005,h*.022,w*.115],cart);
  for(const side of [-1,1]){
    bevel('load',[0,h*.637,w*.454*side],[l*.94,h*.725,w*.060],.012,cart);
    for(const end of [-1,1])cyl('red',[end*l*.405,h*1.005,w*.454*side],.013,.011,'y',cart);
    bevel('blue',[l*.496,h*.080,side*w*.345],[.010,h*.020,w*.11],.003,cart);
  }
  const panelY=h*.165, shellZ=w*.498;
  // Small panel fittings mount directly in the sheet metal.
  function fitting(material,x,profile){
    const geometry=new LatheGeometry(profile.map(([radius,depth])=>new Vector2(radius,depth)),24);
    geometry.rotateX(Math.PI/2);
    const part=new Mesh(geometry,material);
    part.position.set(l*.050+x,panelY,shellZ);
    cart.add(part);
  }
  const socket=[[.0082,-.001],[.0082,.0006],[.0076,.0015],[.0065,.0016],[.0061,.0009]];
  const dome=[[.0063,.0008],[.0062,.0017],[.0056,.0028],[.0045,.0037],[.0027,.0043],[0,.0045]];
  for(const [offset,tint] of [[-.061,0x4667b5],[-.035,0xc48938],[-.009,0x33935c]]){
    const lens=materials.load.clone();
    lens.setValues({color:tint,emissive:tint,emissiveIntensity:.15,metalness:.03,roughness:.18});
    fitting(materials.dark,offset,socket);
    fitting(lens,offset,dome);
  }
  fitting(materials.dark,.020,[[.0055,-.001],[.0055,.0007],[.0046,.0014],[0,.0014]]);
  fitting(materials.dark,.049,[[.011,-.001],[.011,.001],[.0095,.002],[0,.002]]);
  fitting(materials.red,.049,[[.0082,.0017],[.009,.003],[.009,.005],[.008,.0065],[0,.007]]);
  const levels={lower:h*.405,upper:h*.983};
  const span=w*.847;
  for(const y of Object.values(levels))for(const end of [-1,1])
    bevel('load',[end*l*.451,y-h*.052,0],[l*.032,h*.069,w*.845],.003,cart);
  // One instanced draw per deck. The subtle longitudinal finish reveals rotation.
  const geometry=new CylinderGeometry(d/2,d/2,span,16);
  geometry.rotateX(Math.PI/2);
  const colors=[];
  const normals=geometry.attributes.normal;
  for(let i=0;i<normals.count;i++){
    const tone=normals.getX(i)>.90?.66:1;
    colors.push(tone,tone,tone);
  }
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  const finish=materials.steel.clone();finish.vertexColors=true;finish.metalness=.52;
  const rollers={},angles={upper:0,lower:0},speeds={upper:0,lower:0};
  const matrixSource=new Object3D();
  function pose(level){
    for(let i=0;i<count;i++){
      matrixSource.position.set((i-(count-1)/2)*p.rollerPitch,levels[level],0);
      matrixSource.rotation.z=angles[level];matrixSource.updateMatrix();
      rollers[level].setMatrixAt(i,matrixSource.matrix);
    }
    rollers[level].instanceMatrix.needsUpdate=true;
  }
  for(const level of Object.keys(levels)){
    const mesh=new InstancedMesh(geometry,finish,count);mesh.name=level+'Rollers';
    cart.add(mesh);rollers[level]=mesh;pose(level);mesh.computeBoundingSphere();
  }
  const tote=group('Tote',cart);
  const tl=l*.55,tw=w*.63,th=h*.27;
  box('dark',[0,.007,0],[tl,.014,tw],tote);
  for(const side of [-1,1]){
    box('dark',[0,.014+th/2,side*(tw/2-.006)],[tl-.002,th,.012],tote);
    box('dark',[side*(tl/2-.006),.014+th/2,0],[.012,th-.002,tw-.024],tote);
  }
  let loadedLevel='lower';
  root.setLoad=level=>{
    if(!['upper','lower','none'].includes(level))throw new RangeError('未知载荷层');
    root.loadLevel=loadedLevel=level;tote.visible=level!=='none';
    if(tote.visible)tote.position.set(0,levels[level]+d/2,0);
  };
  root.setLoad('lower');
  root.setRollerSpeed=(level,speed)=>{
    if(!Object.hasOwn(levels,level))throw new RangeError('未知辊筒层');
    speeds[level]=clamp(finite(speed),-.5,.5);
  };
  root.setIndicator=enabled=>{root.indicatorOn=Boolean(enabled);materials.blue.color.setHex(enabled?0x1464ad:0x323a44);materials.blue.emissive.setHex(enabled?0x1479ff:0);};
  root.setIndicator(false);
  root.travelPosition=root.targetTravel=0;
  root.setTravel=v=>{root.targetTravel=clamp(finite(v),-p.travelRange,p.travelRange);};
  root.parts={cart,wheels,rollers,tote};root.rollerSpeeds=speeds;
  root.update=dt=>{
    dt=clamp(finite(dt),0,.1);
    const dx=clamp(root.targetTravel-root.travelPosition,-dt*p.travelSpeed,dt*p.travelSpeed);
    cart.position.x=root.travelPosition+=dx;
    wheels.forEach(wheel=>wheel.rotation.z-=dx/wheelRadius);
    for(const level of Object.keys(levels))if(speeds[level]){
      const advance=speeds[level]*dt;
      angles[level]-=advance/(d/2);pose(level);
      if(loadedLevel===level)tote.position.x=clamp(tote.position.x+advance,-(l*.90-tl)/2,(l*.90-tl)/2);
    }
  };
  root.reset=()=>{cart.position.x=root.travelPosition=root.targetTravel=0;wheels.forEach(wheel=>wheel.rotation.z=0);
    for(const level of Object.keys(levels)){speeds[level]=angles[level]=0;pose(level);}
    root.setLoad('lower');root.setIndicator(false);
  };
  return root.optimize();
}

