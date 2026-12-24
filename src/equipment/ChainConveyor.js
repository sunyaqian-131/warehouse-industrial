import {MeshStandardMaterial} from 'three';
import {referenceKit} from './referenceParts.js';
import {clamp} from '../parameters.js';

export function createChainConveyor(options = {}) {
  const k = referenceKit('ChainConveyor', {length:3.6,width:1.23,height:.54,speed:.3}, options, {blue:0x1c4385});
  const {root,box,cyl,group,materials,parameters}=k;
  const overview=parameters.detail!=='full';
  const {length:l,width:w,height:h,speed}=parameters;
  const spacing=parameters.chainSpacing??w*.91;
  const railWidth=w*.062, railHeight=h*.24;
  if(!Number.isFinite(spacing)||spacing<=railWidth*2||spacing+railWidth>w) {
    throw Error('双链间距与机架宽度不匹配');
  }
  parameters.chainSpacing=spacing;
  const lanes=[-spacing/2,spacing/2], clearWidth=spacing-railWidth;
  materials.chain=new MeshStandardMaterial({color:0x39414c,metalness:.22,roughness:.56});
  materials.motor=new MeshStandardMaterial({color:0x29343e,metalness:.37,roughness:.48});
  materials.reducer=new MeshStandardMaterial({color:0x455666,metalness:.4,roughness:.46});

  const straight=l*.936, endX=straight/2, teeth=10;
  const sprocketPitch=straight/Math.max(4,Math.round(straight/Math.min(.032,h*.046,l*.014)));
  const radius=sprocketPitch/(2*Math.sin(Math.PI/teeth));
  const plateThickness=2*Math.min(sprocketPitch*.26,h*.016);
  const axleY=h-radius-plateThickness/2;
  const returnY=axleY-radius;
  const sprocketWidth=railWidth*.28;
  const runWidth=sprocketWidth+Math.min(railWidth*.3,sprocketPitch*.6);
  const crossMemberTop=parameters.crossMemberTop??h*.8425;
  const bearingOffset=Math.min(railWidth*.52,(w-spacing)/2-railWidth*.16);
  const bearingWidth=railWidth*.26;
  const endLegX=l*.41, legWidth=w*.043;
  const lowerBeamY=h*.21, lowerBeamHeight=h*.085;
  const crossMemberWidth=l*.031;
  const beamHeight=h*.105;
  const driveBeamWidth=l*.032;
  const driveBeamX=endX-driveBeamWidth/2;
  const driveBeamBottom=Math.max(crossMemberTop,h*.755)-beamHeight;
  const beamY=crossMemberTop-beamHeight/2;
  if(!overview)for(const z of lanes){
    const side=Math.sign(z);
    box('steel',[-l*.40,h*.8,z+side*railWidth*.55],[l*.088,h*.096,railWidth*.10]);
    box('dark',[-l*.40,h*.8,z+side*railWidth*.615],[l*.064,h*.032,railWidth*.044]);
    box('steel',[-l*.416,h*.8,z+side*railWidth*.66],[l*.014,h*.067,railWidth*.05]);
  }
  const frame=group('CrossMembers');
  for(const f of [-.47,-.30,-.09,.13,.31]){
    box('blue',[l*f,beamY,0],[f===-.30?l*.076:crossMemberWidth,beamHeight,clearWidth],frame);
  }
  box('blue',[driveBeamX,driveBeamBottom+beamHeight/2,0],[driveBeamWidth,beamHeight,clearWidth],frame);
  for(const z of lanes){
    // 链板嵌在导轨内。承载面与进料面同高。
    box('blue',[0,h*.874,z+Math.sign(z)*railWidth*.42],[l,railHeight,railWidth*.16]);
    box('blue',[0,h*.715,z],[l*.994,railHeight/6,railWidth*.98]);
    box('dark',[0,returnY-plateThickness/2-h*.008,z],[straight*.97,h*.016,railWidth*.6]);
    box('dark',[0,h-plateThickness-h*.008,z],[straight*.97,h*.016,railWidth*.6]);
    box('dark',[0,returnY,z],[straight,plateThickness,runWidth]);
  }
  for(const x of [-l*.32,l*.16,endLegX]){
    for(const z of lanes){
      box('blue',[x,h*.369,z],[l*.018,h*.65,legWidth]);
      cyl('dark',[x,h*.032,z],w*.036,h*.035);
      if(!overview)box('steel',[x,h*.061,z],[w*.021,h*.045,w*.021]);
    }
    box('blue',[x,lowerBeamY,0],[l*.015,lowerBeamHeight,spacing-legWidth],frame);
  }

  const shafts=[-endX,endX].map((x,index)=>{
    const shaft=group(index?'DriveShaft':'IdlerShaft',root,[x,axleY,0]);
    cyl('steel',[0,0,0],radius*.37,spacing+2*bearingOffset+railWidth*.30,'z',shaft);
    for(const z of lanes){
      const bearingZ=z+Math.sign(z)*bearingOffset;
      box('blue',[x,h*.805,bearingZ],[l*.026,h*.267,bearingWidth]);
      cyl('reducer',[x,axleY,bearingZ],radius*.58,railWidth*.22,'z');
      const wheel=group(index?'DriveSprocket':'IdlerSprocket',shaft,[0,0,z]);
      if(overview){
        wheel.userData.mergeable=true;
        cyl('steel',[0,0,0],radius*.9,sprocketWidth*.78,'z',wheel,10);
      }else{
        cyl('steel',[0,0,0],radius*.79,sprocketWidth*.72,'z',wheel);
        cyl('steel',[0,0,0],radius*.53,runWidth*.75,'z',wheel);
        for(let tooth=0;tooth<teeth;tooth++){
          const angle=(tooth+.5)*2*Math.PI/teeth;
          const tip=box('steel',[radius*.82*Math.sin(angle),radius*.82*Math.cos(angle),0],
            [sprocketPitch*.23,radius*.33,sprocketWidth*.78],wheel);
          tip.rotation.z=-angle;
        }
      }
    }
    return shaft;
  });

  // 短款卧式减速电机通过薄安装板贴在出料端横梁底面。
  const motorRadius=Math.min(h*.072,l*.03,clearWidth*.075);
  const motorLength=motorRadius*2.45, reducerLength=motorRadius*.86;
  const mountThickness=Math.min(h*.018,motorRadius*.22);
  const driveZ=clearWidth/2-reducerLength-motorRadius*.24;
  const drive=group('Gearmotor',root,[driveBeamX,driveBeamBottom,driveZ]);
  box('reducer',[0,-mountThickness/2,-motorLength*.31],
    [Math.min(driveBeamWidth,motorRadius*1.8),mountThickness,motorLength*.87],drive);
  const motorY=-mountThickness-motorRadius;
  cyl('reducer',[0,motorY,reducerLength/2],motorRadius*.98,reducerLength,'z',drive,8);
  const motor=group('Motor',drive,[0,motorY,0]);
  cyl('motor',[0,0,-motorLength/2],motorRadius,motorLength,'z',motor,overview?10:16);
  cyl('motor',[0,0,-motorLength-motorRadius*.14],motorRadius*.88,motorRadius*.28,'z',motor,8);

  const chains=lanes.map((z,i)=>group(i?'RightChain':'LeftChain',root,[0,0,z]));
  const flights=chains.map(chain=>group('MovingLinks',chain));
  const linkCount=Math.max(2,Math.round(straight/(overview ? .14 : .085)));
  const linkPitch=straight/(linkCount+1);
  for(const flight of flights){
    for(let i=0;i<linkCount;i++){
      const x=-endX+(i+.5)*linkPitch;
      box('chain',[x,h-plateThickness/2,0],[linkPitch*.92,plateThickness,runWidth],flight);
    }
  }

  root.parts={chains,frame,flights,drive,shafts};
  root.running=true;
  const shaftPeriod=teeth*sprocketPitch;
  let phase=0, travel=0;
  root.update=dt=>{
    const elapsed=clamp(dt,0,.1);
    if(!root.running||!elapsed)return;
    const step=speed*elapsed;
    phase=(phase+step)%linkPitch;
    travel=(travel+step)%shaftPeriod;
    // 同一条链上的矩形板合并为一个网格，每帧只移动两条链的父节点。
    for(const flight of flights) flight.position.x=phase;
    for(const shaft of shafts) shaft.rotation.z=-2*Math.PI*travel/shaftPeriod;
  };
  return root.optimize();
}

export default createChainConveyor;






