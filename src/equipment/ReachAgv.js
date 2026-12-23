import {mountOperatorDisplay} from './operatorDisplay.js';
import {BufferGeometry, Float32BufferAttribute, Mesh, Shape, ExtrudeGeometry} from 'three';
import {referenceKit,roundedDeck} from './referenceParts.js';
import {clamp,finite} from '../parameters.js';
import asset from '../assets/reachAgvShellAsset.js';

export function createReachAgv(options={}) {
  const kit=referenceKit('ReachAgv',{width:.86,bodyLength:.87,mastHeight:2.13,reachStroke:.36,reachSpeed:.18,
    forkLength:1.15,forkSpacing:.54,stroke:1.12,liftSpeed:.28,travelRange:1.5,travelSpeed:.42,bodyDepthScale:.76},options,
    {green:0xeeeeec,load:0x444649,dark:0x25272a,orange:0xe79742});
  const {root,group,box,cyl,bevel,materials,parameters:p}=kit;
  const {width:w,bodyLength:l,mastHeight:h,forkSpacing:spacing,forkLength:reach}=p;
  if(p.bodyDepthScale<.62||p.bodyDepthScale>1||w<.6||l<.6||h<1.4||spacing+.14>w||spacing<.27||reach<.48||p.stroke+.40>h||p.reachStroke>reach*.53)
    throw new RangeError('门架、货叉或举升行程超出装配范围');
  const coverTop=1.245;
  const cart=group('Chassis');cart.userData.dynamic=true;
  const mastX=l*.43;
  const housing=group('BodyHousing',cart,[mastX*(1-p.bodyDepthScale),0,0]);
  housing.scale.x=p.bodyDepthScale;
  const mast=group('ReachMast',cart);
  const lift=group('ForkCarriage',mast),wheels=[];
  root.userData.provisional=true;
  root.userData.source='models/reach-agv-shell.blend';
  root.userData.previewDirection=[-1.45,.66,1.25];
  roundedDeck(kit,'dark',[l*.16,.072,0],[l*.61,.162,w*.81],.06,housing);
  roundedDeck(kit,'dark',[l*.235,.236,0],[l*.42,coverTop-.251,w*.96],.048,housing);
  const shellMaterials={ivory:materials.green,graphite:materials.dark,rubber:materials.rubber};
  materials.green.emissive.setHex(0);materials.green.roughness=.40;
  for(const data of asset.parts[0].meshes){
    const geometry=new BufferGeometry();
    for(const [key,source,size] of [['position',data.positions,3],['normal',data.normals,3],['uv',data.uv,2]]){
      const values=new Float32Array(Uint8Array.from(atob(source),c=>c.charCodeAt(0)).buffer);
      geometry.setAttribute(key,new Float32BufferAttribute(values,size));
    }
    const shell=new Mesh(geometry,shellMaterials[data.material]);
    shell.scale.set(l/.85,1,w/.86);shell.position.set(-l*.034,.208,0);housing.add(shell);
  }
  // Low-profile lettering follows the crown of the service cover.
  const letters=[
    [[0,0,.5,1],[.5,1,1,0],[.23,.43,.77,.43]],
    [[.5,.13,.5,.68],[.5,.89,.5,1]],
    [[0,1,1,1],[.5,1,.5,0]],
    [[1,1,0,1],[0,1,0,0],[0,.52,.78,.52],[0,0,1,0]],
    [[0,0,0,1],[0,1,1,0],[1,0,1,1]]
  ];
  const letterWidth=w*.037, letterHeight=.045;
  for(const [index,segments] of letters.entries())for(const [strokeIndex,[u0,v0,u1,v1]] of segments.entries()){
    const z=(index*1.19+(u0+u1)/2-2.9)*letterWidth;
    const y=.724+(v0+v1)/2*letterHeight;
    const dz=(u1-u0)*letterWidth, dy=(v1-v0)*letterHeight;
    const faceX=(-.445+.43*(z*.86/w)**2)*l/.85-l*.034;
    const stroke=box('dark',[faceX-strokeIndex*.00018,y,z],[.003,Math.hypot(dy,dz)+.002,.005],housing);
    stroke.rotation.x=Math.atan2(dz,dy);
  }
  const plateX=-l*.579;
  bevel('blue',[plateX,.139,0],[.008,.064,w*.18],.004,housing);
  for(const y of [.125,.143,.154])
    box('steel',[plateX-.005,y,0],[.004,.004,w*.133],housing);
  const trayX=-l*.069;
  roundedDeck(kit,'dark',[trayX+l*.039,coverTop-.024,0],[l*.638,.038,w*.814],.085,housing);
  bevel('dark',[trayX-l*.260,coverTop+.023,0],[l*.033,.030,w*.67],.011,housing);
  bevel('dark',[trayX+l*.306,coverTop+.013,0],[l*.076,.045,w*.824],.009,housing);
  const consoleBase=bevel('load',[-l*.155,coverTop+.028,0],[.218,.045,.284],.009,housing);
  consoleBase.rotation.z=.44;
  const screen=bevel('dark',[-l*.165,coverTop+.053,0],[.181,.009,.241],.003,housing);
  screen.rotation.z=.44;
  mountOperatorDisplay(housing,[-l*.169,coverTop+.059,0],.196,.139,.44);
  for(const side of [-1,1]){
    bevel('dark',[trayX+l*.012,coverTop+.015,side*w*.396],[l*.62,.034,w*.054],.010,housing);
    // Swept lenses wrap around the front shoulders.
    const bezel=bevel('load',[-l*.389,1.140,side*w*.391],[.021,.053,.086],.011,housing);
    bezel.rotation.y=side*.68;
    bezel.rotation.x=side*.30;
    const lens=bevel('steel',[-l*.401,1.141,side*w*.401],[.012,.035,.066],.008,housing);
    lens.rotation.copy(bezel.rotation);
    bevel('rubber',[-l*.443,.140,side*w*.295],[.031,.049,.086],.009,housing).rotation.y=side*.53;
    bevel('blue',[-l*.461,.141,side*w*.312],[.009,.023,.041],.005,housing).rotation.y=side*.53;
    const trim=bevel('steel',[-l*.456,.068,side*w*.314],[.020,.016,.116],.005,housing);
    trim.rotation.y=side*.52;
    // Removable side access panel, with a dark perimeter and recessed pull.
    bevel('dark',[l*.209,.683,side*w*.482],[l*.234,.529,.011],.013,housing);
    bevel('load',[l*.209,.683,side*w*.492],[l*.207,.498,.010],.011,housing);
    bevel('dark',[l*.205,.821,side*w*.498],[l*.091,.028,.009],.005,housing);
    const pocket=bevel('dark',[l*.080,.673,side*w*.493],[.062,.195,.015],.012,housing);
    pocket.rotation.z=-.08;
    for(const y of [.64,.674])cyl('yellow',[l*.080,y,side*w*.505],.009,.005,'z',cart,12);
  }
  materials.beacon=materials.green.clone();
  materials.beacon.color.setHex(0x4ecc35);materials.beacon.emissive.setHex(0x185608);
  const wheel=(x,z,r,thickness)=>{
    const hub=group('Wheel',cart,[x,r,z]);
    cyl(x>0?'orange':'rubber',[0,0,0],r,thickness,'z',hub,16);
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
    box('steel',[mastX+p.reachStroke*.50,.098,side*w*.394],
      [p.reachStroke+.188,.043,.035],cart);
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
  // The head is an open yoke with a cross tube and two tapered end cheeks.
  bevel('dark',[mastX+.035,h-.014,0],[.112,.036,w*.805],.005,mast);
  cyl('load',[mastX-.038,h-.089,0],.039,w*.825,'z',mast,24);
  const cheek=new Shape();
  cheek.moveTo(-.087,-.18);cheek.lineTo(-.109,-.048);
  cheek.quadraticCurveTo(-.108,-.012,-.075,.006);
  cheek.lineTo(.089,.006);cheek.lineTo(.089,-.164);
  cheek.quadraticCurveTo(.056,-.193,-.087,-.18);
  const cheekGeometry=new ExtrudeGeometry(cheek,{depth:.024,bevelEnabled:false,curveSegments:5});
  for(const side of [-1,1]){
    const plate=new Mesh(cheekGeometry,materials.dark);
    plate.position.set(mastX,h-.018,side*w*.419-.012);
    mast.add(plate);
  }
  box('dark',[mastX,h-.245,0],[.065,.049,w*.73],mast);
  box('dark',[mastX+.068,.29,0],[.058,.105,w*.77],lift);
  // Navigation scanner and emergency stops on the fixed body.
  const scannerX=l*.13;
  box('dark',[scannerX,1.439,0],[.058,.37,.063],housing);
  bevel('dark',[scannerX,1.631,0],[.180,.035,.176],.006,housing);
  for(const side of [-1,1]){
    const camera=bevel('load',[scannerX-.071,1.589,side*.063],[.062,.043,.052],.006,housing);
    camera.rotation.z=.34;
    const window=bevel('dark',[scannerX-.105,1.579,side*.063],[.010,.027,.032],.004,housing);
    window.rotation.z=.34;
  }
  cyl('steel',[scannerX,1.669,0],.058,.046,'y',housing);
  cyl('beacon',[scannerX,1.697,0],.053,.010,'y',housing);
  cyl('dark',[scannerX,1.711,0],.051,.015,'y',housing);
  cyl('red',[scannerX,1.749,0],.038,.060,'y',housing);
  cyl('dark',[scannerX,1.785,0],.047,.009,'y',housing);
  for(const side of [-1,1]){
    cyl('dark',[-l*.09,1.270,side*w*.414],.021,.010,'y',housing);
    cyl('red',[-l*.09,1.282,side*w*.414],.017,.018,'y',housing);
  }
  root.reachPosition=root.targetReach=0;
  root.setReach=value=>{root.targetReach=clamp(finite(value),0,p.reachStroke);};
  root.parts={cart,housing,mast,lift,wheels};root.travelPosition=root.targetTravel=root.liftHeight=root.targetLift=0;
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


