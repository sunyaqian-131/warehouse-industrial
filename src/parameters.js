// 米制坐标：Y向上，堆垛机沿X行走，货叉沿Z伸缩。未确认的尺寸为演示暂定值。
export const PARAMETERS = {
  ratedLoadKg:1000,
  pallet:{width:1.2,depth:1,height:.15,provisional:true},
  rack:{height:18,bays:6,bayPitch:2.8,levels:7,firstLevel:1.2,levelPitch:2.5,depthPitch:1.2,frontFace:1.35,upright:.10,beamHeight:.14},
  topRail:{length:24,height:18.35,leg:.1,thickness:.01,includeSupports:true},
  groundRail:{length:24,height:.10795,headWidth:.06033,baseWidth:.10795,web:.0123,baseY:.04,nominalKgPerM:30},
  fork:{stageLength:1.2,stageStroke:1.05,pairSpacing:.5,palletHeight:.15,palletBottomY:.30},
  carriage:{width:1.65,depth:1.15,includeFork:false},
  crane:{height:18.35,mastSpacing:2.3,initialX:6.9,initialLift:2.1,travelMin:2,travelMax:22,liftMin:.7,liftMax:16.1,travelSpeed:1.5,liftSpeed:.65,forkSpeed:.6},
  chain:{length:3.6,width:1.45,height:.8,chainSpacing:.8,speed:.3},
  roller:{length:3.6,width:1.45,height:.8,radius:.05,pitch:.18,speed:.3},
  transfer:{length:1.6,width:1.6,height:.8,stroke:.12,speed:.3},
  platform:{width:6,depth:3,height:3,guardHeight:1.1,stairRun:4.5,stairWidth:1},
};
export const parametersJSON = JSON.stringify(PARAMETERS,null,2);
export function spec(key,options={}) { return {...PARAMETERS[key],...options}; }
export function positive(p,keys){for(const k of keys)if(!Number.isFinite(p[k])||p[k]<=0)throw new Error(`${k} 必须为正数`);}
export function finite(v){if(!Number.isFinite(v))throw new Error('运动参数必须为有限数值');return v;}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,finite(v)));
