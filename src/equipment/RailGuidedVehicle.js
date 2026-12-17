import {referenceKit, roundedDeck, rollerBed} from './referenceParts.js';
import {beaconTower, hazardStripes} from './detailParts.js';

export function createRailGuidedVehicle(options = {}) {
  const k = referenceKit('RailGuidedVehicle',{length:1.55,width:1.30,height:.33},options,{load:0xc8cfd2});
  const {root,box,cyl,group,parameters:{length:l,width:w,height:h}} = k;
  const track=group('Track');
  for(const z of [-w*.38,w*.38]){
    box('steel',[0,.043,z],[l*2.26,.032,.046],track);
    box('dark',[0,.064,z],[l*2.255,.013,.031],track);
  }
  for(const x of [-.92,-.46,0,.46,.92]) box('steel',[x*l,.014,0],[.095,.028,w*.95],track);
  // 枕木端部的地脚螺栓。
  for(const x of [-.92,-.46,0,.46,.92]) for(const z of [-w*.30,w*.30]){
    cyl('dark',[x*l,.038,z],.011,.02,'y',track,8);
  }
  const cart=group('Cart',root,[0,.079,0]);
  roundedDeck(k,'dark',[0,h*.12,0],[l,h*.28,w],.1,cart);
  roundedDeck(k,'load',[0,h*.39,0],[l*.974,h*.46,w*.974],.09,cart);
  roundedDeck(k,'yellow',[0,h*.84,0],[l*.976,h*.067,w*.976],.085,cart);
  rollerBed(k,l*.88,w*.87,h*1.13,cart,11);
  for(const x of [-l*.34,l*.34]) for(const z of [-w*.38,w*.38]) cyl('dark',[x,.043,z],.056,.084,'z',cart);
  for(const z of [-w*.26,w*.26]) box('dark',[l*.49,h*.55,z],[.036,h*.20,.12],cart);
  // 端部缓冲器、黄黑警示条与橡胶缓冲块。
  for(const end of [-1,1]){
    box('dark',[end*l*.50,.0775,0],[.05,.31,w*.60],cart);
    hazardStripes(k,{pos:[end*(l*.50+.028),.115,0],axis:'x',flip:end<0,vertical:true,
      length:.20,height:w*.44,count:7,parent:cart});
    cyl('rubber',[end*(l*.5475),.06,0],.042,.045,'x',cart,12);
  }
  // 夹轨导向轮组。
  for(const x of [-l*.30,l*.30]) for(const side of [-1,1]){
    cyl('steel',[x,-.036,side*(w*.38+.037)],.028,.02,'x',cart,10);
    box('steel',[x,-.02,side*(w*.38+.051)],[.05,.085,.018],cart);
  }
  // 车端三色塔灯。
  beaconTower(k,{pos:[l*.455,.3095,w*.30],height:.13,radius:.02,parent:cart});
  root.parts={cart,track};
  return root.optimize();
}

export default createRailGuidedVehicle;
