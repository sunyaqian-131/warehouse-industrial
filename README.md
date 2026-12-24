# 工业立库 · 精细版

重载 AGV 采用 Blender 面板组件和 Three.js 参数化车体。使用方式与尺寸含义见 [重载 AGV 参数说明](docs/vehicle-parameters.md)。默认比例为暂定值，后续取得规格后重新传入尺寸创建模型即可。

潜伏式 AGV 现按提供的真实设备图，通过 Blender 制作外观资源，再由代码装配。大圆角方形曲面车壳、封闭底盘、独立检修盖、轮舱、内凹前舱、分块顶盖和中央凹孔均保存在可编辑的源文件 `models/under-ride-agv.blend` 中；背面和底部为暂定结构。默认尺寸仍是估算比例。

参数与工作流见 [潜伏式 AGV 混合建模说明](docs/under-ride-agv-parameters.md)。`npm run build:agv` 用参数文件重新生成 Blender 源模型和 GLB；`npm run build:agv -- --from-blend models/under-ride-agv.blend` 可导出已手动精修的源文件，保留修改。运行时代码复用 Blender 烘焙网格，保持同步创建和离线兼容；代码尺寸覆盖用于预览变形，真实规格应在参数文件中修改后重新生成开孔与曲面。

当前潜伏式 AGV 为 轻量混合模型，含 11870 三角面、32 个材质批次，单台预算 12000 三角面、32 批次；其余设备预算不变。预览为 `docs/under-ride-agv-hybrid-preview.png`，执行 `npm run build:offline` 更新离线 HTML。

双击根目录的「工业设备精细版.html」即可离线查看当前快照。修改源码后使用 `npm run dev` 查看实时效果，`npm run build` 生成 dist 目录。

页面右上角可以在浅色工业展示和深色数字孪生之间切换，保持视角和运动状态。预览采用三条同步演示巷道、1008 个货位和 813 托示意库存。巷道共用一组控制，前端连接线用于展示布局。工厂默认单巷道，可传入 `{aisles:3}` 启用三巷道。

## 海康潜伏式 AMR

选择「潜伏式 AMR」，用「顶升 / 回落」和「顶板旋转」操作独立承载板。「顺序演示」依次顶升、旋转 180°、转回并回落。示意升程 0.08 米，转角范围 ±180°。顶板运动不带动底盘，复位同时恢复高度和朝向。外形尺寸和隐藏结构按单张照片估算。

src/equipment/UnderRideAmr.js 装配整车。models/under-ride-amr.parameters.json 配置底盘长宽高、顶板长宽厚、板高、圆角、stroke、liftSpeed 和 rotationSpeed。setRotation(radians) 使用弧度，update(dt) 使用秒。模型只保留车壳、顶板、支承机构、轮组、传感器、急停和灯带。

npm run build:amr 重建 models/under-ride-amr.blend 和 GLB 外壳组件。手工精修后用 npm run build:amr -- --from-blend models/under-ride-amr.blend 导出已有组件。整车和动作请在离线页面查看，执行 npm run build:offline 更新。

## 托盘搬运式无人叉车

选择「托盘搬运式无人叉车」查看轻量模型。src/equipment/PalletTruckAgv.js 装配车身、手柄、双叉、滚轮和导航立柱。createPalletTruckAgv(options) 接受车宽 width、整车高度 height、叉长 forkLength、单叉宽 forkWidth 和两叉中心距 forkSpacing。单位为米，尺寸按单张照片估算。

默认配置见 models/pallet-truck-agv.parameters.json。models/pallet-truck-agv.blend 和 src/assets/pallet-truck-agv.glb 包含车身、手柄和一根货叉母件。npm run build:truck 会覆盖 Blender 源文件。手动精修后使用 npm run build:truck -- --from-blend models/pallet-truck-agv.blend 导出已有组件，再运行 npm run build:offline 更新离线页面。

## 顶升式 AGV

在设备列表选择「顶升式 AGV」，点击「顶升 / 回落」或「顺序演示」。完整模型由 src/equipment/LiftAgv.js 装配。Blender 文件与 GLB 包含底盘外壳、驱动轮和操作面板。回转底座、法兰、伸缩柱和承载板在 Three.js 中生成。背面、底部和伸缩结构按照片估算。

models/lift-agv.parameters.json 中尺寸用米，速度用米每秒。createLiftAgv(options) 支持覆盖底盘尺寸、柱径、柱高、顶板长宽、行程和速度。setLift(m) 设置目标，update(dt) 按秒推进，reset() 回落复位。

