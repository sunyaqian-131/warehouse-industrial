import {vehicleKit,vehicleChassis,vehicleShell,vehicleDone} from './vehicleParts.js';
export function createHeavyDutyAgv(options={}) {
  const k=vehicleKit('HeavyDutyAgv',{length:3.4,width:1.95,height:.48,wheelDiameter:.298,wheelWidth:.12,cornerRadius:.22,deckThickness:.045},options,{blue:0x182c62});
  const {root,group,cyl,parameters:p}=k;
  if(p.deckThickness>p.height*.4){root.dispose();throw new Error('deckThickness 过大');}
  vehicleChassis(k,'blue');
  const deck=group('LoadDeck',root,[0,p.bodyHeight+.003,0]);
  vehicleShell(k,'dark',[0,0,0],[p.length-.06,p.deckThickness,p.width-.06],p.cornerRadius-.02,deck);
  for(const x of [-p.length*.37,p.length*.37])for(const z of [-p.width*.33,p.width*.33])cyl('steel',[x,p.deckThickness+.0035,z],.03,.006,'y',deck);
  root.parts.deck=deck;
  return vehicleDone(k);
}
export default createHeavyDutyAgv;
