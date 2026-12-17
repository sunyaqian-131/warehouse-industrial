import {Mesh, SphereGeometry} from 'three';
import {referenceKit, stackerMast} from './referenceParts.js';
import {estop, lampMaterial} from './detailParts.js';

export function createToteStacker(options = {}) {
  const k = referenceKit('ToteStacker',{length:2.48,width:1.14,height:5.8},options,{orange:0xf08326,load:0xcbd0d3});
  stackerMast(k,'orange',true);
  const {box,cyl,group,root,materials,parameters:{length:l,width:w,height:h}}=k;
  const frame=group('ToteCarriage',root,[l*.35,h*.19,0]);
  for(const x of [-l*.15,l*.15]) for(const z of [-w*.36,w*.36]){
    box('steel',[x,h*.16,z],[.055,h*.32,.055],frame);
  }
  for(const y of [-.033,h*.32+.033]) box('load',[0,y,0],[l*.34,.066,w*.77],frame);
  box('load',[-l*.11,h*.157,0],[l*.14,h*.30,w*.56],frame);
  box('dark',[l*.07,.043,0],[l*.16,.075,w*.56],frame);
  for(const z of [-w*.25,w*.25]) box('orange',[l*.10,.12,z],[l*.29,.044,.063],frame);
  // 沉窗式操作面板：边框、屏幕、带钢圈指示灯与急停，取代外挂电表箱与散装按钮。
  box('dark',[l*.151,.05,0],[.004,.06,w*.30],frame);
  box('blue',[l*.1522,.05,0],[.0035,.044,w*.26],frame);
  for(const [y,hex] of [[.038,0x2ae587],[.068,0xf0a12c]]){
    cyl('steel',[l*.1545,y,w*.20],.011,.004,'x',frame,10);
    const dome=new Mesh(new SphereGeometry(1,8,3),materials[lampMaterial(k,hex)]);
    dome.scale.set(.003,.009,.009);
    dome.position.set(l*.1556,y,w*.20);
    frame.add(dome);
  }
  estop(k,{pos:[l*.1555,.053,-w*.20],axis:'x',radius:.014,parent:frame});
  root.parts.carriage=frame;
  return root.optimize();
}

export default createToteStacker;