npm run build:lift 重新生成并覆盖 models/lift-agv.blend。手工精修后使用 npm run build:lift -- --from-blend models/lift-agv.blend 仅导出组件，再执行 npm run build:offline。

## 四向穿梭车

打开离线页面，选择「四向穿梭车」。默认使用白色灯罩，可切换绿色运行灯和红色故障灯。「顺序演示」顶升两条承载板，沿 X 轴往返，再换向沿 Z 轴往返并回落。「复位」恢复初始位置和白灯。

src/equipment/FourWayShuttle.js 将 Blender 制作的外壳、前面板、侧灯和轮毂样件装配成整车。每侧四轮按照片布置。外观只保留车身、双承载板、轮组、主传感器窗口和灯带，省略螺丝、编号、小接口及轮毂装饰。底面、背面和换向轮按示意制作，尺寸以米计。用 createFourWayShuttle(options) 配置轮径、轮距、轴距、承载板宽度和间距。setDirection('x') 或 setDirection('z') 选择行走轴，drive(m) 按带符号的距离滚动，setLift(m) 配合 update(dt) 控制升降。setStatus 支持 idle、running、fault。

默认参数在 models/four-way-shuttle.parameters.json。npm run build:shuttle 会覆盖 models/four-way-shuttle.blend，手工修改后用 npm run build:shuttle -- --from-blend models/four-way-shuttle.blend 仅导出组件。src/assets/four-way-shuttle.glb 是组件库，完整装配在页面中查看。更新后执行 npm run build:offline。

## 海康料箱机器人

选择「料箱机器人」，使用「取箱高度」定位到指定层，停稳后拖动取箱臂。换层前先收回取箱臂。「顺序演示」会升到最高层、伸臂、收臂并回到底部。

完整设备由 src/equipment/ToteRobot.js 装配。models/tote-robot.blend 与 src/assets/tote-robot.glb 只包含外壳、取箱座、顶部横梁和控制组件。双立柱、托架、拖链及伸缩臂由 Three.js 生成。外观保留主要机械部件、雷达、状态灯和急停按钮，省略品牌文字、警示贴、小装饰和紧固件。尺寸参考单张照片估算，背面和底部为示意结构。

在 models/tote-robot.parameters.json 配置默认尺寸（米）。npm run build:tote 会重建并覆盖 Blender 源文件。手工编辑后用 npm run build:tote -- --from-blend models/tote-robot.blend 导出当前组件，再运行 npm run build:offline 更新离线页面。运行时可传入 shelfCount、shelfPitch、shelfDepth、columnSpacing、forkStroke 等参数。goToShelf(n) 从第 1 层起算，setLift(0) 返回底部，setExtension(m) 控制伸出量，update(dt) 使用秒。

## 设备资料库建模

设备下拉框按类型分组，提供 25 个独立模型和包含全部设备的组合场景。组合场景可以切换到立库、输送与轨道导引车、AGV、料箱提升与穿梭四个区域的视角。两张链式输送线参考图对应同一套双链条模型，正面无外置电机，开启「输送演示」可查看链节运动。

模型用几何体搭建，运行时不读取参考图片或外部模型文件。组合场景分批构建，陈列区的固定部件按区域合并，顶升与提升部件仍可独立活动。表中工厂均从 `src/index.js` 导出，长度、宽度、高度与行程使用米制。初始值按照片和常见工业设备比例估算，`25 吨`来自图片名称，承载能力未经验证。

| 参考图片 | JS 工厂 |
|---|---|
| 海康潜伏式 AMR.png | `createUnderRideAmr` |
| 顶升式AGV.png、顶升式agv-顶部.png | `createLiftAgv` |
| AGV_托盘搬运式无人叉车.png | `createPalletTruckAgv` |
| 25吨重载agv-侧视图.png、25吨重载agv-另一边图.png、25吨重载agv-主视图.png | `createHeavyDutyAgv` |
| 单立柱堆垛机.jpeg | `createSingleMastStacker` |
| 滚筒式顶升移载机.jpg | `createRollerLiftTransfer` |
| 链式输送线.jpg、双链条式输送线.jpg | `createChainConveyor` |
| 海康料箱机器人.png | `createToteRobot` |
| 皮带输送线.jpg | `createBeltConveyor` |
| 潜伏式agv.jpeg、潜伏式agv-2.jpeg | `createUnderRideAgv` |
| 四向车.png | `createFourWayShuttle` |
| 提升机-2.jpg | `createGoodsLift` |
| 两向穿梭车.jpg | `createPalletShuttle` |
| 往复提升机.jpeg | `createReciprocatingLift` |
| RGV.jpg | `createRailGuidedVehicle` |

