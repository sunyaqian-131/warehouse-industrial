import {ExtrudeGeometry, LatheGeometry, Mesh, Shape, TorusGeometry, Vector2} from 'three';
import {referenceKit, roundedDeck} from './referenceParts.js';
import {clamp, finite} from '../parameters.js';

export function createHeliForklift(options={}){
  const kit=referenceKit('HeliForklift',{
    length:2.75,width:1.34,mastHeight:2.78,forkLength:1.18,forkSpacing:.65,
    stroke:1.62,liftSpeed:.42,travelRange:1.6,travelSpeed:.58
  },options,{orange:0xec560f,dark:0x313945,load:0x475364,steel:0x9ba5af,rubber:0x222120});
  const {root,group,box,bevel,cyl,bar,materials,parameters:p}=kit;
  const {length:l,width:w,mastHeight:h,forkLength:reach,forkSpacing:spacing}=p;
  if(l<2.60||w<1.03||h<2.53||reach<.55||spacing<.35||spacing+.20>w*.85||p.stroke>h*.84)
    throw new RangeError('车架、门架或货叉参数超出装配范围');

  const cart=group('Chassis');
  cart.userData.dynamic=true;
  const inner=group('InnerMast',cart);
  const lift=group('ForkCarriage',cart);
  const wheels=[];
  const rearX=-l*.285,frontX=l*.339,mastX=l*.459;
  root.userData.provisional=true;
  root.userData.previewDirection=[-1.1,.61,1.87];
  root.userData.forkHeightControl=true;
  materials.orange.roughness=.33;
  materials.orange.metalness=.13;

  // Open wheel arches are cut into the orange side panels.
  const rearRadius=.316,frontRadius=.357;
  const skin=new Shape();
  skin.moveTo(-l*.49,.185);
  for(const [x,radius] of [[rearX,rearRadius],[frontX,frontRadius]]){
    const arch=radius+.043;
    skin.lineTo(x-arch,.185);
    skin.lineTo(x-arch,radius);
    skin.absarc(x,radius,arch,Math.PI,0,true);
    skin.lineTo(x+arch,.185);
  }
  skin.lineTo(l*.50,.185);
  skin.lineTo(l*.495,.819);
  skin.lineTo(l*.254,.813);
  skin.lineTo(l*.171,.627);
  skin.lineTo(-l*.081,.627);
  skin.lineTo(-l*.093,.783);
  skin.lineTo(-l*.413,.835);
  skin.quadraticCurveTo(-l*.485,.818,-l*.501,.715);
  skin.closePath();
  const apronGeometry=new ExtrudeGeometry(skin,{depth:.038,bevelEnabled:true,bevelSize:.010,bevelThickness:.009,bevelSegments:1,curveSegments:10});
  for(const side of [-1,1]){
    const apron=new Mesh(apronGeometry,materials.orange);
    apron.position.z=side*w*.467-.019;
    cart.add(apron);
  }

  bevel('dark',[0,.303,0],[l*.859,.25,w*.625],.040,cart);
  roundedDeck(kit,'orange',[-l*.325,.648,0],[l*.359,.481,w*.996],.265,cart);
  bevel('orange',[-l*.480,.408,0],[l*.065,.517,w*.815],.055,cart);
  bevel('dark',[-l*.513,.773,0],[.018,.115,w*.431],.018,cart);
  roundedDeck(kit,'dark',[-l*.060,.686,0],[l*.357,.250,w*.888],.115,cart);
  bevel('dark',[l*.187,.651,0],[l*.245,.105,w*.822],.019,cart);
  for(const side of [-1,1]){
    bevel('dark',[l*.180,.553,side*w*.395],[.235,.046,.178],.011,cart);
    bevel('orange',[frontX,.820,side*w*.405],[.690,.067,.234],.022,cart);
  }

  for(const [x,radius,tread] of [[rearX,rearRadius,w*.169],[frontX,frontRadius,w*.183]]){
    const track=w*.414;
    cyl('dark',[x,radius,0],.063,track*2,'z',cart,14);
    const half=tread/2;
    const tirePoints=[[0,-half],[radius*.81,-half],[radius*.94,-half*.94],[radius,-half*.67],
      [radius,half*.67],[radius*.94,half*.94],[radius*.81,half],[0,half]];
    const tireGeometry=new LatheGeometry(tirePoints.map(([r,z])=>new Vector2(r,z)),28);
    tireGeometry.rotateX(Math.PI/2);
    for(const side of [-1,1]){
      const wheel=group('Wheel',cart,[x,radius,side*track]);
      wheel.add(new Mesh(tireGeometry,materials.rubber));
      cyl('steel',[0,0,side*(half+.002)],radius*.59,.017,'z',wheel,24);
      cyl('rubber',[0,0,side*(half+.012)],radius*.49,.020,'z',wheel,20);
      cyl('steel',[0,0,side*(half+.032)],radius*.20,.026,'z',wheel,16);
      for(let i=0;i<5;i++){
        const angle=i*2*Math.PI/5;
        cyl('steel',[Math.cos(angle)*radius*.365,Math.sin(angle)*radius*.365,side*(half+.026)],.015,.016,'z',wheel,8);
      }
      wheels.push({wheel,radius});
    }
  }

  // Open operator compartment and curved front shoulders of the overhead guard.
  const railZ=w*.385;
  const guard=new Shape();
  guard.moveTo(-l*.255,2.22);
  guard.lineTo(l*.117,2.22);
  guard.quadraticCurveTo(l*.235,2.22,l*.272,1.98);
  guard.lineTo(l*.351,.770);
  guard.lineTo(l*.314,.770);
  guard.lineTo(l*.235,1.97);
  guard.quadraticCurveTo(l*.204,2.155,l*.112,2.155);
  guard.lineTo(-l*.255,2.155);
  guard.closePath();
  const guardGeometry=new ExtrudeGeometry(guard,{depth:.058,bevelEnabled:false,curveSegments:7});
  for(const side of [-1,1]){
    const rail=new Mesh(guardGeometry,materials.load);
    rail.position.z=side*railZ-.029;
    cart.add(rail);
    bar('load',[-l*.243,.917,side*railZ],[-l*.244,2.21,side*railZ],.070,cart);
    bevel('red',[-l*.263,2.208,side*railZ],[.041,.059,.137],.012,cart);
    bevel('yellow',[l*.219,2.070,side*w*.421],[.060,.070,.044],.010,cart);
  }
  for(const t of [-.247,-.167,-.087,-.007,.073,.137,.190]){
    const y=t>.14?2.152:2.177;
    box('load',[l*t,y,0],[.043,.032,w*.749],cart);
  }
  bevel('dark',[-l*.088,.965,0],[.365,.115,.448],.031,cart);
  bevel('rubber',[-l*.078,1.051,0],[.413,.119,.497],.044,cart);
  const back=bevel('rubber',[-l*.148,1.245,0],[.103,.383,.446],.039,cart);
  back.rotation.z=.19;
  const console=bevel('dark',[l*.157,1.018,0],[.207,.270,.421],.034,cart);
  console.rotation.z=.22;
  bar('load',[l*.154,1.005,0],[l*.093,1.319,0],.057,cart);
  const steering=group('SteeringWheel',cart,[l*.092,1.319,0]);
  steering.rotation.z=.44;
  const rim=new Mesh(new TorusGeometry(.143,.014,8,24),materials.rubber);
  rim.rotation.x=Math.PI/2;
  steering.add(rim);
  box('dark',[0,0,0],[.245,.027,.029],steering);
  box('dark',[0,.003,0],[.032,.028,.225],steering);
  cyl('load',[0,.007,0],.042,.024,'y',steering,12);
  for(const side of [-1,1]){
    bar('steel',[l*.211,.784,side*.154],[l*.183,1.072,side*.178],.013,cart);
    bevel('rubber',[l*.181,1.078,side*.178],[.060,.026,.026],.008,cart);
  }

  // The inner stage rises with the hydraulic lift. The carriage travels farther.
  for(const side of [-1,1]){
    const z=side*w*.363;
    bevel('dark',[mastX,.402,z],[.186,.356,.157],.017,cart);
    box('dark',[mastX,h*.525,z],[.168,h*.914,.097],cart);
    box('steel',[mastX+.065,h*.523,z-side*.053],[.023,h*.851,.024],cart);
    box('load',[mastX+.107,h*.522,z-side*.095],[.116,h*.846,.071],inner);
    cyl('load',[mastX-.104,h*.372,z-side*.043],.049,h*.473,'y',cart,20);
    cyl('steel',[mastX-.104,h*.602,z-side*.043],.028,h*.630,'y',inner,16);
    box('rubber',[mastX+.023,h*.527,z-side*.154],[.023,h*.820,.020],inner);
  }
  box('dark',[mastX,h-.072,0],[.177,.109,w*.773],cart);
  box('load',[mastX+.111,h*.902,0],[.128,.085,w*.622],inner);
  const forkBase=mastX+.212;
  box('load',[forkBase-.080,.341,0],[.101,.224,w*.800],lift);
  const guardWidth=w*.79,backrestX=forkBase-.132;
  for(const side of [-1,1])
    box('load',[backrestX,.814,side*guardWidth/2],[.040,.883,.047],lift);
  for(const y of [.570,1.235])box('load',[backrestX+.003,y,0],[.037,.065,guardWidth-.052],lift);
  for(const z of [-.25,0,.25])box('load',[backrestX-.003,.920,z*guardWidth],[.031,.560,.024],lift);
  for(const side of [-1,1]){
    const z=spacing*side/2;
    bevel('load',[forkBase-.053,.257,z],[.090,.325,.128],.007,lift);
    const blade=kit.profile('load',[[-.061,0],[.061,0],[.061,.052],[-.061,.052]],reach*.80,lift);
    blade.position.set(forkBase-.020,.073,z);
    const tip=kit.profile('load',[[0,0],[reach*.20,0],[reach*.20,.019],[0,.052]],.122,lift);
    tip.rotation.y=Math.PI/2;
    tip.position.set(forkBase-.020+reach*.80,.073,z+.061);
  }

  root.parts={cart,inner,lift,wheels};
  root.travelPosition=root.targetTravel=root.liftHeight=root.targetLift=0;
  root.setTravel=value=>{root.targetTravel=clamp(finite(value),-p.travelRange,p.travelRange);};
  root.setLift=value=>{root.targetLift=clamp(finite(value),0,p.stroke);};
  root.update=delta=>{
    const dt=clamp(finite(delta),0,.1);
    const dx=clamp(root.targetTravel-root.travelPosition,-p.travelSpeed*dt,p.travelSpeed*dt);
    cart.position.x=root.travelPosition+=dx;
    for(const {wheel,radius} of wheels)wheel.rotation.z-=dx/radius;
    const dy=clamp(root.targetLift-root.liftHeight,-p.liftSpeed*dt,p.liftSpeed*dt);
    lift.position.y=root.liftHeight+=dy;
    inner.position.y=root.liftHeight*.51;
  };
  root.reset=()=>{
    cart.position.x=lift.position.y=inner.position.y=root.travelPosition=root.targetTravel=root.liftHeight=root.targetLift=0;
    for(const {wheel} of wheels)wheel.rotation.z=0;
  };
  return root.optimize();
}



