import {referenceKit} from './referenceParts.js';

export function createBeltConveyor(options = {}) {
  const k = referenceKit('BeltConveyor',{length:3.1,width:.84,height:.87},options,{dark:0x25292b});
  const {root,box,cyl,parameters:{length:l,width:w,height:h}}=k;
  const radius=Math.min(.056,l*.08,h*.10), beltWidth=w*.9;
  for(const side of [-1,1]){
    const z=side*w*.49;
    k.bevel('blue',[0,h-radius,z],[l+.10,.082,.034],.005);
    for(const x of [-l*.38,l*.38]){
      k.bevel('blue',[x,(h-radius-.021)/2,z],[.049,h-radius-.061,.049],.003);
      box('dark',[x,.018,z],[.09,.036,.09]);
    }
  }
  for(const x of [-l*.38,l*.38]) box('blue',[x,h*.23,0],[.038,.045,w*.93]);
  for(const x of [-l/2,l/2]) cyl('dark',[x,h-radius,0],radius,beltWidth,'z');
  // Belt spans end at the roller axes. Slightly slimmer than the end wraps.
  for(const y of [h-.008,h-2*radius+.008]) box('dark',[0,y,0],[l,.012,beltWidth-.004]);
  cyl('blue',[l*.44,h*.77,w*.57],.082,.19,'z');
  cyl('blue',[l*.44,h*.77,w*.697],.070,.085,'z');
  return root.optimize();
}

export default createBeltConveyor;
