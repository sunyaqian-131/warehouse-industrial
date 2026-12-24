import {Vector3} from 'three';
const distanceVector=new Vector3();
/** 用紧凑裁剪范围保留深度精度；跟随相机位置调整，支持近看细部。 */
export function updateClipRange(camera,sphere){
 const r=Math.max(sphere.radius,.1),distance=distanceVector.copy(camera.position).sub(sphere.center).length();
 const near=Math.max(.02,Math.min(r/30,Math.max(.02,(distance-r)*.25))),far=Math.max(near+2,distance+r*1.6+2);
 if(Math.abs(camera.near-near)>near*.02||Math.abs(camera.far-far)>far*.02){camera.near=near;camera.far=far;camera.updateProjectionMatrix();}
}
/** 静止时不提交绘制，交互事件唤醒帧循环；离屏/隐藏时调用方暂停循环。 */
export function needsMotion(model,running){
 if(!model)return false;
 if(model.targetExtension!==undefined&&model.extension!==model.targetExtension)return true;
if(model.setReach && model.reachPosition!==model.targetReach)return true;if(model.rollerSpeeds && Object.values(model.rollerSpeeds).some(Boolean))return true;if(model.demoRunning)return true;if(model.setTravel&&model.travelPosition!==model.targetTravel)return true;
 const crane=model.parts?.crane||(model.setTarget?model:null);
 if(crane&&!crane.state.paused){const t=crane.getTarget(),s=crane.state;if(['x','y','fork'].some(k=>Math.abs(s[k]-t[k])>.0001))return true;}
 if(running&&(model.conveyorsRunning!==undefined||model.running!==undefined))return true;
 const lifts=model.parts?.lifts?[model.parts.transfer,model.parts.rollerLift,...model.parts.lifts]:[model];
 return lifts.some(lift=>(lift?.setLift&&lift.liftHeight!==lift.targetLift) ||
   (lift?.setRotation&&lift.rotationAngle!==lift.targetRotation));
}