例如 `createHeavyDutyAgv({length:3.7,width:2,height:.52})`。两种顶升移载机、带护栏提升机和往复提升机接受 `stroke`，可通过预览中的「顶升 / 回落」或工厂返回对象的 `setLift` 与 `update` 查看行程。

辊筒式顶升移载机从双链线沿 X 接料，升起横向辊筒后沿 Z 出料。链条式顶升移载机从动力滚筒线沿 X 接料，升起两条横移链后沿 Z 出料。组合场景已将两台移载机分别接到对应的进料输送线上，默认进料面同高，双链入口链距相同。自定义侧向输送线时可用 `model.userData.transfer.outfeedHeight` 对齐升起后的出料面。输送机和移载机采用工业蓝涂装，钢平台采用较深的钢蓝色。

`npm test` 检查新模型的三角面预算和同朝向共面重叠。共享细节件位于 `src/equipment/detailParts.js`：嵌槽信号灯、急停蘑菇头、安全激光雷达、三色塔灯、地面拖链、黄黑警示条与线缆束，细节件组带 `mergeable` 标记，优化时展平并入材质桶；陈列设备预算为每台 18 个绘制调用、3600 三角面。运行 `npm run build` 后可用 `node tests/reference-preview.test.js` 在 Chrome 中检查加载、旋转、缩放、绘制预算与顶升按钮。

## 性能与放大闪烁修复版

钢平台近距离闪烁修复更新。栏杆和薄板踢脚线收口在立柱边缘，立柱通过连接板与梁底衔接，最后一级踏步顶面与平台面齐平。旧模型的测试检出 276 对共面重叠三角形，修复后默认平台和自定义平台均为零。项目仍按材质合并钢平台，独立查看时保持 3 次绘制调用。详情见 `docs/platform-close-up.png` 和 `npm test`。

更新整个源码目录和预览组件，避免只复制设备 JS 而保留旧相机或渲染循环。

- 相机按模型包围球和相机距离动态收紧near/far，改善放大时的深度精度；平台角柱和楼梯连接柱去重，库存箱体绑带使用独立薄条，避免重叠表面争夺深度。
- 默认场景中的静态库存使用InstancedMesh，静态零件按材质合并；运动Group、货叉和提升绳继续单独控制。静态库存点击命中的`instanceId`可映射到`intersection.object.userData.slotIds[instanceId]`；原逐个Stored_货物Group已改成实例批次，货位数据仍在warehouse.slots。
- 默认关闭自动输送。静止状态不提交WebGL绘制，交互和设备运动唤醒绘制；组件离屏或页面隐藏时暂停帧循环。Vue状态仅在数值改变时以最多4Hz更新。
- 默认最高1.5倍像素比、360万渲染像素预算、最高60次/秒绘制；按容器尺寸自动计算像素比。可通过Vue组件的`max-pixel-ratio`、`max-pixels`、`max-fps`属性调整，`autoplay`开启自动输送。预览使用室内环境反射和方向光阴影，全景缓存固定货架和库存投影，单设备运动时刷新阴影。
- 首次组合场景按批次构建并在批次间让出主线程。复用时推荐`import {createWarehouseSceneAsync} from './WarehouseScene.js'`，然后`await createWarehouseSceneAsync(options)`。同步接口保留。
- 通过组件ref的`getPerformance()`读取绘制调用、资源数、像素比、near/far、已绘制帧数与最近一次CPU提交耗时；静止时在外部直接更改模型几何/材质后，调用`invalidate()`。不要再为组件内部设备创建第二个渲染循环。

精细化之前的历史记录见同一960×640固定视角的Headless Chrome/SwiftShader软件光栅测试中，绘制调用由780降到115，GPU几何资源由164降到60。详见`docs/performance-before.json`和`performance-after.json`。精细版实测数据见 `docs/view-performance-report.json`。软件光栅耗时不代表实际显卡帧率；业务项目应在目标电脑上连同表格、图表等页面内容测量，不能仅凭源码保证任何电脑都不卡。

只有设备JS负责结构，页面流畅度还取决于接入方式：Three对象使用普通变量或shallowRef/markRaw，避免深度响应式；同一个视图只保留一套renderer和帧循环，卸载时释放资源；相机与渲染预算可复用`src/viewPerformance.js`。高分辨率大屏可降低max-pixels或max-fps。

