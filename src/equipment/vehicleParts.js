import {Mesh} from 'three';
import {referenceKit} from './referenceParts.js';
import {agvShell} from './underRideAgvDesign.js';
import {estop, safetyLidar} from './detailParts.js';
import {positive} from '../parameters.js';

// Body dimensions are independent of standard accessories. All units are metres.
export function vehicleKit(name, defaults, options, colors={}) {
  const p={wheelDiameter:.16,wheelWidth:.065,groundClearance:.025,cornerRadius:.13,...defaults,...options};
  p.bodyHeight=options.bodyHeight??defaults.bodyHeight??p.height*.9;
  p.wheelBase=options.wheelBase??p.length*.54;
  p.wheelTrack=options.wheelTrack??p.width-p.wheelWidth-.012;
  positive(p,Object.keys(p));
  if(p.length<.7||p.width<.6)throw new Error('标准车辆面板要求 length >= .7、width >= .6');
  if(p.cornerRadius<.035||p.cornerRadius>=Math.min(p.length,p.width)/2)throw new Error('cornerRadius 超出车身允许范围');
  if(p.bodyHeight<p.groundClearance+.10||p.wheelDiameter>p.bodyHeight)throw new Error('bodyHeight、groundClearance 与 wheelDiameter 无法装配');
  if(p.wheelBase+p.wheelDiameter>p.length-.04)throw new Error('wheelBase 与 wheelDiameter 超出车身长度');
  if(p.wheelTrack+p.wheelWidth>p.width)throw new Error('wheelTrack 与 wheelWidth 超出车身宽度');
  const lampZ=Math.min(p.width/2-p.cornerRadius-.042,p.width/2-.08);
  if(lampZ<.16)throw new Error('cornerRadius 过大，面板与灯条缺少安装空间');
  const k=referenceKit(name,p,{},colors);
  k.root.userData.construction='parametric-parts';k.root.userData.provisional=true;
  return k;
}

export function vehicleShell(k,mat,pos,size,radius,parent=k.root,segments=6) {
  const g=agvShell(size[0],size[2],size[1],radius,Math.min(.012,size[1]*.2),segments);
  const m=new Mesh(g,k.materials[mat]);m.position.set(...pos);parent.add(m);return m;
}

export function vehicleChassis(k,paint,{sensors=true}={}) {
  const {root,box,cyl,group,parameters:p}=k;
  const {length:l,width:w,bodyHeight:h,groundClearance:c,cornerRadius:r}=p;
  const body=group('BodyShell',root,[0,c+.04,0]);
  vehicleShell(k,paint,[0,0,0],[l,h-c-.04,w],r,body);
  const chassis=group('Chassis',root,[0,c,0]);
  vehicleShell(k,'dark',[0,0,0],[l-.04,.026,w-.04],r-.016,chassis);
  const bumper=group('Bumper',root,[0,c+.027,0]);
  vehicleShell(k,'rubber',[0,0,0],[l+.008,.012,w+.008],r,bumper);
  root.parts={body,chassis,bumper,wheels:[],controlPanels:[],sensors:[]};
  for(const x of [-p.wheelBase/2,p.wheelBase/2])for(const side of [-1,1]) {
    const wheel=group('Wheel_'+(x<0?'Rear':'Front')+'_'+side,root,[x,p.wheelDiameter/2,side*p.wheelTrack/2]);
    cyl('rubber',[0,0,0],p.wheelDiameter/2,p.wheelWidth,'z',wheel,24);
    cyl('steel',[0,0,side*(p.wheelWidth/2+.002)],p.wheelDiameter*.22,.003,'z',wheel,16);
    root.parts.wheels.push(wheel);
  }
  const lampZ=Math.min(w/2-r-.042,w/2-.08), panelY=(h+c+.04)/2;
  for(const side of [-1,1]) {
    const panel=group(side>0?'FrontControls':'RearControls',root,[side*(l/2+.001),panelY,0]);
    box('dark',[0,0,0],[.002,.05,.24],panel);
    box('blue',[side*.002,.003,.044],[.001,.022,.058],panel).name='Display';
    estop(k,{pos:[side*.002,0,-.07],axis:'x',flip:side<0,radius:.012,parent:panel});
    for(const z of [-lampZ,lampZ]) {
      box('dark',[0,.006,z],[.002,.014,.083],panel);
      box('green',[side*.002,.006,z],[.001,.006,.071],panel);
    }
    root.parts.controlPanels.push(panel);
    if(sensors)root.parts.sensors.push(safetyLidar(k,{pos:[side*(l/2-.08),h+.035,0],axis:'x',flip:side<0,scale:1,parent:root,bracket:false}));
  }
  // Keep editable assemblies; safetyLidar normally marks itself mergeable.
  root.parts.sensors.forEach(s=>{s.userData.mergeable=false;});
  return root.parts;
}

export function vehicleDone(k) {return k.root.optimize();}
