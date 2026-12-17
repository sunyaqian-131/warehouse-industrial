import {LatheGeometry,Mesh,Vector2} from 'three';
import {referenceKit} from './referenceParts.js';
import {cableBundle} from './detailParts.js';

export function createRobotPalletizer(options = {}) {
  const k = referenceKit('RobotPalletizer',{reach:2.25,height:2.65},options,{yellow:0xeab61a});
  const {root,bevel,cyl,group,box,parameters:{reach:r,height:h}}=k;
  const shoulder=[-r*.30,h*.32,0],elbow=[-r*.41,h*.88,0],wrist=[r*.29,h*.68,0];
  // 铸铁底座板与地脚螺栓。
  bevel('dark',[-r*.30,.022,0],[r*.98,.036,r*.72],.012);
  for(const x of [-r*.66,r*.06]) for(const z of [-r*.30,r*.30]){
    cyl('steel',[x,.045,z],.014,.014,'y',root,8);
  }
  cyl('steel',[-r*.30,h*.181,0],r*.143,h*.08,'y',root,40);
  cyl('yellow',[-r*.30,h*.252,0],r*.134,h*.10,'y',root,40);
  function bar(paint,from,to,width){
    const dx=to[0]-from[0],dy=to[1]-from[1];
    const center=from.map((value,i)=>(value+to[i])/2);
    const arm=bevel(paint,center,[width,Math.hypot(dx,dy),width],width*.17);
    arm.rotation.z=-Math.atan2(dx,dy);
  }
  bar('yellow',shoulder,elbow,r*.13);
  bar('yellow',elbow,wrist,r*.105);
  bar('dark',[-r*.37,h*.32,-r*.09],[-r*.48,h*.86,-r*.09],r*.035);
  // 肩关节后方的铸铁配重与连接杆。
  bevel('dark',[-r*.62,h*.30,0],[r*.26,h*.44,r*.36],.03);
  bar('dark',[-r*.52,h*.16,0],[-r*.60,h*.26,0],r*.09);
  // Rounded cast covers on the three articulated joints.
  // J1 肩关节绕垂直轴旋转（立式鼓形罩），J2/J3 轴线水平。
  const radius=r*.097,half=r*.085,lip=radius*.12;
  const profile=[
    [0,-half],[radius-lip,-half],[radius-lip*.29,-half+lip*.29],
    [radius,-half+lip],[radius,half-lip],[radius-lip*.29,half-lip*.29],
    [radius-lip,half],[0,half]
  ];
  const coverH=new LatheGeometry(profile.map(([x,y])=>new Vector2(x,y)),28);
  coverH.rotateX(Math.PI/2);
  const coverV=new LatheGeometry(profile.map(([x,y])=>new Vector2(x,y)),28);
  for(const [joint,vertical] of [[shoulder,true],[elbow,false],[wrist,false]]){
    const housing=new Mesh(vertical?coverV:coverH,k.materials.yellow);
    housing.position.set(...joint);
    root.add(housing);
    if(vertical) cyl('dark',[joint[0],joint[1]+half+r*.02,0],r*.05,r*.04,'y');
    else cyl('dark',[joint[0],joint[1],-r*.091],r*.043,r*.024,'z');
  }
  // 大臂外侧的线缆拖链包（dress pack），随臂形走线。
  cableBundle(k,[[-r*.44,h*.20,r*.15],[-r*.50,h*.60,r*.18],[-r*.40,h*.90,r*.15],[-r*.10,h*.82,r*.12],[r*.24,h*.72,r*.10]],r*.028,root);
  cableBundle(k,[[-r*.44,h*.20,r*.20],[-r*.49,h*.58,r*.23],[-r*.38,h*.88,r*.20],[-r*.08,h*.80,r*.17],[r*.22,h*.70,r*.15]],r*.028,root);
  const tool=group('Gripper',root,[wrist[0],wrist[1]-h*.14,0]);
  cyl('steel',[0,h*.09,0],r*.048,h*.14,'y',tool);
  bevel('steel',[0,0,0],[r*.28,h*.03,r*.30],.009,tool);
  for(const x of [-r*.087,r*.087]) for(const z of [-r*.091,r*.091]){
    cyl('dark',[x,-h*.029,z],r*.035,h*.052,'y',tool);
    cyl('blue',[x,-h*.060,z],r*.046,h*.015,'y',tool);
  }
  // 控制柜：柜体、门板、散热格栅、HMI 与门挂示教器。
  const cabinet=group('ControlCabinet',root,[-r*.85,0,r*.52]);
  bevel('dark',[0,h*.32,0],[h*.24,h*.64,h*.17],.012,cabinet);
  box('steel',[0,h*.32,h*.087],[h*.20,h*.56,.004],cabinet);
  for(let i=0;i<3;i++) box('steel',[0,h*.44-i*h*.05,-h*.088],[h*.07,.03,.004],cabinet);
  box('dark',[h*.121,h*.40,h*.05],[.005,h*.10,h*.07],cabinet);
  box('blue',[h*.124,h*.40,h*.05],[.003,h*.07,h*.05],cabinet);
  box('yellow',[h*.10,h*.16,h*.235],[h*.035,h*.10,h*.05],cabinet);
  root.parts={tool};
  return root.optimize();
}

export default createRobotPalletizer;
