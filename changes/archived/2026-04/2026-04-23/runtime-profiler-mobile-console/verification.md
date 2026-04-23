---
feature: runtime-profiler-mobile-console
created: 2026-04-21
status: verified
optional_steps:
  - adr
  - api_change_doc
  - code_review
  - design_doc
  - plan_doc
passed_optional_steps:
  - adr
  - api_change_doc
  - code_review
  - design_doc
  - plan_doc
---

## 自动验证

- [x] `npm run test:regression` 通过。
- [x] `npm run check:cocos-template` 通过。
- [x] `npm run build-script:cocos` 通过。
- [x] `ospec index build .` 通过，`SKILL.index.json` 已重新生成。
- [x] `npm run build-script:cocos` 内置 `checkInterfaceJsDoc`、`checkAdapterExports`、`checkMojibake`、`buildJs`、`regressionTest`、`rollup`、`uglify`、`buildDts`、`docsApi` 全部通过。

## 项目联动检查

- [x] API 总览已补充 Runtime Profiler 文档入口与公开能力。
- [x] `docs/runtime-diagnostics-debug-module.zh-CN.md` 已说明 Diagnostics 与 Profiler 的边界。
- [x] `docs/runtime-diagnostics-playbook.zh-CN.md` 已补充 profiler 快照排障入口。
- [x] `docs/runtime-profiler-mobile-console.zh-CN.md` 已新增。
- [x] `src/modules/base/SKILL.md` 已补充 `FLLogger` sink 能力。
- [x] `src/modules/diagnostics/SKILL.md` 已补充 `RuntimeProfilerModule`。
- [x] `examples/SKILL.md` 已补充 Cocos Profiler HUD 与移动日志页说明。

## 需求验收

- [x] 框架公开入口可导入 `RuntimeProfilerModule` 与 diagnostics 下的 profiler 类型。
- [x] `RuntimeProfilerModule.update()` / `recordFrame()` 能记录帧历史，`captureSnapshot()` 返回 FPS、frame time、慢帧和内存摘要。
- [x] `RuntimeProfilerModule` 支持 `setRenderSampler()`，快照包含 `render` 区块；Cocos adapter 默认注册 `CocosRuntimeProfilerRenderSampler`，优先读取 Cocos 内置 `profiler.stats` 的 DC、Instances、Triangles、GPU Texture/Buffer 内存，stats 不存在时回退到 `director.root.device`，Vertices 以 Cocos 三角面估算并写入 notes。
- [x] `FLLogger` 支持注册/注销 sink，Profiler 可捕获 `debug/info/warn/error/group/groupEnd` 日志且不影响原 logger。
- [x] Cocos bootstrap 默认创建 Profiler 模块，Profiler HUD 数据来自框架模块。
- [x] Cocos Profiler HUD 展示 FPS、Frame、DC、Tri、Vtx、Memory、GPU Memory 和日志摘要。
- [x] Cocos Profiler HUD 增加右上角轻量趋势图，使用最近帧样本显示 FPS/慢帧状态，绿色正常、黄色低帧、红色慢帧。
- [x] Cocos Debug Overlay 有“渲染”和“日志”页签，移动端可查看渲染指标、最近日志和错误摘要。
- [x] Cocos Debug Overlay 增加“曲线”页签，展示最近帧 FPS/Frame sparkline、慢帧比例、渲染摘要和日志摘要；详情正文支持滚轮/触摸翻行。
- [x] RuntimeDiagnostics 默认提供 Procedure 区块；`ProcedureModule.dumpDiagnosticsSnapshot()` 可展示初始化状态、运行状态、当前流程、停留时长和已注册流程列表。
- [x] Cocos Debug Overlay 增加“流程”页签，并为 UI、实体、资源、网络、对象池等框架区块提供结构化详情，而不是只显示原始 JSON。
- [x] Debug Overlay 左侧导航已适配新增页签数量，避免按钮和底部提示在示例分辨率下堆叠。
- [x] Debug Overlay 曲线页已拆分文字和图表区域，详情框整体下移避开标题/副标题；详情打开时临时隐藏右上角 Profiler HUD，避免 HUD 覆盖诊断内容。
- [x] Debug Overlay 曲线页增加 FPS / Frame ms 图表标题；Debug Overlay 遮罩改为完全不透明，避免下层说明页文字透出造成误判遮挡。
- [x] Debug Overlay 根节点强制同步可视区域尺寸，确保遮罩按全屏尺寸绘制；曲线页摘要改为单行，曲线说明区缩短为两行，避免摘要、说明和图表互相覆盖。
- [x] Debug Overlay 打开时强制置顶，并临时隐藏 Guide 说明页节点，关闭后恢复，避免说明页文字绘制在诊断面板之上。
- [x] `template-debug.prefab` 里的旧版 `BodyLabel` / `HintLabel` 已停用并清空文本；运行时控制器也会兜底隐藏这两个 legacy 节点。
- [x] 回归测试与 Cocos template 集成检查通过。
- [x] 文档、`SKILL.md`、`SKILL.index.json` 与实际实现一致。

