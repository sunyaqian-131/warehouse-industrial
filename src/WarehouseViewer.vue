<template>
  <main class="light">
    <header>
      <small>PARAMETRIC EQUIPMENT LIBRARY</small>
      <h1>工业设备 <span>精细版</span></h1>
      <p>{{ equipment.length }} 类设备 · 参数化构建 · 可直接复用</p>
    </header>
    <section ref="host">
      <div class="caption">拖动旋转 / 滚轮缩放 / 右键平移<br />Y 向上 · 单位：米</div>
      <div v-if="error" class="error">{{ error }}</div>
    </section>
    <aside>
      <small>EQUIPMENT</small>
      <h2>设备与运动</h2>
      <select v-model="selected" aria-label="选择设备">
        <option value="scene">组合场景</option>
        <optgroup v-for="category in equipmentGroups" :key="category.id" :label="category.label">
          <option v-for="device in category.devices" :key="device.id" :value="device.id">
            {{ device.label }}
          </option>
        </optgroup>
      </select>
      <label v-if="model?.zones" class="zone"
        >场景视角<select v-model="zone" aria-label="场景视角">
          <option value="">全场景</option>
          <option v-for="area in model.zones" :key="area.id" :value="area.id">
            {{ area.label }}
          </option>
        </select></label
      >
      <template v-if="crane"
        ><label
          >行走 X · {{ state.x.toFixed(2) }} m<input
            aria-label="行走"
            type="range"
            min="2"
            max="22"
            step=".05"
            :value="state.x"
            @input="move('x', $event)" /></label
        ><label
          >升降 Y · {{ state.y.toFixed(2) }} m<input
            aria-label="升降"
            type="range"
            min=".7"
            :max="crane.userData.parameters.liftMax"
            step=".05"
            :value="state.y"
            @input="move('y', $event)" /></label
      ></template>
      <label v-if="model?.goToShelf"
        >取箱高度
        <select aria-label="取箱高度" value="" @change="chooseShelf">
          <option value="" disabled>选择目标层</option>
          <option value="0">底部</option>
          <option v-for="n in model.userData.parameters.shelfCount" :key="n" :value="n">
            第 {{ n }} 层
          </option>
        </select>
      </label>
      <label v-if="fork"
        >{{ model?.goToShelf ? "取箱臂伸出" : "货叉伸出" }} · {{ state.fork.toFixed(2) }} m<input
          aria-label="货叉"
          type="range"
          :min="fork.minExtension ?? -fork.maxExtension"
          :max="fork.maxExtension"
          :step="model?.goToShelf ? 0.01 : 0.05"
          :value="state.fork"
          @input="extend"
      /></label>
      <template v-if="model?.setRollerSpeed">
        <label v-for="(name, level) in { upper: '上层辊筒', lower: '下层辊筒' }" :key="level"
          >{{ name }}
          <select
            :aria-label="name"
            :value="model.rollerSpeeds[level]"
            @change="
              model.setRollerSpeed(level, Number($event.target.value));
              paused = false;
              invalidate();
            "
          >
            <option value="0">停止</option>
            <option value="0.18">正转</option>
            <option value="-0.18">反转</option>
          </select>
        </label>
        <label
          >料箱<select
            aria-label="料箱位置"
            :value="model.loadLevel"
            @change="
              model.setLoad($event.target.value);
              invalidate();
            "
          >
            <option value="lower">下层</option>
            <option value="upper">上层</option>
            <option value="none">空载</option>
          </select></label
        >
        <button
          @click="
            model.setIndicator(!model.indicatorOn);
            invalidate();
          "
        >
          角灯开关
        </button>
      </template>
      <label v-if="model?.setTravel"
        >{{
          model.userData.freeTravel || model.setRollerSpeed || model.setReach || model?.userData.forkHeightControl
            ? "车体行走"
            : "轨道行走"
        }}<input
          :aria-label="
            model.userData.freeTravel || model.setRollerSpeed || model.setReach || model.userData.forkHeightControl
              ? '车体行走'
              : '轨道行走'
          "
          type="range"
          :min="-model.userData.parameters.travelRange"
          :max="model.userData.parameters.travelRange"
          step=".05"
          :value="model.travelPosition"
          @input="travelShuttle"
      /></label>
      <label v-if="model?.setReach"
        >门架前移<input
          aria-label="门架前移"
          type="range"
          min="0"
          :max="model.userData.parameters.reachStroke"
          step=".01"
          :value="model.targetReach"
          @input="
            model.setReach(Number($event.target.value));
            paused = false;
            invalidate();
          "
      /></label>
      <label v-if="(model?.userData.forkHeightControl || model?.setReach) && model?.setLift"
        >货叉高度<input
          aria-label="货叉高度"
          type="range"
          min="0"
          :max="model.userData.parameters.stroke"
          step=".01"
          :value="model.targetLift"
          @input="
            model.setLift(Number($event.target.value));
            paused = false;
            invalidate();
          "
      /></label>
      <label v-if="model?.setRotation"
        >顶板旋转 · {{ plateAngle.toFixed(0) }}°<input
          aria-label="顶板旋转"
          type="range"
          min="-180"
          max="180"
          step="5"
          :value="plateAngle"
          @input="rotatePlate"
      /></label>
      <label v-if="model?.setPickupMode"
        >取货模式<select
          aria-label="取货模式"
          :value="model.pickupMode"
          @change="changePickupMode"
        >
          <option value="pull">拉取式</option>
          <option value="drive-in">驶入式</option>
        </select>
      </label>
      <div class="buttons">
        <button @click="demo" :disabled="!model?.demo">顺序演示</button
        ><button @click="paused = !paused">{{ paused ? "继续" : "暂停" }}</button
        ><button @click="reset">复位</button><button @click="fit">适配视角</button>
      </div>
      <label
        v-if="
          !model?.userData.freeTravel &&
          !model?.setReach &&
          !model?.userData.forkHeightControl &&
          !model?.goToShelf &&
          !model?.setRollerSpeed &&
          !model?.setStatus &&
          selected !== 'lift-agv' &&
          !model?.setRotation
        "
        class="check"
        ><input type="checkbox" v-model="running" /> 输送演示</label
      ><button
        v-if="
          !model?.setReach &&
          !model?.userData.forkHeightControl &&
          model?.setLift &&
          !model?.goToShelf
        "
        @click="toggleLift"
      >
        顶升 / 回落
      </button>
      <p class="status">{{ status }}</p>
      <div class="note">
        <b>工程可视化 · 尺寸可配置</b>
        <p>
          默认架高18米、单托载荷需求1000kg。托盘1200×1000×150mm，尺寸及结构暂定。未做制造与承载校核。
        </p>
      </div>
      <p class="stats">{{ stats }} 个三角面</p>
    </aside>
  </main>
