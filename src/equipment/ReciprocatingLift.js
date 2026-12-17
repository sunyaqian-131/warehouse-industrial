import {referenceKit, rollerBed, liftMotion, liftTower} from './referenceParts.js';

export function createReciprocatingLift(options = {}) {
  const k = referenceKit('ReciprocatingLift',{length:1.75,width:1.52,height:5.5,stroke:3.9},options,{steel:0xa4b0b1});
  const {root,box,cyl,group,parameters:{length:l,width:w,height:h,stroke}}=k;
  if(stroke>=h-.75) throw Error('行程超出提升机框架');
  liftTower(k);
  for(const y of [h*.28,h*.51,h*.74]) box('green',[-l*.44,y,0],[.062,.057,w*.81]);
  const lift=group('RollerCarriage');
  rollerBed(k,l*.79,w*.75,.46,lift,9);
  k.bevel('green',[0,.33,0],[l*.73,.106,w*.68],.008,lift);
  for(const z of [-w*.37,w*.37]) box('steel',[-l*.32,.58,z],[.095,.43,.048],lift);
  cyl('dark',[-l*.31,h-.23,w*.24],.13,.29,'z');
  root.parts={lift};
  liftMotion(k,lift);
  return root.optimize();
}

export default createReciprocatingLift;
