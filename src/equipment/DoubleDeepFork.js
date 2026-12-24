import {kit} from '../core.js';
import {spec,positive,clamp} from '../parameters.js';
/** 一套两叉梁、三级可动伸缩段。setExtension(m)控制总行程，正负沿Z。 */
export function createDoubleDeepFork(options={}){
 const p=spec('fork',options);positive(p,['stageLength','stageStroke','pairSpacing','palletHeight']);if(p.stageStroke>=p.stageLength)throw Error('伸缩段需保留重叠长度');
 const {root,box,cyl,group,bevel}=kit('DoubleDeepFork',p);
 const overview=p.detail==='overview';
 const stages=[];
 const top=p.palletBottomY+p.palletHeight-.0495;
 const railBase=top-.126;
 const plateTop=Math.min(.19,railBase-.035);
 const baseSize=[Math.max(1.1,p.pairSpacing+.25),.12,.95];
 if(overview)box('dark',[0,plateTop-.06,0],baseSize);
 else bevel('dark',[0,plateTop-.06,0],baseSize,.008);
 const motorRadius=Math.min(.045,(railBase-plateTop)*.45);
 cyl('dark',[0,plateTop+motorRadius,0],motorRadius,.38,'z',root,overview?8:16);
 if(!overview)for(const z of [-.21,.21]){
   box('blue',[0,plateTop+motorRadius,z],[.13,2*motorRadius,.068]);
   cyl('steel',[0,plateTop+motorRadius,z],motorRadius*.34,p.pairSpacing,'x');
 }
 const guideLength=Math.min(p.stageLength,Math.max(.95,p.stageStroke*2-p.stageLength+.16));
 for(const x of [-p.pairSpacing/2,p.pairSpacing/2]){
   const support=railBase-plateTop;
   box('blue',[x,plateTop+support/2,0],[.178,support,guideLength]);
   for(const side of [-1,1]){
     box('steel',[x+side*.08,railBase+.017,0],[.014,.034,guideLength]);
     if(!overview)for(const z of [-.36,.36]) cyl('steel',[x+side*.104,plateTop+.008,z],.012,.016);
   }
 }
 // The next slide fits between the guide lips of the previous channel.
 let parent=root;
 for(let i=0;i<3;i++){
   const node=group('ForkStage'+(i+1),parent);
   const width=.14-i*.028;
   const y=railBase+i*.042;
   for(const x of [-p.pairSpacing/2,p.pairSpacing/2]){
     const material=i===2?'steel':'dark';
     if(overview)box(material,[x,y+.021,0],[width,.042,p.stageLength],node);
     else bevel(material,[x,y+.021,0],[width,.042,p.stageLength],i===2?.008:.003,node);
     for(const side of [-1,1]){
       if(i<2) box('steel',[x+side*(width/2-.005),y+.049,0],[.01,.014,p.stageLength*.96],node);
       if(!overview)for(const z of [-.44,.44]){
         cyl('steel',[x+side*width/2,y+.021,z*p.stageLength],.012,.004,'x',node);
       }
     }
   }
   stages.push(node);
   parent=node;
 }
 root.parts={stages,tip:parent};root.maxExtension=3*p.stageStroke;root.extension=0;
 root.setExtension=(metres)=>{root.extension=clamp(metres,-root.maxExtension,root.maxExtension);stages.forEach(g=>g.position.z=root.extension/3);return root.extension;};return root.optimize();
}
export default createDoubleDeepFork;
