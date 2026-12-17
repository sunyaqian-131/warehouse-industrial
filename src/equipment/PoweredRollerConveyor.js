import {BoxGeometry,CylinderGeometry,DynamicDrawUsage,InstancedMesh,Matrix4} from 'three';
import {kit} from '../core.js';
import {spec,positive,clamp} from '../parameters.js';

/** 两个实例批次分别绘制辊筒和标线，保留每根辊筒的控制节点。 */
export function createPoweredRollerConveyor(options={}) {
  const p=spec('roller',options);
  positive(p,['length','width','height','radius','pitch','speed']);
  if(p.pitch<2*p.radius) throw Error('辊距小于辊筒直径');
  const {root,frame,group,materials,box}=kit('PoweredRollerConveyor',p);
  frame(p.length,p.width,p.height);
  const rollers=[];
  for(let x=-p.length/2+p.radius*2,i=0;x<p.length/2-p.radius;x+=p.pitch,i++){
    for(const side of [-1,1]){
      box('steel',[x,p.height-p.radius,side*(p.width/2-.045)],[.027,.027,.012]);
      if(side<0) box('steel',[x,p.height-p.radius,-p.width/2-.044],[.026,.026,.008]);
    }
    rollers.push(group('Roller_'+i,root,[x,p.height-p.radius,0]));
  }
  root.parts={rollers};
  root.running=true;
  if(rollers.length===0){
    root.update=()=>{};
    return root.optimize();
  }

  const cylinders=new CylinderGeometry(p.radius,p.radius,p.width-.1,options.compact ? 22 : 32);
  cylinders.rotateX(Math.PI/2);
  const stripe=new BoxGeometry(.006,.001,p.width*.06);
  stripe.translate(0,p.radius+.0005,p.width*.32);
  const drums=new InstancedMesh(cylinders,materials.steel,rollers.length);
  const marks=new InstancedMesh(stripe,materials.dark,rollers.length);
  drums.name='RollerDrums';marks.name='RollerMarks';
  for(const batch of [drums,marks]){
    batch.instanceMatrix.setUsage(DynamicDrawUsage);
    root.add(batch);
  }
  marks.frustumCulled=false;
  const matrix=new Matrix4();
  function sync(initial=false){
    for(const [i,roller] of rollers.entries()){
      matrix.compose(roller.position,roller.quaternion,roller.scale);
      if(initial) drums.setMatrixAt(i,matrix);
      marks.setMatrixAt(i,matrix);
    }
    if(initial) drums.instanceMatrix.needsUpdate=true;
    marks.instanceMatrix.needsUpdate=true;
  }
  sync(true);
  root.update=dt=>{
    const elapsed=clamp(dt,0,.1);
    if(!root.running)return;
    for(const roller of rollers) roller.rotation.z=(roller.rotation.z-p.speed/p.radius*elapsed)%(2*Math.PI);
    if(marks.visible) sync();
  };
  return root.optimize();
}

export default createPoweredRollerConveyor;
