import {BufferGeometry, Float32BufferAttribute} from 'three';

// Continuous enclosure with analytic lip normals. Rebuilt at actual dimensions.
export function agvShell(l,w,h,r,lip,segments=8) {
  const p=[],n=[],ix=[],rows=[-90,-45,0,0,45,90], count=4*(segments+1);
  for(let row=0;row<rows.length;row++) {
    const a=rows[row]*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
    const y=(row<3?lip:h-lip)+lip*s;
    for(let corner=0;corner<4;corner++)for(let j=0;j<=segments;j++) {
      const t=(corner+j/segments)*Math.PI/2, x=Math.cos(t), z=Math.sin(t);
      p.push((corner===0||corner===3?1:-1)*(l/2-r)+(r-lip+lip*c)*x,y,(corner<2?1:-1)*(w/2-r)+(r-lip+lip*c)*z);
      n.push(c*x,s,c*z);
    }
    if(row)for(let i=0;i<count;i++){const a=(row-1)*count+i,b=(row-1)*count+(i+1)%count;ix.push(a,a+count,b,b,a+count,b+count);}
  }
  for(let i=1;i<count-1;i++)ix.push(0,i,i+1,5*count,5*count+i+1,5*count+i);
  const uv=[];for(let i=0;i<p.length;i+=3)uv.push(p[i]/l+.5,p[i+2]/w+.5);
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setAttribute('normal',new Float32BufferAttribute(n,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(ix);return g;
}

export const agvFinishes={
  paint:[0xdf4937,.18,.32],trim:[0x30363d,.08,.62],rubber:[0x191d21,0,.88],
  alloy:[0x858f98,.8,.32],glass:[0x101e29,.3,.18],light:[0x84eacb,.05,.28],
  red:[0xcc2227,.05,.38],yellow:[0xe8b62c,.08,.45],
};