这版按设备分别提供 JS 工厂：**用 Three.js 几何体、截面挤出与零件装配在运行时绘制，不加载 GLB、OBJ、FBX 或模型图片**。每个工厂返回 `THREE.Group`，能在现有 Vue + Three.js 项目中直接复用。

几何采用真实工业设备的结构关系进行工程可视化表达：双深横梁货架、C形立柱及斜撑、角钢天轨、轨头/轨腰/轨底、双立柱堆垛机、导向轮、提升绳、单工位载货台、三级伸缩货叉、双链输送、动力辊筒、间隙内横向顶升链路、钢平台与托盘。细部和驱动器均有简化，不是依据特定厂商图纸逐尺寸复刻。

默认货架18m，已知需求范围15–20m；1000kg为单托载荷需求标记。托盘1200×1000×150mm及木托盘结构暂定，可通过参数调整。所有未给定尺寸、速度与布局都是演示假设，没有完成承载、疲劳、安全或全场景碰撞校核。

## 每类设备一个 JS

原组合场景使用的设备文件位于 `src/equipment/`：

| 文件 | 导出的工厂 | 常用参数 / 方法 |
|---|---|---|
| DoubleDeepRack.js | createDoubleDeepRack | height、bays、levels、bayPitch、levelPitch、depthPitch；slots |
| TopRail.js | createTopRail | length、height、leg=.1、thickness=.01 |
| GroundRail.js | createGroundRail | length、height、headWidth、baseWidth、web |
| DoubleMastStacker.js | createDoubleMastStacker | height、mastSpacing、运动范围、速度；setTarget / update / reset |
| LoadCarriage.js | createLoadCarriage | width、depth、includeFork、mastSpacing |
| DoubleDeepFork.js | createDoubleDeepFork | stageLength、stageStroke、pairSpacing；setExtension |
| ChainConveyor.js | createChainConveyor | length、width、height、chainSpacing、speed；update |
| PoweredRollerConveyor.js | createPoweredRollerConveyor | length、width、height、radius、pitch、speed；update |
| LiftTransfer.js | createLiftTransfer | length、width、height、stroke、speed；setLift / update |
| SteelPlatform.js | createSteelPlatform | width、depth、height、guardHeight、stairRun、stairWidth |
| Pallet.js | createPallet | width、depth、height |

`src/core.js` 是公共零件、材质和释放工具；`src/parameters.js` 是组合场景的默认参数；`src/index.js` 提供统一导出；`src/WarehouseScene.js` 调用以上工厂组合完整场景。复制复用时保留这些相对目录。堆垛机内部组合载货台与货叉，移载机内部组合滚筒线，不需要重复添加它们的独立模型。旧的 `createDualChainConveyor` 导入仍指向同一个链式输送线工厂。

## 接入现有项目

现有项目已有 Three.js 时，复制 `src/equipment/`、`core.js`、`parameters.js`；需要组合场景和统一入口时将 `src/` 一并复制。

### 批量摆放同规格设备

货架、输送线或停放的 AGV 需要重复摆放时，按设备型号、尺寸和初始状态分组。每组用 `instanceEquipment` 构建设备一次，再提交所有摆放位置。这样同一组共享几何和材质，每个零件批次只提交一次绘制。同一型号的设备分布在相隔较远的区域时，按区域拆批，让相机可以裁掉整个不可见区域。

```js
import { createUnderRideAgv, instanceEquipment } from './src/index.js';

const layout = Array.from({ length: 100 }, (_, i) => ({
  id: `agv-${i + 1}`,
  position: [(i % 10) * 2, 0, Math.floor(i / 10) * 2],
  rotationY: i % 2 ? Math.PI : 0,
}));

const fleet = instanceEquipment(() => createUnderRideAgv(), layout);
scene.add(fleet);

// 从 raycaster.intersectObject(fleet, true) 的命中结果取得设备编号。
function equipmentId(hit) {
  const count = hit.object.userData.instancesPerEquipment;
  return layout[Math.floor(hit.instanceId / count)].id;
}

// 场景卸载时调用 fleet.dispose()，它会移除批次并释放设备资源。
```

`position` 使用米，`rotationY` 使用弧度，默认值为 0。批次使用工厂返回的新模型的当前姿态，适合固定摆放。需要每台独立行走、升降、伸叉或改变灯态时，继续使用单台工厂和现有控制接口。接入 Vue 时，同一视图共用一个 renderer 和渲染循环，设备对象用普通变量或 `shallowRef` 持有。

