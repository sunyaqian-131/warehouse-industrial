import {CylinderGeometry, InstancedMesh, Matrix4} from 'three';
import {kit} from '../core.js';
import {spec,positive,clamp} from '../parameters.js';
import {createChainConveyor} from './ChainConveyor.js';
import {liftMotion} from './referenceParts.js';

/** 双链底线沿 X 接驳，顶升辊筒的轴线沿 X，将托盘沿 Z 横移。 */
export function createRollerLiftTransfer(options={}) {
  const p=spec('transfer',options);
  positive(p,['length','width','height','stroke','speed']);
  const {length:l,width:w,height:h,stroke,speed}=p;
  const chainSpacing=p.chainSpacing??w*.91;
  const span=chainSpacing-w*.062-.036;
  if(span<=.10||stroke>=h*.65) throw Error('辊筒顶升移载机的机架尺寸与行程不匹配');

  const k=kit('RollerLiftTransfer',p);
  const {root,box,cyl,group,materials}=k;
  const lift=group('CrossRollerLift');
  const count=Math.min(12,Math.max(4,Math.round(span/.145)));
  const rollerPitch=span/count;
  const radius=Math.min(.046,rollerPitch*.36,h*.08);
  const loweredGap=Math.min(.034,stroke*.45);
  const rollerY=h-loweredGap-radius;
  const crossMemberTop=h-loweredGap-2*radius-Math.max(stroke,.08)-.037;
  if(crossMemberTop<=.1*h) throw Error('行程过大，顶升辊筒下方空间不足');
  const chain=createChainConveyor({length:l,width:w,height:h,speed,chainSpacing,crossMemberTop,detail:p.detail});
  root.add(chain);
  p.chainSpacing=chainSpacing;

  // 辊筒两端的床框位于双链轨内侧，升降时给两侧链轨留出间隙。
  for(const x of [-l*.387,l*.387]){
    box('steel',[x,crossMemberTop-.022,0],[l*.057,.044,chainSpacing]);
    box('blue',[x,rollerY-.051,0],[l*.047,.062,span],lift);
    for(const z of [-span*.29,span*.29]){
      const travelSpace=rollerY-.082-crossMemberTop;
      const sleeve=travelSpace-.002;
      cyl('blue',[x,crossMemberTop+sleeve/2,z],.033,sleeve);
      cyl('steel',[x,rollerY-.082-sleeve/2,z],.018,sleeve,'y',lift);
    }
  }
  const rollers=[];
  for(let i=0;i<count;i++) {
    const z=(i+.5)*rollerPitch-span/2;
    cyl('steel',[0,rollerY,z],radius,l*.795,'x',lift);
    rollers.push(z);
  }

  // 辊筒端部驱动链轮与传动轴：真实移载机由端部链轮组经同步链驱动辊筒。
  const sprocketGeometry=new CylinderGeometry(radius*.58,radius*.58,.016,10);
  sprocketGeometry.rotateZ(Math.PI/2);
  const sprockets=new InstancedMesh(sprocketGeometry,materials.dark,count);
  sprockets.name='RollerDriveSprockets';
  const matrix=new Matrix4();
  rollers.forEach((z,i)=>{
    matrix.makeTranslation(-l*.407,rollerY,z);
    sprockets.setMatrixAt(i,matrix);
  });
  sprockets.instanceMatrix.needsUpdate=true;
  sprockets.frustumCulled=false;
  lift.add(sprockets);
  cyl('steel',[-l*.418,rollerY-.05,0],.014,span-.02,'z',lift);
  // 顶升气缸端盖。
  const sleeveTop=crossMemberTop+(rollerY-.082-crossMemberTop-.002);
  for(const x of [-l*.387,l*.387]) for(const z of [-span*.29,span*.29]){
    cyl('dark',[x,sleeveTop+.002,z],.022,.014,'y',lift);
  }
  root.parts={lift,chain,sprockets};
  root.userData.transfer={infeedAxis:'x',crossAxis:'z',infeedHeight:h,outfeedHeight:h+stroke-loweredGap};
  liftMotion({root,parameters:p},lift);
  const updateLift=root.update,resetLift=root.reset;
  root.running=true;
  root.update=dt=>{
    const elapsed=clamp(dt,0,.1);
    updateLift(elapsed);
    const raised=root.liftHeight>loweredGap;
    chain.running=root.running&&!raised;
    chain.update(elapsed);
  };
  root.reset=()=>{resetLift();};
  return root.optimize();
}

export default createRollerLiftTransfer;