</template>
<script setup>
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { setFinishes } from "./finishes.js";
import { triggerRef } from "vue";
const plateAngle = ref(0);
let reflections, keyLight;
function lightStudio() {
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  reflections = generator.fromScene(room, 0.04);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.48;
  generator.dispose();
  room.dispose();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  keyLight = new THREE.DirectionalLight(0xfff3df, 2.2);
  keyLight.castShadow = true;
  keyLight.shadow.autoUpdate = false;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.00025;
  scene.add(keyLight, keyLight.target);
}
const overviewBatches = [];
// Merge only siblings so an assembly's lift motion still moves its overview mesh.
function prepareOverview(obj) {
  const parents = new Set();
  for (const device of Object.values(obj.parts.equipment)) {
    parents.add(device.parent);
    device.traverse((node) => {
      if (node.isGroup) parents.add(node);
    });
  }
  for (const parent of parents) {
    const originals = parent.children.filter(
      (o) =>
        o.isMesh &&
        !o.isInstancedMesh &&
        o.material.isMeshStandardMaterial &&
        !o.material.transparent &&
        !o.geometry.hasAttribute("lampHeight") &&
        !o.userData.dynamic,
    );
    if (originals.length < 2) continue;
    const copies = originals.map((o) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      o.updateMatrix();
      g.applyMatrix4(o.matrix);
      g.deleteAttribute("uv");
      if (!g.attributes.color) {
        const rgb = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < rgb.length; i += 3) o.material.color.toArray(rgb, i);
        g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
      }
      return g;
    });
    const geometry = mergeGeometries(copies);
    copies.forEach((g) => g.dispose());
    const proxy = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.15 }),
    );
    parent.add(proxy);
    overviewBatches.push({ originals, proxy, bounds: new THREE.Box3().setFromObject(proxy) });
  }
}
function updateOverviewDetail() {
  for (const { originals, proxy, bounds } of overviewBatches) {
    proxy.visible = bounds.distanceToPoint(camera.position) > 6;
    for (const mesh of originals) mesh.visible = !proxy.visible;
  }
}
function frameLight(obj) {
  overviewBatches.length = 0;
  if (obj.zones) prepareOverview(obj);
  const bounds = new THREE.Box3().setFromObject(obj);
  const center = bounds.getCenter(new THREE.Vector3());
  const radius = bounds.getSize(new THREE.Vector3()).length() * 0.55;
  keyLight.target.position.copy(center);
  keyLight.position.set(0.8, 1.65, -0.62).multiplyScalar(radius).add(center);
  const shadow = keyLight.shadow;
  Object.assign(shadow.camera, {
    left: -radius,
    right: radius,
    top: radius,
    bottom: -radius,
    near: 0.01,
    far: radius * 4,
  });
  shadow.camera.updateProjectionMatrix();
  shadow.needsUpdate = true;
  shadow.normalBias = radius * 0.0016;
  obj.traverse((part) => {
    if (!part.isMesh) return;
    const overview = !!obj.zones;
    part.receiveShadow =
      part.userData.receiveShadow !== false && (!overview || part.name === "Floor");
    // Cache the overview shadow from stationary racking and pallets only.
    part.castShadow = overview ? !!part.userData.fixedStorage : part.name !== "Floor";
    if (overview && ["RollerMarks", "CrossRollerMarks"].includes(part.name)) part.visible = false;
  });
}

