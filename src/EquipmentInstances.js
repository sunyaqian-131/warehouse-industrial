import {Color, Group, InstancedMesh, Matrix4, Vector3} from 'three';
import {disposeModel} from './core.js';

/**
 * Snapshot one equipment model and instance its visible parts at fixed poses.
 * The factory must return a new model owned by this batch.
 */
export function instanceEquipment(createModel, placements) {
  const poses=placements.map(({position,rotationY=0})=>{
    if(!Array.isArray(position)||position.length!==3||
      ![...position,rotationY].every(Number.isFinite)){
      throw new TypeError('设备位置须为三个有限数值，rotationY 须为有限弧度值');
    }
    return new Matrix4().makeRotationY(rotationY).setPosition(...position);
  });

  const root=new Group();
  root.name='EquipmentInstances';
  root.userData.equipmentCount=poses.length;
  root.dispose=()=>disposeModel(root);
  if(poses.length===0)return root;

  const source=createModel();
  root.name=source.name+'Instances';
  const matrix=new Matrix4(), position=new Matrix4(), color=new Color();
  const x=new Vector3(), y=new Vector3(), z=new Vector3();
  function hasShear(transform){
    transform.extractBasis(x,y,z);
    x.normalize();
    y.normalize();
    z.normalize();
    return Math.max(Math.abs(x.dot(y)),Math.abs(y.dot(z)),Math.abs(z.dot(x)))>1e-6;
  }

  try{
    source.updateMatrixWorld(true);
    source.traverseVisible(part=>{
      if(!part.isMesh)return;
      const count=part.isInstancedMesh?part.count:1;
      if(count===0)return;
      const transforms=Array.from({length:count},(_,index)=>{
        if(!part.isInstancedMesh)return part.matrixWorld.clone();
        part.getMatrixAt(index,matrix);
        return new Matrix4().multiplyMatrices(part.matrixWorld,matrix);
      });
      // InstancedMesh normal transforms assume orthogonal basis vectors.
      // Bake sheared parts once so rotated children of scaled groups keep their shading.
      const regular=[], sheared=[];
      for(const [index,transform] of transforms.entries()){
        if(transform.determinant()<0)throw new Error('设备实例不支持镜像零件');
        (hasShear(transform)?sheared:regular).push(index);
      }

      function addBatch(geometry,indices,baked=false){
        const batch=new InstancedMesh(geometry,part.material,poses.length*indices.length);
        batch.name=part.name;
        batch.castShadow=part.castShadow;
        batch.receiveShadow=part.receiveShadow;
        batch.layers.mask=part.layers.mask;
        batch.renderOrder=part.renderOrder;
        batch.userData.instancesPerEquipment=indices.length;
        root.add(batch);
        for(const [offset,index] of indices.entries()){
          if(part.instanceColor)part.getColorAt(index,color);
          for(let i=0;i<poses.length;i++){
            const instanceId=i*indices.length+offset;
            batch.setMatrixAt(instanceId,baked?poses[i]:position.multiplyMatrices(poses[i],transforms[index]));
            if(part.instanceColor)batch.setColorAt(instanceId,color);
          }
        }
      }

      if(regular.length)addBatch(part.geometry,regular);
      for(const index of sheared){
        addBatch(part.geometry.clone().applyMatrix4(transforms[index]),[index],true);
      }
    });
  }catch(error){
    disposeModel(root,source);
    disposeModel(source);
    throw error;
  }

  disposeModel(source,root);
  return root;
}
