import {referenceKit, rollerBed, liftMotion, liftTower} from './referenceParts.js';

export function createGoodsLift(options = {}) {
  const k = referenceKit('GoodsLift',{length:2.05,width:1.77,height:4.6,stroke:3.25},options,{steel:0x8b9598});
  const {root,box,group,parameters:{length:l,width:w,height:h,stroke}}=k;
  if(stroke>=h-.85) throw Error('行程超出提升机框架');
  liftTower(k);
  for(const z of [-w*.46,w*.46]){
    box('yellow',[l*.29,.63,z],[.12,1.26,.14]);
    box('yellow',[l*.82,.55,z],[.06,1.1,.063]);
    for(const y of [.18,1.05]) box('yellow',[l*.55,y,z],[l*.48,.048,.044]);
    for(const f of [.41,.50,.59,.68,.77]) box('yellow',[l*f,.61,z],[.019,.80,.02]);
  }
  box('dark',[-l*.456,h*.54,0],[.036,h*.76,w*.77]);
  k.bevel('yellow',[0,h*.93,0],[l*.82,.10,w*.70],.009);
  const lift=group('LoadingDeck');
  rollerBed(k,l*.82,w*.78,.29,lift,10);
  box('steel',[0,.139,0],[l*.85,.11,w*.804],lift);
  box('yellow',[l*.43,.158,0],[.053,.065,w*.81],lift);
  root.parts={lift};
  liftMotion(k,lift);
  return root.optimize();
}

export default createGoodsLift;
