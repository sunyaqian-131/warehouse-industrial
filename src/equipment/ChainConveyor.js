import {CapsuleGeometry, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3} from 'three';
import {referenceKit} from './referenceParts.js';
import {clamp} from '../parameters.js';

export function createChainConveyor(options = {}) {
  const k = referenceKit('ChainConveyor', {length:3.6,width:1.23,height:.54,speed:.3}, options, {blue:0x1c4385});
  const {root,box,cyl,group,materials,parameters}=k;
  const {length:l,width:w,height:h,speed}=parameters;
  const spacing=parameters.chainSpacing??w*.91;
  const railWidth=w*.062, railHeight=h*.24;
  if(!Number.isFinite(spacing)||spacing<=railWidth*2||spacing+railWidth>w) {
    throw Error('双链间距与机架宽度不匹配');
  }
  parameters.chainSpacing=spacing;
  const lanes=[-spacing/2,spacing/2], clearWidth=spacing-railWidth;
  materials.chain=new MeshStandardMaterial({color:0xb8c2cc,metalness:.72,roughness:.35});
  materials.motor=new MeshStandardMaterial({color:0x23272b,metalness:.25,roughness:.52});
  materials.reducer=new MeshStandardMaterial({color:0x454b52,metalness:.4,roughness:.5});

  const straight=l*.936, endX=straight/2, teeth=10;
  const halfWrap=teeth/2;
  const straightLinks=Math.max(4,Math.round(straight/Math.min(.032,h*.046,l*.014)));
  const pitch=straight/straightLinks;
  const radius=pitch/(2*Math.sin(Math.PI/teeth));
  const plateRadius=Math.min(pitch*.26,h*.016);
  const axleY=h-radius-plateRadius;
  const returnY=axleY-radius;
  const plateWidth=Math.min(railWidth*.15,pitch*.3);
  const rollerWidth=railWidth*.28;
  // 销轴只需贯穿内外链板，不再伸出到滚轮之外。
  const pinWidth=rollerWidth+plateWidth*1.7;
  const chainCount=2*(straightLinks+halfWrap);
  const crossMemberTop=parameters.crossMemberTop??h*.8425;
  for(const z of lanes){
    const side=Math.sign(z);
    box('steel',[-l*.40,h*.8,z+side*railWidth*.55],[l*.088,h*.096,railWidth*.10]);
    box('dark',[-l*.40,h*.8,z+side*railWidth*.615],[l*.064,h*.032,railWidth*.044]);
    box('steel',[-l*.416,h*.8,z+side*railWidth*.66],[l*.014,h*.067,railWidth*.05]);
  }
  const frame=group('CrossMembers');
  for(const f of [-.47,-.30,-.09,.13,.31,.47]){
    box('blue',[l*f,crossMemberTop-h*.0525,0],[l*(f===-.30?.076:.031),h*.105,clearWidth],frame);
  }
  for(const z of lanes){
    // 导轨顶面抬至与链板顶齐平（留 2mm 防共面闪烁），链条嵌在槽内而非悬浮。
    box('blue',[0,h*.874,z+Math.sign(z)*railWidth*.42],[l,railHeight,railWidth*.16]);
    box('blue',[0,h*.715,z],[l*.994,railHeight/6,railWidth*.98]);
    box('dark',[0,returnY-plateRadius-h*.008,z],[straight*.97,h*.016,railWidth*.6]);
    box('dark',[0,h-2*plateRadius-h*.008,z],[straight*.97,h*.016,railWidth*.6]);
  }
  for(const x of [-l*.32,l*.16,l*.41]){
    for(const z of lanes){
      box('blue',[x,h*.369,z],[l*.018,h*.65,w*.043]);
      cyl('dark',[x,h*.032,z],w*.036,h*.035);
      box('steel',[x,h*.061,z],[w*.021,h*.045,w*.021]);
    }
    box('blue',[x,h*.21,0],[l*.015,h*.085,spacing-w*.043],frame);
  }

  const shafts=[-endX,endX].map((x,index)=>{
    const shaft=group(index?'DriveShaft':'IdlerShaft',root,[x,axleY,0]);
    const shaftRadius=radius*.37;
    const shaftEnd=w/2+railWidth*(index?1.05:.24);
    cyl('steel',[0,0,(shaftEnd-w/2)/2],shaftRadius,shaftEnd+w/2,'z',shaft);
    for(const z of lanes){
      const bearingZ=z+Math.sign(z)*railWidth*.58;
      box('blue',[x,h*.805,bearingZ],[l*.026,h*.267,railWidth*.30]);
      cyl('reducer',[x,axleY,bearingZ],radius*.58,railWidth*.38,'z');
      const wheel=group(index?'DriveSprocket':'IdlerSprocket',shaft,[0,0,z]);
      cyl('steel',[0,0,0],radius*.79,rollerWidth*.72,'z',wheel);
      cyl('steel',[0,0,0],radius*.53,pinWidth*.86,'z',wheel);
      for(let tooth=0;tooth<teeth;tooth++){
        const angle=(tooth+.5)*2*Math.PI/teeth;
        const tip=box('steel',[radius*.82*Math.sin(angle),radius*.82*Math.cos(angle),0],
          [pitch*.23,radius*.33,rollerWidth*.78],wheel);
        tip.rotation.z=-angle;
      }
    }
    return shaft;
  });

  const drive=group('Gearmotor',root,[endX,axleY,w/2]);
  const housing=Math.min(h*.29,l*.14), depth=railWidth*1.35;
  k.bevel('reducer',[-housing*.28,0,depth],[housing*1.52,housing,depth*1.4],housing*.08,drive);
  cyl('reducer',[0,0,depth*.32],housing*.37,depth*.58,'z',drive);
  box('blue',[-housing*.25,-housing*.58,depth*.48],[housing*1.44,housing*.15,depth*1.7],drive);
  for(const y of [-1,1]) for(const x of [-1,1]){
    cyl('steel',[x*housing*.31,y*housing*.33,depth*1.72],housing*.052,depth*.10,'z',drive);
  }
  const motor=group('Motor',drive,[-housing*1.04,-housing*.24,depth]);
  cyl('reducer',[-housing*.09,0,0],housing*.39,housing*.18,'x',motor);
  cyl('motor',[-housing*.70,0,0],housing*.35,housing*1.10,'x',motor,32);
  cyl('motor',[-housing*1.28,0,0],housing*.38,housing*.25,'x',motor);
  for(let fin=0;fin<12;fin++){
    const angle=fin*Math.PI/6;
    const rib=box('motor',[-housing*.70,Math.cos(angle)*housing*.35,Math.sin(angle)*housing*.35],
      [housing*.94,housing*.12,housing*.045],motor);
    rib.rotation.x=angle;
  }
  box('motor',[-housing*.67,housing*.38,0],[housing*.46,housing*.21,housing*.43],motor);

  const plate=new CapsuleGeometry(plateRadius,pitch,2,4);
  plate.rotateZ(Math.PI/2);
  plate.scale(1,1,plateWidth/(2*plateRadius));
  const pin=new CylinderGeometry(plateRadius*.43,plateRadius*.43,pinWidth,6);
  const roller=new CylinderGeometry(plateRadius*.79,plateRadius*.79,rollerWidth,8);
  pin.rotateX(Math.PI/2);
  roller.rotateX(Math.PI/2);
  function batch(name,geometry,material,count,parent){
    const mesh=new InstancedMesh(geometry,material,count);
    mesh.name=name;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled=false;
    parent.add(mesh);
    return mesh;
  }
  const chains=lanes.map((z,i)=>group(i?'RightChain':'LeftChain',root,[0,0,z]));
  const flights=chains.map(chain=>group('MovingLinks',chain));
  const batches=flights.map(flight=>({
    plates:batch('LinkPlates',plate,materials.chain,chainCount*2,flight),
    pins:batch('ConnectingPins',pin,materials.steel,chainCount,flight),
    rollers:batch('ChainRollers',roller,materials.chain,chainCount,flight),
  }));

  function point(step,target){
    const s=step%chainCount;
    if(s<straightLinks) return target.set(-endX+s*pitch,axleY+radius,0);
    if(s>=straightLinks+halfWrap&&s<2*straightLinks+halfWrap){
      return target.set(endX-(s-straightLinks-halfWrap)*pitch,returnY,0);
    }
    const right=s<straightLinks+halfWrap;
    const start=right?straightLinks:2*straightLinks+halfWrap;
    const angle=(s-start)*Math.PI/halfWrap+(right?0:Math.PI);
    return target.set((right?endX:-endX)+radius*Math.sin(angle),axleY+radius*Math.cos(angle),0);
  }

  const a=new Vector3(), b=new Vector3(), position=new Vector3(), scale=new Vector3(1,1,1);
  const axis=new Vector3(0,0,1), orientation=new Quaternion(), matrix=new Matrix4();
  function sync(travel){
    const offset=travel%pitch;
    for(const flight of flights) flight.position.x=offset;
    for(let i=0;i<chainCount;i++){
      point(i+travel/pitch,a);
      point(i+1+travel/pitch,b);
      matrix.makeTranslation(a.x-offset,a.y,0);
      for(const {pins,rollers} of batches){
        pins.setMatrixAt(i,matrix);
        rollers.setMatrixAt(i,matrix);
      }
      position.copy(a).lerp(b,.5);
      position.x-=offset;
      orientation.setFromAxisAngle(axis,Math.atan2(b.y-a.y,b.x-a.x));
      scale.x=a.distanceTo(b)/pitch;
      // 内外链板交错宽度，顶面近乎连续，接近真实套筒链的外观。
      const plateZ=rollerWidth/2+plateWidth*(i%2?.34:.8);
      for(let side=0;side<2;side++){
        position.z=side?plateZ:-plateZ;
        matrix.compose(position,orientation,scale);
        for(const {plates} of batches) plates.setMatrixAt(2*i+side,matrix);
      }
    }
    for(const meshes of batches){
      for(const mesh of Object.values(meshes)) mesh.instanceMatrix.needsUpdate=true;
    }
    for(const shaft of shafts) shaft.rotation.z=-2*Math.PI*(travel/pitch%teeth)/teeth;
  }

  root.parts={chains,frame,flights,drive,shafts};
  root.running=true;
  let travel=0;
  sync(travel);
  root.update=dt=>{
    const elapsed=clamp(dt,0,.1);
    if(!root.running||!elapsed)return;
    travel=(travel+speed*elapsed)%(chainCount*teeth*pitch);
    if(batches[0].plates.visible) sync(travel);
  };
  return root.optimize();
}

export default createChainConveyor;






