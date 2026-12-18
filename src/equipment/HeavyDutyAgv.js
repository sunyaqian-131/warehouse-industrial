import {Mesh,MeshBasicMaterial,MeshStandardMaterial,BufferGeometry,Float32BufferAttribute,
  Shape,Path,ExtrudeGeometry,CylinderGeometry,DataTexture,SRGBColorSpace} from 'three';
import {batchSolidTrim} from '../core.js';
import {vehicleKit,vehicleShell,vehicleDone} from './vehicleParts.js';
import asset from '../assets/heavyAgvBlenderAsset.js';

const decode=s=>new Float32Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const modules=asset.parts.map(part=>({...part,meshes:part.meshes.map(m=>({
  material:m.material,position:decode(m.positions),normal:decode(m.normals),uv:decode(m.uv)
}))}));

// Brushed steel with low contrast streaks and mottling. Keep the plate's UVs
// in plan coordinates so that resizing the vehicle doesn't move the fasteners.
function steelFinish(){
  const pixels=new Uint8Array(512*256*4);
  let seed=42;
  const noise=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)-.5;
  for(let y=0;y<256;y++){
    const row=noise()*6;
    for(let x=0;x<512;x++){
      const v=232+row+noise()*17+3*Math.sin(x*.093+y*.15)+3*Math.sin(y*.36+Math.sin(x*.16));
      pixels.set([v,v-1,v-3,255],(y*512+x)*4);
    }
  }
  const map=new DataTexture(pixels,512,256);
  map.colorSpace=SRGBColorSpace;
  map.needsUpdate=true;
  const mat=new MeshStandardMaterial({map,color:0x706f6e,metalness:.48,roughness:.58});
  mat.addEventListener('dispose',()=>map.dispose());
  return mat;
}

