import {referenceKit, roundedDeck} from './referenceParts.js';

export function createPalletShuttle(options = {}) {
  const k = referenceKit('PalletShuttle',{length:1.19,width:.99,height:.19},options,{
    yellow:0xefaf26,dark:0x303333,orange:0xc0442b,load:0xdbe6de,
  });
  const {root,box,cyl,group,parameters:{length:l,width:w,height:h}} = k;
  const railWheels=group('RailWheels');
  k.bevel('dark',[0,h*.246,0],[l*.895,h*.32,w*.853],.009);
  k.bevel('yellow',[0,h*.552,0],[l*.893,h*.59,w*.936],.014);
  // Broad inset platform, dark side strips and the wide bumper across the front.
  roundedDeck(k,'yellow',[-l*.023,h*.836,0],[l*.843,h*.117,w*.604],w*.009);
  box('yellow',[-l*.039,h*.955,0],[l*.548,h*.039,w*.377]);
  for(const x of [-l*.228,l*.151]) box('dark',[x,h*.978,w*.126],[l*.015,h*.018,w*.062]);
  for(const z of [-w*.385,w*.385]) {
    box('yellow',[-l*.009,h*.822,z],[l*.918,h*.24,w*.174]);
    roundedDeck(k,'dark',[-l*.046,h*.947,z],[l*.795,h*.049,w*.118],w*.007);
    for(const x of [-l*.306,l*.318]){
      cyl('dark',[x,h*.362,z*1.16],h*.362,w*.118,'z',railWheels);
      cyl('steel',[x,h*.362,z*1.34],h*.283,w*.032,'z',railWheels);
    }
    roundedDeck(k,'yellow',[l*.431,h*.604,z*1.13],[l*.118,h*.212,w*.153],w*.044);
    cyl('dark',[l*.461,h*.829,z*1.154],h*.086,h*.029);
    cyl('dark',[l*.478,h*.435,z*1.05],h*.098,l*.029,'x');
  }
  box('yellow',[l*.447,h*.609,0],[l*.087,h*.34,w*.598]);
  box('dark',[l*.458,h*.819,0],[l*.089,h*.138,w*.609]);
  box('dark',[l*.478,h*.405,0],[l*.037,h*.071,w*.585]);
  const indicators=[[-.072,'dark',.102],[.018,'load',.081],[.108,'orange',.059],[.169,'yellow',.061],[.225,'green',.061],[.282,'orange',.087]];
  for(const [offset,color,radius] of indicators) {
    cyl('dark',[l*.493,h*.617,w*offset],h*(radius+.022),l*.016,'x');
    cyl(color,[l*.505,h*.617,w*offset],h*radius,l*.014,'x');
  }
  root.parts={railWheels};
  return root.optimize();
}

export default createPalletShuttle;
