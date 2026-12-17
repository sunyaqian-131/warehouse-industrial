import {kit} from '../core.js';
import {spec,positive} from '../parameters.js';
/** L100×100×10角钢天轨；尺寸为米，height是角钢底面标高。 */
export function createTopRail(options={}){
 const p=spec('topRail',options);positive(p,['length','height','leg','thickness']);if(p.thickness>=p.leg)throw Error('角钢壁厚必须小于边长');
 const {root,box,profile}=kit('TopRail',p),a=p.leg,t=p.thickness;
 const steel=profile('steel',[[-a/2,0],[a/2,0],[a/2,t],[-a/2+t,t],[-a/2+t,a],[-a/2,a]],p.length);steel.position.y=p.height;
 if(p.includeSupports)for(const x of[1,p.length-1]){for(const z of[-1.1,1.1]){box('steel',[x,(p.height+.1)/2,z],[.12,p.height+.02,.12]);box('steel',[x,.02,z],[.35,.04,.35]);}box('steel',[x,p.height+.16,0],[.16,.2,2.5]);box('steel',[x,p.height+.07,0],[.3,.04,.15]);}return root.optimize();
}
export default createTopRail;
