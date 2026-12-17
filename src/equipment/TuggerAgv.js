import {vehicleKit,vehicleChassis,vehicleShell,vehicleDone} from './vehicleParts.js';
export function createTuggerAgv(options={}) {
  const k=vehicleKit('TuggerAgv',{length:1.45,width:.84,height:.71,bodyHeight:.32,wheelDiameter:.26,towBarLength:.36,towPinDiameter:.088,towHeight:.24,handleWidth:.30},options,{yellow:0xe8a620});
  const {root,box,cyl,group,parameters:p}=k;
  if(p.height<p.bodyHeight+.2||p.towHeight<.1||p.towHeight>p.bodyHeight||p.handleWidth>p.width-.1){root.dispose();throw new Error('牵引车高度、牵引销或把手无法装配');}
  vehicleChassis(k,'steel',{sensors:false});
  const tower=group('PowerUnit',root,[p.length*.205,p.bodyHeight+.003,0]);
  vehicleShell(k,'yellow',[0,0,0],[p.length*.54,p.height-p.bodyHeight-.09,p.width-.05],.095,tower);
  const handle=group('Handle',root,[p.length*.25,p.height-.147,0]);
  box('dark',[0,0,0],[.20,.045,.24],handle).rotation.z=.16;
  cyl('dark',[0,.065,0],.025,.10,'y',handle);
  cyl('rubber',[0,.125,0],.022,p.handleWidth,'z',handle,16);
  const hitch=group('TowHitch',root,[-p.length/2,p.towHeight,0]);
  box('steel',[-p.towBarLength/2,0,0],[p.towBarLength,.045,.10],hitch);
  cyl('steel',[-p.towBarLength+.045,.05,0],p.towPinDiameter/2,.09,'y',hitch,20);
  root.parts.tower=tower;root.parts.handle=handle;root.parts.hitch=hitch;
  return vehicleDone(k);
}
export default createTuggerAgv;
