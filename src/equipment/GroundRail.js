import {kit} from '../core.js';
import {spec,positive} from '../parameters.js';
/** 30kg/m地轨，轨底/轨腰/轨头的折线截面；省略轧制圆角，非质量精确模型。 */
export function createGroundRail(options={}){
 const p=spec('groundRail',options);positive(p,['length','height','headWidth','baseWidth','web']);
 const {root,profile,box,cyl}=kit('GroundRail',p),h=p.height,b=p.baseWidth/2,w=p.web/2,t=p.headWidth/2;
 const m=profile('steel',[[-b,0],[b,0],[b,.012],[w,.025],[w,h-.032],[t,h-.026],[t,h],[-t,h],[-t,h-.026],[-w,h-.032],[-w,.025],[-b,.012]],p.length);m.position.y=p.baseY;
 for(let x=.3;x<p.length;x+=.6){box('steel',[x,.02,0],[.26,.04,.3]);for(const z of[-.095,.095]){box('steel',[x,.052,z],[.12,.024,.06]);cyl('dark',[x,.075,z],.014,.022);}}
 for(const x of[.4,p.length-.4]){box('yellow',[x,.25,0],[.15,.3,.4]);cyl('dark',[x,.27,0],.08,.35,'x');}return root.optimize();
}
export default createGroundRail;
