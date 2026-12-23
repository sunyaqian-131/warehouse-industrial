import {BufferGeometry, Float32BufferAttribute, Mesh} from 'three';
import {referenceKit,roundedDeck} from './referenceParts.js';
import {clamp,finite} from '../parameters.js';
import asset from '../assets/stackerAgvShellAsset.js';

export function createStackerAgv(options={}) {
  const kit=referenceKit('StackerAgv',{width:.86,bodyLength:.85,mastHeight:1.76,
    forkLength:1.08,forkSpacing:.51,stroke:1.12,liftSpeed:.28,travelRange:1.5,travelSpeed:.42},options,
    {green:0x21bbbe,load:0x797d7f,dark:0x323537});
  const {root,group,box,cyl,bevel,materials,parameters:p}=kit;
  const {width:w,bodyLength:l,mastHeight:h,forkSpacing:spacing,forkLength:reach}=p;
  if(w<.6||l<.6||h<1.4||spacing+.14>w||spacing<.27||reach<.48||p.stroke+.40>h)
    throw new RangeError('门架、货叉或举升行程超出装配范围');
  const cart=group('Chassis');cart.userData.dynamic=true;
  const lift=group('ForkCarriage',cart),wheels=[];
  root.userData.provisional=true;
  root.userData.previewDirection=[-1.45,.66,1.25];
  roundedDeck(kit,'rubber',[0,.028,0],[l*.99,.042,w*.99],.09,cart);
  roundedDeck(kit,'dark',[0,.069,0],[l,.169,w],.085,cart);
  roundedDeck(kit,'load',[l*.22,.236,0],[l*.52,.91,w*.98],.05,cart);
  const data=asset.parts[0].meshes[0],geometry=new BufferGeometry();
  for(const [key,source,size] of [['position',data.positions,3],['normal',data.normals,3],['uv',data.uv,2]]){
    const values=new Float32Array(Uint8Array.from(atob(source),c=>c.charCodeAt(0)).buffer);
    geometry.setAttribute(key,new Float32BufferAttribute(values,size));
  }
  materials.green.emissive.setHex(0);materials.green.roughness=.34;
  const shell=new Mesh(geometry,materials.green);
  shell.scale.set(l/.85,1,w/.86);shell.position.set(-l*.034,.208,0);cart.add(shell);
  // Sloped shoulder lights follow the curved maintenance cover.
  for(const side of [-1,1]){
    const light=bevel('steel',[-l*.445,1.026,side*w*.335],[.009,.076,.024],.003,cart);
    light.rotation.z=-.52;
  }
  materials.beacon=materials.green.clone();
  materials.beacon.color.setHex(0x4ecc35);materials.beacon.emissive.setHex(0x185608);
  const mastX=l*.43;
  const wheel=(x,z,r,thickness)=>{
    const hub=group('Wheel',cart,[x,r,z]);
    cyl('rubber',[0,0,0],r,thickness,'z',hub,16);
    wheels.push({hub,r});
  };
  wheel(-l*.22,0,.087,.07);
  for(const side of [-1,1]){
    const z=side*spacing/2;
    // Fixed outriggers taper around the load rollers at the tips.
    const legStart=l*.36,legEnd=mastX+reach*.93,rollerX=legEnd-.055;
    box('load',[(legStart+rollerX-.055)/2,.067,z],[rollerX-.055-legStart,.071,.097],cart);
    for(const edge of [-1,1])
      bevel('load',[rollerX,.063,z+edge*.045],[.105,.055,.012],.004,cart);
    wheel(rollerX,z,.043,.072);
    // The upright channels and simplified lift chain stay inside the mast.
    const postZ=side*w*.363;
    cyl('dark',[mastX,h-.005,postZ],.028,.014,'y',cart);
    cyl('beacon',[mastX,h+.010,postZ],.022,.020,'y',cart);
    box('dark',[mastX,h*.51,postZ],[.094,h*.96,.071],cart);
    box('steel',[mastX+.044,h*.50,postZ-side*.034],[.021,h*.93,.024],cart);
    box('rubber',[mastX+.055,h*.52,postZ-side*.084],[.013,h*.88,.014],cart);
    cyl('dark',[mastX,h-.065,postZ-side*.068],.045,.025,'z',cart);
    // Heel and tapered blade belong to the lifting carriage.
    bevel('load',[mastX+.089,.245,z],[.052,.23,.094],.004,lift);
    const blade=kit.profile('load',[[-.056,0],[.056,0],[.056,.036],[-.056,.036]],reach*.78,lift);
    blade.position.set(mastX+.07,.115,z);
    const tip=kit.profile('load',[[0,0],[reach*.22,0],[reach*.22,.012],[0,.036]],.112,lift);
    tip.rotation.y=Math.PI/2;tip.position.set(mastX+.07+reach*.78,.115,z+.056);
  }
  box('dark',[mastX,h-.052,0],[.12,.082,w*.79],cart);
  box('dark',[mastX+.068,.29,0],[.058,.105,w*.77],lift);
  // Operator display and emergency stop.
  bevel('dark',[mastX-.122,1.23,0],[.037,.138,.214],.005,cart);
  box('blue',[mastX-.143,1.23,0],[.006,.107,.182],cart);
  box('dark',[mastX-.083,1.17,0],[.079,.041,.041],cart);
  cyl('yellow',[l*.31,1.035,w*.489],.034,.012,'z',cart);
  cyl('red',[l*.31,1.035,w*.502],.022,.021,'z',cart);
  cyl('steel',[mastX,h+.016,0],.059,.032,'y',cart);
  cyl('dark',[mastX,h+.039,0],.049,.016,'y',cart);
  root.parts={cart,lift,wheels};root.travelPosition=root.targetTravel=root.liftHeight=root.targetLift=0;
  root.setTravel=v=>{root.targetTravel=clamp(finite(v),-p.travelRange,p.travelRange);};
  root.setLift=v=>{root.targetLift=clamp(finite(v),0,p.stroke);};
  root.update=dt=>{
    dt=clamp(finite(dt),0,.1);
    const dx=clamp(root.targetTravel-root.travelPosition,-dt*p.travelSpeed,dt*p.travelSpeed);
    cart.position.x=root.travelPosition+=dx;
    for(const {hub,r} of wheels)hub.rotation.z-=dx/r;
    lift.position.y=root.liftHeight+=clamp(root.targetLift-root.liftHeight,-dt*p.liftSpeed,dt*p.liftSpeed);
  };
  root.reset=()=>{cart.position.x=lift.position.y=root.travelPosition=root.targetTravel=root.liftHeight=root.targetLift=0;
    wheels.forEach(({hub})=>hub.rotation.z=0);};
  return root.optimize();
}

