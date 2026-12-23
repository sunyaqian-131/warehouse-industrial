import {DataTexture, LinearFilter, Matrix4, Mesh, MeshStandardMaterial,
  PlaneGeometry, SRGBColorSpace, Vector3} from 'three';

function instrumentationTexture(){
  const width=128, height=80;
  const pixels=new Uint8Array(width*height*4);
  function fill(x,y,w,h,rgb){
    for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++){
      const i=((height-1-row)*width+col)*4;
      pixels[i]=rgb[0];pixels[i+1]=rgb[1];pixels[i+2]=rgb[2];pixels[i+3]=255;
    }
  }
  fill(0,0,128,80,[14,21,28]);
  fill(5,5,118,13,[29,43,53]);
  fill(10,9,3,5,[95,180,153]);
  fill(17,10,27,3,[133,157,172]);
  fill(108,9,9,5,[103,126,140]);
  fill(5,23,61,48,[23,34,43]);
  fill(72,23,51,21,[25,38,47]);
  fill(72,49,51,22,[25,38,47]);
  for(const y of [29,39,49,59])fill(11,y,49,1,[37,51,61]);
  for(const x of [18,28,38,48])fill(x,27,1,38,[40,54,64]);
  fill(17,49,22,2,[89,162,145]);
  fill(37,34,2,17,[89,162,145]);
  fill(37,34,13,2,[89,162,145]);
  fill(48,32,5,5,[144,201,182]);
  fill(79,29,27,2,[116,146,163]);
  fill(79,36,30,3,[53,77,85]);
  fill(79,36,21,3,[85,151,123]);
  fill(79,55,24,2,[110,140,158]);
  fill(79,62,35,2,[70,93,107]);
  const texture=new DataTexture(pixels,width,height);
  texture.colorSpace=SRGBColorSpace;
  texture.magFilter=LinearFilter;
  texture.minFilter=LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

/** Pitch is measured from the horizontal plane. The bezel supplies the housing. */
export function mountOperatorDisplay(parent,position,width,height,pitch=Math.PI/2){
  const map=instrumentationTexture();
  const glass=new MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,
    emissiveIntensity:.38,roughness:.38,metalness:.04});
  glass.addEventListener('dispose',()=>map.dispose());
  const screen=new Mesh(new PlaneGeometry(width,height),glass);
  screen.name='OperatorDisplay';
  const right=new Vector3(0,0,1);
  const up=new Vector3(Math.cos(pitch),Math.sin(pitch),0);
  screen.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right,up,new Vector3().crossVectors(right,up)));
  screen.position.set(...position);
  parent.add(screen);
}
