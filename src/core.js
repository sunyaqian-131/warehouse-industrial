import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// 每个工厂独立持有材质/几何，同一设备内部共享几何；卸载一个模型不会影响其他设备。
export function kit(name,p={}) {
 const root=new THREE.Group();root.name=name;root.userData={parameters:p,purpose:'原创工程可视化，非制造CAD；未做承载校核'};root.parts={};
 const cache=new Map();
 const finishes = {
   blue: [0x1c4385,.05,.45], orange: [0xf47721,.05,.45],
   yellow: [0xf5be20,.05,.45], steel: [0xb9c1ca,.78,.39],
   dark: [0x303843,.04,.68], rubber: [0x21252b,0,.85],
   wood: [0xa97c4f,0,.9], load: [0xdce0e3,0,.42],
   green: [0x25c79b,0,.28], red: [0xce3228,.05,.45],
   carton: [0xbc986c,0,.95], concrete: [0xd9dde1,0,.91]
 };
 if(name==='DoubleMastStacker') finishes.orange[0]=0xf28c18;
 if(name==='SteelPlatform') finishes.blue[0]=0x21457b;
 if(name==='LoadCarriage') finishes.orange[0]=0xe77c18;
 if(name==='DoubleDeepRack'){
   finishes.blue[0]=0x183c82;
   finishes.orange[0]=0xc75a32;
   finishes.brace=[0x234a91,.05,.45];
 }
 const materials={};
 for(const [key,[color,metalness,roughness]] of Object.entries(finishes)){
   materials[key]=new THREE.MeshStandardMaterial({color,metalness,roughness});
 }
 materials.green.emissive.setHex(0x08684c);
 function bevel(mat,pos,size,radius=.006,parent=root){
   const geometry=geo('round'+size+':'+radius,()=>new RoundedBoxGeometry(...size,1,radius));
   const part=mesh(geometry,mat,parent);
   part.position.set(...pos);
   return part;
 }
 function geo(key,fn){if(!cache.has(key))cache.set(key,fn());return cache.get(key);}
 function mesh(g,mat,parent=root){const m=new THREE.Mesh(g,materials[mat]||materials.steel);parent.add(m);return m;}
 function group(name,parent=root,pos=[0,0,0]){const g=new THREE.Group();g.name=name;g.position.set(...pos);parent.add(g);return g;}
 function box(mat,pos,size,parent=root){const m=mesh(geo('b'+size,()=>new THREE.BoxGeometry(...size)),mat,parent);m.position.set(...pos);return m;}
 function cyl(mat,pos,radius,length,axis='y',parent=root,segments=16){
   const key=['c',radius,length,segments].join(':');
   const geometry=geo(key,()=>new THREE.CylinderGeometry(radius,radius,length,segments));
   const part=mesh(geometry,mat,parent);
   part.position.set(...pos);
   if(axis==='x') part.rotation.z=-Math.PI/2;
   if(axis==='z') part.rotation.x=Math.PI/2;
   return part;
 }
 function bar(mat,a,b,width=.035,parent=root){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.sub(av),m=box(mat,av.addScaledVector(d,.5).toArray(),[width,d.length(),width],parent);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m;}
 function profile(mat,points,length,parent=root){const s=new THREE.Shape();points.forEach(([z,y],i)=>i?s.lineTo(-z,y):s.moveTo(-z,y));s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:length,bevelEnabled:false,steps:1});g.rotateY(Math.PI/2);return mesh(g,mat,parent);}
 function frame(length,width,height,parent=root){
  const foot=Math.min(.04,height*.1);
  const legTop=height-Math.min(.14,height*.28);
  for(const x of[-length/2+.18,length/2-.18])for(const z of[-width/2+.1,width/2-.1]){
   box('blue',[x,(foot+.02+legTop)/2,z],[.08,legTop-foot-.02,.08],parent);
   box('steel',[x,foot*.23,z],[.18,foot*.46,.18],parent);
   cyl('dark',[x,foot*.73,z],.031,foot*.54,'y',parent,8);
   box('steel',[x,foot+.01,z],[.092,.02,.092],parent);
  }
  for(const z of[-width/2,width/2])bevel('blue',[0,height-.1,z],[length,.18,.08],.005,parent);
  for(const x of[-length/2+.2,length/2-.2])box('blue',[x,.28,0],[.08,.08,width],parent);
  box('blue',[0,height-.098,width/2+.062],[length*.987,.142,.044],parent);
  box('steel',[0,height-.16,-width/2-.05],[length*.975,.032,.02],parent);
  for(const x of [-length*.41,length*.41]){
   box('steel',[x,height-.076,-width/2-.057],[.072,.12,.027],parent);
   box('dark',[x,height-.045,-width/2-.086],[.052,.065,.039],parent);
   box('green',[x,height-.035,-width/2-.108],[.024,.014,.006],parent);
  }
  box('blue',[-length/2+.2,height-.3,width/2+.12],[.26,.24,.25],parent);
  cyl('dark',[-length/2+.2,height-.3,width/2+.36],.10,.23,'z',parent,12);
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3;
    const rib=box('dark',[-length/2+.2+.1*Math.cos(angle),height-.3+.1*Math.sin(angle),width/2+.36],[.016,.009,.18],parent);
    rib.rotation.z=angle;
  }
 }
 // 仅合并直接挂在root的静态Mesh；运动Group及其层级保持完整。
 // userData.mergeable 的纯静态叶组（细节件）先烘焙变换展平，再并入父级材质桶。
 root.optimize=()=>{optimizeStaticTree(root);return root;};
 root.dispose=()=>disposeModel(root);
 return {root,bevel,box,cyl,bar,group,profile,frame,materials};
}
export function optimizeStaticTree(root){
 const groups=[];root.traverse(o=>{if(o.isGroup)groups.push(o);});
 for(const g of groups){
  if(!g.userData.mergeable)continue;
  if(g.children.some(c=>!c.isMesh||c.isInstancedMesh||c.userData.dynamic))continue;
  g.updateMatrix();
  for(const child of [...g.children]){
   child.applyMatrix4(g.matrix);
   g.parent.add(child);
  }
  g.removeFromParent();
 }
 const removed=[];
 for(const parent of groups.reverse()){
  const buckets=new Map();for(const child of parent.children)if(child.isMesh&&!child.isInstancedMesh&&!child.userData.dynamic&&child.name!=='Floor'){
   if(!buckets.has(child.material))buckets.set(child.material,[]);buckets.get(child.material).push(child);
  }
  for(const [material,meshes]of buckets){if(meshes.length<2)continue;const mixed=meshes.some(m=>!!m.geometry.index!==!!meshes[0].geometry.index);
   const copies=meshes.map(m=>{m.updateMatrix();const g=mixed&&m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();return g.applyMatrix4(m.matrix);});
   const geometry=mergeGeometries(copies,false);copies.forEach(g=>g.dispose());if(!geometry)throw Error('静态零件属性不一致，无法合并');
   geometry.computeBoundingBox();geometry.computeBoundingSphere();const merged=new THREE.Mesh(geometry,material);merged.name='Static_'+material.color.getHexString();merged.matrixAutoUpdate=false;parent.add(merged);for(const m of meshes){removed.push(m.geometry);parent.remove(m);}
  }
 }
 const used=new Set();root.traverse(o=>{if(o.geometry)used.add(o.geometry);});for(const g of new Set(removed))if(!used.has(g))g.dispose();return root;
}
export function disposeModel(root){const gs=new Set(),ms=new Set();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)gs.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>ms.add(m));});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());root.removeFromParent();}

// Batch solid trim in local coordinates. Moving child groups keep their own transforms.
export function batchSolidTrim(group, unlit=false) {
  const meshes=group.children.filter(child=>{
    if(!child.isMesh || child.isInstancedMesh || child.userData.dynamic)return false;
    const mat=child.material;
    if(mat.map || mat.transparent || mat.vertexColors)return false;
    return unlit || (mat.isMeshStandardMaterial && !mat.emissive.getHex());
  });
  if(meshes.length<2)return;
  const copies=meshes.map(mesh=>{
    mesh.updateMatrix();
    const geometry=mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrix);
    const colors=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)mesh.material.color.toArray(colors,i);
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return geometry;
  });
  const material=unlit
    ? new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})
    : new THREE.MeshStandardMaterial({vertexColors:true,metalness:.19,roughness:.44});
  const merged=new THREE.Mesh(mergeGeometries(copies),material);
  merged.name=group.name+'Trim';
  group.remove(...meshes);
  group.add(merged);
  for(const geometry of copies)geometry.dispose();
}
