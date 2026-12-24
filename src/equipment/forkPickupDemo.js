import {kit} from '../core.js';

/** Temporary payload and fixtures for the two pickup demonstrations. */
export function createForkPickupDemo(parameters, mode) {
  const {length,width,height,forkStroke}=parameters;
  const pulling=mode==='pull';
  const props=kit('ForkPickupDemo');
  const {root,group,box,cyl,materials}=props;
  root.userData.dynamic=true;
  materials.wood.color.setHex(0xb88755);
  materials.steel.color.setHex(0xa1a9ad);
  const pallet=group('DemoPallet');
  const deckLength=length*.76,deckWidth=width*1.19;
  for(const z of [-.44,-.22,0,.22,.44])
    box('wood',[0,.071,z*deckWidth],[deckLength,.027,deckWidth*.12],pallet);
  for(const z of [-.448,.448])
    box('wood',[0,.028,z*deckWidth],[deckLength*.997,.056,deckWidth*.099],pallet);
  for(const x of [-.287,.287])
    box('wood',[x*deckLength,.031,0],[deckLength*.127,.054,deckWidth*.788],pallet);

  const deckHeight=height*1.009;
  const loadY=pulling?deckHeight:height*1.095;
  const loadX=pulling?forkStroke:0;
  pallet.position.set(loadX,loadY,0);
  if(pulling){
    const radius=Math.min(.024,height*.13);
    const offset=length*.545,dockLength=Math.max(.22,forkStroke+deckLength*.55-offset);
    for(const side of [-1,1]){
      const z=side*width*.573;
      box('dark',[offset+dockLength/2,deckHeight-radius-.017,z],[dockLength,.047,.040]);
      for(const x of [offset+dockLength*.12,offset+dockLength*.87])
        box('dark',[x,(deckHeight-radius-.024)/2,z],[.046,deckHeight-radius-.024,.038]);
    }
    for(let i=0;i<6;i++){
      const x=offset+(i+.5)*dockLength/6;
      cyl('steel',[x,deckHeight-radius,0],radius,width*1.15,'z',root,12);
    }
  }else{
    for(const side of [-1,1]){
      const z=side*width*.545;
      box('steel',[0,loadY-.014,z],[deckLength*.83,.028,width*.072]);
      for(const x of [-deckLength*.325,deckLength*.325])
        box('dark',[x,(loadY-.028)/2,z],[.060,loadY-.028,width*.066]);
    }
  }
  root.optimize();
  return {root,pallet,loadX,loadY,approach:Math.min(parameters.travelRange,length*.91)};
}
