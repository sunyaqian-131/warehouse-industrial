import {kit} from '../core.js';
import {spec,positive} from '../parameters.js';
/** 三纵底梁木托盘，含垫块与插叉口；尺寸/材质暂定。原点在底面中心。 */
export function createPallet(options={}){
 const p=spec('pallet',options);positive(p,['width','depth','height']);if(p.height<.12)throw Error('托盘高度至少 .12m，以保留当前插孔结构');
 const k=kit('Pallet',p),{box,root}=k,w=p.width,d=p.depth,h=p.height;
 for(const z of[-.44,-.22,0,.22,.44])box('wood',[0,h-.012,z*d],[w,.024,d*.12]);
 for(const x of[-w*.4,0,w*.4]){box('wood',[x,.012,0],[w*.16,.024,d]);for(const z of[-.37,0,.37])box('wood',[x,h/2-.0125,z*d],[w*.16,h-.073,d*.16]);}
 for(const z of[-.37,0,.37])box('wood',[0,h-.0365,z*d],[w,.025,d*.16]);return root.optimize();
}
export default createPallet;