export function createHeavyDutyAgv(options={}){
  const defaults=asset.parameters;
  const k=vehicleKit('HeavyDutyAgv',defaults,{
    ...options,bodyHeight:options.bodyHeight??(options.height??defaults.height)-(options.deckThickness??defaults.deckThickness),
    wheelTrack:options.wheelTrack??(options.width??defaults.width)-(options.wheelWidth??defaults.wheelWidth)-.23
  });
  const {root,group,box,cyl,materials,parameters:p}=k;
  const {length:l,width:w,bodyHeight:h,groundClearance:c,cornerRadius:r}=p;
  const foot=Math.min(c+.198,h-.399), span=h-foot, mid=foot+span/2, end=w/2-r, side=l/2-r;
  if(foot-c<.064||end<.65||side<1.12||r<.14||p.deckThickness>h*.4||
      p.wheelTrack+p.wheelWidth>w-.15)throw new RangeError('面板、内藏轮组或顶板安装空间不足');
  root.userData.construction='blender-hybrid';
  root.userData.source='models/heavy-agv.blend';
  root.userData.previewDirection=[1.76,.75,-1.06];
  root.userData.previewFov=31;
  for(const [key,m] of Object.entries(asset.materials)){
    if(key==='led'||key==='core'){
      materials[key]=new MeshBasicMaterial({color:key==='led'?0x00f952:0xc5ffdf,toneMapped:false});
      continue;
    }
    const mat=materials[key]=new MeshStandardMaterial({metalness:m.metalness,roughness:m.roughness});
    mat.color.fromArray(m.color);
    mat.emissive.fromArray(m.emissive);
  }
  materials.plate=steelFinish();
  const body=group('BodyShell'),chassis=group('Chassis'),bumper=group('Bumper');
  const deck=group('LoadDeck',root,[0,h,0]);
  const wheels=[],controlPanels=[],sensors=[],lights=[];
  root.parts={body,chassis,bumper,deck,wheels,controlPanels,sensors,lights};

  // Replaceable end cassettes. Extend only the blank margins of the fascia;
  // the buttons, lettering, screen recess and light modules stay full size.
  function mount(part,g){
    for(const m of part.meshes){
      const geo=new BufferGeometry();
      for(const attr of ['position','normal','uv'])
        geo.setAttribute(attr,new Float32BufferAttribute(m[attr],attr==='uv'?2:3));
      if(m.material==='blue'){
        const pos=geo.attributes.position;
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),y=pos.getY(i);
          if(Math.abs(x)>.67)pos.setX(i,x+Math.sign(x)*(end-.68));
          if(Math.abs(y)>.21)pos.setY(i,y+Math.sign(y)*(span-.434)/2);
        }
      }
      const mesh=new Mesh(geo,materials[m.material]);
      mesh.name=m.material==='screen'?'Display':m.material;
      g.add(mesh);
    }
  }
  const lamp=modules.find(part=>part.name==='CornerLight');
  for(const sign of [1,-1]){
    const name=sign>0?'FrontControls':'RearControls';
    const panel=group(name,root,[sign*l/2,mid,0]);
    panel.rotation.y=Math.PI/2;
    mount(modules.find(part=>part.name===name),panel);
    controlPanels.push(panel);
    for(const z of [-1,1]){
      const angle=Math.atan2(sign,z);
      const arc=new Mesh(new CylinderGeometry(r,r,span,12,1,true,angle-Math.PI/4,Math.PI/2),materials.blue);
      arc.position.set(sign*side,mid,z*end);
      body.add(arc);
      const d=(r+.004)/Math.SQRT2;
      const light=group('CornerLight',root,[sign*(side+d),foot+.105,z*(end+d)]);
      light.rotation.y=angle;
      mount(lamp,light);
      lights.push(light);
    }
  }

  // Recessed service openings and pairs of flush, hinged doors on both sides.
  const outline=new Shape();
  outline.moveTo(-side,foot);outline.lineTo(side,foot);outline.lineTo(side,h);
  outline.lineTo(-side,h);outline.closePath();
  const port=side-.36, y=foot+.175;
  for(const x of [-port,port]){
    const hole=new Path();
    hole.moveTo(x-.20,y-.106);hole.lineTo(x-.20,y+.106);
    hole.lineTo(x+.20,y+.106);hole.lineTo(x+.20,y-.106);hole.closePath();
    outline.holes.push(hole);
  }
  const skin=new ExtrudeGeometry(outline,{depth:.045,bevelEnabled:false});
  for(const s of [-1,1]){
    const wall=new Mesh(skin,materials.blue);
    wall.position.z=s*w/2-(s>0?.045:0);
    body.add(wall);
    for(const x of [-port,port]){
      box('black',[x,y,s*(w/2-.049)],[.418,.228,.008],body);
      box('well',[x,y-.09,s*(w/2-.02)],[.392,.018,.036],body);
    }
    const door=port-.772;
    for(const f of [-1,1]){
      const x=f*(door/2+.132);
      box('well',[x,y,s*(w/2+.001)],[door,.246,.002],body);
      box('blue',[x,y,s*(w/2+.004)],[door-.01,.236,.006],body);
      for(const edge of [-1,1]){
        box('black',[x+edge*(door/2-.02),y,s*(w/2+.009)],[.019,.16,.004],body);
        cyl('steel',[x+edge*.067,y,s*(w/2+.009)],.006,.004,'z',body,5);
      }
    }
    box('black',[0,y,s*(w/2+.003)],[.108,.071,.006],body);
    cyl('gold',[0,y,s*(w/2+.009)],.024,.007,'z',body,12);
    cyl('red',[0,y,s*(w/2+.02)],.017,.015,'z',body,12);
    for(let j=-4;j<=4;j++)for(const level of [h-.028,foot+.023])
      cyl('steel',[j*side/4.2,level,s*(w/2+.002)],.005,.004,'z',body,5);
  }

  // Stepped lower rail and continuous rubber impact strip.
  const lower=(foot-c)/.198;
  vehicleShell(k,'black',[0,c,0],[l-.172,.171,w-.172],r-.085,chassis,4);
  vehicleShell(k,'rubber',[0,c+.019,0],[l+.065,.038,w+.065],r+.032,bumper,4);
  vehicleShell(k,'blue',[0,c+.059,0],[l+.006,.064,w+.006],r+.003,bumper,4);
  vehicleShell(k,'well',[0,foot-.021,0],[l-.025,.021,w-.025],r-.012,body,4);
  vehicleShell(k,'blue',[0,foot+.001,0],[l-.003,.014,w-.003],r-.001,body,4);
  for(const x of [-1,1]){
    box('black',[x*(l/2+.032),c+.04,0],[.013,.045,.083],bumper);
    box('steel',[x*(l/2+.04),c+.042,0],[.006,.022,.054],bumper);
    for(const s of [-1,1]){
      const wheel=group('DriveWheel',root,[x*p.wheelBase/2,p.wheelDiameter/2,s*p.wheelTrack/2]);
      cyl('rubber',[0,0,0],p.wheelDiameter/2,p.wheelWidth,'z',wheel,16);
      wheels.push(wheel);
      const sensor=group('CornerScanner',root,[x*(side+r*.57),c+.123,s*(end+r*.57)]);
      cyl('black',[0,.026,0],.048,.052,'y',sensor,12);
      sensors.push(sensor);
      for(const z of [.49,.509])
        cyl('steel',[x*(l/2+.005),c+.089,s*z],.006,.006,'x',bumper,8);
    }
  }

  if(lower!==1){
    for(const g of [bumper,chassis]){
      for(const mesh of g.children){
        mesh.position.y=c+(mesh.position.y-c)*lower;
        mesh.scale.y=lower;
      }
    }
    for(const sensor of sensors){
      sensor.position.y=c+.123*lower;
      sensor.children[0].scale.y=lower;
      sensor.children[0].position.y=.026*lower;
    }
  }

  // Thin multi-section steel top without upper attachments.
  vehicleShell(k,'plate',[0,0,0],[l+.004,p.deckThickness,w+.004],r+.002,deck);
  for(const x of [-l*.265,l*.265])
    box('black',[x,p.deckThickness+.0004,0],[.003,.0008,w-.024],deck);
  for(const s of [-1,1]){
    for(const x of [-.423,-.225,.225,.423])
      cyl('black',[x*l,p.deckThickness+.0005,s*(w/2-.143)],.009,.001,'y',deck,6);
    box('rubber',[s*l*.265,p.deckThickness+.0018,s*(w/2-.073)],[.034,.002,.115],deck);
  }
  // Bake deck hardware into the adjoining fixed shell; keep the textured plate separate.
  for(const mesh of [...deck.children]){
    if(mesh.material===materials.plate)continue;
    mesh.position.y+=h;
    body.add(mesh);
  }
  vehicleDone(k);
  for(const group of [body,bumper,...controlPanels])batchSolidTrim(group);
  for(const lamp of lights)batchSolidTrim(lamp,true);
  return root;
}
export default createHeavyDutyAgv;