import { ref, shallowRef, onMounted, onBeforeUnmount, watch } from "vue";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import * as E from "./index.js";
import { updateClipRange, needsMotion } from "./viewPerformance.js";
import { createWarehouseSceneAsync } from "./WarehouseScene.js";
import { referenceEquipment } from "./referenceEquipment.js";
const props = defineProps({
  autoplay: { type: Boolean, default: false },
  maxPixelRatio: { type: Number, default: 1.5 },
  maxPixels: { type: Number, default: 3600000 },
  maxFps: { type: Number, default: 60 },
});
const equipment = [
  ...[
    ["rack", "双深横梁货架", E.createDoubleDeepRack, "storage"],
    ["top", "100×100×10 角钢天轨", E.createTopRail, "storage"],
    ["ground", "30 kg/m 地轨", E.createGroundRail, "storage"],
    ["platform", "钢平台", E.createSteelPlatform, "storage"],
    ["pallet", "托盘", E.createPallet, "storage"],
    ["crane", "双立柱堆垛机", E.createDoubleMastStacker, "stacking"],
    ["carriage", "堆垛机载货台", E.createLoadCarriage, "stacking"],
    ["fork", "深位伸缩货叉", E.createDoubleDeepFork, "stacking"],
    ["chain", "双链条输送线", E.createChainConveyor, "conveyors"],
    ["roller", "动力辊筒线", E.createPoweredRollerConveyor, "conveyors"],
    ["roller-lift", "辊筒式顶升移载机", E.createRollerLiftTransfer, "conveyors"],
    ["transfer", "链条式顶升移载机（双链）", E.createChainLiftTransfer, "conveyors"],
  ].map(([id, label, create, category]) => ({ id, label, create, category })),
  ...referenceEquipment,
];
const equipmentGroups = [
  ["storage", "货架、轨道与配套"],
  ["stacking", "堆垛与提升"],
  ["conveyors", "输送与移载"],
  ["vehicles", "AGV"],
  ["shuttles", "穿梭车与 RGV"],
  ["robots", "拣选机器人"],
].map(([id, label]) => ({
  id,
  label,
  devices: equipment.filter((device) => device.category === id),
}));
const host = ref(),
  selected = ref("scene"),
  zone = ref(""),
  model = shallowRef(),
  crane = shallowRef(),
  fork = shallowRef(),
  paused = ref(false),
  running = ref(props.autoplay),
  state = ref({ x: 0, y: 0, fork: 0 }),
  status = ref("选择设备查看。运动设备可直接调用方法控制。"),
  error = ref(""),
  stats = ref(0);
