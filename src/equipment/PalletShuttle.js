import {BufferGeometry, Float32BufferAttribute, Mesh} from 'three';
import {referenceKit, roundedDeck} from './referenceParts.js';
import {finite, clamp} from '../parameters.js';
import guideAsset from '../assets/palletShuttleGuideAsset.js';

const decode = data => new Float32Array(Uint8Array.from(atob(data), c=>c.charCodeAt(0)).buffer);
export function createPalletShuttle(options = {}) {
  const k=referenceKit('PalletShuttle',{length:1.19,width:.99,height:.19,stroke:.035,travelRange:3,travelSpeed:.45,liftSpeed:.025},options,{
    yellow:0xffc629,dark:0x242629,orange:0xf8a21b,load:0xe5e5dc,green:0x38514a,red:0xd52321,
  });
  const {root,box,cyl,bevel,group,materials,parameters:p}=k;
  const {length:l,width:w,height:h}=p;
  if(l<.8||w<.65||h<.13||p.stroke>h*.4)throw new RangeError('车体尺寸或顶升行程超出装配范围');
  const chassis=group('Chassis'),lift=group('LiftAssembly',chassis),railWheels=group('RailWheels',chassis);
  const wheels=[];
  materials.yellow.setValues({metalness:.12,roughness:.43});
  materials.dark.setValues({metalness:.04,roughness:.69});
  materials.green.emissive.setHex(0);
  root.userData.construction='blender-hybrid';
  root.userData.source='models/pallet-shuttle-guide.blend';
  root.userData.provisional=true;
  root.userData.previewDirection=[1.5,1.15,1.2];
  bevel('dark',[0,h*.22,0],[l*.90,h*.28,w*.70],.006,chassis);
  bevel('yellow',[0,h*.6675,0],[l*.91,h*.275,w*.94],.005,chassis);
  // Folded side walls and slim lower steel lip.
  for(const z of [-1,1]){
    bevel('yellow',[0,h*.71,z*w*.455],[l*.92,h*.40,w*.025],.003,chassis);
    box('dark',[0,h*.49,z*w*.465],[l*.90,h*.055,w*.013],chassis);
    for(const x of [-.30,.30]){
      const wheel=group('DriveWheel',railWheels,[l*x,h*.23,z*w*.404]);
      cyl('dark',[0,0,0],h*.23,w*.042,'z',wheel,24);
      cyl('steel',[0,0,z*w*.023],h*.14,w*.003,'z',wheel,20);
      wheels.push(wheel);
    }
  }
  // Thin lift surface, two raised non-slip runners and a removable center panel.
  roundedDeck(k,'yellow',[0,h*.86,0],[l*.895,h*.065,w*.90],.007,lift);
  bevel('yellow',[-l*.045,h*.912,0],[l*.69,h*.025,w*.52],.002,lift);
  for(const z of [-1,1]){
    bevel('yellow',[-l*.025,h*.92,z*w*.365],[l*.865,h*.14,w*.154],.004,lift);
    roundedDeck(k,'dark',[-l*.034,h*.996,z*w*.365],[l*.82,h*.012,w*.12],.003,lift);
  }
  for(const x of [-.21,.19])for(const z of [-.16,.16])
    roundedDeck(k,'dark',[l*x,h*.928,w*z],[l*.045,.0015,w*.007],.002,lift);
  // Front rubber impact bar and recessed control fascia.
  for(const side of [-1,1]){
    bevel('yellow',[side*l*.462,h*.50,0],[l*.034,h*.58,w*.66],.003,chassis);
    bevel('dark',[side*l*.48,h*.81,0],[l*.043,h*.19,w*.68],.006,chassis);
    box('dark',[side*l*.482,h*.245,0],[l*.025,h*.055,w*.65],chassis);
  }
  for(const [z,r] of [[-.16,.012],[-.065,.010],[.035,.006],[.075,.005],[.12,.006],[.183,.012]]){
    cyl('dark',[l*.489,h*.52,w*z],r*1.27,.005,'x',chassis,20);
    cyl(z>.17?'red':z<-.1?'dark':'load',[l*.493,h*.52,w*z],r,.004,'x',chassis,20);
  }
  // Blender brackets share geometry and material across all four corners.
  const shared=guideAsset.parts[0].meshes.map(m=>{
    const g=new BufferGeometry();
    for(const [key,data] of Object.entries({position:m.positions,normal:m.normals,uv:m.uv}))
      g.setAttribute(key,new Float32BufferAttribute(decode(data),key==='uv'?2:3));
    return {geometry:g,material:materials[m.material]};
  });
  const guides=group('GuideBrackets',chassis);
  for(const x of [-1,1])for(const z of [-1,1]){
    for(const m of shared){
      const mesh=new Mesh(m.geometry,m.material);
      mesh.position.set(x*l*.447,h*.68,z*w*.464);
      mesh.rotation.y=x>0?0:Math.PI;guides.add(mesh);
    }
    cyl('dark',[x*l*.463,h*.43,z*w*.427],.018,.012,'x',chassis,16);
  }
  root.parts={chassis,lift,railWheels,wheels};
  root.liftHeight=root.targetLift=root.travelPosition=root.targetTravel=0;
  root.setLift=value=>{root.targetLift=clamp(finite(value),0,p.stroke);root.demoRunning=false;};
  root.setTravel=value=>{root.targetTravel=clamp(finite(value),-p.travelRange,p.travelRange);root.demoRunning=false;};
  root.reset=()=>{root.liftHeight=root.targetLift=root.travelPosition=root.targetTravel=0;lift.position.y=chassis.position.x=0;wheels.forEach(o=>o.rotation.z=0);root.demoRunning=false;};
  let stage=0;
  root.demo=()=>{root.reset();stage=0;root.demoRunning=true;root.targetLift=p.stroke;};
  root.update=dt=>{
    dt=clamp(finite(dt),0,.1);
    const old=root.travelPosition;
    root.liftHeight+=clamp(root.targetLift-root.liftHeight,-p.liftSpeed*dt,p.liftSpeed*dt);
    root.travelPosition+=clamp(root.targetTravel-root.travelPosition,-p.travelSpeed*dt,p.travelSpeed*dt);
    lift.position.y=root.liftHeight;chassis.position.x=root.travelPosition;
    wheels.forEach(o=>o.rotation.z-=(root.travelPosition-old)/(h*.23));
    if(root.demoRunning&&root.liftHeight===root.targetLift&&root.travelPosition===root.targetTravel){
      if(stage===0){root.targetTravel=Math.min(p.travelRange,l*1.1);stage++;}
      else if(stage===1){root.targetLift=0;stage++;}
      else if(stage===2){root.targetTravel=0;stage++;}
      else root.demoRunning=false;
    }
  };
  return root.optimize();
}
export default createPalletShuttle;



