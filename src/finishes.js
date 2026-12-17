import {Color} from 'three';

const monitor=new Map([
  [0x183c82,0x3477bd],[0x234a91,0x487ab1],[0xc75a32,0xed8243],
  [0xf28c18,0xff7918],[0xe77c18,0xf88326],[0x1c4385,0x285c94],
  [0x21457b,0x2d6197],[0xd9dde1,0x405366],[0xcda46d,0xb89e83],
  [0xd8b583,0xc8b39a],[0xc9a16f,0xb5997a]
]);
const originalColors=new WeakMap();

// Keep original linear RGB data even after repeated switches. Merged
// equipment and instanced cartons store colour outside the material.
export function setFinishes(root,dark){
  const visited=new Set();
  const sample=new Color();
  function recolor(attribute){
    if(!attribute||visited.has(attribute)) return;
    visited.add(attribute);
    if(!originalColors.has(attribute)){
      if(!dark) return;
      originalColors.set(attribute,attribute.array.slice());
    }
    const original=originalColors.get(attribute);
    attribute.array.set(original);
    if(dark){
      for(let i=0;i<original.length;i+=3){
        const color=monitor.get(sample.fromArray(original,i).getHex());
        if(color!==undefined) sample.setHex(color).toArray(attribute.array,i);
      }
    }
    attribute.needsUpdate=true;
  }
  root.traverse(part=>{
    if(!part.isMesh) return;
    const material=part.material;
    if(material.color&&!visited.has(material)){
      visited.add(material);
      if(!originalColors.has(material)) originalColors.set(material,material.color.getHex());
      const hex=originalColors.get(material);
      material.color.setHex(dark?(monitor.get(hex)??hex):hex);
    }
    recolor(part.geometry.attributes.color);
    recolor(part.instanceColor);
  });
}
