import {ExtrudeGeometry, Mesh, Shape} from 'three';
import {referenceKit} from './referenceParts.js';
import {vehicleShell,vehicleDone} from './vehicleParts.js';
import {safetyLidar,estop} from './detailParts.js';
import {positive} from '../parameters.js';

export function createForkliftAgv(options={}) {
  const p={length:2.05,width:.92,height:2.42,bodyHeight:1.27,wheelDiameter:.198,
    wheelWidth:.16,forkWidth:.107,forkThickness:.065,forkSpacing:.412,forkHeight:1.10,
    mastWidth:.506,loadRollerDiameter:.12,...options};
  p.mastHeight=options.mastHeight??p.height;
  p.powerUnitLength=options.powerUnitLength??p.length*.4;
  p.forkLength=options.forkLength??p.length-p.powerUnitLength;
  positive(p,Object.keys(p));
  if(p.width<.65||p.powerUnitLength<.5||p.powerUnitLength>=p.length-.3)throw new Error('车身宽度或 powerUnitLength 无法安装动力单元');
  if(p.mastHeight<p.bodyHeight+.15||p.forkHeight<.15||p.forkHeight+p.forkThickness>p.mastHeight-.15)throw new Error('mastHeight 与 forkHeight 无法装配');
  if(p.forkWidth<.05||p.mastWidth<.25||p.wheelWidth>p.width-.2||p.forkSpacing<p.forkWidth+.04||p.forkSpacing+p.forkWidth>p.width-.08||p.mastWidth>p.width-.1)throw new Error('货叉间距、货叉宽度或门架宽度超出车身');
  if(p.forkLength<.4||p.forkThickness>p.forkHeight-.04||p.wheelDiameter>p.bodyHeight*.5||p.loadRollerDiameter>.20)throw new Error('货叉或轮径尺寸无法装配');
  const k=referenceKit('ForkliftAgv',p,{}, {load:0xe6ecee,dark:0x141b22,blue:0x274c65});
  const {root,box,cyl,group,materials}=k;
  root.userData.construction='parametric-parts';root.userData.provisional=true;
  const rear=-p.length/2, mastX=rear+p.powerUnitLength;
  const body=group('PowerUnit'),mast=group('DuplexMast',root,[mastX,0,0]);
  const carriage=group('ForkCarriage',root,[mastX+.055,p.forkHeight,0]);
  const forks=[],wheels=[],legs=[];
  const outline=new Shape();
  const points=[[0,.12],[.03,p.bodyHeight*.82],[p.powerUnitLength*.25,p.bodyHeight*.88],[p.powerUnitLength*.70,p.bodyHeight],[p.powerUnitLength-.035,p.bodyHeight],[p.powerUnitLength,.12]];
  points.forEach(([x,y],i)=>i?outline.lineTo(rear+x,y):outline.moveTo(rear+x,y));outline.closePath();
  const housing=new ExtrudeGeometry(outline,{depth:p.width-.10,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2});
  housing.translate(0,0,-(p.width-.10)/2);
  const shell=new Mesh(housing,materials.load);shell.name='Housing';body.add(shell);
  vehicleShell(k,'dark',[rear+p.powerUnitLength/2,.036,0],[p.powerUnitLength+.03,.07,p.width],.095,body);
  const drive=group('DriveWheel',root,[rear+p.powerUnitLength*.25,p.wheelDiameter/2,0]);
  cyl('rubber',[0,0,0],p.wheelDiameter/2,p.wheelWidth,'z',drive,24);wheels.push(drive);
  const console=group('Console',body,[rear+p.powerUnitLength*.55,p.bodyHeight-.02,0]);
  box('dark',[0,0,0],[.27,.035,.40],console);
  box('blue',[-.04,.019,-.07],[.12,.003,.105],console);
  estop(k,{pos:[.065,.019,.10],axis:'y',radius:.014,parent:console});
  const scanner=safetyLidar(k,{pos:[rear+p.powerUnitLength*.75,p.bodyHeight+.07,0],axis:'x',scale:1,parent:body});scanner.userData.mergeable=false;
  const legLength=p.forkLength*.94;
  for(const side of [-1,1]) {
    const z=side*p.forkSpacing/2;
    const leg=group('SupportLeg_'+side,root,[mastX,0,z]);
    vehicleShell(k,'dark',[legLength/2,.035,0],[legLength,.065,p.forkWidth+.025],.025,leg);legs.push(leg);
    for(const x of [legLength-.17,legLength-.04])cyl('steel',[x,p.loadRollerDiameter/2,0],p.loadRollerDiameter/2,p.forkWidth*.8,'z',leg,20);
    const rail=side*p.mastWidth/2;
    box('dark',[0,p.mastHeight/2+.02,rail],[.12,p.mastHeight-.04,.075],mast);
    box('steel',[.063,p.mastHeight/2,rail],[.012,p.mastHeight-.16,.036],mast);
    cyl('steel',[-.07,p.mastHeight*.70,rail],.024,p.mastHeight*.44,'y',mast,12);
    cyl('dark',[-.07,p.mastHeight*.36,rail],.035,p.mastHeight*.36,'y',mast,12);
    const links=Math.floor((p.mastHeight-.30)/.11);
    for(let i=0;i<links;i++)box('steel',[.071,.20+i*.11,rail*.65],[.012,.016,.014],mast);
    const fork=group('Fork_'+side,carriage,[0,0,z]);
    // One continuous L section avoids overlapping faces at the fork heel.
    const section=new Shape();
    [[0,-p.forkThickness],[p.forkLength,-p.forkThickness],[p.forkLength,0],[.05,0],[.05,.25],[0,.25]].forEach(([x,y],i)=>i?section.lineTo(x,y):section.moveTo(x,y));section.closePath();
    const forkGeometry=new ExtrudeGeometry(section,{depth:p.forkWidth-.004,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:1,steps:1});
    forkGeometry.translate(0,0,-(p.forkWidth-.004)/2);
    fork.add(new Mesh(forkGeometry,materials.dark));
    forks.push(fork);
  }
  box('dark',[0,p.mastHeight-.015,0],[.15,.07,p.mastWidth-.075],mast);
  box('dark',[.02,.1,0],[.075,.18,p.mastWidth-.1],carriage);
  root.parts={body,mast,carriage,forks,wheels,legs,console,scanner,sensors:[scanner]};
  root.userData.previewDirection=[-.84,.53,-1.65];
  return vehicleDone(k);
}
export default createForkliftAgv;
