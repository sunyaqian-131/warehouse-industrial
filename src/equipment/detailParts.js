import {Mesh, MeshStandardMaterial, SphereGeometry} from 'three';

// 共享细节件库：嵌槽信号灯、急停蘑菇头、安全激光雷达、三色塔灯、拖链、警示条、线缆束。
// 全部使用 kit 材质桶与低分段几何，静态零件会被 optimizeStaticTree 合并，控制绘制调用。

/** 注册/获取发光灯罩材质，返回 kit.materials 中的键名。 */
export function lampMaterial(k, hex, intensity = .72) {
  const key = 'lamp' + hex.toString(16);
  if (!k.materials[key]) {
    k.materials[key] = new MeshStandardMaterial({color: hex, emissive: hex, emissiveIntensity: intensity, roughness: .3, metalness: .06});
  }
  return key;
}

function orient(unit, axis, flip) {
  if (axis === 'x') unit.rotation.y = flip ? Math.PI : 0;
  else if (axis === 'z') unit.rotation.y = flip ? Math.PI / 2 : -Math.PI / 2;
  else unit.rotation.z = flip ? -Math.PI / 2 : Math.PI / 2;
}

/** 嵌槽式凸面信号灯：深色底板外凸 1mm，透镜半埋于底板，面朝 axis*flip 方向。 */
export function signalLamp(k, {pos, axis = 'x', flip = false, width = .06, height = .03, color = 0x2ae587, parent}) {
  const {box, group} = k;
  const lamp = group('SignalLamp', parent, pos);
  lamp.userData.mergeable = true;
  orient(lamp, axis, flip);
  box('dark', [0, 0, 0], [.003, height + .014, width + .014], lamp);
  const lens = new Mesh(new SphereGeometry(1, 8, 3), k.materials[lampMaterial(k, color)]);
  lens.scale.set(.0042, height * .42, width * .42);
  lens.position.x = .0022;
  lamp.add(lens);
  return lamp;
}

/** 急停蘑菇头：黄色背板 + 深色基座 + 红色球冠按钮。 */
export function estop(k, {pos, axis = 'x', flip = false, radius = .014, parent}) {
  const {box, cyl, group} = k;
  const unit = group('Estop', parent, pos);
  unit.userData.mergeable = true;
  orient(unit, axis, flip);
  box('yellow', [-.0014, 0, 0], [.0026, radius * 2.2, radius * 2.2], unit);
  cyl('dark', [.0022, 0, 0], radius, .0058, 'x', unit, 12);
  const dome = new Mesh(new SphereGeometry(1, 8, 4), k.materials.red);
  dome.scale.set(radius * .62, radius * .92, radius * .92);
  dome.position.x = .0044;
  unit.add(dome);
  return unit;
}

/** 安全激光雷达：深色圆角外壳 + 烟熏色扫描窗 + 状态灯，可带背部安装板。 */
export function safetyLidar(k, {pos, axis = 'x', flip = false, scale = 1, parent, bracket = true}) {
  const {box, bevel, group} = k;
  if (!k.materials.lidarGlass) {
    k.materials.lidarGlass = new MeshStandardMaterial({color: 0x121a20, metalness: .5, roughness: .13});
  }
  const unit = group('SafetyLidar', parent, pos);
  unit.userData.mergeable = true;
  orient(unit, axis, flip);
  const s = scale;
  bevel('dark', [0, 0, 0], [.13 * s, .092 * s, .072 * s], .016 * s, unit);
  box('lidarGlass', [.0655 * s, -.002 * s, 0], [.004 * s, .056 * s, .042 * s], unit);
  box(lampMaterial(k, 0x2ae587), [.0678 * s, .038 * s, 0], [.0025 * s, .008 * s, .026 * s], unit);
  if (bracket) box('steel', [-.072 * s, 0, 0], [.012 * s, .108 * s, .088 * s], unit);
  return unit;
}

/** 三色警示塔灯：深色基座 + 红/琥珀/绿三段发光灯罩 + 顶盖。 */
export function beaconTower(k, {pos, height = .13, radius = .021, parent}) {
  const {cyl, group} = k;
  const tower = group('BeaconTower', parent, pos);
  tower.userData.mergeable = true;
  const seg = height * .26;
  cyl('dark', [0, height * .07, 0], radius * 1.22, height * .14, 'y', tower, 12);
  const lenses = [lampMaterial(k, 0xd23b2e, .55), lampMaterial(k, 0xf0a12c, .55), lampMaterial(k, 0x2ae587, .55)];
  lenses.forEach((mat, i) => cyl(mat, [0, height * .14 + seg * (i + .5), 0], radius, seg, 'y', tower, 10));
  cyl('dark', [0, height * .14 + seg * 3 + height * .05, 0], radius * .9, height * .1, 'y', tower, 10);
  return tower;
}

/** 线缆束：沿折线点串的圆杆段，用于机器人拖链包/动力线。 */
export function cableBundle(k, points, width = .03, parent, mat = 'dark') {
  for (let i = 0; i + 1 < points.length; i++) k.bar(mat, points[i], points[i + 1], width, parent);
}

/** 黄黑警示条：沿 length 方向交替分段，可选竖排。 */
export function hazardStripes(k, {pos, length, height, thickness = .004, count = 6, vertical = false, axis = 'z', flip = false, parent}) {
  const {box, group} = k;
  const strip = group('HazardStripes', parent, pos);
  strip.userData.mergeable = true;
  if (axis === 'x') strip.rotation.y = flip ? -Math.PI / 2 : Math.PI / 2;
  else if (axis === 'z') strip.rotation.y = flip ? Math.PI : 0;
  else strip.rotation.x = flip ? Math.PI / 2 : -Math.PI / 2;
  const seg = length / count;
  for (let i = 0; i < count; i++) {
    const offset = -length / 2 + seg * (i + .5);
    box(i % 2 ? 'dark' : 'yellow', vertical ? [0, offset, 0] : [offset, 0, 0],
      vertical ? [height, seg, thickness] : [seg, height, thickness], strip);
  }
  return strip;
}

/** 地面拖链：底部链槽 + 交替链节，沿 X 铺设。 */
export function dragChain(k, {pos, length, count = 10, height = .042, width = .058, parent}) {
  const {box, group} = k;
  const chain = group('DragChain', parent, pos);
  chain.userData.mergeable = true;
  box('dark', [0, 0, 0], [length, height * .22, width], chain);
  const seg = length / count;
  for (let i = 0; i < count; i++) {
    box(i % 2 ? 'steel' : 'dark', [-length / 2 + seg * (i + .5), height * .36, 0],
      [seg * .86, height * .48, width], chain);
  }
  return chain;
}
