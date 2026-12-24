import {Float32BufferAttribute} from 'three';
import {kit} from '../core.js';
import {spec,positive,PARAMETERS} from '../parameters.js';
/** 单侧双深横梁货架；X从首跨起点开始，Z为从巷道向货架内部。 */
export function createDoubleDeepRack(options={}){
 const p=spec('rack',options),pal={...PARAMETERS.pallet,...options.pallet};positive(p,['height','bays','bayPitch','levels','levelPitch','depthPitch','upright','beamHeight']);
 const overview=p.detail!=='full';
 if(!Number.isInteger(p.bays)||!Number.isInteger(p.levels))throw Error('跨数和层数必须为整数');
 if(p.firstLevel+(p.levels-1)*p.levelPitch+pal.height+1.15>p.height)throw Error('顶层载荷示意超出货架高度，请调整层数/层距');
 if(pal.width+.12>p.bayPitch/2||pal.depth+.1>p.depthPitch)throw Error('托盘与货架跨距/深距不匹配');
 const {root,box,bar,cyl}=kit('DoubleDeepRack',p),zs=[0,1].flatMap(d=>{const c=p.frontFace+(d+.5)*p.depthPitch;return[c-pal.depth*.44,c+pal.depth*.44]});
 for(let b=0;b<=p.bays;b++){const x=b*p.bayPitch;for(const z of zs){
  const webHeight=p.height-.03;
  const mid=.03+webHeight/2;
  if(overview){
    box('blue',[x,mid,z-.0015],[p.upright+.006,webHeight,p.upright+.003]);
  }else{
    box('blue',[x,mid,z-p.upright/2],[p.upright-.006,webHeight,.006]);
    for(const dx of [-p.upright/2,p.upright/2]){
      box('blue',[x+dx,mid,z-.0015],[.006,webHeight,p.upright+.003]);
    }
  }
  box('steel',[x,.015,z],[.25,.03,.23]);
  if(!overview)for(const dx of[-.085,.085])cyl('dark',[x+dx,.038,z],.012,.016);
  if(z===zs[0]){
    box('yellow',[x,.23,z-.083],[.16,.40,.038]);
    if(!overview){
      for(const y of [.13,.33]) box('dark',[x,y,z-.105],[.158,.046,.008]);
      for(let level=0;level<p.levels;level++){
        const top=p.firstLevel+level*p.levelPitch;
        box('orange',[x,top-.075,z-p.upright/2-.010],[p.upright+.028,.224,.014]);
        for(const offset of [-.14,-.02]) box('steel',[x,top+offset,z-p.upright/2-.02],[.028,.027,.006]);
        for(let i=1;i<=5;i++) box('dark',[x,top+.10*i,z-p.upright/2-.0045],[.026,.051,.003]);
      }
    }
  }
 }for(let y=.4;y+1.4<p.height;y+=1.5){bar('brace',[x-.019,y,zs[0]],[x-.019,y+1.4,zs.at(-1)]);bar('brace',[x+.019,y,zs.at(-1)],[x+.019,y+1.4,zs[0]]);}}
 for(let b=0;b<p.bays;b++)for(let l=0;l<p.levels;l++)for(const z of zs)box('orange',[(b+.5)*p.bayPitch,p.firstLevel+l*p.levelPitch-p.beamHeight/2,z],[p.bayPitch-p.upright-.006,p.beamHeight,.08]);
 if(!overview)for(let b=0;b<p.bays;b++) for(let level=0;level<p.levels;level++){
   const y=p.firstLevel+level*p.levelPitch-p.beamHeight/2;
   const x=(b+.5)*p.bayPitch;
   box('load',[x,y,zs[0]-.044],[.28,.093,.008]);
   for(let i=0;i<9;i++) box('dark',[x-.1+i*.024,y,zs[0]-.05],[i%2?.007:.015,.055,.004]);
 }
 root.slots=[];for(let b=0;b<p.bays;b++)for(let l=0;l<p.levels;l++)for(let d=0;d<2;d++)for(let q=0;q<2;q++)root.slots.push({id:`${b+1}-${l+1}-${d+1}-${q+1}`,position:[(b+(q+.5)/2)*p.bayPitch,p.firstLevel+l*p.levelPitch,p.frontFace+(d+.5)*p.depthPitch],ratedLoadKg:1000});
 // Batch the three powder coat colours without merging them with bare steel.
 const paint=new Set(['183c82','c75a32','f5be20','234a91']);
 root.optimize();
 const panels=root.children.filter(mesh=>paint.has(mesh.material.color.getHexString()));
 const shared=panels[0].material.clone();
 shared.color.setHex(0xffffff);
 shared.vertexColors=true;
 for(const panel of panels){
   const colors=new Float32Array(panel.geometry.attributes.position.count*3);
   for(let i=0;i<colors.length;i+=3) panel.material.color.toArray(colors,i);
   panel.geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
   panel.material.dispose();
   panel.material=shared;
 }
 return root.optimize();
}
export default createDoubleDeepRack;
