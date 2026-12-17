import {referenceKit, roundedDeck} from './referenceParts.js';
import {beaconTower, signalLamp} from './detailParts.js';

export function createToteRobot(options = {}) {
  const k = referenceKit('ToteRobot',{length:.98,width:.87,height:3.95},options,{
    load:0xe7edef,dark:0x252b2e,steel:0x666f77,blue:0x253d4a,
  });
  const {root,group,box,cyl,parameters:{length:l,width:w,height:h}}=k;
  const base=group('MobileBase');
  const frame=group('TwinColumnFrame');
  const storage=group('ToteStorage');
  const gripper=group('ToteExtractor',root,[0,h*.295,0]);
  const columnX=l*.141;
  const foot=h*.076,top=h*.984;
  const columnSpacing=w*.391;

  // Rounded scanner bumper and a low enclosed mobile base.
  roundedDeck(k,'dark',[0,h*.006,0],[l,h*.024,w],w*.125,base);
  roundedDeck(k,'load',[0,h*.03,0],[l*.994,h*.044,w*.991],w*.122,base);
  roundedDeck(k,'dark',[0,h*.0738,0],[l*.897,h*.009,w*.882],w*.10,base);
  for(const x of [-l*.26,l*.26]) for(const z of [-w*.30,w*.30]){
    cyl('dark',[x,h*.016,z],h*.016,w*.16,'z',base);
  }
  box('dark',[l*.501,h*.055,w*.197],[l*.012,h*.017,w*.190],base);
  box('dark',[l*.502,h*.051,-w*.061],[l*.016,h*.022,w*.149],base);
  box('blue',[l*.511,h*.052,-w*.061],[l*.006,h*.013,w*.115],base);

  // The white rails run the full height. The area between them is open.
  const uprightDepth=l*.107,uprightWidth=w*.086;
  for(const side of [-1,1]){
    const z=side*columnSpacing;
    box('load',[columnX,(foot+top)/2,z],[uprightDepth,top-foot,uprightWidth],frame);
    box('steel',[columnX-l*.060,(foot+top)/2,z-side*w*.049],[l*.024,top-foot-h*.024,w*.029],frame);
    // 铝型材立柱的竖向槽线。
    for(const face of [-1,1]){
      box('steel',[columnX,(foot+top)/2,z+face*(uprightWidth/2+.003)],[l*.006,top-foot-.01,.004],frame);
    }
    box('dark',[columnX,h*.086,z],[l*.15,h*.022,w*.128],frame);
    box('dark',[columnX,h*.395,z+side*w*.05],[l*.086,h*.077,w*.024],frame);
    // 嵌槽式状态灯取代外贴灯条。
    signalLamp(k,{pos:[columnX+l*.007,h*.397,z+side*(w*.062+.0035)],axis:'z',flip:side<0,
      width:l*.028,height:Math.min(.1,h*.05),color:0x2ae587,parent:frame});
  }
  box('load',[columnX,h*.992,0],[l*.151,h*.016,w*.908],frame);
  box('dark',[columnX-l*.041,h*.973,0],[l*.176,h*.011,w*.698],frame);
  // 顶部三色塔灯。
  beaconTower(k,{pos:[columnX,h*1.001,0],height:.16,radius:.022,parent:frame});

  // Dark shallow tote supports are bolted between the rails.
  for(const level of [.112,.399,.545,.703,.861]){
    const y=h*level;
    box('dark',[columnX-l*.012,y,0],[l*.115,h*.017,w*.692],storage);
    box('dark',[-l*.103,y+h*.008,0],[l*.39,h*.016,w*.557],storage);
    box('steel',[-l*.293,y+h*.030,0],[l*.047,h*.038,w*.54],storage);
    box('load',[-l*.317,y+h*.027,0],[l*.005,h*.011,w*.155],storage);
    for(const z of [-w*.298,w*.298]){
      box('steel',[columnX-l*.088,y+h*.012,z],[l*.14,h*.02,w*.05],storage);
    }
  }

  // The extraction carriage has nested guide arms around an open cradle.
  box('dark',[-l*.064,0,0],[l*.488,h*.019,w*.657],gripper);
  box('dark',[-l*.305,h*.039,0],[l*.041,h*.074,w*.617],gripper);
  // 抓臂前端的视觉传感器。
  box('dark',[-l*.3295,h*.058,0],[l*.007,h*.032,w*.05],gripper);
  cyl('steel',[-l*.3335,h*.058,0],.009,.004,'x',gripper,10);
  box('steel',[-l*.279,h*.040,0],[l*.014,h*.057,w*.457],gripper);
  for(const side of [-1,1]){
    const z=side*w*.31;
    box('dark',[columnX,h*.031,z],[l*.13,h*.066,w*.083],gripper);
    box('steel',[-l*.014,h*.019,z],[l*.530,h*.014,w*.062],gripper);
    box('dark',[l*.095,h*.027,z*.928],[l*.391,h*.013,w*.041],gripper);
    box('load',[l*.280,h*.034,z*.92],[l*.029,h*.029,w*.053],gripper);
  }
  root.parts={base,frame,storage,gripper};
  root.userData.previewDirection=[1.76,.42,-.64];
  return root.optimize();
}

export default createToteRobot;
