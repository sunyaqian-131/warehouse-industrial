import {Group,Mesh,InstancedMesh,BufferGeometry,Float32BufferAttribute,BoxGeometry,
  CylinderGeometry,ExtrudeGeometry,Shape,MeshStandardMaterial,Matrix4} from 'three';
import {disposeModel,optimizeStaticTree} from '../core.js';
import {positive,clamp,finite} from '../parameters.js';
import asset from '../assets/fourWayShuttleBlenderAsset.js';

const decode=value=>new Float32Array(Uint8Array.from(atob(value),c=>c.charCodeAt(0)).buffer);
const modules=Object.fromEntries(asset.parts.map(part=>[part.name,part.meshes.map(m=>({
  material:m.material,position:decode(m.positions),normal:decode(m.normals),uv:decode(m.uv)
}))]));

export function createFourWayShuttle(options={}){
  const p={...asset.parameters,...options};
  const {length:l,width:w,height:h}=p;
  const sx=l/1.22,sz=w/1.04,sy=h/.17;
  for(const [key,axis] of Object.entries({wheelBase:'length',wheelDiameter:'height',
      deckWidth:'width',deckSpacing:'width'})){
    p[key]=options[key]??asset.parameters[key]*p[axis]/asset.parameters[axis];
  }
  p.wheelTrack=options.wheelTrack??w-(asset.parameters.width-asset.parameters.wheelTrack);
  positive(p,Object.keys(asset.parameters));
  const {wheelDiameter,wheelTrack,wheelBase,deckWidth,deckSpacing,switchStroke}=p;
  const radius=wheelDiameter/2,cut=radius+.0014,pair=radius+.020;
  const centers=[-wheelBase/2-pair,-wheelBase/2+pair,wheelBase/2-pair,wheelBase/2+pair];
  if(p.liftStroke>.085*sy||radius<.03*sy||centers[3]+cut>l*.475||centers[2]-cut<.14||radius+cut>.135*sy||
     w-wheelTrack<.049||w-wheelTrack>.073||deckSpacing+deckWidth>w*.867||
     deckSpacing-deckWidth<.16||deckWidth<.06||switchStroke>.018*sy)
    throw new RangeError('轮组、灯罩或承载板超出安装空间');
  p.stroke=p.liftStroke;
  const root=new Group();
  root.name='FourWayShuttle';
  root.userData={parameters:p,construction:'blender-hybrid',provisional:true,
    source:'models/four-way-shuttle.blend',previewDirection:[1.42,.87,1.05]};
  const materials={};
  for(const [name,m] of Object.entries(asset.materials)){
    const mat=materials[name]=new MeshStandardMaterial({roughness:m.roughness,metalness:m.metalness});
    mat.color.fromArray(m.color);
  }
  const group=(name,parent=root)=>{
    const g=new Group();
    g.name=name;
    parent.add(g);
    return g;
  };
  const shell=group('FoldedShell'),lights=group('StatusLEDs',shell),lift=group('LoadRails',shell);
  const longitudinal=group('LongitudinalWheels'),transverse=group('TransverseWheels');
  for(const g of [shell,longitudinal,transverse])g.userData.dynamic=true;
  function geometry(m){
    const geo=new BufferGeometry();
    for(const key of ['position','normal','uv'])
      geo.setAttribute(key,new Float32BufferAttribute(m[key],key==='uv'?2:3));
    return geo;
  }
  function mount(name,x,y,z,angle,a,b,c){
    for(const m of modules[name]){
      const mesh=new Mesh(geometry(m),materials[m.material]);
      mesh.position.set(x,y,z);
      mesh.rotation.y=angle;
      mesh.scale.set(a,b,c);
      (m.material==='lens'?lights:shell).add(mesh);
    }
  }
  mount('Chassis',0,0,0,Math.PI/2,sz,sy,sx);
  mount('Front',l/2,0,0,Math.PI/2,sz,sy,sx);
  const box=(parent,mat,x,y,z,a,b,c)=>{
    const mesh=new Mesh(new BoxGeometry(a,b,c),materials[mat]);
    mesh.position.set(x,y,z);
    parent.add(mesh);
  };
  const screw=(parent,x,y,z)=>{
    const mesh=new Mesh(new CylinderGeometry(.004,.005,.0015,8),materials.steel);
    mesh.position.set(x,y+.00075,z);
    parent.add(mesh);
    const socket=new Mesh(new CylinderGeometry(.002,.002,.0006,6),materials.graphite);
    socket.position.set(x,y+.0018,z);
    parent.add(socket);
  };
  // The side axles stay fixed to the chassis. Each wheel well follows a
  // single concentric arc down to the lower edge of the folded side panel.
  const shape=new Shape(),edge=l*.483;
  const sill=.010*sy, angle=Math.asin((radius-sill)/cut);
  shape.moveTo(-edge,sill);
  for(const x of centers){
    shape.lineTo(x-cut*Math.cos(angle),sill);
    shape.absarc(x,radius,cut,Math.PI+angle,-angle,true);
  }
  shape.lineTo(edge,sill);
  shape.lineTo(edge,.1472*sy);
  shape.lineTo(-edge,.1472*sy);
  shape.closePath();
  const wellDepth=(w-wheelTrack)/2+.023;
  const skirt=new ExtrudeGeometry(shape,{depth:wellDepth,curveSegments:12,bevelEnabled:false});
  materials.rubber.roughness=.78;
  materials.yellow.roughness=.57;
  const centerWidth=deckSpacing-deckWidth-.009;
  const trim=(w-deckSpacing-deckWidth)/2-.006;
  box(shell,'yellow',0,.1505*sy,0,l*.776,.007*sy,centerWidth);
  for(const s of [-1,1]){
    const side=new Mesh(skirt,materials.yellow);
    side.position.z=s*w/2-(s>0?wellDepth:0);
    shell.add(side);
    // Recessed dark lining closes the sightline through the wheel wells.
    for(const x of centers){
      const top=radius+cut+.002;
      box(shell,'rubber',x,(top+sill)/2,s*(wheelTrack/2-.026),2*cut+.004,top-sill-.0004,.006);
      const axle=new Mesh(new CylinderGeometry(radius*.31,radius*.31,.038,16),materials.steel);
      axle.rotation.x=Math.PI/2;
      axle.position.set(x,radius,s*(wheelTrack/2-.032));
      shell.add(axle);
    }
    mount('SideLamp',0,.078*sy,s*w/2,s>0?0:Math.PI,1,sy,1);
    box(shell,'yellow',s*l*.443,.150*sy,0,l*.107,.008*sy,centerWidth-.001);
    const z=s*deckSpacing/2;
    box(shell,'yellow',0,.151*sy,s*((w-trim)/2-.001),l*.964,.008*sy,trim);
    box(shell,'graphite',0,.148*sy,z,l*.966,.003*sy,deckWidth+.005);
    for(const x of [-.29,0,.29]){
      box(lift,'graphite',x*l,.1505*sy-p.stroke/2,z,.104*sx,p.stroke,deckWidth*.66);
    }
    box(lift,'steel',0,.154*sy,z,l*.945,.009*sy,deckWidth);
    box(lift,'rubber',0,.16425*sy,z,l*.927,.0115*sy,deckWidth-.004);
    for(const end of [-1,1]){
      screw(lift,end*l*.447,h,z);
      for(const f of [.15,.366])screw(shell,end*l*f,.154*sy,s*(centerWidth/2-.025));
      const port=s*(w/2-trim/2);
      box(shell,'graphite',end*.122*sx,.156*sy,port,.048*sx,.002*sy,.028);
      box(shell,end>0?'red':'rubber',end*.122*sx,.158*sy,port,.035*sx,.002*sy,.019);
      box(shell,'rubber',end*l*.481,.15*sy,z,.016*sx,.006*sy,deckWidth-.005);
    }
  }
  optimizeStaticTree(root);

  // One Blender hub per material, instanced across the two running directions.
  const travel={x:0,z:0};
  function wheelSet(parent,positions,r){
    const meshes=modules.Wheel.map(m=>{
      const mesh=new InstancedMesh(geometry(m),materials[m.material],positions.length);
      parent.add(mesh);
      return mesh;
    });
    const matrix=new Matrix4(),spin=new Matrix4(),scale=new Matrix4().makeScale(r/.056,r/.056,1);
    return distance=>{
      positions.forEach(([x,z,angle,sign],i)=>{
        matrix.makeRotationY(angle).multiply(spin.makeRotationZ(-sign*distance/r)).multiply(scale);
        matrix.setPosition(x,r,z);
        for(const mesh of meshes)mesh.setMatrixAt(i,matrix);
      });
      for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true;
    };
  }
  const rollX=wheelSet(longitudinal,centers.flatMap(x=>[
    [x,wheelTrack/2,0,1],[x,-wheelTrack/2,Math.PI,-1]]),radius);
  const rollZ=wheelSet(transverse,[-1,1].flatMap(s=>[
    [l*.438,s*w*.268,Math.PI/2,-1],[-l*.438,s*w*.268,-Math.PI/2,1]]),radius*.83);
  root.parts={shell,lift,longitudinal,transverse,lights};
  const colors={idle:0xf9fbff,running:0x15ff81,fault:0xff3930};
  root.setStatus=status=>{
    if(!Object.hasOwn(colors,status))throw new RangeError('未知灯光状态');
    root.lightStatus=status;
    materials.lens.color.setHex(colors[status]);
    materials.lens.emissive.setHex(colors[status]);
    materials.lens.emissiveIntensity=status==='idle' ? .52 : 2;
  };
  root.setLift=value=>{root.targetLift=clamp(value,0,p.stroke);};
  root.setDirection=axis=>{
    if(axis!=='x'&&axis!=='z')throw new RangeError('换向只支持 x 或 z');
    root.direction=axis;
    // Lowering the transverse bogies raises the entire chassis off the rail.
    shell.position.y=longitudinal.position.y=axis==='x'?0:switchStroke;
    transverse.position.y=axis==='z'?0:switchStroke;
  };
  root.drive=distance=>{
    finite(distance);
    const axis=root.direction;
    travel[axis]+=distance;
    root.position[axis]+=distance;
    (axis==='x'?rollX:rollZ)(travel[axis]);
  };
  let step;
  root.reset=()=>{
    root.demoRunning=false;
    root.position.x-=travel.x;
    root.position.z-=travel.z;
    travel.x=travel.z=0;
    rollX(0);rollZ(0);
    root.setDirection('x');
    root.setStatus('idle');
    root.targetLift=root.liftHeight=lift.position.y=0;
  };
  root.demo=()=>{
    root.reset();
    step=0;
    root.demoRunning=true;
    root.setLift(p.stroke);
  };
  root.update=dt=>{
    const seconds=clamp(dt,0,.1);
    root.liftHeight+=clamp(root.targetLift-root.liftHeight,-.06*seconds,.06*seconds);
    lift.position.y=root.liftHeight;
    if(!root.demoRunning||root.targetLift!==root.liftHeight)return;
    if(step>=4){root.demoRunning=false;return;}
    const axis=step<2?'x':'z';
    const goal=step%2===0 ? .085 : 0;
    root.setDirection(axis);
    root.drive(clamp(goal-travel[axis],-.14*seconds,.14*seconds));
    if(Math.abs(travel[axis]-goal)<1e-7&&++step===4){
      root.setDirection('x');
      root.setLift(0);
    }
  };
  root.dispose=()=>disposeModel(root);
  root.reset();
  return root;
}
export default createFourWayShuttle;
