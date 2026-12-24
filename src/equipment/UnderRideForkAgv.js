import {referenceKit, roundedDeck} from './referenceParts.js';
import {clamp, finite} from '../parameters.js';
import {createForkPickupDemo} from './forkPickupDemo.js';

export function createUnderRideForkAgv(options={}){
  const kit=referenceKit('UnderRideForkAgv',{
    length:1.22,width:1.00,height:.177,slotSpacing:(options.width??1)*.34,
    travelRange:1.25,travelSpeed:.38,forkStroke:(options.length??1.22)*.62,forkSpeed:.43
  },options,{dark:0x202225,load:0x292b2e,steel:0x64686b,orange:0xf86618});
  const {root,box,bevel,cyl,group,materials,parameters:p}=kit;
  const {length:l,width:w,height:h,slotSpacing:spacing}=p;
  const slotWidth=w*.143;
  const inner=spacing/2-slotWidth/2,outer=spacing/2+slotWidth/2;
  if(l<.78||w<.60||h<.125||h>Math.min(l,w)*.39||inner<w*.052||outer>w*.368||p.forkStroke>l*.68)
    throw new RangeError('车身尺寸或叉取槽间距超出装配范围');

  const cart=group('Chassis');
  cart.userData.dynamic=true;
  const pickup=group('ForkPickupAssembly',cart);
  const intermediate=group('IntermediateForkStage',pickup);
  const tips=group('ExtendingForkTips',intermediate);
  const pads=group('LiftingPads',cart);
  const hooks=group('PalletEngagement',tips);
  hooks.visible=false;
  const wheels=[];
  root.userData.provisional=true;
  root.userData.freeTravel=true;
  root.userData.previewDirection=[1.48,1.27,1.16];
  materials.orange.setValues({metalness:.12,roughness:.39});
  materials.steel.setValues({metalness:.43,roughness:.50});

  // The orange bodies run continuously along both sides.
  roundedDeck(kit,'dark',[0,h*.089,0],[l*.848,h*.263,w*.829],.029,cart);
  for(const side of [-1,1]){
    const wingWidth=w*.499-outer;
    const wingCenter=side*(outer+wingWidth/2);
    const corner=Math.min(w*.070,wingWidth*.37);
    roundedDeck(kit,'rubber',[0,h*.059,wingCenter],[l*.995,h*.086,wingWidth],corner,cart);
    roundedDeck(kit,'orange',[0,h*.145,wingCenter],[l*.992,h*.683,wingWidth-.003],corner,cart);
    roundedDeck(kit,'load',[0,h*.813,wingCenter],[l*.998,h*.187,wingWidth+.002],corner,cart);
    // Lift pads read as separate panels without a raised rim.
    bevel('dark',[-l*.018,h*.995,wingCenter],[l*.654,h*.028,wingWidth*.73],.007,pads);
    bevel('dark',[-l*.122,h*.472,side*w*.499],[l*.184,h*.163,.008],.009,cart);
    bevel('steel',[l*.040,h*.457,side*w*.499],[l*.064,h*.102,.007],.004,cart);
    bevel('dark',[l*.458,h*.648,side*w*.486],[l*.066,h*.176,.016],.005,cart);
    bevel('load',[0,h*.581,side*(outer+.009)],[l*.885,h*.272,.020],.004,cart);
    bevel('dark',[-l*.123,h*.563,side*(inner-.010)],[l*.573,h*.271,.018],.004,cart);
  }

  // Closed tail with a flush service row and an uninterrupted deck bridge.
  roundedDeck(kit,'orange',[-l*.454,h*.142,0],[l*.089,h*.656,w*.851],.021,cart);
  bevel('rubber',[-l*.464,h*.104,0],[l*.060,h*.083,w*.854],.007,cart);
  roundedDeck(kit,'load',[-l*.408,h*.832,0],[l*.180,h*.156,outer*2-.004],.010,cart);
  roundedDeck(kit,'load',[-l*.129,h*.817,0],[l*.396,h*.140,inner*2-.008],.009,cart);
  bevel('dark',[-l*.503,h*.459,0],[.009,h*.200,w*.124],.006,cart);
  bevel('green',[-l*.509,h*.501,0],[.006,h*.048,w*.077],.002,cart);
  bevel('steel',[-l*.502,h*.420,-w*.326],[.008,h*.178,w*.074],.005,cart);

  // The fork end is open, with a visible orange crossmember on the moving stage.
  bevel('rubber',[l*.415,h*.208,0],[l*.119,h*.209,outer*1.95],.009,cart);
  bevel('orange',[l*.274,h*.663,0],[l*.389,h*.211,inner*1.86],.009,intermediate);
  bevel('steel',[l*.470,h*.585,0],[l*.028,h*.144,inner*1.69],.004,intermediate);
  for(const side of [-1,1]){
    const z=side*spacing/2;
    bevel('dark',[-l*.005,h*.550,z],[l*.817,h*.135,slotWidth*.86],.004,pickup);
    bevel('dark',[-l*.031,h*.654,z],[l*.770,h*.083,slotWidth*.805],.003,pickup);
    bevel('steel',[-l*.003,h*.751,z],[l*.892,h*.089,slotWidth*.760],.003,intermediate);
    bevel('load',[l*.006,h*.822,z],[l*.840,h*.081,slotWidth*.624],.004,tips);
    bevel('steel',[l*.409,h*.802,z],[l*.081,h*.069,slotWidth*.610],.003,tips);
    bevel('steel',[l*.282,h*.990,z],[l*.021,h*.294,slotWidth*.30],.003,hooks);
  }

  const radius=h*.264;
  for(const x of [-l*.249,l*.249])for(const z of [-w*.345,w*.345]){
    const wheel=group('DriveWheel',cart,[x,radius,z]);
    cyl('rubber',[0,0,0],radius,w*.075,'z',wheel,20);
    wheels.push(wheel);
  }

  root.parts={cart,pickup,intermediate,tips,pads,wheels};
  root.minExtension=0;
  root.maxExtension=p.forkStroke;
  root.pickupMode='pull';
  root.travelPosition=root.targetTravel=root.extension=root.targetExtension=0;
  root.padHeight=0;
  let props,phase='idle',pause=0;
  const liftStroke=h*.24;

  function clearDemo(){
    if(props){
      props.root.dispose();
      props=undefined;
    }
    root.demoRunning=false;
    phase='idle';
    root.padHeight=pads.position.y=0;
    hooks.visible=false;
  }

  root.setTravel=value=>{
    const target=clamp(finite(value),-p.travelRange,p.travelRange);
    if(phase!=='complete')clearDemo();
    root.targetTravel=target;
  };
  root.setExtension=value=>{
    const target=clamp(finite(value),0,p.forkStroke);
    clearDemo();
    root.targetExtension=target;
  };
  root.reset=()=>{
    clearDemo();
    cart.position.x=root.travelPosition=root.targetTravel=0;
    intermediate.position.x=tips.position.x=root.extension=root.targetExtension=0;
    for(const wheel of wheels)wheel.rotation.z=0;
  };
  root.setPickupMode=mode=>{
    if(mode!=='pull'&&mode!=='drive-in')throw new RangeError('未知取货模式');
    root.reset();
    root.pickupMode=mode;
  };
  root.demo=()=>{
    root.reset();
    props=createForkPickupDemo(p,root.pickupMode);
    root.add(props.root);
    root.demoRunning=true;
    if(root.pickupMode==='pull'){
      phase='extend';
      root.targetExtension=p.forkStroke;
    }else{
      cart.position.x=root.travelPosition=-props.approach;
      phase='approach';
    }
  };

  root.update=delta=>{
    const dt=clamp(finite(delta),0,.1);
    const dx=clamp(root.targetTravel-root.travelPosition,-p.travelSpeed*dt,p.travelSpeed*dt);
    cart.position.x=root.travelPosition+=dx;
    for(const wheel of wheels)wheel.rotation.z-=dx/radius;
    const step=dt*p.forkSpeed;
    root.extension+=clamp(root.targetExtension-root.extension,-step,step);
    intermediate.position.x=root.extension*.51;
    tips.position.x=root.extension*.49;
    if(!root.demoRunning){
      if(phase==='complete')props.pallet.position.x=root.travelPosition;
      return;
    }

    if(phase==='extend'&&root.extension===p.forkStroke){
      phase='engage';
      hooks.visible=true;
      pause=.35;
    }else if(phase==='engage'){
      pause-=dt;
      if(pause<=0){
        phase='pull';
        root.targetExtension=0;
      }
    }else if(phase==='pull'){
      props.pallet.position.x=root.extension;
      if(root.extension===0){
        phase='complete';
        root.demoRunning=false;
      }
    }else if(phase==='approach'&&root.travelPosition===0){
      phase='lift';
    }else if(phase==='lift'){
      root.padHeight=Math.min(liftStroke,root.padHeight+dt*.078);
      pads.position.y=root.padHeight;
      props.pallet.position.y=Math.max(props.loadY,h*1.009+root.padHeight-.004);
      if(root.padHeight===liftStroke){
        phase='carry';
        root.targetTravel=-props.approach;
      }
    }else if(phase==='carry'){
      props.pallet.position.x=root.travelPosition;
      if(root.travelPosition===root.targetTravel){
        phase='complete';
        root.demoRunning=false;
      }
    }
  };
  return root.optimize();
}

