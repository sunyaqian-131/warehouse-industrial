import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';
import {referenceKit} from './referenceParts.js';
import {finite,clamp} from '../parameters.js';
import supportAsset from '../assets/rgvGuideSupportAsset.js';
const decode=s=>new Float32Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);

export function createRailGuidedVehicle(options={}) {
  const length=options.length??1.55,width=options.width??1.30,height=options.height??.33;
  const defaults={length,width,height,trackLength:length*2.26,railGauge:width*.70,
    wheelDiameter:height*.34,wheelBase:length*.68,speed:.45};
  const k=referenceKit('RailGuidedVehicle',defaults,options,{yellow:0xf6cc18,dark:0x282b2d,red:0xc83026,green:0x23704b,orange:0xd19720});
  const {root,group,box,bevel,cyl,materials,parameters:p}=k;
  const {length:l,width:w,height:h,railGauge:g,wheelDiameter:d,wheelBase:b,trackLength:t}=p;
  const r=d/2,railTop=.0705,axleY=railTop+r,bodyBottom=railTop+d+.012;
  if(l<.8||w<.65||h<.22||t<l+.10||g+.056>w*.894||g<w*.5||b+d>l*.94||d>h*.48)
    throw new RangeError('轨道、轮组或箱体尺寸超出装配范围');
  p.travelRange=(t-l*.99)/2;
  root.userData.construction='blender-hybrid';
  root.userData.source='models/rgv-guide-support.blend';
  root.userData.provisional=true;
  root.userData.previewDirection=[1.4,.9,1.3];
  materials.yellow.setValues({metalness:.1,roughness:.43});
  const track=group('Track'),cart=group('Cart'),wheels=[];
  // Track remains stationary while the vehicle assembly moves.
  for(const z of [-g/2,g/2]){
    box('steel',[0,.043,z],[t,.032,.046],track);
    box('dark',[0,.064,z],[t-.006,.013,.031],track);
  }
  const sleeperCount=Math.max(3,Math.ceil(t/.6));
  for(let i=0;i<sleeperCount;i++)box('steel',[-t/2+(i+.5)*t/sleeperCount,.014,0],[.07,.028,g+.14],track);
  // Fixed bearing hangers connect each wheel axle to the underframe.
  // Only the wheel group rotates. The hanger follows the cart translation.
  for(const x of [-b/2,b/2])for(const side of [-1,1]){
    const z=side*g/2, bearingZ=z-side*.043;
    const bottom=axleY-r*.32, top=bodyBottom+.025;
    bevel('dark',[x,(bottom+top)/2,bearingZ],[r*1.36,top-bottom,.018],.002,cart);
    cyl('steel',[x,axleY,bearingZ],r*.30,.022,'z',cart,12);
    cyl('steel',[x,axleY,z-side*.022],r*.16,.068,'z',cart,12);
  }
  // Rail wheels sit below the enclosure with their tread resting on the rails.
  for(const x of [-b/2,b/2])for(const z of [-g/2,g/2]){
    const wheel=group('RailWheel',cart,[x,axleY,z]);
    cyl('dark',[0,0,0],r,.046,'z',wheel,20);
    cyl('steel',[0,0,Math.sign(z)*.025],r*.66,.003,'z',wheel,16);
    wheels.push(wheel);
  }
  bevel('dark',[0,bodyBottom+.010,0],[l*.91,.018,w*.82],.003,cart);
  bevel('yellow',[0,(bodyBottom+railTop+h)/2,0],[l*.95,railTop+h-bodyBottom,w*.94],.006,cart);
  // Thin outer skirts cover the wheel hubs without intersecting rotating parts.
  // Keep the rail contact and lowest third of the wheel diameter exposed.
  const skirtBottom=railTop+d*.32,skirtTop=bodyBottom+.027;
  for(const side of [-1,1])
    bevel('yellow',[0,(skirtBottom+skirtTop)/2,side*w*.458],
      [l*.946,skirtTop-skirtBottom,w*.022],.002,cart);
  for(const end of [-1,1])
    bevel('yellow',[end*l*.473,(skirtBottom+skirtTop)/2+.001,0],
      [.012,skirtTop-skirtBottom,w*.89],.002,cart);
  const top=railTop+h;
  bevel('yellow',[0,top+.005,0],[l*.96,.012,w*.95],.004,cart);
  // Thin removable top panel, without decorative fasteners.
  bevel('yellow',[0,top+.013,0],[l*.63,.004,w*.61],.001,cart);
  const guideZ=w*.40,guideY=top+.036;
  for(const z of [-guideZ,guideZ]){
    box('steel',[0,guideY,z],[l*.96,.014,.059],cart);
    box('steel',[0,guideY+.023,z-Math.sign(z)*.025],[l*.948,.039,.006],cart);
  }
  const templates=supportAsset.parts[0].meshes.map(m=>{
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(decode(m.positions),3));
    geo.setAttribute('uv',new Float32BufferAttribute(decode(m.uv),2));
    geo.setAttribute('normal',new Float32BufferAttribute(decode(m.normals),3));
    return {geo,mat:materials[m.material]};
  });
  for(const x of [-1,1])for(const z of [-guideZ,guideZ])
    for(const source of templates){
      const mesh=new Mesh(source.geo,source.mat);
      mesh.position.set(x*l*.465,guideY-.015,z);
      mesh.rotation.y=x<0?Math.PI:0;cart.add(mesh);
    }
  // Dark recessed grille with separate yellow ribs represents functional ventilation.
  const grilleX=l*.483,grilleY=bodyBottom+(top-bodyBottom)*.28;
  for(const end of [-1,1]){
    box('dark',[end*grilleX,grilleY,0],[.004,h*.20,w*.76],cart);
    for(let i=0;i<28;i++)
      box('yellow',[end*(grilleX+.003),grilleY,-w*.38+(i+.5)*w*.76/28],[.004,h*.205,w*.76/28*.63],cart);
    for(const z of [-w*.38,w*.38]){
      cyl('dark',[end*l*.49,top-h*.25,z],.016,.018,'x',cart,16);
      cyl('red',[end*(l*.49+.011),top-h*.25,z],.010,.007,'x',cart,12);
    }
  }
  const tower=group('StatusTower',cart,[-l*.34,top,w*.29]);
  cyl('dark',[0,.017,0],.014,.034,'y',tower,12);
  const lamps={};
  for(const [i,key] of ['green','orange','red'].entries()){
    const mesh=cyl(key,[0,.043+i*.027,0],.016,.024,'y',tower,12);
    mesh.material=materials[key].clone();tower.add(mesh);lamps[key]=mesh.material;
  }
  cyl('dark',[0,.113,0],.017,.004,'y',tower,12);
  root.setStatus=status=>{
    if(!['idle','running','fault'].includes(status))throw new RangeError('未知运行状态');
    root.status=status;
    const active={idle:'orange',running:'green',fault:'red'}[status];
    for(const [key,mat] of Object.entries(lamps)){
      mat.emissive.copy(mat.color);mat.emissiveIntensity=key===active ? .65 : 0;
    }
  };
  root.setStatus('idle');
  root.parts={cart,track,wheels,tower};
  root.travelPosition=root.targetTravel=0;
  root.setTravel=value=>{root.targetTravel=clamp(finite(value),-p.travelRange,p.travelRange);root.demoRunning=false;};
  root.reset=()=>{root.travelPosition=root.targetTravel=cart.position.x=0;wheels.forEach(w=>w.rotation.z=0);root.demoRunning=false;root.setStatus('idle');};
  let stage=0;
  root.demo=()=>{root.reset();stage=0;root.targetTravel=p.travelRange;root.demoRunning=true;};
  root.update=dt=>{
    const old=root.travelPosition;
    root.travelPosition+=clamp(root.targetTravel-old,-p.speed*clamp(finite(dt),0,.1),p.speed*clamp(dt,0,.1));
    cart.position.x=root.travelPosition;
    wheels.forEach(w=>w.rotation.z-=(root.travelPosition-old)/r);
    root.setStatus(root.travelPosition===root.targetTravel?'idle':'running');
    if(root.demoRunning&&root.travelPosition===root.targetTravel){
      if(stage===0){root.targetTravel=-p.travelRange;stage++;}
      else if(stage===1){root.targetTravel=0;stage++;}
      else root.demoRunning=false;
    }
  };
  return root.optimize();
}
export default createRailGuidedVehicle;


