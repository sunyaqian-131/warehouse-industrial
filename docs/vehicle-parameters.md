# 25 吨重载 AGV

在设备列表选择「25 吨重载 AGV」。正面沿 +X，车宽沿 Z，Y 向上。主视面保留矩形传感器开口，另一端采用简化面板。当前版本保留承载板、车壳、防撞边、检修盖、显示屏、急停按钮、扫描器和角灯，省略文字、警示贴、紧固件及小接口。未拍到的长侧面按可见侧面镜像布置。底部轮组为示意，尺寸单位为米。25 吨来自图片名称，不表示已校核承载能力。

## 建模与复用

- src/equipment/HeavyDutyAgv.js 装配完整车体。使用 createHeavyDutyAgv(options) 创建新实例，替换后调用旧实例的 dispose()。
- models/heavy-agv.parameters.json 保存默认尺寸。length、width、height 默认 3.8、1.8、0.69，bodyHeight 默认取 height 减去 deckThickness。保险杠、开关等突出件不计入标称外形尺寸。
- 可调参数包括 cornerRadius、deckThickness、groundClearance、wheelDiameter、wheelWidth、wheelBase、wheelTrack。车身变化时默认轴距为车长的 54%，轮距为车宽减去轮宽及 0.23 米内缩量。屏幕、按钮和角灯使用固定尺寸。
- model.parts 包含 body、chassis、bumper、deck、wheels、controlPanels、sensors 和 lights。controlPanels 依次为主视面和另一端。
- models/heavy-agv.blend 与 src/assets/heavy-agv.glb 是两端面板和角灯的组件库。npm run build:heavy 按脚本重新生成并覆盖 Blender 源文件。精修后用 npm run build:heavy -- --from-blend models/heavy-agv.blend 导出已有组件。运行 npm run build:offline 更新完整离线预览。

[潜伏式 AGV 参数说明](under-ride-agv-parameters.md)
