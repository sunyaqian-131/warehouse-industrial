import {kit} from '../core.js';
import {spec,positive} from '../parameters.js';
import {createDoubleDeepFork} from './DoubleDeepFork.js';
/** 单工位载货台。includeFork=false可独立复用；堆垛机内部显式组合货叉。 */
export function createLoadCarriage(options={}){
 const p=spec('carriage',options);positive(p,['width','depth']);const {root,box,cyl}=kit('LoadCarriage',p);
 const overview=p.detail==='overview', segments=overview?8:16;
 box('orange',[0,.03,0],[p.width,.12,p.depth]);for(const x of[-p.width/2+.045,p.width/2-.045]){box('orange',[x,.22,0],[.09,.26,p.depth-.05]);for(const z of[-p.depth*.37,p.depth*.37])cyl('steel',[x,.2,z],.075,.07,'x',root,segments);}
 const spacing=options.mastSpacing??2.3;
 for(const side of [-1,1]){
   const x=side*(spacing/2-.29);
   box('orange',[x,.38,0],[.12,.75,.32]);
   const reach=Math.abs(x)-p.width/2;
   if(reach>0) box('orange',[side*(p.width/2+reach/2),.06,0],[reach,.118,.30]);
   for(const y of [.15,.60]){
     const axle=side*(spacing/2-.20);
     cyl('dark',[axle,y,0],.09,.12,'z',root,segments);
     if(!overview)for(const z of [-.078,.078]){
       box('steel',[side*(spacing/2-.228),y,z],[.115,.068,.027]);
       cyl('dark',[axle,y,z],.022,.038,'z');
     }
   }
   box('steel',[x,.65,.265],[.09,.09,.21]);
 }
 if(p.includeFork){const f=createDoubleDeepFork({detail:p.detail,...options.fork});root.add(f);root.parts.fork=f;}return root.optimize();
}
export default createLoadCarriage;
