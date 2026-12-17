import {referenceKit, stackerMast} from './referenceParts.js';
import {dragChain} from './detailParts.js';

export function createSingleMastStacker(options = {}) {
  const k = referenceKit('SingleMastStacker',{length:2.85,width:1.27,height:9.4},options,{orange:0x8f3031});
  stackerMast(k,'orange');
  const {box,cyl,group,root,parameters:{length:l,width:w,height:h}}=k;
  const carriage=group('Carriage',root,[l*.07,h*.09,0]);
  box('orange',[0,.17,0],[l*.24,.31,w*.58],carriage);
  for(const z of [-w*.23,w*.23]){
    box('yellow',[l*.255,.055,z],[l*.52,.11,w*.15],carriage);
    cyl('steel',[-l*.095,.27,z],.092,.07,'z',carriage);
  }
  // 抱柱滚轮组：连接臂从滑架探到立柱，上下两对钢轮夹住柱身两侧。
  for(const z of [-w*.185,w*.185]){
    box('steel',[-l*.16,.17,z],[l*.08,.05,w*.05],carriage);
    for(const y of [.05,.29]) cyl('steel',[-l*.22,y,z],.04,.07,'x',carriage,12);
  }
  // 立柱两侧的提升链条与顶部链轮。
  for(const z of [-w*.26,w*.26]){
    box('dark',[-l*.2025,h*.5,z],[.022,h*.85,.028],root);
    cyl('dark',[-l*.2025,h*.94,z],.055,.03,'z',root,14);
  }
  // 行走Base旁的地面拖链。
  dragChain(k,{pos:[-l*.15,.021,w*.52],length:l*.7,parent:root});
  root.parts.carriage=carriage;
  return root.optimize();
}

export default createSingleMastStacker;
