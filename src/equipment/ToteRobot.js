import {Group, Mesh, BoxGeometry, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, InstancedMesh, Matrix4} from 'three';
import {batchSolidTrim,disposeModel, optimizeStaticTree} from '../core.js';
import {positive, clamp} from '../parameters.js';
import asset from '../assets/toteRobotBlenderAsset.js';

// Blender modules use fixed reference dimensions in metres. Rebuild the rack
// independently so changing height never stretches the chassis or controls.
const decode=s=>new Float32Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const modules=asset.parts.map(part=>({...part,meshes:part.meshes.map(m=>({
  material:m.material,position:decode(m.positions),normal:decode(m.normals),uv:decode(m.uv)
}))}));

export function createToteRobot(options={}) {
  const p={...asset.parameters,...options};
  positive(p,Object.keys(asset.parameters));
  const {length,width,height,baseHeight,shelfCount}=p;
  const sx=length/1.52, sz=width/.9, sy=baseHeight/.32;
  p.columnSpacing=options.columnSpacing??asset.parameters.columnSpacing*width/asset.parameters.width;
  p.shelfDepth=options.shelfDepth??asset.parameters.shelfDepth*length/asset.parameters.length;
  p.forkStroke=options.forkStroke??asset.parameters.forkStroke*length/asset.parameters.length;
  const {columnSpacing,shelfDepth,forkStroke}=p;
  const mast=.13*sx, half=columnSpacing/2, home=baseHeight*.45625;
  const first=baseHeight+.27, last=height-.67;
  p.shelfPitch=p.shelfPitch??(shelfCount===1 ? .42:(last-first)/(shelfCount-1));
  p.stroke=first+(shelfCount-1)*p.shelfPitch-home-.0755;
  positive(p,['shelfPitch','stroke']);
  if(!Number.isInteger(shelfCount)||p.shelfPitch<.27||p.stroke+home+.25>height-.13||
     height<baseHeight+1.45||columnSpacing<.57*sz+.1||columnSpacing>width-.10||
     shelfDepth<.2||shelfDepth>length*.5||forkStroke>.46*sx) throw new RangeError('托架、立柱或取箱行程超出安装空间');

  const root=new Group();
  root.name='ToteRobot';
  root.userData={parameters:p,construction:'blender-hybrid',source:'models/tote-robot.blend',
    provisional:true,previewDirection:[-1.08,.20,1.52]};
  const materials={};
  for(const [key,m] of Object.entries(asset.materials)){
    const mat=materials[key]=new MeshStandardMaterial({metalness:m.metalness,roughness:m.roughness});
    mat.color.fromArray(m.color);
    mat.emissive.fromArray(m.emissive);
  }
  function group(name,parent=root){
    const g=new Group();
    g.name=name;
    parent.add(g);
    return g;
  }
  function box(g,mat,x,y,z,a,b,c){
    const mesh=new Mesh(new BoxGeometry(a,b,c),materials[mat]);
    mesh.position.set(x,y,z);
    g.add(mesh);
    return mesh;
  }
  const parts={};
  for(const part of modules){
    const g=parts[part.name]=group(part.name);
    g.position.fromArray(part.position);
    for(const m of part.meshes){
      const geo=new BufferGeometry();
      for(const attr of ['position','normal','uv'])
        geo.setAttribute(attr,new Float32BufferAttribute(m[attr],attr==='uv'?2:3));
      g.add(new Mesh(geo,materials[m.material]));
    }
  }
  const {MobileBase:base,Crown:crown,Controls:controls,ToteExtractor:gripper}=parts;
  base.scale.set(sx,sy,sz);
  crown.position.set(mast,height,0);
  crown.scale.set(sx,1,(columnSpacing+.104)/.824);
  controls.position.set(mast,baseHeight,half+.05);
  gripper.position.y=home;
  gripper.scale.set(sx,1,.90*sz);
  const frame=group('TwinColumnFrame'),storage=group('ToteStorage');
  const span=height-.082-baseHeight,mid=baseHeight+span/2;
  for(const side of [-1,1]){
    const z=side*half;
    box(frame,'pearl',mast,mid,z,.186*sx,span,.10);
    box(frame,'graphite',mast-.094*sx,mid,z,.009*sx,span-.012,.062);
    box(frame,'alloy',mast-.101*sx,mid,z,.009*sx,span-.022,.031);
    box(frame,'alloy',mast-.048*sx,mid,z-side*.057,.042*sx,span-.013,.014);
    box(frame,'graphite',mast,mid,z-side*.054,.021*sx,span-.016,.008);
    box(frame,'alloy',mast,baseHeight+.011,z,.2*sx,.026,.111);
    box(gripper,'alloy',.023,.153,side*(half-.025)/gripper.scale.z,.024,.146,.055);
    box(gripper,'graphite',.021,.117,side*half/(2*gripper.scale.z),.022,.046,half/gripper.scale.z);
  }
  const shelfHeights=[];
  for(let i=0;i<shelfCount;i++){
    const y=first+i*p.shelfPitch, x=mast+shelfDepth/2;
    shelfHeights.push(y);
    box(storage,'graphite',x,y-.019,0,shelfDepth,.032,columnSpacing-.13);
    box(storage,'alloy',mast+.035,y-.048,0,.068,.026,columnSpacing-.096);
    for(const sign of [-1,1]){
      const z=sign*(half-.085);
      box(storage,'rubber',x,y-.0015,z,shelfDepth-.014,.003,.038);
      box(storage,'graphite',x,y+.006,z+sign*.021,shelfDepth-.008,.02,.004);
      box(storage,'alloy',x+.036,y-.045,z,shelfDepth-.16,.02,.022);
    }
  }
  box(gripper,'alloy',-.515,.072,0,.028,.019,.433);
  box(gripper,'rubber',-.527,.082,0,.012,.008,.34);
  const slide=group('TelescopicFork',gripper);
  for(const sign of [-1,1]){
    box(slide,'alloy',-.285,.115,sign*.201,.547,.042,.029);
    box(slide,'rubber',-.294,.144,sign*.206,.523,.016,.016);
    box(slide,'graphite',-.548,.133,sign*.188,.028,.077,.045);
  }
  // Only the outer run is visible. The return is concealed behind the
  // silver guide and mast. Its extra travel takes up half the lift stroke.
  const chainX=.0245*sx-.019, chainZ=-half-.017;
  const foot=home+.232, pitch=.022;
  const guideHome=Math.min(height*.59,height-.13-p.stroke/2);
  const guide=group('ChainGuide');
  guide.userData.dynamic=true;
  box(guide,'pearl',0,.019,0,.046,.038,.048);
  box(guide,'pearl',.026,.022,0,.032,.026,.033);
  box(guide,'pearl',0,-.019,0,.027,.04,.036);
  box(gripper,'alloy',(chainX+.011)/sx,.217,chainZ/gripper.scale.z,
      .045/sx,.03,.052/gripper.scale.z);
  optimizeStaticTree(root);
  for(const part of [...Object.values(parts),frame,storage,slide])batchSolidTrim(part);
  const count=Math.ceil((guideHome-foot)/pitch)+1;
  const chain=new InstancedMesh(new BoxGeometry(.021,.018,.028),materials.rubber,count);
  chain.name='CableChain';
  chain.userData.dynamic=true;
  chain.frustumCulled=false;
  root.add(chain);
  const matrix=new Matrix4();
  function pose(){
    gripper.position.y=home+root.liftHeight;
    slide.position.x=-root.extension/sx;
    const bottom=foot+root.liftHeight;
    guide.position.set(chainX,guideHome+root.liftHeight/2,chainZ);
    const run=guide.position.y-bottom;
    // Continuous backing strip, with fixed-pitch links entering the guide.
    matrix.makeScale(.58,run/.018,.68);
    matrix.setPosition(chainX,bottom+run/2,chainZ);
    chain.setMatrixAt(0,matrix);
    chain.count=1+Math.floor(run/pitch);
    matrix.identity();
    for(let i=1;i<chain.count;i++){
      matrix.setPosition(chainX,bottom+(i-.5)*pitch,chainZ);
      chain.setMatrixAt(i,matrix);
    }
    chain.instanceMatrix.needsUpdate=true;
    chain.computeBoundingSphere();
    chain.computeBoundingBox();
  }
  root.parts={base,frame,storage,gripper,lift:gripper,slide,chain,guide,crown,controls,shelfHeights};
  root.maxExtension=forkStroke;
  root.minExtension=0;
  root.reset=()=>{
    root.demoRunning=false;
    root.targetLift=root.liftHeight=root.extension=0;
    pose();
  };
  root.setLift=value=>{
    const target=clamp(value,0,p.stroke);
    if(root.extension&&target!==root.liftHeight)throw new Error('请先收回取箱臂');
    root.targetLift=target;
  };
  root.goToShelf=level=>{
    if(!Number.isInteger(level)||level<1||level>shelfCount)throw new RangeError('托架层号超出范围');
    root.setLift(shelfHeights[level-1]-home-.0755);
  };
  root.setExtension=value=>{
    if(value>0&&root.targetLift!==root.liftHeight)throw new Error('升降到位后才能伸出取箱臂');
    root.extension=clamp(value,0,forkStroke);
    pose();
  };
  let step=0;
  root.demo=()=>{
    root.reset();
    step=0;
    root.demoRunning=true;
    root.goToShelf(shelfCount);
  };
  root.update=dt=>{
    const delta=clamp(dt,0,.1);
    const approach=(v,t,s)=>v+clamp(t-v,-s*delta,s*delta);
    const previous=root.liftHeight;
    root.liftHeight=approach(previous,root.targetLift,.85);
    if(previous!==root.liftHeight)pose();
    if(!root.demoRunning||root.targetLift!==root.liftHeight)return;
    if(step===2){root.demoRunning=false;return;}
    const target=step===0?forkStroke:0;
    root.setExtension(approach(root.extension,target,.35));
    if(root.extension===target&&++step===2)root.setLift(0);
  };
  root.dispose=()=>disposeModel(root);
  root.reset();
  return root;
}
