import {vehicleKit,vehicleChassis,vehicleDone} from './vehicleParts.js';
export function createCarrierAgv(options={}) {
  const k=vehicleKit('CarrierAgv',{length:1.45,width:1.05,height:.46,wheelDiameter:.212,rollerDiameter:.08,rollerPitch:.13,rollerHeight:.52},options,{blue:0x244b91});
  const {root,group,cyl,box,parameters:p}=k;
  p.rollerHeight=options.rollerHeight??p.bodyHeight+.106;
  if(p.rollerPitch<p.rollerDiameter+.006||p.rollerHeight-p.rollerDiameter<p.bodyHeight+.003||p.rollerDiameter>p.length-.25){root.dispose();throw new Error('rollerPitch 或 rollerHeight 缺少滚筒安装间隙');}
  vehicleChassis(k,'yellow',{sensors:false});
  const bed=group('RollerBed');
  const usable=p.length-.18, count=Math.floor((usable-p.rollerDiameter)/p.rollerPitch)+1;
  for(let i=0;i<count;i++)cyl('steel',[(i-(count-1)/2)*p.rollerPitch,p.rollerHeight-p.rollerDiameter/2,0],p.rollerDiameter/2,p.width-.16,'z',bed,20);
  for(const side of [-1,1])box('blue',[0,p.rollerHeight-.045,side*(p.width/2-.045)],[p.length-.12,.08,.05],bed);
  root.parts.rollerBed=bed;
  return vehicleDone(k);
}
export default createCarrierAgv;
