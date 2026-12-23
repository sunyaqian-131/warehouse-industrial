import {
  Group, Mesh, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial,
  CylinderGeometry, Matrix4,
} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {disposeModel} from '../core.js';
import {positive, clamp, finite} from '../parameters.js';
import asset from '../assets/underRideAmrBlenderAsset.js';

const decode = value => new Float32Array(Uint8Array.from(atob(value), c => c.charCodeAt(0)).buffer);
const templates = asset.parts.map(part => ({
  ...part,
  meshes: part.meshes.map(mesh => ({
    material: mesh.material,
    positions: decode(mesh.positions),
    normals: decode(mesh.normals),
    uv: decode(mesh.uv),
  })),
}));
export const underRideAmrDefaults = Object.freeze({...asset.parameters});

// Fine mould grain is sampled in part coordinates so it follows the equipment.
function addSurfaceGrain(material, strength) {
  material.onBeforeCompile = shader => {
    shader.uniforms.grainStrength = {value: strength};
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 grainPosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngrainPosition = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 grainPosition;\nuniform float grainStrength;')
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'vec3 cell = grainPosition * 1150.0;',
        'vec3 h = fract(floor(cell) * vec3(.1031,.1030,.0973));',
        'h += dot(h, h.yxz + 33.33);',
        'float grain = fract((h.x + h.y) * h.z) - .5;',
        'float coverage = 1. - smoothstep(.6, 2.5, length(fwidth(cell)));',
        'diffuseColor.rgb *= 1. + grainStrength * grain * coverage;',
      ].join('\n'));
  };
}

/** Merge one parent's meshes per material; the outer group keeps its transform. */
function mergeByMaterial(parent) {
  parent.updateMatrixWorld(true);
  const toLocal = new Matrix4().copy(parent.matrixWorld).invert();
  const buckets = new Map();
  const nodes = [];
  parent.traverse(node => {
    if (node.isMesh && !node.userData.dynamic) nodes.push(node);
  });
  for (const node of nodes) {
    const key = node.material.uuid;
    const matrix = new Matrix4().multiplyMatrices(toLocal, node.matrixWorld);
    const geometry = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
    geometry.applyMatrix4(matrix);
    if (!buckets.has(key)) buckets.set(key, {material: node.material, geometries: []});
    buckets.get(key).geometries.push(geometry);
    node.removeFromParent();
  }
  for (const {material, geometries} of buckets.values()) {
    const merged = geometries.length > 1 ? mergeGeometries(geometries) : geometries[0];
    if (geometries.length > 1) geometries.forEach(geometry => geometry.dispose());
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    const mesh = new Mesh(merged, material);
    mesh.name = 'Static_'+material.name;
    parent.add(mesh);
  }
  for (const child of [...parent.children]) {
    if (child.isGroup && !child.children.length) child.removeFromParent();
  }
}

