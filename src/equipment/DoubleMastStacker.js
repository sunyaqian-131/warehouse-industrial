import {kit} from '../core.js';
import {spec,positive,clamp,finite} from '../parameters.js';
import {createLoadCarriage} from './LoadCarriage.js';
/** 双立柱堆垛机。所有运动直接改变Object3D，不依赖文件或预烘焙动画。 */
export function createDoubleMastStacker(options={}){
 const p=spec('crane',options);positive(p,['height','mastSpacing','travelSpeed','liftSpeed','forkSpeed']);
 if(p.travelMin>p.travelMax||p.liftMin>p.liftMax||p.liftMax+.9>p.height)throw Error('运动范围与整机高度不匹配');
 const {root,box,cyl: cylinder,group,bevel}=kit('DoubleMastStacker',p),travel=group('CraneTravel'),h=p.height;
 const overview=p.detail!=='full';
 const cyl=(material,position,radius,length,axis,parent)=>cylinder(material,position,radius,length,axis,parent,overview?8:16);
 const structure=(material,position,size,radius)=>overview
   ? box(material,position,size,travel)
   : bevel(material,position,size,radius,travel);
 for(const x of[-p.mastSpacing/2,p.mastSpacing/2]){
  structure('orange',[x,(h+.65)/2,0],[.22,h-.65,.35],.009);box('steel',[x,(h+.7)/2,.19],[.08,h-.7,.025],travel);
  box('steel',[x,.35,0],[.65,.26,.55],travel);cyl('dark',[x,.34795,0],.2,.16,'z',travel);
  box('steel',[x,h-.2,0],[.4,.25,.5],travel);
  if(!overview)for(const z of [-.14,.05]){
    cyl('steel',[x,h-.023,z],.029,.104,'y',travel);
    cyl('dark',[x,h+.055,z],.089,.07,'y',travel);
    cyl('steel',[x,h+.099,z],.028,.018,'y',travel);
  }
 }
 structure('orange',[0,.65,0],[p.mastSpacing+.5,.25,.65],.012);box('orange',[0,h-.25,0],[p.mastSpacing-.4,.25,.5],travel);
 const half=p.mastSpacing/2;
 // A pair of return runs connects each carriage lug to its winding drum.
 for(const side of [-1,1]){
   const x=side*half;
   const pulleyX=x-side*.14;
   const pulleyY=h-.29;
   box('orange',[x,.87,0],[.30,.19,.44],travel);
   if(!overview)for(const offset of [-.10,.10]){
     cyl('steel',[x+offset,.876,.23],.025,.026,'z',travel);
   }
   box('dark',[pulleyX,pulleyY,.28],[.40,.34,.06],travel);
   cyl('steel',[pulleyX,pulleyY,.351],.147,.08,'z',travel);
   cyl('dark',[pulleyX,pulleyY,.402],.051,.036,'z',travel);
   cyl('dark',[x,(pulleyY+.95)/2,.35],.009,pulleyY-.95,'y',travel);
   cyl('steel',[x+side*.12,.95,.21],.046,.17,'z',travel);
   box('orange',[x,1.02,.22],[.23,.36,.10],travel);
   cyl('steel',[x+side*.12,.95,.35],.115,.18,'z',travel);
   if(!overview)for(const z of [.26,.45]) cyl('dark',[x+side*.12,.95,z],.146,.018,'z',travel);
   if(!overview)for(let i=0;i<10;i++) cyl('dark',[x+side*.12,.95,.28+.016*i],.121,.008,'z',travel);
   box('steel',[x,.35,.29],[.37,.31,.10],travel);
   cyl('dark',[x,.35,.36],.128,.05,'z',travel);
 }
 structure('load',[-half,1.58,-.37],[.58,.88,.39],.016);
 box('dark',[-half,1.58,-.57],[.545,.84,.016],travel);
 box('load',[-half,1.58,-.584],[.532,.828,.012],travel);
 if(!overview)box('dark',[-half+.19,1.59,-.61],[.023,.136,.04],travel);
 if(!overview)for(let i=0;i<6;i++) box('dark',[-half,1.26+i*.026,-.593],[.29,.009,.007],travel);
 cyl('dark',[half,.35,.56],.136,.36,'z',travel);
 if(!overview)for(let i=0;i<9;i++) cyl('steel',[half,.35,.405+i*.036],.142,.009,'z',travel);
 box('dark',[half,.506,.55],[.18,.072,.15],travel);
 const lift=group('LiftCarriage',travel);
 const detail=overview?'overview':'full';
 const carriage=createLoadCarriage({detail,...options.carriage,mastSpacing:p.mastSpacing,includeFork:true,fork:options.fork});
 lift.add(carriage);
 const fork=carriage.parts.fork;
 const ropes=[];for(const x of[-p.mastSpacing/2,p.mastSpacing/2]){const rope=cyl('dark',[x-Math.sign(x)*.29,0,.35],.009,1,'y',travel);rope.userData.dynamic=true;ropes.push(rope);}
 const state={x:clamp(p.initialX,p.travelMin,p.travelMax),y:clamp(p.initialLift,p.liftMin,p.liftMax),fork:0,paused:false};let target={x:state.x,y:state.y,fork:0};
 function apply(){travel.position.x=state.x;lift.position.y=state.y;fork.setExtension(state.fork);for(const r of ropes){const end=state.y+.65;r.position.y=(h-.29+end)/2;r.scale.y=h-.29-end;}}
 root.setTarget=(next={})=>{for(const v of Object.values(next))finite(v);const x=clamp(next.x??target.x,p.travelMin,p.travelMax),y=clamp(next.y??target.y,p.liftMin,p.liftMax),f=clamp(next.fork??target.fork,-fork.maxExtension,fork.maxExtension);
  if(Math.abs(state.fork)>.005&&(Math.abs(x-state.x)>.005||Math.abs(y-state.y)>.005))throw Error('请先收回货叉，再行走或升降');target={x,y,fork:f};return {...target};};
 root.update=dt=>{dt=clamp(dt,0,.1);if(state.paused)return;const approach=(a,b,s)=>a+Math.max(-s,Math.min(s,b-a));if(Math.abs(state.fork)<.005){state.x=approach(state.x,target.x,p.travelSpeed*dt);state.y=approach(state.y,target.y,p.liftSpeed*dt);}const settled=Math.abs(state.x-target.x)<.005&&Math.abs(state.y-target.y)<.005;state.fork=approach(state.fork,settled?target.fork:0,p.forkSpeed*dt);apply();};
 root.reset=()=>{Object.assign(state,{x:clamp(p.initialX,p.travelMin,p.travelMax),y:clamp(p.initialLift,p.liftMin,p.liftMax),fork:0,paused:false});target={x:state.x,y:state.y,fork:0};apply();};
 root.state=state;root.parts={travel,lift,carriage,fork,ropes};root.getTarget=()=>({...target});apply();return root.optimize();
}
export default createDoubleMastStacker;
