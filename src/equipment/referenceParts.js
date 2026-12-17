import {LatheGeometry, Mesh, Vector2} from 'three';
import {roundedShell} from '../roundedShell.js';
import {kit} from '../core.js';
import {positive} from '../parameters.js';
import {estop, signalLamp} from './detailParts.js';

export function referenceKit(name, defaults, options, colors = {}) {
  const parameters = {...defaults, ...options};
  positive(parameters, Object.keys(defaults));
  const parts = kit(name, parameters);
  for (const [material, color] of Object.entries(colors)) parts.materials[material].color.setHex(color);
  return {...parts, parameters};
}

// The base of the enclosure is at y; the rim stays within the specified height.
export function roundedDeck({root, materials}, material, [x, y, z], [length, height, width], radius, parent = root) {
  const geometry=roundedShell(length,height,width,radius);
  const deck = new Mesh(geometry, materials[material]);
  deck.position.set(x, y, z);
  parent.add(deck);
  return deck;
}

export function ring({materials}, material, y, inner, outer, height, parent) {
  const profile = [[inner, height], [inner, 0], [outer, 0], [outer, height], [inner, height]];
  const geometry = new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), 32);
  const mesh = new Mesh(geometry, materials[material]);
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

export function lowVehicle(parts, paint, {roundness = .13, wheelRadius = .09} = {}) {
  const {root,parameters:{length:l,width:w,height:h},box,cyl} = parts;
  for(const side of [-1,1]){
    const z=side*w/2;
    box('dark',[0,h*.63,z],[l*.28,h*.33,.012]);
    box(paint,[0,h*.63,z+side*.008],[l*.265,h*.29,.008]);
    for(let i=0;i<5;i++) box('dark',[(i-2)*l*.024,h*.63,z+side*.014],[l*.012,h*.15,.005]);
    box('yellow',[l*.185,h*.68,z],[l*.058,h*.185,.017]);
    cyl('red',[l*.185,h*.68,z+side*.015],Math.min(l*.017,h*.059),.019,'z',parts.root,10);
  }
  const wheelDepth = w * .11;
  roundedDeck(parts,'dark',[0,wheelRadius*.44,0],[l+.024,h*.26,w+.018],roundness);
  roundedDeck(parts,paint,[0,h*.28,0],[l,h*.62,w],roundness);
  for (const x of [-l*.27,l*.27]) {
    for (const side of [-1,1]) {
      const z = side * (w/2 - wheelDepth*.3);
      cyl('rubber',[x,wheelRadius,z],wheelRadius,wheelDepth,'z',parts.root,28);
      cyl('steel',[x,wheelRadius,z+side*wheelDepth*.53],wheelRadius*.47,wheelDepth*.12,'z');
    }
  }
  // 前后两端：控制面板与嵌槽示廓灯。
  for (const side of [-1,1]) {
    const face=side*l/2;
    // 钢衬板与深色控制面板：急停、HMI 屏与状态灯条取代旧对称"绿方块"脸。
    box('steel',[face+side*.018,h*.57,0],[.006,h*.14,w*.20]);
    box('dark',[face+side*.023,h*.57,0],[.008,h*.103,w*.162]);
    const panel=face+side*.0275;
    estop(parts,{pos:[panel+side*.006,h*.573,-w*.048],axis:'x',flip:side<0,radius:Math.min(.016,h*.055),parent:root});
    box('dark',[panel+side*.002,h*.588,w*.045],[.003,h*.052,w*.058],root);
    box('blue',[panel+side*.004,h*.588,w*.045],[.0022,h*.038,w*.042],root);
    box('green',[panel+side*.0022,h*.535,w*.045],[.0028,h*.018,w*.036],root);
    box('dark',[side*(l/2+.004),h*.57,0],[.023,h*.25,w*.34]);
    // 防撞条上的嵌槽示廓灯。
    for(const z of [-w*.095,w*.095]){
      signalLamp(parts,{pos:[side*(l/2+.018),h*.615,z],axis:'x',flip:side<0,
        width:Math.min(.2,w*.15),height:Math.min(.045,h*.1),color:0x2ae587,parent:root});
    }
  }
}

