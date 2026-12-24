import {Box3, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {referenceEquipment} from './referenceEquipment.js';

const factories = new Map(referenceEquipment.map(({id,create})=>[id,create]));
const plans = [
  {id:'handling',label:'输送与轨道导引车',direction:[.58,.90,-1.6],rows:[
    ['belt-conveyor','rgv','agv-roller-dock'],
  ]},
  {id:'vehicles',label:'AGV',direction:[.45,.99,-1.6],rows:[
    ['heavy-agv','under-ride-agv','lift-agv','pallet-truck-agv','under-ride-amr','roller-agv','stacker-agv','reach-agv','haitian-stacker-agv'],
    ['heli-forklift','under-ride-fork-agv'],
  ]},
  {id:'totes',label:'料箱、提升与穿梭',direction:[1.45,.77,-.96],rows:[
    ['single-mast','goods-lift'],
    ['reciprocating-lift','tote-robot','four-way-shuttle','pallet-shuttle'],
  ]},
];

/** 将陈列设备的实色固定部件按材质属性合并，设备色写入顶点。 */
function batchArea(area, devices) {
  area.updateMatrixWorld(true);
  const buckets = new Map(), removedGeometries = new Set(), removedMaterials = new Set();
  for(const device of devices) {
    function collect(node) {
      if (node === device.parts.lift || node.userData.dynamic) return;
      if (node.isMesh && node.material.isMeshStandardMaterial && !node.material.map) {
        const {metalness,roughness,emissive,emissiveIntensity}=node.material;
        const key=`${metalness}:${roughness}:${emissive.getHex()}:${emissiveIntensity}`;
        if(!buckets.has(key)) buckets.set(key,{metalness,roughness,emissive,emissiveIntensity,meshes:[]});
        buckets.get(key).meshes.push(node);
      }
      node.children.forEach(collect);
    }
    collect(device);
  }
  for (const {metalness,roughness,emissive,emissiveIntensity,meshes} of buckets.values()) {
    const copies=meshes.map(mesh=>{
      const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
      geometry.applyMatrix4(mesh.matrixWorld);
      if(mesh.material.vertexColors && geometry.attributes.color)return geometry;
      const count=geometry.getAttribute('position').count;
      const rgb=new Float32Array(count*3), color=mesh.material.color;
      for(let i=0;i<rgb.length;i+=3) color.toArray(rgb,i);
      geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
      return geometry;
    });
    const geometry=mergeGeometries(copies);
    copies.forEach(copy=>copy.dispose());
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const mesh=new Mesh(geometry,new MeshStandardMaterial({color:new Color(0xffffff),metalness,roughness,emissive,emissiveIntensity,vertexColors:true}));
    mesh.name='AreaStatic';
    area.add(mesh);
    for(const original of meshes) {
      removedGeometries.add(original.geometry);
      removedMaterials.add(original.material);
      original.removeFromParent();
    }
  }
  area.traverse(node=>{
    removedGeometries.delete(node.geometry);
    removedMaterials.delete(node.material);
  });
  removedGeometries.forEach(geometry=>geometry.dispose());
  removedMaterials.forEach(material=>material.dispose());
}

export function* buildEquipmentAreas(root, existing, options) {
  const zones=[], equipment={}, lifts=[];
  let southEdge=existing.min.z-2.4;
  for(const plan of plans) {
    const area=new Group();
    area.name=plan.label;
    root.add(area);
    const devices=[];
    const east=plan.id==='totes';
    const startX=east?existing.max.x+2.6:existing.min.x;
    let rowEdge=east?existing.min.z+1:southEdge;
    for(const row of plan.rows) {
      let x=startX, rowDepth=0;
      for(const id of row) {
        const device=factories.get(id)(options[id]);
        area.add(device);
        const bounds=new Box3().setFromObject(device);
        if(device.userData.rotationRadius){
          const radius=device.userData.rotationRadius;
          bounds.min.x=Math.min(bounds.min.x,-radius);
          bounds.max.x=Math.max(bounds.max.x,radius);
          bounds.min.z=Math.min(bounds.min.z,-radius);
          bounds.max.z=Math.max(bounds.max.z,radius);
        }
        const z=east?rowEdge-bounds.min.z:rowEdge-bounds.max.z;
        device.position.set(x-bounds.min.x,-bounds.min.y,z);
        bounds.translate(device.position);
        x=bounds.max.x+(east?1.75:1.6);
        rowDepth=Math.max(rowDepth,bounds.max.z-bounds.min.z);
        device.userData.equipmentId=id;
        device.userData.sceneBounds=bounds;
        devices.push(device);
        equipment[id]=device;
        if(device.setLift) lifts.push(device);
        yield root;
      }
      rowEdge+=(east?1:-1)*(rowDepth+1.5);
    }
    if(!east) southEdge=rowEdge-1;
    const bounds=new Box3();
    for(const device of devices) {
      const deviceBounds=device.userData.sceneBounds.clone();
      deviceBounds.max.y+=device.userData.parameters.stroke??0;
      bounds.union(deviceBounds);
    }
    batchArea(area,devices);
    zones.push({id:plan.id,label:plan.label,bounds,direction:plan.direction});
    yield root;
  }
  return {zones,equipment,lifts};
}