let renderer,
  scene,
  camera,
  controls,
  observer,
  visibilityObserver,
  raf = 0,
  last = 0,
  lastUI = 0,
  inView = true,
  dirty = true,
  dead = false,
  renderedFrames = 0,
  loadRevision = 0;
const clipSphere = new THREE.Sphere(),
  fullBounds = new THREE.Box3();
let drawCalls = 0,
  renderMs = 0,
  sceneLoad;
function cameraMoved() {
  dirty = true;
  startLoop();
}
function invalidate() {
  if (keyLight && !model.value?.zones) keyLight.shadow.needsUpdate = true;
  cameraMoved();
}
function fit() {
  const obj = model.value;
  if (!obj) return;
  camera.fov = obj.userData.previewFov ?? 42;
  camera.updateProjectionMatrix();
  obj.updateMatrixWorld(true);
  fullBounds.makeEmpty();
  fullBounds.setFromObject(obj);
  if (obj.userData.rotationRadius) {
    const radius = obj.userData.rotationRadius;
    fullBounds.min.x = Math.min(fullBounds.min.x, -radius);
    fullBounds.max.x = Math.max(fullBounds.max.x, radius);
    fullBounds.min.z = Math.min(fullBounds.min.z, -radius);
    fullBounds.max.z = Math.max(fullBounds.max.z, radius);
  }
  if (selected.value === "lift-agv" || obj.setRotation)
    fullBounds.max.y += obj.userData.parameters.stroke - obj.liftHeight;
  fullBounds.getBoundingSphere(clipSphere);
  clipSphere.radius += fork.value?.maxExtension || 0;
  const area = obj.zones?.find((area) => area.id === zone.value),
    bounds = area?.bounds ?? fullBounds;
  const center = bounds.getCenter(new THREE.Vector3()),
    offset = new THREE.Vector3();
  const view = new THREE.Vector3(
    ...(area?.direction ?? obj.userData.previewDirection ?? [1.5, 0.9, -1.1]),
  ).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(view).normalize(),
    up = new THREE.Vector3().crossVectors(view, right);
  const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // Fit both projected edges, including the near edge of the concrete slab.
  const horizontal = (tangent * camera.aspect) / 1.1;
  const vertical = tangent / 1.1;
  let left = -Infinity,
    rightEdge = -Infinity,
    lower = -Infinity,
    upper = -Infinity;
  const boxes =
    obj.zones && !area
      ? [
          ...obj.zones.map((zone) => zone.bounds),
          new THREE.Box3().setFromObject(obj.getObjectByName("Floor")),
        ]
      : [bounds];
  for (const box of boxes) {
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          offset.set(x, y, z).sub(center);
          const depth = offset.dot(view);
          const dx = offset.dot(right) / horizontal,
            dy = offset.dot(up) / vertical;
          left = Math.max(left, depth - dx);
          rightEdge = Math.max(rightEdge, depth + dx);
          lower = Math.max(lower, depth - dy);
          upper = Math.max(upper, depth + dy);
        }
  }
  const distance = Math.max(0.5, (left + rightEdge) / 2, (lower + upper) / 2);
  center.addScaledVector(right, ((rightEdge - left) * horizontal) / 2);
  center.addScaledVector(up, ((upper - lower) * vertical) / 2);
  // Clear residual orbit damping before jumping to another area.
  controls.enableDamping = false;
  controls.update();
  controls.target.copy(center);
  controls.minDistance = Math.max(0.05, bounds.min.distanceTo(bounds.max) * 0.005);
  controls.maxDistance = Math.max(distance * 4, clipSphere.radius * 8);
  camera.position.copy(center).addScaledVector(view, distance);
  updateClipRange(camera, clipSphere);
  controls.update();
  controls.enableDamping = true;
  cameraMoved();
}
async function create() {
  const revision = ++loadRevision;
  sceneLoad?.abort();
  sceneLoad = new AbortController();
  try {
    error.value = "";
    status.value = "正在构建设备…";
    const obj =
      selected.value === "scene"
        ? await createWarehouseSceneAsync({ aisles: 3 }, { signal: sceneLoad.signal })
        : equipment.find((device) => device.id === selected.value).create();
    if (dead || revision !== loadRevision) {
      E.disposeModel(obj);
      return;
    }
    if (model.value) E.disposeModel(model.value);
    drawCalls = 0;
    frameLight(obj);
    scene.add(obj);
    model.value = obj;
    plateAngle.value = 0;
    setFinishes(obj, false);
    zone.value = "";
    crane.value = obj.parts.crane || (obj.setTarget ? obj : null);
    fork.value = crane.value?.parts.fork || (obj.setExtension ? obj : null);
    paused.value = false;
    fit();
    status.value =
      obj.slots && obj.zones
        ? "加载完成 · " +
          obj.userData.aisles +
          " 条巷道 · " +
          obj.slots.filter((slot) => slot.occupied).length +
          " / " +
          obj.slots.length +
          " 货位有货"
        : "加载完成 · 可复用代码模型";
  } catch (e) {
    if (!dead && revision === loadRevision) error.value = e.message;
  }
}
function move(k, e) {
  try {
    model.value.demoRunning = false;
    crane.value.setTarget({ [k]: Number(e.target.value) });
    status.value = "正在移动；先收叉后行走/升降";
    invalidate();
  } catch (e) {
    status.value = e.message;
  }
}
function extend(e) {
  try {
    model.value.demoRunning = false;
    if (crane.value) crane.value.setTarget({ fork: Number(e.target.value) });
    else fork.value.setExtension(Number(e.target.value));
    invalidate();
  } catch (e) {
    status.value = e.message;
  }
}
function rotatePlate(e) {
  const obj = model.value;
  obj.setRotation((Number(e.target.value) * Math.PI) / 180);
  paused.value = false;
  invalidate();
}
function changePickupMode(event) {
  model.value.setPickupMode(event.target.value);
  updateUI(performance.now(), true);
  invalidate();
}
function demo() {
  model.value.demo?.();
  paused.value = false;
  invalidate();
}
function chooseShelf(e) {
  const obj = model.value,
    level = Number(e.target.value);
  e.target.value = "";
  obj.demoRunning = false;
  try {
    if (level) obj.goToShelf(level);
    else obj.setLift(0);
    status.value = level ? "目标位置 · 第 " + level + " 层" : "目标位置 · 底部";
    paused.value = false;
    invalidate();
  } catch (error) {
    status.value = error.message;
  }
}
function travelShuttle(e) {
  model.value.setTravel(Number(e.target.value));
  paused.value = false;
  invalidate();
}
function toggleLift() {
  const obj = model.value;
  if (obj.setDirection && obj.demoRunning) {
    obj.reset();
  }
  obj.setLift(obj.targetLift > 0 ? 0 : obj.userData.parameters.stroke);
  paused.value = false;
  invalidate();
}
function reset() {
  model.value.reset?.();
  if (model.value.setRollerSpeed) triggerRef(model);
  fork.value?.setExtension(0);
  paused.value = false;
  updateUI(performance.now(), true);
  invalidate();
}
function updateUI(t, force = false) {
  if (!force && t - lastUI < 250) return;
  lastUI = t;
  plateAngle.value = ((model.value?.rotationAngle ?? 0) * 180) / Math.PI;
  const s = crane.value?.state || { x: 0, y: 0, fork: fork.value?.extension || 0 };
  if (["x", "y", "fork"].some((k) => state.value[k] !== s[k]))
    state.value = { x: s.x, y: s.y, fork: s.fork };
  if (stats.value !== renderer.info.render.triangles) stats.value = renderer.info.render.triangles;
}
function active() {
  return !dead && inView && !document.hidden;
}
function startLoop() {
  if (!raf && renderer && active()) raf = requestAnimationFrame(tick);
}
function tick(t) {
  raf = 0;
  if (!active()) return;
  const elapsed = last ? t - last : 1000 / 60;
  const budget = 1000 / Math.max(1, Math.min(60, props.maxFps));
  if (last && elapsed < budget - 0.5) {
    startLoop();
    return;
  }
  last = t;
  const obj = model.value;
  if (obj) {
    if ("conveyorsRunning" in obj) obj.conveyorsRunning = running.value;
    if ("running" in obj) obj.running = running.value;
  }
  const moving = !paused.value && needsMotion(obj, running.value);
  if (moving) obj.update?.(Math.min(elapsed / 1000, 0.1));
  if (moving && !obj.zones) keyLight.shadow.needsUpdate = true;
  const cameraChanged = controls.update();
  if (dirty || moving || cameraChanged) {
    updateClipRange(camera, clipSphere);
    updateOverviewDetail();
    const before = performance.now();
    renderer.render(scene, camera);
    renderMs = performance.now() - before;
    drawCalls = renderer.info.render.calls;
    renderedFrames++;
    dirty = false;
  }
  if (moving || cameraChanged) {
    updateUI(t);
    startLoop();
  } else {
    updateUI(t, true);
    last = 0;
  }
}
function visibilityChanged() {
  cancelAnimationFrame(raf);
  raf = 0;
  last = 0;
  if (active()) invalidate();
}
onMounted(() => {
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      reversedDepthBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.68;
    host.value.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    scene.background = new THREE.Color("#f1f3f5");
    scene.add(new THREE.HemisphereLight(0xd6eeff, 0x586375, 1.35));
    lightStudio();
    const fill = new THREE.DirectionalLight(0xc6dcff, 1.05);
    fill.position.set(-15, 10, -15);
    scene.add(fill);
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.22;
    controls.addEventListener("change", cameraMoved);
    observer = new ResizeObserver(() => {
      const w = host.value.clientWidth,
        h = host.value.clientHeight;
      if (!w || !h) return;
      const ratio = Math.max(
        0.5,
        Math.min(
          Math.max(devicePixelRatio, 1.25),
          props.maxPixelRatio,
          Math.sqrt(props.maxPixels / (w * h)),
        ),
      );
      renderer.setDrawingBufferSize(w, h, ratio);
      renderer.domElement.style.width = w + "px";
      renderer.domElement.style.height = h + "px";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      invalidate();
    });
    observer.observe(host.value);
    visibilityObserver = new IntersectionObserver((entries) => {
      inView = entries[0].isIntersecting;
      visibilityChanged();
    });
    visibilityObserver.observe(host.value);
    document.addEventListener("visibilitychange", visibilityChanged);
    create();
    startLoop();
  } catch (e) {
    error.value = e.message;
  }
});
watch(selected, () => {
  if (scene) create();
});
watch(zone, fit);
watch([paused, running], invalidate);
onBeforeUnmount(() => {
  dead = true;
  loadRevision++;
  sceneLoad?.abort();
  cancelAnimationFrame(raf);
  observer?.disconnect();
  visibilityObserver?.disconnect();
  document.removeEventListener("visibilitychange", visibilityChanged);
  controls?.removeEventListener("change", cameraMoved);
  controls?.dispose();
  if (model.value) E.disposeModel(model.value);
  reflections?.dispose();
  keyLight?.shadow.dispose();
  renderer?.dispose();
  renderer?.domElement.remove();
});
defineExpose({
  getModel: () => model.value,
  invalidate,
  getPerformance: () => ({
    renderedFrames,
    drawCalls,
    renderMs,
    pixelRatio: renderer?.getPixelRatio(),
    near: camera?.near,
    far: camera?.far,
    geometries: renderer?.info.memory.geometries,
  }),
});
</script>
<style scoped>
* {
  box-sizing: border-box;
}
main {
  height: 100vh;
  min-height: 650px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 290px;
  grid-template-rows: 106px minmax(0, 1fr);
  background: #111e2b;
  color: #dfeaf3;
  font:
    14px system-ui,
    "Microsoft YaHei",
    sans-serif;
}
header {
  grid-column: 1/3;
  border-bottom: 1px solid #304153;
  padding: 14px 30px;
}
small {
  color: #70dfb8;
  letter-spacing: 2px;
  font-size: 10px;
}
h1 {
  font-size: 25px;
  margin: 8px 0;
}
h1 span {
  font-size: 17px;
  color: #97aec2;
  margin-left: 14px;
}
header p {
  font-size: 11px;
  color: #8da4b7;
  margin: 0;
}
section {
  position: relative;
  min-width: 0;
  overflow: hidden;
}
section :deep(canvas) {
  display: block;
}
.caption {
  position: absolute;
  bottom: 25px;
  left: 30px;
  color: #87a3b9;
  line-height: 1.8;
  font-size: 11px;
  pointer-events: none;
}
aside {
  padding: 25px 22px;
  background: #182a3b;
  border-left: 1px solid #304153;
  overflow: auto;
}
h2 {
  margin: 8px 0 20px;
  font-size: 20px;
}
select {
  width: 100%;
  padding: 10px 5px;
  background: #243d52;
  border: 1px solid #4a6377;
  color: #e0edf4;
  border-radius: 5px;
}
label {
  display: block;
  color: #abc0d0;
  font-size: 12px;
  margin: 22px 0;
}
input[type="range"] {
  display: block;
  width: 100%;
  accent-color: #70dfb8;
  margin: 12px 0 0;
}
aside > select + .buttons {
  margin-top: 20px;
}
aside > button {
  width: 100%;
  margin-top: 8px;
}
.buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
button {
  border: 1px solid #486477;
  border-radius: 5px;
  padding: 10px;
  background: #254254;
  color: #e0edf4;
  cursor: pointer;
}
button:first-child {
  background: #70dfb8;
  color: #17382e;
}
button:disabled {
  opacity: 0.35;
  cursor: default;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
}
.status {
  font-size: 11px;
  color: #70dfb8;
  line-height: 1.8;
}
.note {
  background: #203749;
  border-left: 2px solid #d7b875;
  padding: 14px;
  font-size: 11px;
  color: #a8bac8;
  line-height: 1.8;
  margin-top: 24px;
}
.note b {
  color: #d7b875;
}
.note p {
  margin-bottom: 0;
}
.stats {
  font-size: 11px;
  color: #819aad;
}
.error {
  position: absolute;
  left: 20px;
  top: 20px;
  background: #432a30;
  color: #ffb6b6;
  padding: 12px;
}
@media (max-width: 750px) {
  main {
    height: auto;
    grid-template-columns: 1fr;
    grid-template-rows: 106px 65vh auto;
  }
  header {
    grid-column: 1;
  }
  aside {
    border: 0;
  }
  h1 span {
    font-size: 13px;
  }
}

.light {
  background: #f1f3f5;
  color: #152c49;
}
.light header,
.light aside {
  background: white;
  border-color: #d5dfe8;
}
.light small,
.light .status {
  color: #1a609c;
}
.light header p,
.light h1 span,
.light label,
.light .stats,
.light .caption {
  color: #50637b;
}
.light select,
.light button {
  background: white;
  color: #274369;
  border-color: #cbd5df;
}
.light .note {
  background: #eaf0f6;
  color: #43566e;
}
.light .buttons button:first-child {
  background: #1c4385;
  color: white;
}
.light input {
  accent-color: #1c4385;
}
.light .note b {
  color: #75470a;
}
button:disabled {
  cursor: default;
}
@media (max-width: 600px) {
  header {
    padding: 12px 14px;
  }
  header small {
    display: none;
  }
  h1 {
    font-size: 18px;
  }
  header p {
    clear: both;
    padding-top: 8px;
  }
}
</style>