export function stackerMast({box,cyl,bar,group,root,parameters:{length:l,width:w,height:h}}, paint, truss = false) {
  const chassis = group('TravelBase');
  box(paint,[0,h*.033,0],[l,.21,w*.65],chassis);
  for(const x of [-l*.41,l*.41]){
    box(paint,[x,h*.047,0],[l*.21,.22,w*.76],chassis);
    for(const z of [-w*.33,w*.33]) cyl('dark',[x,.13,z],.13,.16,'z',chassis);
  }
  box('load',[-l*.32,h*.085,-w*.12],[l*.22,h*.068,w*.37],chassis);
  cyl('dark',[l*.40,h*.085,w*.25],.11,h*.060,'y',chassis);
  const mast = group('Mast');
  const left=-l*.275, right=-l*.13, bottom=h*.055, top=h*.971;
  if(truss){
    for(const x of [left,right]) box(paint,[x,(bottom+top)/2,0],[l*.037,top-bottom,w*.28],mast);
    const bays=Math.max(6,Math.min(36,Math.round(h/.35)));
    const webZ=w*.14-l*.0175;
    for(const z of [-webZ,webZ]) for(let i=0;i<bays;i++){
      const rise=(top-bottom)/bays, y=bottom+rise*i;
      const start=i%2?right:left, end=i%2?left:right;
      bar(paint,[start+(end-start)*.15,y+rise*.15,z],[end-(end-start)*.15,y+rise*.85,z],l*.025,mast);
    }
  }else{
    box(paint,[(left+right)/2,(bottom+top)/2,0],[right-left,top-bottom,w*.31],mast);
    for(let i=1;i<18;i++) box('dark',[left-.014,bottom+(top-bottom)*i/18,0],[.03,.042,w*.24],mast);
  }
  for(const z of [-w*.115,w*.115]) box('steel',[right+l*.028,(bottom+top)/2,z],[.026,top-bottom,.03],mast);
  box(paint,[(left+right)/2,h*.982,0],[l*.29,h*.022,w*.49],mast);
  for(const z of [-w*.24,w*.24]) cyl('dark',[(left+right)/2,h*.979,z],.085,.07,'z',mast);
  root.parts={chassis,mast};
}

export function liftTower({parameters:{length:l,width:w,height:h},box,bevel}) {
  const post=.075;
  for(const x of [-l*.42,l*.42]) for(const z of [-w*.445,w*.445]){
    bevel('steel',[x,h/2,z],[post,h,post],.004);
    box('dark',[x,.018,z],[.13,.037,.13]);
  }
  for(const y of [.105,h-.12]){
    for(const z of [-w*.445,w*.445]) box('steel',[0,y,z],[l*.84-post,.085,post*.84]);
    box('steel',[-l*.42,y,0],[post*.86,.09,w*.89-post]);
  }
  box('steel',[l*.42,h-.12,0],[post*.86,.09,w*.89-post]);
  for(const z of [-w*.365,w*.365]) box('dark',[-l*.33,h*.51,z],[.036,h*.92,.043]);
}

export function rollerBed({box,cyl}, length, width, y, parent, count = 12) {
  const pitch = length / count;
  const radius = Math.min(pitch*.34,.045);
  const beam = Math.min(.065,width*.1);
  for (const side of [-1,1]) box('steel',[0,y-.008,side*(width-beam)/2],[length,.09,beam],parent);
  for (let i=0;i<count;i++) cyl('steel',[(i+.5)*pitch-length/2,y-radius,0],radius,width-2*beam,'z',parent);
}

export function liftMotion({root, parameters:{stroke}}, lift) {
  root.liftHeight = root.targetLift = 0;
  root.setLift = height => {
    if (!Number.isFinite(height)) throw Error('顶升高度必须为有限数值');
    root.targetLift = Math.max(0,Math.min(stroke,height));
  };
  root.update = delta => {
    const step = Math.max(0,Math.min(.1,delta)) * Math.max(.2,stroke*.7);
    const remaining = root.targetLift-root.liftHeight;
    root.liftHeight += Math.sign(remaining)*Math.min(step,Math.abs(remaining));
    lift.position.y = root.liftHeight;
  };
  root.reset = () => { root.liftHeight = root.targetLift = lift.position.y = 0; };
}