在现有项目比较优化前后的 `renderer.info.render.calls`、`renderer.info.render.triangles` 和 `renderer.info.memory.geometries`。实例化减少构建、几何上传和绘制调用，同屏三角面仍随设备数量增加。全景三角面较高时，为远处设备使用低面数模型。

### 立库全景轻量档

双深横梁货架、双立柱堆垛机、链式输送线、动力辊筒输送线和钢平台默认使用轻量模型。原有尺寸参数可直接传入。需要单台近景细节时，可显式传入 `detail: 'full'`。组合场景可通过 `options.rack`、`options.crane`、`options.chain`、`options.roller` 和 `options.platform` 单独设置。

| 设备 | 优化前三角面 | 当前默认三角面 | 主要部件与功能 |
| --- | ---: | ---: | --- |
| 双深横梁货架 | 18,788 | 4,620 | 货位坐标、立柱、横梁和斜撑 |
| 双立柱堆垛机 | 9,372 | 1,456 | 立柱、载货台、三级货叉、行走和升降 |
| 双链式输送线 | 79,784 | 1,968 | 两排深色矩形链板同步移动 |
| 动力辊筒输送线 | 4,260 | 1,160 | 辊筒、机架和驱动组件 |
| 钢平台 | 3,460 | 1,788 | 保留平台、栏杆和楼梯 |

同规格货架和钢平台可在每个巷道或区域内用 `instanceEquipment` 批量摆放。根据业务状态设置输送机的 `running`，在设备运行、业务状态变化或相机交互时渲染。阴影开销较高的全景可缓存货架和平台的阴影，输送链节与辊筒可关闭实时投影。

双链式输送线的默认链面也使用矩形链板。每排链板合并为一个网格，运行时按 `speed` 移动整排链板。辊筒式顶升移载机的进料链道复用同一个模型。

双链式输送线的短款卧式减速电机通过薄安装板贴在出料端横梁底面。辊筒式顶升移载机沿用这套驱动，电机位于顶升辊床行程之外。动力辊筒输送线及链条式顶升移载机采用底置驱动。电机与轴端收进设备轮廓，方便接驳。

动力辊筒输送线及链条式顶升移载机的支腿直接落在底板上。皮带输送线的电机和减速箱贴装于出料端侧梁底部，收进皮带下方。

### 独立设备

```js
import { createDoubleDeepRack } from './equipment/DoubleDeepRack.js';
import { createDoubleMastStacker } from './equipment/DoubleMastStacker.js';
import { createChainConveyor } from './equipment/ChainConveyor.js';

const rack = createDoubleDeepRack({ height: 18, bays: 6, levels: 7 });
rack.position.set(2, 0, 0);
scene.add(rack);

const crane = createDoubleMastStacker({ initialX: 6.9, initialLift: 2.1 });
scene.add(crane);
const conveyor = createChainConveyor({ length: 4, speed: .3 });
conveyor.position.set(4, 0, -6);
scene.add(conveyor);

crane.setTarget({ x: 10, y: 5 });
// 在现有requestAnimationFrame循环中，每帧调用一次：
// crane.update(deltaSeconds);
// conveyor.update(deltaSeconds);

// 等待行走、升降结束后，伸叉到后深位：
// crane.setTarget({ fork: 3.15 });
// 再调用 crane.setTarget({ fork: 0 }) 收回；收叉后才可重新行走/升降。
```

单独使用货叉：

```js
import {createDoubleDeepFork} from './equipment/DoubleDeepFork.js';
const fork = createDoubleDeepFork({stageLength:1.2, stageStroke:1.05, pairSpacing:.5});
scene.add(fork);
fork.setExtension(3.15); // 总伸出量，三级各移动1.05m
fork.setExtension(-3.15); // 反向伸出
fork.setExtension(0); // 收回
```

直接使用组合场景：

```js
import {createWarehouseScene} from './WarehouseScene.js';
const warehouse = createWarehouseScene({pallet:{width:1.2,depth:1,height:.15}});
scene.add(warehouse);
warehouse.demo(); // 行走→升降→伸叉→回收→下降
// 每帧 warehouse.update(deltaSeconds)；不要再重复update内部子设备。
warehouse.paused = true;
warehouse.conveyorsRunning = false;
console.log(warehouse.slots); // 336个货位，位置为托盘底面中心
```

## Vue 预览组件

