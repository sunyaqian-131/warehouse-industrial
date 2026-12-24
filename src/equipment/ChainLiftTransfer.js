import {kit} from '../core.js';
import {spec,positive,clamp} from '../parameters.js';
import {createPoweredRollerConveyor} from './PoweredRollerConveyor.js';
import {liftMotion} from './referenceParts.js';

/** 辊筒底线沿 X 接驳，两条顶升链沿 Z 横向移载。 */
export function createChainLiftTransfer(options={}) {
  const p=spec('transfer',options);
  positive(p,['length','width','height','stroke','speed']);
  const {length:l,width:w,height:h,stroke,speed}=p;
  if(w<=.20||stroke>=h*.65) throw Error('双链顶升移载机的机架尺寸与行程不匹配');

  const k=kit('ChainLiftTransfer',p);
  const {root,box,cyl,group}=k;
  const pitch=Math.min(.18,l/8),radius=pitch*.27;
  const roller=createPoweredRollerConveyor({length:l,width:w,height:h,pitch,radius,speed,compact:true,detail:p.detail});
  root.add(roller);

  const lift=group('CrossChainLift');
  const loweredGap=Math.min(.033,stroke*.45);
  const trackWidth=(pitch-2*radius)*.79;
  const run=w-.125;
  const count=Math.min(28,Math.max(4,Math.round(run/.085)));
  const linkPitch=run*.94/count;
  const rolls=roller.parts.rollers;
  const gaps=[Math.floor((rolls.length-2)*.23),Math.ceil((rolls.length-2)*.77)];
  const bedTop=h-stroke-2*radius-.014;
  const supportTop=bedTop-.038-stroke-.016;
  for(const side of [-1,1]){
    box('blue',[0,supportTop-.042,side*(w/2-.11)],[Math.max(l*.5,l-.44),.058,.052]);
  }
  const chains=[],flights=[];
  for(const [lane,i] of gaps.entries()){
    const x=(rolls[i].position.x+rolls[i+1].position.x)/2;
    const chain=group(lane===0?'CrossChainLeft':'CrossChainRight',lift,[x,0,0]);
    box('blue',[0,h-loweredGap-.054,0],[trackWidth,.076,run],chain);
    box('dark',[0,h-loweredGap-.014,0],[trackWidth*.74,.012,run*.965],chain);
    const flight=group('MovingLinks',chain);
    for(let j=0;j<count;j++){
      box('dark',[0,h-loweredGap-.006,j*linkPitch-run*.47],[trackWidth*.81,.012,linkPitch*.70],flight);
    }
    for(const z of [-run*.461,run*.461]) cyl('dark',[0,h-loweredGap-.038,z],.030,trackWidth*.62,'x',chain,10);
    box('steel',[x,supportTop-.0065,0],[trackWidth*1.12,.013,w-.18]);
    const webHeight=h-loweredGap-.092-bedTop;
    if(webHeight>0) box('blue',[x,bedTop+webHeight/2,0],[trackWidth*.82,webHeight,run*.36],lift);
    for(const z of [-run*.27,run*.27]){
      const sleeve=bedTop-.04-supportTop;
      cyl('blue',[x,supportTop+sleeve/2,z],trackWidth*.39,sleeve,'y',root,10);
      cyl('steel',[x,bedTop-.038-sleeve/2,z],trackWidth*.24,sleeve,'y',lift,8);
    }
    chains.push(chain);flights.push(flight);
  }
  box('blue',[0,bedTop-.019,0],[l*.68,.038,w*.57],lift);
  root.parts={lift,roller,chains,flights};
  root.userData.transfer={infeedAxis:'x',crossAxis:'z',infeedHeight:h,outfeedHeight:h+stroke-loweredGap};
  liftMotion({root,parameters:p},lift);
  const updateLift=root.update,resetLift=root.reset;
  let phase=0;
  root.running=true;
  root.update=dt=>{
    const elapsed=clamp(dt,0,.1);
    updateLift(elapsed);
    const raised=root.liftHeight>loweredGap;
    roller.running=root.running&&!raised;
    roller.update(elapsed);
    if(root.running&&raised){
      phase=(phase+speed*elapsed)%linkPitch;
      for(const flight of flights) flight.position.z=phase;
    }
  };
  root.reset=()=>{
    resetLift();phase=0;
    for(const flight of flights) flight.position.z=0;
  };
  return root.optimize();
}

export default createChainLiftTransfer;
