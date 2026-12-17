import {Group,Mesh,BufferGeometry,Float32BufferAttribute,MeshStandardMaterial} from 'three';
import {disposeModel} from '../core.js';
import {positive} from '../parameters.js';
import asset from '../assets/underRideAgvBlenderAsset.js';

// Blender owns exterior topology and manufactured detail. JS assembles named
// parts and permits preview dimensions; exact changes are rebuilt in Blender.
const decode=s=>{const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return new Float32Array(b.buffer);};
const templates=asset.parts.map(part=>({...part,meshes:part.meshes.map(m=>({...m,positions:decode(m.positions),normals:decode(m.normals),uv:decode(m.uv)}))}));
export const underRideAgvDefaults=Object.freeze({...asset.parameters});
export function createUnderRideAgv(options={}) {
  if('cornerRadius' in options&&options.cornerRadius!==asset.parameters.cornerRadius)throw new Error('修改车壳圆角请在参数文件中设置 cornerRadius 后重新生成 Blender 资源');
  const p={...asset.parameters,...options},base=asset.parameters;
  p.wheelTrack=options.wheelTrack??p.width-(base.width-base.wheelTrack);
  p.wheelBase=options.wheelBase??p.length*(base.wheelBase/base.length);
  positive(p,Object.keys(base));
  if(Math.min(p.length,p.width)<.8||p.height-p.groundClearance<.20)throw new Error('车体尺寸过小，无法容纳当前标准装配件');
  if(p.wheelTrack+p.wheelWidth>p.width||p.wheelTrack<p.wheelWidth+.10||p.wheelDiameter>p.height-.036||p.wheelBase>p.length-.2||p.groundClearance>=.045)throw new Error('轮径、轮距、离地间隙或支撑轮轴距超出安装空间');
  if(p.loadPlateDiameter>Math.min(p.length,p.width)-.10||p.centerHoleDiameter>=p.loadPlateDiameter*.5||p.recessDepth>p.height*.3||p.recessDepth<.022)throw new Error('承载盘、中央孔或凹孔深度超出安装空间');
  const root=new Group();root.name='UnderRideAgv';
  root.userData={parameters:p,construction:'blender-hybrid',provisional:true,source:'models/under-ride-agv.blend',
    precision:Object.keys(base).every(k=>base[k]===p[k])?'authored':'preview-deformation',
    purpose:'按照片制作的外观模型；背面和底部暂定，非制造CAD'};
  root.parts={wheels:[],driveWheels:[],casters:[],sensors:[],controlPanels:[]};
  const materials={};
  for(const [key,f] of Object.entries(asset.materials)) {
    const m=new MeshStandardMaterial({metalness:f.metalness,roughness:f.roughness});
    m.name=key;m.color.setRGB(...f.color);m.emissive.setRGB(...f.emissive);materials[key]=m;
  }
  for(const source of templates) {
    const group=new Group();group.name=source.name;group.position.fromArray(source.position);
    const mode=source.mode;
    if(mode==='front'||mode==='rear') {
      group.position.x=source.position[0]+(mode==='front'?1:-1)*(p.length-base.length)/2;
      group.position.z=source.position[2]*p.width/base.width;
      group.position.y=source.position[1]*p.height/base.height;
    }
    if(mode==='wheel')group.position.set(0,p.wheelDiameter/2,Math.sign(source.position[2])*p.wheelTrack/2);
    if(mode==='caster')group.position.x=Math.sign(source.position[0])*p.wheelBase/2;
    for(const template of source.meshes) {
      const positions=template.positions.slice(),normals=template.normals.slice();
      for(let i=0;i<positions.length;i+=3) {
        let sx=1,sy=1,sz=1;
        if(mode==='shell') {
          sx=p.length/base.length;sz=p.width/base.width;sy=(p.height-p.groundClearance)/(base.height-base.groundClearance);
          positions[i]*=sx;positions[i+2]*=sz;positions[i+1]=p.groundClearance+(positions[i+1]-base.groundClearance)*sy;
        } else if(mode==='plate') {
          const r=Math.hypot(positions[i],positions[i+2]),oldHole=base.centerHoleDiameter/2,newHole=p.centerHoleDiameter/2;
          const newR=r<=oldHole?r*newHole/oldHole:newHole+(r-oldHole)*(p.loadPlateDiameter/2-newHole)/(base.loadPlateDiameter/2-oldHole);
          sx=sz=r>1e-9?newR/r:1;positions[i]*=sx;positions[i+2]*=sz;
          const depth=base.height-positions[i+1];positions[i+1]=p.height-depth*(depth>.025?p.recessDepth/base.recessDepth:1);
        } else if(mode==='wheel') {
          sx=sy=p.wheelDiameter/base.wheelDiameter;sz=p.wheelWidth/base.wheelWidth;
          positions[i]*=sx;positions[i+1]*=sy;positions[i+2]*=sz;
        }
        if(sx!==1||sy!==1||sz!==1){const nx=normals[i]/sx,ny=normals[i+1]/sy,nz=normals[i+2]/sz,n=Math.hypot(nx,ny,nz);normals[i]=nx/n;normals[i+1]=ny/n;normals[i+2]=nz/n;}
      }
      const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(positions,3));g.setAttribute('normal',new Float32BufferAttribute(normals,3));g.setAttribute('uv',new Float32BufferAttribute(template.uv.slice(),2));
      const mesh=new Mesh(g,materials[template.material]);mesh.name=template.material;group.add(mesh);
    }
    root.add(group);
    if(mode==='wheel'){root.parts.wheels.push(group);root.parts.driveWheels.push(group);}
    if(mode==='caster'){root.parts.wheels.push(group);root.parts.casters.push(group);}
    if(source.name.includes('Sensor'))root.parts.sensors.push(group);
    if(source.name.includes('Controls'))root.parts.controlPanels.push(group);
    const keys={BodyShell:'body',Chassis:'chassis',Undertray:'undertray',Bumper:'bumper',TopCover:'cover',LoadPlate:'loadPlate',FrontBay:'frontBay',StatusBand:'statusBand',Nameplate:'nameplate'};
    if(keys[source.name])root.parts[keys[source.name]]=group;
  }
  root.dispose=()=>disposeModel(root);
  root.userData.previewDirection=[1.45,1.08,1.36];
  root.userData.previewFov=23;
  return root;
}
export default createUnderRideAgv;