## 未覆盖项

- [x] 未在本轮启动 Cocos 编辑器做真机/视觉手动复核；该项属于运行验收，不阻塞框架 API 与构建验证。

## 结果

- [x] 可以归档。

- [x] Profiler HUD 已补充 JS used/total、GPU total、Texture、Buffer 与日志摘要；Debug Overlay 内存页已展示 JS Heap、RSS、External、ArrayBuffers、Cocos Texture/Buffer/GPU 合计及采样来源。

- [x] Debug Overlay 详情正文改为手动折行并按折行后的可视行计算滚动范围，避免 Renderer/Notes 等长行自动换行后底部内容滑不上去。

- [x] Debug Overlay 曲线页新增 Memory MB 趋势图，按 snapshot 频率缓存 JS used + GPU(Texture+Buffer) 轻量样本，避免每帧采样增加移动端压力。

- [x] Profiler HUD 与 Debug Overlay 问题页新增 RuntimeHealth 告警：低 FPS、慢帧比例、DrawCall/Tri 偏高、GPU 内存阈值、内存上涨趋势、Warn/Error 日志会显示 WARN/ERR 状态。

- [x] RuntimeProfilerSnapshot 已新增框架通用 health/trends：核心模块统一生成健康告警和趋势采样，Cocos HUD/Debug Overlay 改为消费核心快照而不是在 UI 层维护阈值逻辑。

- [x] 已重新执行 build-script:cocos，同步 dist 与 Cocos 示例 libs/fl-framework 产物；runtime profiler 回归断言覆盖 health/trends。

- [x] RuntimeProfilerSnapshot 公共协议新增 health/trends；健康阈值移入 RuntimeProfilerModule，Cocos HUD/Debug Overlay 改为消费核心快照而非本地写死阈值。

- [x] CocosRuntimeProfilerRenderSampler 导出 cc.profiler.stats counters；Debug Overlay 渲染页展示 Profiler Counters；已通过 build-script:cocos、runtime profiler 回归、Cocos 示例 TS 过滤检查和 check:cocos-template。
- [x] RuntimeProfilerRenderStats 新增 counterMap；RuntimeProfilerModule.findRenderCounter() 支持按稳定名称读取 frame/game/logic/render/physics 等引擎计数器；Debug Overlay 渲染页优先展示 Profiler Timings；已重新通过 build-script:cocos、Cocos 示例 TS 过滤检查和 check:cocos-template。
- [x] Cocos Profiler HUD 改为优先展示 Game/Render/Physics timing 行；Debug Overlay 日志页增加 Latest / Warn+Error / Error 过滤模式，重复点击“日志”页签即可切换；已通过 Cocos 示例 TS 过滤检查、check:cocos-template 和 build-script:cocos。
- [x] RuntimeDiagnostics 默认 providers 新增运行态风险 issue：资源 retain/bundle 阻塞、UI/Entity release-on-load、实体父子引用异常、Procedure 未初始化/未运行、Network 重连/错误/断开、ObjectPool 超容量；Debug Overlay 问题页展示 issue details 摘要；已通过 TypeScript、runtime diagnostics 回归和 check:cocos-template。

- [x] 2026-04-22 21:28 重新执行 `npm run build-script:cocos` 通过；随后同步 `dist/fl-framework.mjs`、`dist/fl-framework.min.mjs`、`dist/fl-framework.d.ts` 到 Cocos 示例 `libs/fl-framework`，并复查 Cocos 示例 TypeScript 过滤检查与 `npm run check:cocos-template` 均通过。

- [x] 2026-04-22T21:35:43.257+08:00 重新执行 `ospec index build .`，`SKILL.index.json` 已刷新。
