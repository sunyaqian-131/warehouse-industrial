import {vehicleKit,vehicleChassis,vehicleShell,vehicleDone} from './vehicleParts.js';
export function createUnderRideAmr(options={}) {
  const k=vehicleKit('UnderRideAmr',{length:1.02,width:.78,height:.26,wheelDiameter:.187,cornerRadius:.16,loadPlateDiameter:.406,deckThickness:.035},options,{load:0xd3d6d5});
  const {root,cyl,group,parameters:p}=k;
  if(p.deckThickness>.12||p.loadPlateDiameter>Math.min(p.width-.12,p.length-.25)){root.dispose();throw new Error('承载盘或顶盖尺寸超出安装空间');}
  vehicleChassis(k,'load');
  const cover=group('TopCover',root,[0,p.bodyHeight+.002,0]);
  vehicleShell(k,'dark',[0,0,0],[p.length-.08,p.deckThickness,p.width-.08],p.cornerRadius-.02,cover);
  const plate=group('LoadPlate',root,[0,p.bodyHeight+p.deckThickness+.004,0]);
  cyl('steel',[0,.005,0],p.loadPlateDiameter/2,.01,'y',plate,32);
  cyl('dark',[0,.011,0],.08,.002,'y',plate,24);
  root.parts.cover=cover;root.parts.loadPlate=plate;
  return vehicleDone(k);
}
export default createUnderRideAmr;
