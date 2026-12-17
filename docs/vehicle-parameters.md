# AGV / AMR 参数与复用

各车型由尺寸参数重建零件、按装配位置组合。当前全部为暂定工业比例，不代表厂商或制造规格。单位为米，X 车长，Y 向上，Z 车宽。调整参数应重新调用对应工厂并替换旧实例，保留 position/quaternion，最后 dispose 旧实例；直接更改 userData.parameters 不会更新几何。

## 共用底盘

重载、背负、顶升、牵引式 AGV 和潜伏式 AMR 共用 `vehicleParts.js`，各自上装保留。潜伏式 AGV 的参数说明仍见 [原文档](under-ride-agv-parameters.md)。叉车式采用独立动力单元、门架和货叉结构。

| 参数 | 含义与默认规则 |
|---|---|
| length / width | 外壳长、宽；不含按钮、防撞条、牵引钩等外伸 |
| height | 原车型标称高度输入；除牵引式外，默认 bodyHeight = height × 0.9。上装与传感器可能超出该高度，不能当整机包围盒尺寸使用 |
| bodyHeight | 外壳顶面距地高度；可直接指定实际值，牵引式默认 0.32 |
| wheelDiameter / wheelWidth | 固定轮径与轮宽；不会随车身改变 |
| wheelBase | 前后轴距，默认 length × 0.54，可单独指定 |
| wheelTrack | 左右轮中心距，默认 width − wheelWidth − 0.012，可单独指定 |
| groundClearance | 底盘底面距地高度，默认 0.025，轮胎接地 |
| cornerRadius | 外壳水平圆角；一般默认 0.13，重载 0.22、潜伏式 AMR 0.16 |

按钮、屏幕和传感器保持实际几何尺寸。面板和轮子随车长、宽重新定位。取得厂家资料后，应显式填写 bodyHeight、轮径和轮距等真实尺寸，而不是用整车 scale 校准。参数有安装间隙检查，过小车体或冲突尺寸会抛出错误。

## 各车型独立参数

| 工厂 | 专用参数（默认值） |
|---|---|
| createHeavyDutyAgv | deckThickness 0.045；wheelDiameter 0.298、wheelWidth 0.12 |
| createCarrierAgv | rollerDiameter 0.08、rollerPitch 0.13、rollerHeight 默认 bodyHeight + 0.106；wheelDiameter 0.212 |
| createLiftAgv | stroke 0.48、deckLength 0.88、deckWidth 0.73、deckThickness 0.065、actuatorDiameter 0.246；wheelDiameter 0.172 |
| createTuggerAgv | towBarLength 0.36、towPinDiameter 0.088、towHeight 0.24、handleWidth 0.30；wheelDiameter 0.26；height 控制塔身和把手位置 |
| createUnderRideAmr | loadPlateDiameter 0.406、deckThickness 0.035；wheelDiameter 0.187 |
| createForkliftAgv | powerUnitLength 默认 length × 0.4、bodyHeight 1.27、mastHeight 默认 height（2.42）、mastWidth 0.506、forkLength 默认 length − powerUnitLength、forkWidth 0.107、forkThickness 0.065、forkSpacing 0.412、forkHeight 1.10、wheelDiameter 0.198、wheelWidth 0.16、loadRollerDiameter 0.12 |

rollerHeight 为辊筒最高面距地高度；forkSpacing 为两叉中心距；forkHeight 为水平货叉顶面距地高度；towHeight 为牵引杆中心高度。叉车式的 length 是动力单元与默认货叉长度的布局基准，门架、后壳圆角及货叉倒角会略微外伸。若另设 forkLength，整机长度会相应变化。

顶升式延续 `setLift(height)`、`update(dt)`、`reset()`；stroke 控制最大行程。执行器伸长是运动所需变形，车身和附件不参与整体缩放。其他车型本次没有新增动画。

```js
import {createLiftAgv, createForkliftAgv} from './src/index.js';

const lift = createLiftAgv({
  length: 1.3, width: 1.0, height: 0.30,
  bodyHeight: 0.27, wheelDiameter: 0.18,
  wheelBase: 0.72, wheelTrack: 0.90,
  deckLength: 1.0, deckWidth: 0.85, stroke: 0.60,
});
scene.add(lift);
lift.setLift(0.4);
// 在渲染循环中调用 lift.update(dt)。

const forklift = createForkliftAgv({
  length: 2.2, width: 1.0, height: 2.8,
  mastHeight: 2.8, forkLength: 1.3,
  forkSpacing: 0.46, forkHeight: 1.2,
});
scene.add(forklift);
```

可编辑装配组保留在 `model.parts`：共用底盘有 body/chassis/bumper/wheels/controlPanels/sensors；各上装分别有 deck、rollerBed、lift/actuator、tower/handle/hitch、cover/loadPlate。叉车式有 body/mast/carriage/forks/legs/wheels/console/scanner。独立零件组内按材质合并细节。组合陈列场景会进一步批量合并静态零件，精细编辑请使用独立工厂实例。

复用完整 `src` 最方便；如只复制单车型，除对应文件外，还需要 `vehicleParts.js`、`underRideAgvDesign.js`、`referenceParts.js`、`detailParts.js`、`core.js`、`roundedShell.js`、`parameters.js` 和 Three.js 依赖，保持相对目录。叉车式也使用上述共享模块。本次均为代码参数化建模，没有 Blender 手工处理。

保留独立装配组后，这些车型采用每台 32 个网格/绘制调用预算，其余车型不变；新增 6 台保持原有 3600 三角面预算。`npm test` 检查附件尺寸固定、专用尺寸、无效参数、顶升运动及共面重叠。
