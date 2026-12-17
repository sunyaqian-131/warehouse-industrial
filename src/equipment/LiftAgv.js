import {vehicleKit,vehicleChassis,vehicleShell,vehicleDone} from './vehicleParts.js';
import {liftMotion} from './referenceParts.js';
export function createLiftAgv(options={}) {
  const k=vehicleKit('LiftAgv',{length:1.06,width:.88,height:.24,stroke:.48,wheelDiameter:.172,deckLength:.88,deckWidth:.73,deckThickness:.065,actuatorDiameter:.246},options,{orange:0xe64621});
  const {root,cyl,group,parameters:p}=k;
  if(p.deckLength>p.length||p.deckWidth>p.width||p.actuatorDiameter>Math.min(p.deckLength,p.deckWidth)-.04){root.dispose();throw new Error('顶升平台或执行器尺寸超出车身');}
  vehicleChassis(k,'orange',{sensors:false});
  const lift=group('LiftDeck');
  cyl('dark',[0,p.bodyHeight+.126,0],p.actuatorDiameter/2,.25,'y',lift);
  vehicleShell(k,'dark',[0,p.bodyHeight+.251,0],[p.deckLength,p.deckThickness,p.deckWidth],.095,lift);
  const actuator=cyl('steel',[0,p.bodyHeight+.070,0],p.actuatorDiameter*.32,.14);
  actuator.name='LiftActuator';actuator.userData.dynamic=true;
  root.parts.lift=lift;root.parts.actuator=actuator;
  liftMotion(k,lift);
  const update=root.update,reset=root.reset;
  function sync(){actuator.scale.y=1+root.liftHeight/.14;actuator.position.y=p.bodyHeight+.070+root.liftHeight/2;}
  root.update=dt=>{update(dt);sync();};root.reset=()=>{reset();sync();};
  return vehicleDone(k);
}
export default createLiftAgv;
