---
title: Runtime Profiler Professional UI Phase2 设计
status: active
created: 2026-04-23
---

## 设计原则

- 核心协议先行：Cocos 示例只渲染 `RuntimeProfilerInspectorSnapshot`，不把 Cocos UI 脚本变成第二套 profiler 数据模型。
- UI 不解析内部 diagnostics 私有结构：通用面板消费 `entries`、`lines`、`visuals` 与 `actions`。
- 宿主能力诚实表达：CPU/GPU/纹理池/buffer 池/节点数等只有 adapter 采到才显示，采不到通过 notes 暴露原因。
- 移动端优先：面板数据必须可分页、可搜索、可过滤、可复制文本报告，避免一屏 label 堆叠。

## 核心协议

新增 Inspector 可视化层：

- `RuntimeProfilerInspectorVisual`：描述 panel 应如何展示，支持 `sparkline`、`barChart`、`resourceGraph`、`logList`、`table`。
- `RuntimeProfilerInspectorGraphNode/Edge`：资源依赖图的节点与边，节点包含 id、label、kind、owner、size/gpu size、severity。
- `RuntimeProfilerInspectorAction`：声明 UI 可展示的动作，例如 `filter`、`search`、`page`、`copyReport`、`clearLogs`。
- `RuntimeProfilerInspectorPanel` 增加 `visuals`、`actions`、`filterHints`、`searchHints`。

核心模块负责把已有数据整理成这些结构：

- `performance` panel 输出 FPS 与 frame ms 的 sparkline/barChart。
- `memory` panel 输出 JS/GPU/Texture/Buffer 的趋势与指标。
- `resources` panel 输出 owner/resource/dependency graph。
- `logs` panel 输出可搜索的 logList。
- `rules` panel 输出按 scope 聚合的规则摘要，辅助 UI 高亮问题模块。

## Cocos 示例 UI

`template-debug` 保持现有 prefab 和脚本动态节点方式，重点调整：

- 左侧继续是模块导航，新增曲线/流程/日志/问题等入口。
- 右侧顶部是摘要与工具栏：过滤、搜索、上一页/下一页、导出。
- 中部展示 panel 主内容，图表由 `visuals` 驱动绘制，文本只作为补充。
- 日志页支持 latest/warn/error + 搜索 hint 轮换，导出按钮把脱敏报告打印到控制台，移动端可复制/上传。
- 资源页绘制资源依赖图，显示 owner -> resource -> dependency 的结构。

## 风险与边界

- Cocos Creator 的 TextInput/剪贴板能力在示例里不稳定，本轮采用预设搜索 hint 和控制台导出作为跨端安全实现。
- Cocos/Godot 的深层 GPU frame breakdown 依赖宿主公开 API，本轮不伪造，只把 sampler 协议和 notes 打通。
- 图形化数据要保持轻量，HUD 仍使用 `includeDiagnostics: false`，完整图表只在详情页打开时采集。
