import {mountOperatorDisplay} from './operatorDisplay.js';
import {Mesh,BufferGeometry,Float32BufferAttribute,MeshStandardMaterial} from 'three';
import {referenceKit} from './referenceParts.js';
import asset from '../assets/palletTruckAgvBlenderAsset.js';

const decode=s=>new Float32Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const modules=Object.fromEntries(asset.parts.map(part=>[part.name,{
  position:part.position,meshes:part.meshes.map(m=>({
    material:m.material,position:decode(m.positions),normal:decode(m.normals),uv:decode(m.uv)
  }))
}]));

// Metres, +X along the forks. Only the straight shank changes length.
export function createPalletTruckAgv(options={}){
  const k=referenceKit('PalletTruckAgv',{...asset.parameters,bodyDepthScale:.80},options,{load:0xe6f3ff});
  const {root,box,cyl,group,bevel,materials,parameters:p}=k;
  const {width:w,height:h,forkLength:l,forkWidth:f,forkSpacing:d}=p;
  if(p.bodyDepthScale<.62||p.bodyDepthScale>1||w<.53||h<1.8||l<.8||f<.10||d<=f||d+f>w)throw new RangeError('货叉或立柱安装空间不足');
  const body=group('PowerUnit'),forks=group('Forks'),mast=group('NavigationMast');
  const handle=group('Tiller');
  root.parts={body,forks,mast,handle};
  root.userData.previewDirection=[-1.15,.37,1.52];
  root.userData.previewFov=30;
  root.userData.provisional=true;
  materials.load.emissive.setHex(0xabc7eb);
  materials.load.emissiveIntensity=1.1;

  root.userData.construction='blender-hybrid';
  root.userData.source='models/pallet-truck-agv.blend';
  for(const [key,m] of Object.entries(asset.materials)){
    const mat=materials[key]??new MeshStandardMaterial();
    mat.color.fromArray(m.color);
    mat.roughness=m.roughness;
    mat.metalness=m.metalness;
    materials[key]=mat;
  }
  materials.light.emissive.setHex(0x534e40);
  function mount(name,parent,z=0){
    const part=modules[name];
    for(const m of part.meshes){
      const geometry=new BufferGeometry();
      for(const attr of ['position','normal','uv'])
        geometry.setAttribute(attr,new Float32BufferAttribute(m[attr],attr==='uv'?2:3));
      if(name==='Tine'){
        const pos=geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          if(pos.getX(i)>.1)pos.setX(i,pos.getX(i)+l-1.18);
        }
        geometry.scale(1,1,f/.16);
      }else if(name==='PowerUnit'){
        geometry.scale(1,1,w/.65);
      }
      const mesh=new Mesh(geometry,materials[m.material]);
      mesh.position.z=z;
      parent.add(mesh);
    }
  }
  mount('PowerUnit',body);
  body.scale.x=p.bodyDepthScale;
  mast.position.x=-.097*(p.bodyDepthScale-1);
  handle.position.fromArray(modules.Tiller.position);
  handle.position.x*=p.bodyDepthScale;
  mount('Tiller',handle);
  for(const s of [-1,1]){
    const z=s*d/2;
    mount('Tine',forks,z);
    for(const x of [l-.255,l-.181]){
      cyl('rubber',[x,.036,z],.036,f*.53,'z',forks,14);
      cyl('steel',[x,.036,z],.012,f*.82,'z',forks,10);
    }
    for(const edge of [-1,1]){
      box('dark',[l-.218,.047,z+edge*f*.33],[.142,.038,.012],forks);
    }
  }

  cyl('dark',[-.097,(h+.71)/2,0],.032,h-.85,'y',mast,16);
  cyl('rubber',[-.097,.8,0],.052,.029,'y',mast,14);
  bevel('dark',[-.097,h-.101,0],[.15,.024,.158],.008,mast);
  cyl('rubber',[-.097,h-.067,0],.056,.044,'y',mast,16);
  cyl('blue',[-.097,h-.022,0],.035,.044,'y',mast,16);
  bevel('dark',[-.149,h-.189,0],[.079,.034,.065],.009,mast).rotation.z=.33;
  cyl('rubber',[-.185,h-.202,0],.014,.012,'x',mast,12).rotation.z=-1.24;
  const screen=group('Terminal',mast,[-.155,h-.476,0]);
  screen.rotation.y=.25;
  bevel('dark',[0,0,0],[.071,.234,.342],.012,screen);
  box('rubber',[-.037,0,0],[.007,.193,.287],screen);
  mountOperatorDisplay(screen,[-.0415,.006,0],.245,.154);
  for(const s of [-1,1])cyl('rubber',[0,.158,s*.127],.006,.089,'y',screen,8);

  screen.userData.mergeable=true;
  return root.optimize();
}
export default createPalletTruckAgv;
