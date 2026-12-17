import {Color, Mesh, PlaneGeometry, BoxGeometry, ShaderMaterial, Vector2} from 'three';
import {referenceKit, roundedDeck} from './referenceParts.js';
import {estop} from './detailParts.js';

function ledPair(k, parent, width, height, glow, positions, angles, colorHex = 0x24ff75) {
  const size=new Vector2(width+2*glow,height+2*glow);
  const geometry=new PlaneGeometry(size.x,size.y);
  const material=new ShaderMaterial({
    uniforms:{
      size:{value:size},halfLamp:{value:new Vector2(width/2,height/2)},
      spread:{value:glow*.28},lampColor:{value:new Color(colorHex)},
    },
    vertexShader:`
      varying vec2 localUv;
      void main() {
        localUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader:`
      varying vec2 localUv;
      uniform vec2 size, halfLamp;
      uniform float spread;
      uniform vec3 lampColor;
      void main() {
        float radius = halfLamp.y;
        vec2 q = abs((localUv - 0.5) * size) - (halfLamp - radius);
        float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
        float aa = max(fwidth(sd), 0.0004);
        float lens = 1.0 - smoothstep(-aa, aa, sd);
        float core = 1.0 - smoothstep(-aa, aa, sd + radius * 0.46);
        float glow = 0.46 * exp(-max(sd, 0.0) / spread);
        float alpha = mix(glow, 1.0, lens);
        vec3 light = mix(lampColor, vec3(0.78, 1.0, 0.87), core * 0.94);
        gl_FragColor = vec4(light, alpha);
        #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false,
  });
  // 深色底板凹槽：灯片悬浮感来自缺少 bezel，底板比灯大 15%、凹进 0.6mm。
  const bezelGeometry=new BoxGeometry(size.x+.016,size.y+.016,.002);
  positions.forEach((position,i)=>{
    const angle=angles[i],dirX=Math.sin(angle),dirZ=Math.cos(angle);
    const bezel=new Mesh(bezelGeometry,k.materials.dark);
    bezel.name='LED bezel';
    bezel.position.set(position[0]-dirX*.0016,position[1],position[2]-dirZ*.0016);
    bezel.rotation.y=angle;
    parent.add(bezel);
    const strip=new Mesh(geometry,material);
    strip.name='LED strip';
    strip.userData.dynamic=true;
    strip.position.set(...position);
    strip.rotation.y=angle;
    parent.add(strip);
  });
}

export function createFourWayShuttle(options = {}) {
  const k = referenceKit('FourWayShuttle',{length:1.15,width:1.03,height:.18},options,{
    yellow:0xf5c62a,dark:0x232724,green:0x2ae587,load:0xdcece4,
  });
  const {root,box,cyl,group,materials,parameters:{length:l,width:w,height:h}} = k;
  materials.green.emissive.setHex(0x36ef99);
  materials.green.emissiveIntensity=.57;
  const longitudinal=group('LongitudinalWheels');
  const transverse=group('TransverseWheels');
  k.bevel('dark',[0,h*.26,0],[l*.85,h*.36,w*.83],.009);
  k.bevel('yellow',[0,h*.639,0],[l,h*.592,w*.943],.014);
  // The two long black lifting pads sit in from the sides of the flat cover.
  box('yellow',[-l*.05,h*.953,0],[l*.77,h*.035,w*.50]);
  for(const z of [-w*.314,w*.314]) {
    roundedDeck(k,'steel',[0,h*.935,z],[l*.842,h*.054,w*.155],w*.014);
    roundedDeck(k,'dark',[-l*.002,h*.99,z],[l*.836,h*.027,w*.15],w*.014);
    box('green',[l*.154,h*.941,z*1.38],[l*.027,h*.018,w*.024]);
  }
  for(const end of [-1,1]){
    for(const side of [-1,1]){
      const x=end*l*.272,z=side*w*.459;
      cyl('dark',[x,h*.332,z],h*.33,w*.088,'z',longitudinal,28);
      cyl('steel',[x,h*.332,z+side*w*.048],h*.22,w*.015,'z',longitudinal);
      const crossX=end*l*.435,crossZ=side*w*.237;
      cyl('dark',[crossX,h*.267,crossZ],h*.24,l*.094,'x',transverse,28);
      cyl('steel',[crossX+end*l*.051,h*.267,crossZ],h*.161,l*.015,'x',transverse);
    }
  }
  const lights=group('StatusLEDs');
  const frontY=h*.56,frontX=l*.5+.0015;
  ledPair(k,lights,w*.227,h*.144,h*.17,
    [[frontX,frontY,-w*.233],[frontX,frontY,w*.233]],[Math.PI/2,Math.PI/2]);
  const sideZ=w*.4715+.0015;
  ledPair(k,lights,l*.44,h*.046,h*.105,
    [[0,h*.55,-sideZ],[0,h*.55,sideZ]],[Math.PI,0]);
  // 角柱顶部的急停蘑菇头。
  estop(k,{pos:[l*.519,h*.80,-w*.465],axis:'x',radius:Math.min(.012,h*.062),parent:root});
  k.bevel('load',[l*.504,h*.56,0],[l*.014,h*.235,w*.103],.004);
  cyl('steel',[l*.505,h*.43,-w*.414],h*.155,l*.015,'x');
  cyl('steel',[l*.505,h*.43,w*.411],h*.155,l*.015,'x');
  k.bevel('dark',[l*.478,h*.625,-w*.465],[l*.079,h*.48,w*.065],.012);
  root.parts={longitudinal,transverse,lights};
  return root.optimize();
}

export default createFourWayShuttle;