/** Metres, Y up, -X is the front. Rotation angles and speed are in radians. */
export function createUnderRideAmr(options = {}) {
  const p = {...asset.parameters, ...options}, base = asset.parameters;
  p.wheelTrack = options.wheelTrack ?? p.width-(base.width-base.wheelTrack);
  p.wheelBase = options.wheelBase ?? p.length*(base.wheelBase/base.length);
  positive(p, Object.keys(base));
  if (p.length < .8 || p.width < .65 || p.baseHeight < .16 || p.baseHeight > .30) {
    throw new RangeError('车体尺寸过小，无法容纳当前标准装配件');
  }
  if (Math.min(p.plateLength, p.plateWidth) < .50 ||
      p.plateRadius >= Math.min(p.plateLength, p.plateWidth)/2-.004 ||
      p.plateThickness < .012 || p.plateThickness > .05 || p.stroke > .15 ||
      p.plateHeight < p.baseHeight+.043 || p.plateHeight > p.baseHeight+.10) {
    throw new RangeError('车体、顶板或升降行程超出当前机构的安装空间');
  }
  if (p.groundClearance >= .045 || p.wheelDiameter > p.baseHeight-.036 ||
      p.wheelTrack+p.wheelWidth > p.width || p.wheelTrack < p.wheelWidth+.10 ||
      p.wheelBase > p.length-.2) {
    throw new RangeError('轮径、轮距、离地间隙或支撑轮轴距超出安装空间');
  }

  const root = new Group();
  root.name = 'UnderRideAmr';
  root.userData = {
    parameters: p,
    construction: 'blender-hybrid',
    source: 'models/under-ride-amr.blend',
    provisional: true,
    previewDirection: [-1.88, .58, 1.02],
    previewFov: 25,
    rotationRadius: Math.hypot(p.plateLength, p.plateWidth)/2,
    precision: Object.keys(base).every(key => base[key]===p[key]) ? 'authored' : 'preview-deformation',
  };

  const materials = {};
  for (const [name, values] of Object.entries(asset.materials)) {
    const material = new MeshStandardMaterial({metalness: values.metalness, roughness: values.roughness});
    material.name = name;
    material.color.fromArray(values.color);
    material.emissive.fromArray(values.emissive);
    materials[name] = material;
  }
  addSurfaceGrain(materials.carbon, .5);
  addSurfaceGrain(materials.rubber, .3);
  addSurfaceGrain(materials.plate, .22);

  const baseGroup = new Group();
  baseGroup.name = 'Base';
  root.add(baseGroup);
  const lift = new Group();
  lift.name = 'PlateLift';
  const rotator = new Group();
  rotator.name = 'PlateRotation';
  lift.add(rotator);
  root.add(lift);

  const shellScale = (p.baseHeight-p.groundClearance)/(base.baseHeight-base.groundClearance);
  const heightOf = y => p.groundClearance+(y-base.groundClearance)*shellScale;
  const plateGroup = new Group();
  plateGroup.name = 'LoadPlate';
  plateGroup.position.set(0, p.plateThickness, 0);
  rotator.add(plateGroup);

  for (const source of templates) {
    const group = new Group();
    group.name = source.name;
    const [x, y, z] = source.position;
    const mode = source.mode;
    const vertices = [];
    if (mode==='shell') {
      group.position.set(0, 0, 0);
      for (const mesh of source.meshes) vertices.push({
        mesh, sx: p.length/base.length, sy: shellScale, sz: p.width/base.width, anchor: 'ground',
      });
    } else if (mode==='plate') {
      group.position.set(0, 0, 0);
      for (const mesh of source.meshes) vertices.push({
        mesh, sx: p.plateLength/base.plateLength, sy: p.plateThickness/base.plateThickness,
        sz: p.plateWidth/base.plateWidth, anchor: 'plateTop',
      });
    } else if (mode==='wheel') {
      const side = source.name.includes('Left') ? 1 : -1;
      group.position.set(0, p.wheelDiameter/2, side*p.wheelTrack/2);
      const radius = p.wheelDiameter/base.wheelDiameter;
      for (const mesh of source.meshes) vertices.push({
        mesh, sx: radius, sy: radius, sz: p.wheelWidth/base.wheelWidth, anchor: 'none',
      });
    } else if (mode==='caster') {
      group.position.set(Math.sign(x)*p.wheelBase/2, y, z);
      for (const mesh of source.meshes) vertices.push({mesh, sx: 1, sy: 1, sz: 1});
    } else if (mode==='front' || mode==='rear') {
      group.position.set(
        x+(mode==='front' ? -1 : 1)*(p.length-base.length)/2,
        heightOf(y),
        z*p.width/base.width);
      for (const mesh of source.meshes) vertices.push({mesh, sx: 1, sy: 1, sz: 1});
    } else if (mode==='liftGuide') {
      const guideScale = (p.plateHeight-p.baseHeight-.004)/(base.plateHeight-base.baseHeight-.004);
      group.position.set(x*p.length/base.length, p.baseHeight, z*p.width/base.width);
      for (const mesh of source.meshes) vertices.push({mesh, sx: 1, sy: guideScale, sz: 1});
    } else if (mode==='bodyTop') {
      group.position.set(x*p.length/base.length, p.baseHeight+(y-base.baseHeight), z*p.width/base.width);
      for (const mesh of source.meshes) vertices.push({mesh, sx: 1, sy: 1, sz: 1});
    } else {
      group.position.set(x, y, z);
      for (const mesh of source.meshes) vertices.push({mesh, sx: 1, sy: 1, sz: 1});
    }

    for (const {mesh, sx, sy, sz, anchor} of vertices) {
      const positions = mesh.positions.slice(), normals = mesh.normals.slice();
      for (let i = 0; i < positions.length; i += 3) {
        if (sx!=1 || sy!=1 || sz!=1) {
          positions[i] *= sx;
          positions[i+2] *= sz;
          if (anchor==='ground') positions[i+1] = p.groundClearance+(positions[i+1]-base.groundClearance)*sy;
          else if (anchor==='plateTop') positions[i+1] *= sy;
          else positions[i+1] *= sy;
          const nx = normals[i]/sx, ny = normals[i+1]/sy, nz = normals[i+2]/sz;
          const n = Math.hypot(nx, ny, nz) || 1;
          normals[i] = nx/n;
          normals[i+1] = ny/n;
          normals[i+2] = nz/n;
        }
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
      geometry.setAttribute('uv', new Float32BufferAttribute(mesh.uv.slice(), 2));
      const object = new Mesh(geometry, materials[mesh.material]);
      object.name = mesh.material;
      group.add(object);
    }
    (mode==='plate' ? plateGroup : baseGroup).add(group);
  }
  mergeByMaterial(baseGroup);
  mergeByMaterial(plateGroup);

  // The fixed sleeve stays engaged with the bearing throughout the stroke.
  function cylinder(parent, name, material, radius, depth, y, segments=32) {
    const mesh = new Mesh(new CylinderGeometry(radius, radius, depth, segments), materials[material]);
    mesh.name = name;
    mesh.position.y = y;
    parent.add(mesh);
    return mesh;
  }
  const sleeveLength = p.stroke+p.plateHeight-p.baseHeight+.012;
  cylinder(lift, 'Lift sleeve', 'steel', .132, sleeveLength, -sleeveLength/2);
  cylinder(lift, 'Sleeve wiper', 'rubber', .138, .006, -sleeveLength+.0042);

  root.parts = {base: baseGroup, lift, rotator, plate: plateGroup};
  root.rotationAngle = root.targetRotation = 0;
  root.liftHeight = root.targetLift = 0;

  function pose() {
    lift.position.y = p.plateHeight+root.liftHeight;
    rotator.rotation.y = root.rotationAngle;
  }
  root.setLift = value => {
    root.targetLift = clamp(value, 0, p.stroke);
    root.demoRunning = false;
  };
  root.setRotation = radians => {
    root.targetRotation = clamp(finite(radians), -Math.PI, Math.PI);
    root.demoRunning = false;
  };
  root.reset = () => {
    root.liftHeight = root.targetLift = 0;
    root.rotationAngle = root.targetRotation = 0;
    root.demoRunning = false;
    pose();
  };
  let phase = 0;
  root.demo = () => {
    root.reset();
    phase = 0;
    root.targetLift = p.stroke;
    root.demoRunning = true;
  };
  root.update = dt => {
    const seconds = clamp(dt, 0, .1);
    root.liftHeight += clamp(root.targetLift-root.liftHeight,
      -p.liftSpeed*seconds, p.liftSpeed*seconds);
    root.rotationAngle += clamp(root.targetRotation-root.rotationAngle,
      -p.rotationSpeed*seconds, p.rotationSpeed*seconds);
    pose();
    if (!root.demoRunning || root.liftHeight!==root.targetLift ||
        root.rotationAngle!==root.targetRotation) return;
    phase += 1;
    if (phase===1) root.targetRotation = Math.PI;
    if (phase===2) root.targetRotation = 0;
    if (phase===3) root.targetLift = 0;
    if (phase===4) root.demoRunning = false;
  };
  root.dispose = () => disposeModel(root);
  root.reset();
  return root;
}
export default createUnderRideAmr;
