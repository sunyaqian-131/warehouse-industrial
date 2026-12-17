import {BufferGeometry,Float32BufferAttribute} from 'three';

// Horizontal corner radius and vertical lip radius are independent.
// Smooth normals follow the true arc, while the lids remain planar.
export function roundedShell(length,height,width,radius){
  const corner=Math.min(radius,length*.49,width*.49);
  const lip=Math.min(corner*.45,height*.22,.018);
  const segments=corner>.06 ? 7 : 3;
  const positions=[],normals=[],uv=[],indices=[];
  const count=4*(segments+1);
  const angles=corner>.06&&lip>.009 ? [-90,-45,0,0,45,90]:[-90,0,0,90];
  for(const [row,degrees] of angles.entries()){
    const slope=degrees*Math.PI/180;
    const horizontal=Math.cos(slope);
    const vertical=Math.sin(slope);
    const y=(row<angles.length/2?lip:height-lip)+lip*vertical;
    const r=corner-lip+lip*horizontal;
    for(let cornerIndex=0;cornerIndex<4;cornerIndex++){
      const cx=(cornerIndex===0||cornerIndex===3?1:-1)*(length/2-corner);
      const cz=(cornerIndex<2?1:-1)*(width/2-corner);
      for(let j=0;j<=segments;j++){
        const theta=(cornerIndex+j/segments)*Math.PI/2;
        const dx=Math.cos(theta),dz=Math.sin(theta);
        const x=cx+r*dx,z=cz+r*dz;
        positions.push(x,y,z);
        normals.push(horizontal*dx,vertical,horizontal*dz);
        uv.push(x/length+.5,z/width+.5);
      }
    }
    if(row===0) continue;
    const start=(row-1)*count;
    for(let i=0;i<count;i++){
      const a=start+i,b=start+(i+1)%count;
      indices.push(a,a+count,b,b,a+count,b+count);
    }
  }
  const top=(angles.length-1)*count;
  for(let i=1;i<count-1;i++){
    indices.push(0,i,i+1,top,top+i+1,top+i);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  return geometry;
}
