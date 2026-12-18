import {mapLampHeight, tintVehicleLamp} from './vehicleLamp.js';
import {Group,Mesh,BoxGeometry,CylinderGeometry,BufferGeometry,Float32BufferAttribute,
  MeshStandardMaterial,Shape,Path,ExtrudeGeometry} from 'three';
import {batchSolidTrim,disposeModel,optimizeStaticTree} from '../core.js';
import {positive,clamp} from '../parameters.js';
import asset from '../assets/liftAgvBlenderAsset.js';

const decode=s=>new Float32Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const modules=asset.parts.map(part=>({...part,meshes:part.meshes.map(m=>({
  material:m.material,position:decode(m.positions),normal:decode(m.normals),uv:decode(m.uv)
}))}));

// Front faces +Z. The deck and telescoping sleeve travel together.
export function createLiftAgv(options={}){
  const p={...asset.parameters,...options};
  positive(p,Object.keys(asset.parameters));
  const {length,width,baseHeight:b,columnHeight:h,columnDiameter,deckWidth:w,deckLength:l,stroke}=p;
  const radius=columnDiameter/2, turnRadius=Math.min(width,length)*.42;
  if(radius+.082>turnRadius||radius<.09||Math.min(w,l)<columnDiameter+.12||
      stroke>h-.05||Math.min(w,l)<.5||b<.15)throw new RangeError('顶升柱、行程或承载板尺寸超出安装空间');
  const root=new Group();
  root.name='LiftAgv';
  root.userData={parameters:p,construction:'blender-hybrid',source:'models/lift-agv.blend',
    provisional:true,previewDirection:[.76,.51,1.65],previewFov:32};
  const mats={};
  for(const [key,m] of Object.entries(asset.materials)){
    const mat=mats[key]=new MeshStandardMaterial({roughness:m.roughness,metalness:m.metalness});
    mat.color.fromArray(m.color);
    mat.emissive.fromArray(m.emissive);
  }
  for (const finish of ['amber', 'green']) tintVehicleLamp(mats[finish], finish);
  mats.graphite=new MeshStandardMaterial({color:0x383b40,roughness:.54});
  const group=(name,parent=root)=>{
    const g=new Group();
    g.name=name;
    parent.add(g);
    return g;
  };
  const mesh=(parent,geo,mat,x,y,z)=>{
    const obj=new Mesh(geo,mats[mat]);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  };
  const box=(g,m,x,y,z,a,d,c)=>mesh(g,new BoxGeometry(a,d,c),m,x,y,z);
  const disc=(g,m,x,y,z,r,d,n=32)=>mesh(g,new CylinderGeometry(r,r,d,n),m,x,y,z);
  const base=group('Chassis'),turntable=group('Turntable'),lift=group('Lift');
  base.scale.set(width/.8,b/.223,length/1.02);
  const components={};
  for(const part of modules){
    const g=components[part.name]=group(part.name,base);
    g.position.fromArray(part.position);
    for(const m of part.meshes){
      const geo=new BufferGeometry();
      for(const attr of ['position','normal','uv'])
        geo.setAttribute(attr,new Float32BufferAttribute(m[attr],attr==='uv'?2:3));
      if (m.material==='amber' || m.material==='green') mapLampHeight(geo);
      mesh(g,geo,m.material,0,0,0);
    }
  }

  // Circular bearing and the supports visible under the flange.
  const seat=b+.094, top=seat+h;
  disc(turntable,'rubber',0,b+.008,0,turnRadius*.85,.016);
  disc(turntable,'steel',0,b+.038,0,radius*.82,.044);
  for(const s of [-1,1]){
    box(turntable,'carbon',s*turnRadius*.64,b+.044,0,.066,.056,turnRadius*.95);
    box(turntable,'steel',s*turnRadius*.47,b+.04,turnRadius*.42,.036,.048,.049);
  }
  disc(turntable,'carbon',0,b+.067,0,turnRadius,.014,48);
  disc(turntable,'rubber',0,b+.077,0,radius+.045,.006);
  disc(turntable,'carbon',0,b+.087,0,radius+.035,.014);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    disc(turntable,'steel',(radius+.017)*Math.cos(a),seat+.004,(radius+.017)*Math.sin(a),.006,.008,6);
    if(i%2===0)disc(turntable,'steel',(radius+.068)*Math.cos(a),b+.076,(radius+.068)*Math.sin(a),.004,.004,8);
  }
  // Keep the sliding sleeve inside a hollow barrel throughout its stroke.
  function sleeve(mat,outer,inner,y,depth){
    const barrel=new Shape();
    barrel.absarc(0,0,outer,0,Math.PI*2,false);
    const bore=new Path();
    bore.absarc(0,0,inner,0,Math.PI*2,true);
    barrel.holes.push(bore);
    mesh(turntable,new ExtrudeGeometry(barrel,{depth,curveSegments:18,bevelEnabled:false}),
      mat,0,y,0).rotation.x=-Math.PI/2;
  }
  sleeve('carbon',radius,radius-.008,seat,h-.012);
  sleeve('rubber',radius+.003,radius-.0085,top-.012,.012);
  disc(lift,'graphite',0,top-(stroke+.032)/2,0,radius-.009,stroke+.032,36);
  disc(lift,'rubber',0,top+.005,0,radius+.012,.01);

  // Rounded rectangular load plate with a shallow center pocket and bolt holes.
  const plate=new Shape(),a=w/2,c=l/2,r=.048;
  plate.moveTo(-a+r,-c);
  plate.lineTo(a-r,-c);plate.quadraticCurveTo(a,-c,a,-c+r);
  plate.lineTo(a,c-r);plate.quadraticCurveTo(a,c,a-r,c);
  plate.lineTo(-a+r,c);plate.quadraticCurveTo(-a,c,-a,c-r);
  plate.lineTo(-a,-c+r);plate.quadraticCurveTo(-a,-c,-a+r,-c);
  function hole(x,z,d){
    const path=new Path();
    path.absarc(x,z,d,0,Math.PI*2,true);
    plate.holes.push(path);
  }
  hole(0,0,radius*.67);
  for(const x of [-1,1])for(const z of [-1,1])hole(x*w*.24,z*l*.24,.008);
  const deck=mesh(lift,new ExtrudeGeometry(plate,{depth:.018,bevelEnabled:false,curveSegments:12}),
    'carbon',0,top+.01,0);
  deck.rotation.x=-Math.PI/2;
  disc(lift,'graphite',0,top+.0135,0,radius*.67,.007,24);
  optimizeStaticTree(root);
  for(const part of [...Object.values(components),turntable])batchSolidTrim(part);
  root.parts={base,turntable,lift,...components};
  root.setLift=value=>{
    root.targetLift=clamp(value,0,stroke);
    root.demoRunning=false;
  };
  const statusFinishes = {idle:['white','white'], running:['green','amber'], fault:['red','red']};
  root.setStatus = status => {
    if (!Object.hasOwn(statusFinishes, status)) throw new RangeError('未知灯光状态');
    const [greenSide, amberSide] = statusFinishes[status];
    tintVehicleLamp(mats.green, greenSide);
    tintVehicleLamp(mats.amber, amberSide);
    root.lightStatus = status;
  };
  root.reset=()=>{
    root.setStatus('idle');
    root.targetLift=root.liftHeight=lift.position.y=0;
    root.demoRunning=false;
  };
  root.demo=()=>{
    root.reset();
    root.targetLift=stroke;
    root.demoRunning=true;
  };
  root.update=dt=>{
    const step=p.speed*clamp(dt,0,.1);
    root.liftHeight+=clamp(root.targetLift-root.liftHeight,-step,step);
    lift.position.y=root.liftHeight;
    if(root.demoRunning&&root.liftHeight===root.targetLift){
      if(root.targetLift===0)root.demoRunning=false;
      else root.targetLift=0;
    }
  };
  root.dispose=()=>disposeModel(root);
  root.reset();
  return root;
}
export default createLiftAgv;