`src/WarehouseViewer.vue` 包含创建、灯光、相机、轨道控制、设备切换、运动滑块、暂停、复位、自适应尺寸与卸载释放。默认全屏，可按现有页面调整样式。可通过组件ref的 `getModel()` 获取当前设备/场景。

```vue
<template><WarehouseViewer ref="viewer" /></template>
<script setup>
import {ref} from 'vue';
import WarehouseViewer from './WarehouseViewer.vue';
const viewer = ref();
// viewer.value.getModel().parts.crane.setTarget({x:8,y:4});
</script>
```

项目首次运行（Node.js 22.12+）：

```sh
npm ci
npm run dev
```

打开终端显示的本机网址。不要直接双击 index.html。`npm run build` 生成可托管的 dist；`npm test` 检查工厂、几何、尺寸、运动与货位。交付压缩包不含 node_modules。

## 参数、坐标和运动

- 单位为米，Y向上；堆垛机沿X，货叉沿±Z。100×100×10mm在代码中是`.1/.1/.01`。
- 默认参数在 `src/parameters.js`，`parameters.json` 是相同默认值的参考快照。实际创建时传入参数立即改变几何，无需生成GLB。修改JSON快照本身不会自动改变JS默认值。
- 货架原点为首跨起点、地面，货架位于+Z；轨道从X=0开始。输送机与托盘原点为平面中心、地面。货叉和载货台原点为装配挂点。平台中心XZ=0，楼梯向-X展开。
- 15m货架可用 `{height:15,levels:6}`；20m场景可用 `{rack:{height:20,levels:8,levelPitch:2.4}}`。组合场景自动按货架高度协调默认天轨和堆垛机高度。更改层数/层距会检查顶层载荷是否超高。
- 更改托盘尺寸时同时协调货架跨距/深距、货叉间距、链条间距。默认三条托盘底梁之间的插孔对应叉距0.5m。更换托盘底部结构需要修改 Pallet.js 及相关插叉关系。
- `setTarget({x,y,fork})` 输入目标，`update(dt)` 按速度逐帧接近；自动等待行走/升降完成后才伸叉。伸叉状态禁止改变行走/升降目标。输入必须为有限数值，目标会限制在范围内。此联锁仅为示例，不代替PLC安全逻辑。
- 货叉含三层嵌套运动Group，`parts.stages`可访问全部段，`parts.tip`用于挂载随叉移动的托盘。总行程为3×stageStroke，各段都保留重叠。
- 堆垛机 `parts.travel/lift/carriage/fork/ropes` 可独立访问，提升绳长度随升降改变。`state` 是当前坐标；`getTarget()` 返回目标副本。载货台为一托工位，两根叉梁共同承载一托。
- 链条/滚筒/移载机的 `running=false` 停止输送；`update(dt)` 仍允许移载机接近指定顶升高度。`setLift(m)` 指定0–stroke范围内升降。
- 组合场景的输送负载往返与顶升为独立演示，不代表完整入出库业务或WCS调度；输送区与货架接驳路径没有进行工程设计。

每个设备具有 `dispose()`；也可调用 `disposeModel(root)` 统一释放几何和材质。不同设备间不共享几何与材质，卸载一台不影响其他设备。静态货架和托盘按材质合并，运动节点保持独立。

## 工程范围与参考

原创建模代码和几何可按 LICENSE 复用。尺寸以已知需求和暂定参数为依据，结构类型参考公开工业设备资料；没有打包厂商CAD、照片或第三方网格。

- [THRAIL 中国30KG轨道截面](https://www.th-rail.com/uploads/soft/CHINA/30KG%20-%20China.pdf)：参考主尺寸107.95/107.95/60.33/12.3mm。轧制圆角简化，标称kg/m为规格标记，不保证网格体积换算质量。
- [Inform双立柱堆垛机](https://en.informrack.com/ProductsStd_289.html)：用于设备类型与结构关系参考，不表示复刻或认证该品牌。
- [Mecalux托盘堆垛机资料](https://www.eastlog.cz/wp-content/uploads/2025/05/Mecalux_Stacker-Cranes-for-Pallets-EN.pdf)：双立柱和双深伸缩取货结构参考。

省略或简化：冲孔、螺纹、轴承内部、链轮齿、隐藏传动链、张紧与卷绕、型材圆角、基础埋件、真实控制柜与安全设备。载荷箱体用于表示货物。若后续拿到厂家三视图、尺寸图和设备照片，可逐个JS替换局部结构，工厂与控制接口可继续沿用。
