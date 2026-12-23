import {mountOperatorDisplay} from './operatorDisplay.js';
import {BufferGeometry, Float32BufferAttribute, Mesh} from 'three';
import {referenceKit,roundedDeck} from './referenceParts.js';
import {clamp,finite} from '../parameters.js';
import multiwayShell from '../assets/stackerAgvShellAsset.js';
import haitianShell from '../assets/haitianStackerShellAsset.js';

export function createStackerAgv(options={}) {
  return assembleStacker(options,multiwayShell);
}

export function createHaitianStackerAgv(options={}){
  return assembleStacker(options,haitianShell);
}

function assembleStacker(options,asset){
  const haitian=asset===haitianShell;
  const kit=referenceKit(haitian?'HaitianStackerAgv':'StackerAgv',{width:.81,bodyLength:.85,mastHeight:1.93,
    forkLength:1.08,forkSpacing:.51,stroke:1.12,liftSpeed:.28,travelRange:1.5,travelSpeed:.42,bodyDepthScale:haitian ? .56 : .76,bodyWidthScale:haitian ? .91 : 1},options,
    {green:0x24c4c7,load:haitian?0x43474a:0x797d7f,dark:haitian?0x25292d:0x323537});
  const {root,group,box,cyl,bevel,materials,parameters:p}=kit;
  const {width:w,bodyLength:l,mastHeight:h,forkSpacing:spacing,forkLength:reach}=p;
  if(p.bodyDepthScale<.52||p.bodyDepthScale>1||p.bodyWidthScale<.82||p.bodyWidthScale>1||w<.6||l<.6||h<1.4||spacing+.14>w||spacing<.27||reach<.48||p.stroke+.40>h)
    throw new RangeError('门架、货叉或举升行程超出装配范围');
  const cart=group('Chassis');cart.userData.dynamic=true;
  const mastX=l*.43;
  const housing=group('BodyHousing',cart,[mastX*(1-p.bodyDepthScale),0,0]);
  housing.scale.set(p.bodyDepthScale,1,p.bodyWidthScale);
  const lift=group('ForkCarriage',cart),wheels=[];
  root.userData.provisional=true;
  root.userData.previewDirection=[-1.45,.66,1.25];
  roundedDeck(kit,'dark',[l*.18,.072,0],[l*.58,.166,w*.88],.06,housing);
  roundedDeck(kit,'load',[l*.30,.236,0],[l*.37,.92,w*.76],.05,housing);
  root.userData.source=haitian?'models/haitian-stacker-shell.blend':'models/stacker-agv-shell.blend';
  root.userData.forkHeightControl=true;
  materials.green.emissive.setHex(0);
  materials.green.roughness=.34;
  const shellMaterials={turquoise:materials.green,graphite:materials.dark,rubber:materials.rubber};
  for(const name of haitian?['ivory','lettering']:['coverSeam','lettering','sidePanel']){
    const values=asset.materials[name];
    const material=materials.green.clone();
    material.color.fromArray(values.color);
    material.roughness=values.roughness;
    material.metalness=values.metalness;
    shellMaterials[name]=material;
  }
  for(const data of asset.parts[0].meshes){
    const geometry=new BufferGeometry();
    for(const [key,source,size] of [['position',data.positions,3],['normal',data.normals,3],['uv',data.uv,2]]){
      const values=new Float32Array(Uint8Array.from(atob(source),c=>c.charCodeAt(0)).buffer);
      geometry.setAttribute(key,new Float32BufferAttribute(values,size));
    }
    const shell=new Mesh(geometry,shellMaterials[data.material]);
    shell.scale.set(l/.85,1.16,w/.86);
    shell.position.set(-l*.034,.208,0);
    housing.add(shell);
  }
  materials.beacon=materials.green.clone();
  materials.beacon.color.setHex(0x4ecc35);materials.beacon.emissive.setHex(0x185608);
  const wheel=(x,z,r,thickness)=>{
    const hub=group('Wheel',cart,[x,r,z]);
    cyl('rubber',[0,0,0],r,thickness,'z',hub,16);
    wheels.push({hub,r});
  };
  wheel(housing.position.x-l*.22*p.bodyDepthScale,0,.087,.07);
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
    if(!haitian)cyl('dark',[mastX,h-.005,postZ],.028,.014,'y',cart);
    if(!haitian)cyl('beacon',[mastX,h+.010,postZ],.022,.020,'y',cart);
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
  // Operator controls and signals are fitted to each body.
  if(haitian){
    box('dark',[mastX-.020,h-.224,0],[.100,.169,w*.72],cart);
    for(const z of [-w*.095,w*.095])
      bevel('beacon',[mastX-.077,h-.244,z],[.019,.032,.033],.004,cart);
    const screen=bevel('load',[-l*.365,1.207,-w*.177],[.155,.030,.204],.008,housing);
    screen.rotation.z=.69;
    mountOperatorDisplay(housing,[-l*.377,1.221,-w*.177],.163,.120,.69);
    for(const [color,z] of [['red',.118],['yellow',.183],['beacon',.246]]){
      const socket=cyl('dark',[-l*.377,1.195,w*z],.027,.011,'y',housing,12);
      const cap=cyl(color,[-l*.384,1.204,w*z],.019,.013,'y',housing,12);
      socket.rotation.z=cap.rotation.z=.69;
    }
  }else{
    bevel('dark',[mastX-.122,1.385,0],[.037,.138,.214],.005,housing);
    mountOperatorDisplay(housing,[mastX-.142,1.385,0],.180,.103);
    box('dark',[mastX-.083,1.325,0],[.079,.041,.041],housing);
    cyl('yellow',[l*.20,1.19,w*.453],.034,.012,'z',housing);
    cyl('red',[l*.20,1.19,w*.466],.022,.021,'z',housing);
    cyl('steel',[mastX,h+.016,0],.059,.032,'y',cart);
    cyl('dark',[mastX,h+.039,0],.049,.016,'y',cart);
  }
  root.parts={cart,housing,lift,wheels};root.travelPosition=root.targetTravel=root.liftHeight=root.targetLift=0;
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



