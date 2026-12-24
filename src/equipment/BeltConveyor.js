import {referenceKit} from './referenceParts.js';

export function createBeltConveyor(options = {}) {
  const k = referenceKit('BeltConveyor',{length:3.1,width:.84,height:.87},options,{dark:0x25292b});
  const {root,box,cyl,group,parameters:{length:l,width:w,height:h}}=k;
  const radius=Math.min(.056,l*.08,h*.10), beltWidth=w*.9;
  const railZ=w*.49, railHeight=Math.min(.082,h*.22);
  for(const side of [-1,1]){
    const z=side*railZ;
    k.bevel('blue',[0,h-radius,z],[l+.10,railHeight,.034],.005);
    for(const x of [-l*.38,l*.38]){
      k.bevel('blue',[x,(h-radius-.021)/2,z],[.049,h-radius-.061,.049],.003);
      box('dark',[x,.018,z],[.09,.036,.09]);
    }
  }
  for(const x of [-l*.38,l*.38]) box('blue',[x,h*.23,0],[.038,.045,w*.93]);
  for(const x of [-l/2,l/2]) cyl('dark',[x,h-radius,0],radius,beltWidth,'z');
  // Belt spans end at the roller axes. Slightly slimmer than the end wraps.
  for(const y of [h-.008,h-2*radius+.008]) box('dark',[0,y,0],[l,.012,beltWidth-.004]);
  // 电机朝中心横置，薄安装座贴住侧梁底面，并让开回程皮带。
  const scale=Math.min(.6,l*.24/.164,w*.65/.275,h*.30/.164);
  const motorRadius=.082*scale, motorLength=.19*scale, reducerLength=.085*scale;
  const railBottom=h-radius-railHeight/2;
  const mountTop=Math.min(railBottom,h-2*radius+.002)-h*.004;
  const motorZ=w/2-Math.min(.034,w*.08);
  const drive=group('Gearmotor',root,[l*.44,mountTop,motorZ]);
  const plateThickness=Math.min(.016,h*.025), plateWidth=motorRadius*1.6;
  const motorY=-plateThickness-motorRadius;
  const plateInnerZ=motorZ-reducerLength-motorLength*.75;
  box('blue',[0,-plateThickness/2,(railZ+plateInnerZ)/2-motorZ],
    [plateWidth,plateThickness,railZ-plateInnerZ],drive);
  const riserHeight=railBottom-mountTop;
  box('blue',[0,riserHeight/2,railZ-motorZ],[plateWidth,riserHeight,Math.min(.018,w*.018)],drive);
  cyl('blue',[0,motorY,-reducerLength-motorLength/2],motorRadius,motorLength,'z',drive,12);
  cyl('blue',[0,motorY,-reducerLength/2],.070*scale,reducerLength,'z',drive,12);
  root.parts.drive=drive;
  return root.optimize();
}

export default createBeltConveyor;
