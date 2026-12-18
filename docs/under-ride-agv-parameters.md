# 潜伏式 AGV：Blender 外观与代码装配

本版按用户提供的潜伏式 AGV 照片重建可见外观：主体为大圆角方形车体，四边有明确的直线段，顶部承载盘为圆形。尺寸均为暂定米制值；原图未显示底面，封闭底盘、检修盖、前后支撑轮及背面为推定结构，不能作为制造图纸。

## 文件与分工

| 文件 | 用途 |
|---|---|
| models/under-ride-agv.blend | 实际由 Blender 生成的可编辑源文件，包含分件、开孔和倒角修改器、打包参考图 |
| models/under-ride-agv.parameters.json | 后续填写真实尺寸的完整参数文件 |
| scripts/blender/under_ride_agv.py | 按参数在 Blender 内重新生成曲面、轮拱、设备舱及分块顶盖 |
| scripts/blender/export_under_ride_agv.py | 导出当前源场景，保留后续手动精修 |
| src/assets/under-ride-agv.glb | 标准模型资源，可导入其他三维软件 |
| src/assets/underRideAgvBlenderAsset.js | 与 GLB 对应的烘焙网格数据，供同步工厂与离线页面使用 |
| src/equipment/UnderRideAgv.js | 装配、摆放、材质、预览尺寸覆盖和资源释放 |

Blender 负责曲面、轮拱开口、沉孔、台阶、接缝与装配零件的真实几何；代码负责将命名零件组成设备，并供现有场景复用。源文件保留修改器，不要求用户先学 Blender 才能改参数。

## 当前参数

坐标：代码 X 向车前、Y 向上、Z 为车宽方向；Blender 源文件 Z 向上，导出自动转换。

| 参数 | 默认值 | 含义 |
|---|---:|---|
| length / width | 0.99 / 0.99 | 大圆角方形车壳的设计长、宽 |
| cornerRadius | 0.225 | 方形车壳四角的水平圆角半径 |
| height | 0.27 | 地面到顶盖最高面的设计高度 |
| groundClearance | 0.018 | 下裙边离地高度；轮胎接地 |
| wheelDiameter / wheelWidth | 0.225 / 0.055 | 两侧驱动轮直径、厚度 |
| wheelTrack | 0.921 | 两侧驱动轮中心距 |
| wheelBase | 0.62 | 前后暂定支撑轮中心距，不是四驱车轴距 |
| loadPlateDiameter | 0.88 | 顶部承载盘外径 |
| centerHoleDiameter | 0.198 | 中央凹孔直径 |
| recessDepth | 0.045 | 中央凹孔深度 |

cornerRadius 控制方形车壳的四角半径，默认 0.225；修改此值需要在参数文件中设置并重新生成 Blender 资源，不能仅通过运行时网格变形改变圆角。轮拱会减小局部可见包围盒，不能将包围盒量测结果直接视为设计长宽。

## 先试做另一套尺寸

在项目根目录创建 my-agv.json，只写需要覆盖的尺寸。以下示例将长宽改成 1150 和 1100 毫米，车高改为 340 毫米。

```json
{"length": 1.15, "width": 1.10, "height": 0.34, "wheelDiameter": 0.26, "wheelTrack": 0.98, "wheelBase": 0.80, "loadPlateDiameter": 0.90, "centerHoleDiameter": 0.17}
```

```powershell
npm run build:agv -- --params my-agv.json --output-dir variants/agv-1150
```

新模型在 variants/agv-1150/models 下，GLB 在 variants/agv-1150/src/assets 下。项目主模型保持原样。省略的参数沿用主配置，单独改长宽时默认按车长比例计算支撑轮间距，并保留驱动轮到车侧的距离。轮径须比车高至少小 36 毫米，给轮舱留出空间。

[模型仰视预览](under-ride-agv-hybrid-bottom.png) · [俯视预览](under-ride-agv-hybrid-top.png)

## 拿到实际规格后

1. 修改参数 JSON 中的完整尺寸。
2. 执行下面的重建命令，Blender 会重新计算开孔、轮径及各装配件位置，并更新源文件和资源。
3. 更新离线页面；查看模型，必要时继续修正曲面和局部结构。

```powershell
npm run build:agv -- --params models/under-ride-agv.parameters.json
npm run build:offline
```

项目已保留免安装版 Blender 在 .tools 下，不改变系统安装或文件关联。其他机器可以设置 BLENDER_PATH 为 Blender 可执行文件路径，或将 blender 加入 PATH。重建命令会重建并覆盖源文件；若已经手工精修，请先另存文件，避免覆盖手工作业。

试做其他尺寸且希望保留当前成果时，可追加 `--output-dir .tools/agv-preview`，将新的源文件和资源输出到独立目录；确认后再更新正式模型。

若后续有人直接修改 .blend 中的曲面或装配件，保持命名组及 mode 自定义属性，再使用导出已有源文件的方式，不要运行重新建模命令：

```powershell
npm run build:agv -- --from-blend models/under-ride-agv.blend
npm run build:offline
```

该命令只导出，不重建或保存覆盖 .blend。若手工改过实际尺寸，也应同步更新场景的 parameters_json 属性；当前导出支持纯色 PBR 材质，新的图像纹理需要另行接入。

## 在代码中复用

```js
import {createUnderRideAgv} from './src/index.js';
const agv = createUnderRideAgv();
scene.add(agv);
agv.position.set(2, 0, 3);
agv.rotation.y = Math.PI / 2;
```

仅复制这台设备时，需要 UnderRideAgv.js、assets/underRideAgvBlenderAsset.js、core.js、parameters.js 和 Three.js，保持相对路径。运行时不必安装 Blender、请求 GLB 或读取参考图。

代码仍可覆盖尺寸进行布局预览，按钮与传感器保持自身大小，车轮、承载盘等按其专用参数调整。方形车壳使用受控网格变形，轮拱等细节在这种模式下不保证保持真实加工尺寸。userData.precision 为 authored 表示与导出配置一致，为 preview-deformation 表示使用了预览变形。正式规格应走上面的 Blender 重建流程，不能把预览变形当成精确几何重建。

```js
const preview = createUnderRideAgv({
  length: 1.15, width: 1.10, height: 0.34,
  wheelDiameter: 0.26, wheelTrack: 0.98,
  loadPlateDiameter: 0.90, centerHoleDiameter: 0.17,
});
```

可编辑组在 parts：body、chassis、undertray、bumper、cover、loadPlate、frontBay、statusBand、nameplate、driveWheels[2]、casters[2]、wheels[4]、controlPanels[1]、sensors[2]。控制区在照片可见前侧，后方扫描件为暂定结构。组内按材质合并，.blend 中仍保留各块盖板和紧固件。组合场景还会进一步合并静态零件，精细编辑请使用独立实例。

轻量混合版含 11870 个三角面和 32 个材质批次。车壳、承载盘和轮组降低圆周分段，顶盖用薄螺钉头简化沉孔细节，保留中央凹孔、轮舱和封闭底盘。
