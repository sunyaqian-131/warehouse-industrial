import {kit} from '../core.js';
import {spec, positive} from '../parameters.js';

/** 工业钢平台。栏杆和面板接头按实体构件边界建模。 */
export function createSteelPlatform(options = {}) {
  const parameters = spec('platform', options);
  const overview = parameters.detail !== 'full';
  positive(parameters, ['width', 'depth', 'height', 'guardHeight', 'stairRun', 'stairWidth']);
  const {width, depth, height, guardHeight, stairRun, stairWidth} = parameters;
  if (stairWidth >= depth) throw Error('楼梯宽度需小于平台深度');

  const {root, box, bar, cyl, materials} = kit('SteelPlatform', parameters);
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const halfStair = stairWidth / 2;
  const deckThickness = Math.min(.05, height * .05);
  const beamDepth = Math.min(.32, height * .25);
  const flangeThickness = Math.min(.02, beamDepth * .15);
  const deckBottom = height - deckThickness;
  const beamBottom = deckBottom - beamDepth;
  const baseThickness = Math.min(.04, height * .05);
  const columnHeight = beamBottom - baseThickness - .038;
  const xInset = Math.min(.2, width / 4);
  const zInset = Math.min(.15, depth / 4);

  for (const z of [-halfDepth + zInset, halfDepth - zInset]) {
    for (const x of [-halfWidth + xInset, halfWidth - xInset]) {
      box('blue', [x, baseThickness + columnHeight / 2, z], [.18, columnHeight, .18]);
      if (!overview) for(const dx of [-.142,.142]) for(const dz of [-.142,.142]){
        cyl('steel',[x+dx,baseThickness+.016,z+dz],.022,.032);
      }
      box('blue',[x,beamBottom-.019,z],[.30,.038,.28]);
      for(const side of [-1,1]){
        box('blue',[x+side*.103,beamBottom+beamDepth/2,z],[.015,beamDepth-2*flangeThickness-.002,.167]);
      }
      box('steel', [x, baseThickness / 2, z], [.4, baseThickness, .4]);
    }
    const beamLength = width - xInset / 2;
    box('blue', [0, beamBottom + beamDepth / 2, z], [beamLength, beamDepth - 2 * flangeThickness, .012]);
    for (const y of [beamBottom + flangeThickness / 2, deckBottom - flangeThickness / 2]) {
      box('blue', [0, y, z], [beamLength, flangeThickness, .18]);
    }
  }
  const joistHeight = Math.min(.18, beamDepth);
  // Stop each joist at the inside faces of the longitudinal beams.
  const joistLength = depth - 2 * (zInset + .09);
  for (let x = -halfWidth + xInset; x < halfWidth && joistLength > 0; x += .7) {
    box('steel', [x, deckBottom - flangeThickness - joistHeight / 2, 0], [.08, joistHeight, joistLength]);
  }
  box('steel', [0, height - deckThickness / 2, 0], [width, deckThickness, depth]);

  const postSize = Math.min(.045, width / 4, (depth - stairWidth) / 6, stairRun / 14);
  const railSize = Math.min(.04, postSize * .88, guardHeight / 8);
  const toeHeight = Math.min(.15, guardHeight / 4);
  const toeThickness = Math.min(.008, postSize * .5);
  const posts = new Set();

  function addPost(x, z, baseY) {
    const key = `${x.toFixed(9)},${z.toFixed(9)}`;
    if (posts.has(key)) return;
    posts.add(key);
    box('yellow', [x, baseY + guardHeight / 2, z], [postSize, guardHeight, postSize]);
  }

  function addDeckGuard(x1, z1, x2, z2) {
    const alongX = z1 === z2;
    const length = Math.hypot(x2 - x1, z2 - z1);
    const bays = Math.ceil(length);
    for (let i = 0; i <= bays; i++) {
      addPost(x1 + (x2 - x1) * i / bays, z1 + (z2 - z1) * i / bays, height);
    }
    // Each piece stops at a post face, including both runs at every corner.
    const span = length / bays - postSize;
    for (let i = 0; i < bays; i++) {
      const t = (i + .5) / bays;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      const railShape = alongX ? [span, railSize, railSize] : [railSize, railSize, span];
      box('yellow', [x, height + guardHeight - railSize / 2, z], railShape);
      box('yellow', [x, height + guardHeight / 2, z], railShape);
      box('yellow', [x, height + toeHeight / 2, z], alongX ? [span, toeHeight, toeThickness] : [toeThickness, toeHeight, span]);
    }
  }

  for (const z of [-halfDepth, halfDepth]) addDeckGuard(-halfWidth, z, halfWidth, z);
  addDeckGuard(halfWidth, -halfDepth, halfWidth, halfDepth);
  addDeckGuard(-halfWidth, -halfDepth, -halfWidth, -halfStair);
  addDeckGuard(-halfWidth, halfStair, -halfWidth, halfDepth);

  const stairStart = -halfWidth - stairRun;
  const stepCount = Math.ceil(height / .17);
  const treadThickness = Math.min(.045, height / stepCount * .65);
  for (let i = 0; i < stepCount; i++) {
    const top = (i + 1) * height / stepCount;
    if (!overview) for(const offset of [.12,.22,.32]){
      box('yellow',[stairStart+(i+offset)*stairRun/stepCount,top+.0015,0],[stairRun/stepCount*.055,.003,stairWidth*.93]);
    }
    box('steel', [stairStart + (i + .5) * stairRun / stepCount, top - treadThickness / 2, 0], [stairRun / stepCount, treadThickness, stairWidth]);
  }
  const slope = height / stairRun;
  const jointInset = postSize / 2 + railSize * slope / (2 * Math.hypot(1, slope));
  for (const z of [-halfStair, halfStair]) {
    bar('blue', [stairStart, baseThickness, z], [-halfWidth, deckBottom - .04, z], .10);
    for (let i = 0; i <= 6; i++) addPost(stairStart + i * stairRun / 6, z, i * height / 6);
    for (let i = 0; i < 6; i++) {
      const start = i * stairRun / 6 + jointInset;
      const end = (i + 1) * stairRun / 6 - jointInset;
      const railTop = guardHeight - railSize / 2;
      bar('yellow', [stairStart + start, railTop + start * slope, z], [stairStart + end, railTop + end * slope, z], railSize);
    }
  }
  // Diamond tread fades at distance so the deck stays legible in the full scene.
  if (!overview) materials.steel.onBeforeCompile=shader=>{
    shader.uniforms.deckY={value:height};
    shader.vertexShader='varying vec3 deckPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n deckPoint=position;');
    shader.fragmentShader='varying vec3 deckPoint; uniform float deckY;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 tile=deckPoint.xz / 0.064;
      float coverage=1.0-smoothstep(0.12,0.46,length(fwidth(tile)));
      if(abs(deckPoint.y-deckY)<0.0001){
        vec2 local=fract(tile)-0.5;
        local.x*=mod(floor(tile.x)+floor(tile.y),2.0)*2.0-1.0;
        float ridge=abs(local.x+local.y)*0.76+abs(local.x-local.y)*0.16;
        diffuseColor.rgb*=1.0-0.38*coverage*(1.0-smoothstep(0.085,0.14,ridge));
      }`);
  };
  return root.optimize();
}
export default createSteelPlatform;
