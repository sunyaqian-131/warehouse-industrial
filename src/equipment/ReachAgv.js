import {BufferGeometry, Float32BufferAttribute, Mesh} from 'three';
import {referenceKit,roundedDeck} from './referenceParts.js';
import {clamp,finite} from '../parameters.js';
import asset from '../assets/stackerAgvShellAsset.js';

export function createReachAgv(options={}) {
  const kit=referenceKit('ReachAgv',{width:.96,bodyLength:.92,mastHeight:1.90,reachStroke:.36,reachSpeed:.18,
    forkLength:1.15,forkSpacing:.54,stroke:1.12,liftSpeed:.28,travelRange:1.5,travelSpeed:.42},options,
    {green:0xeeeeec,load:0x444649,dark:0x25272a,orange:0xe79742});
  const {root,group,box,cyl,bevel,materials,parameters:p}=kit;
  const {width:w,bodyLength:l,mastHeight:h,forkSpacing:spacing,forkLength:reach}=p;
  if(w<.6||l<.6||h<1.4||spacing+.14>w||spacing<.27||reach<.48||p.stroke+.40>h||p.reachStroke>reach*.53)
    throw new RangeError('门架、货叉或举升行程超出装配范围');
  const cart=group('Chassis');cart.userData.dynamic=true;
  const mast=group('ReachMast',cart);
  const lift=group('ForkCarriage',mast),wheels=[];
  root.userData.provisional=true;
  root.userData.previewDirection=[-1.45,.66,1.25];
  roundedDeck(kit,'rubber',[0,.028,0],[l*.99,.042,w*.99],.09,cart);
  roundedDeck(kit,'dark',[0,.069,0],[l,.169,w],.085,cart);
  roundedDeck(kit,'dark',[l*.22,.236,0],[l*.49,.88,w*.96],.048,cart);
  const data=asset.parts[0].meshes[0],geometry=new BufferGeometry();
  for(const [key,source,size] of [['position',data.positions,3],['normal',data.normals,3],['uv',data.uv,2]]){
    const values=new Float32Array(Uint8Array.from(atob(source),c=>c.charCodeAt(0)).buffer);
    geometry.setAttribute(key,new Float32BufferAttribute(values,size));
  }
  materials.green.emissive.setHex(0);materials.green.roughness=.40;
  const shell=new Mesh(geometry,materials.green);
  shell.scale.set(l/.85,.89,w/.86);shell.position.set(-l*.034,.208,0);cart.add(shell);
  roundedDeck(kit,'dark',[-l*.065,1.005,0],[l*.81,.126,w*.947],.090,cart);
  const consoleBase=bevel('load',[-l*.16,1.142,0],[.174,.038,.231],.009,cart);
  consoleBase.rotation.z=.30;
  const screen=bevel('steel',[-l*.166,1.162,0],[.140,.004,.19],.001,cart);
  screen.rotation.z=.30;
  // Sloped shoulder lights follow the curved maintenance cover.
  for(const side of [-1,1]){
    const light=bevel('steel',[-l*.445,.979,side*w*.335],[.009,.076,.024],.003,cart);
    light.rotation.z=-.52;
  }
  materials.beacon=materials.green.clone();
  materials.beacon.color.setHex(0x4ecc35);materials.beacon.emissive.setHex(0x185608);
  const mastX=l*.43;
  const wheel=(x,z,r,thickness)=>{
    const hub=group('Wheel',cart,[x,r,z]);
    cyl(x>0?'orange':'rubber',[0,0,0],r,thickness,'z',hub,16);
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
    box('steel',[mastX+p.reachStroke*.50,.098,side*w*.394],
      [p.reachStroke+.16,.043,.035],cart);
    bevel('dark',[mastX,.155,postZ],[.16,.14,.095],.008,mast);
    box('dark',[mastX,h*.524,postZ],[.124,h*.925,.083],mast);
    box('steel',[mastX+.049,h*.535,postZ-side*.041],[.018,h*.88,.025],mast);
    box('rubber',[mastX+.061,h*.55,postZ-side*.086],[.016,h*.83,.016],mast);
    cyl('dark',[mastX,h-.067,postZ-side*.068],.047,.030,'z',mast);
    // Heel and tapered blade belong to the lifting carriage.
    bevel('load',[mastX+.089,.245,z],[.052,.23,.094],.004,lift);
    const blade=kit.profile('load',[[-.056,0],[.056,0],[.056,.036],[-.056,.036]],reach*.78,lift);
    blade.position.set(mastX+.07,.115,z);
    const tip=kit.profile('load',[[0,0],[reach*.22,0],[reach*.22,.012],[0,.036]],.112,lift);
    tip.rotation.y=Math.PI/2;tip.position.set(mastX+.07+reach*.78,.115,z+.056);
  }
  bevel('dark',[mastX,h-.064,0],[.16,.128,w*.84],.010,mast);
  box('dark',[mastX,h-.245,0],[.065,.049,w*.73],mast);
  box('dark',[mastX+.068,.29,0],[.058,.105,w*.77],lift);
  // Navigation scanner and emergency stops on the fixed body.
  const scannerX=l*.13;
  box('dark',[scannerX,1.308,0],[.058,.37,.063],cart);
  bevel('dark',[scannerX,1.50,0],[.180,.035,.176],.006,cart);
  cyl('steel',[scannerX,1.538,0],.058,.046,'y',cart);
  cyl('beacon',[scannerX,1.566,0],.053,.010,'y',cart);
  cyl('dark',[scannerX,1.58,0],.051,.015,'y',cart);
  cyl('red',[scannerX,1.618,0],.038,.060,'y',cart);
  cyl('dark',[scannerX,1.654,0],.047,.009,'y',cart);
  for(const side of [-1,1]){
    cyl('dark',[-l*.09,1.118,side*w*.433],.021,.010,'y',cart);
    cyl('red',[-l*.09,1.132,side*w*.433],.017,.018,'y',cart);
  }
  root.reachPosition=root.targetReach=0;
  root.setReach=value=>{root.targetReach=clamp(finite(value),0,p.reachStroke);};
  root.parts={cart,mast,lift,wheels};root.travelPosition=root.targetTravel=root.liftHeight=root.targetLift=0;
  root.setTravel=v=>{root.targetTravel=clamp(finite(v),-p.travelRange,p.travelRange);};
  root.setLift=v=>{root.targetLift=clamp(finite(v),0,p.stroke);};
  root.update=dt=>{
    dt=clamp(finite(dt),0,.1);
    const dx=clamp(root.targetTravel-root.travelPosition,-dt*p.travelSpeed,dt*p.travelSpeed);
    cart.position.x=root.travelPosition+=dx;
    for(const {hub,r} of wheels)hub.rotation.z-=dx/r;
    mast.position.x=root.reachPosition+=clamp(root.targetReach-root.reachPosition,-dt*p.reachSpeed,dt*p.reachSpeed);
    lift.position.y=root.liftHeight+=clamp(root.targetLift-root.liftHeight,-dt*p.liftSpeed,dt*p.liftSpeed);
  };
  root.reset=()=>{mast.position.x=root.reachPosition=root.targetReach=0;cart.position.x=lift.position.y=root.travelPosition=root.targetTravel=root.liftHeight=root.targetLift=0;
    wheels.forEach(({hub})=>hub.rotation.z=0);};
  return root.optimize();
}

