---
name: runtime-profiler-professional-ui-phase2
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - src/diagnostics
  - adapter/cocos
  - examples/cocos/cocos-start-template
  - tests/regression
  - src/modules/diagnostics
flags:
  - public_api_change
  - ui_change
  - cross_module
  - architecture_change
  - multi_file_change
optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
---

## 背景

前序 change 已将 `RuntimeProfilerModule` 提升为框架级 Inspector 数据源，并补齐 HUD、详情页、规则检测、Cocos render/memory sampler 和移动端日志缓冲。但当前距离“可给商业项目直接使用的专业 profiler”仍有明显差距：

- Cocos 示例详情页仍主要把 panel 文本铺到一个 label，分页、过滤、搜索、导出等交互不够产品化。
- 性能曲线和资源依赖关系主要由 Cocos UI 脚本本地拼装，未来 Godot 示例无法复用同一协议。
- 资源泄漏、对象池异常增长、内存趋势等虽然已有基础规则，但缺少统一的图形化数据和稳定的 Inspector 视图模型。
- Cocos adapter 已能读取 Cocos Profiler/DC/Tri/Texture/Buffer，但核心协议没有给 UI 标记“这是曲线、资源图、日志面板还是普通文本面板”的展示意图。

## 目标

- 在核心 `RuntimeProfilerInspectorPanel` 中增加跨引擎 UI 可直接消费的可视化数据：曲线、资源依赖图、日志、表格/指标等展示提示。
- 提供 panel 本地过滤、搜索、分页和导出所需的数据结构，Cocos 示例不再靠固定字符串猜测面板内容。
- Cocos `template-debug` 做成更接近 EasyPerformanceMonitor 的标准范例：左侧模块导航、右侧指标摘要、图表区、日志/资源可检索可翻页、导出报告入口。
- 继续保留核心无引擎依赖；Cocos/Godot/Unity 后续只需要适配 sampler 和 UI 渲染层。
- 更新 diagnostics 模块说明、移动端 profiler 文档、API 变更说明、回归测试与 Cocos 模板 dist。

## 范围

**涉及：**
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `adapter/cocos/diagnostics/cocos-runtime-profiler-sampler.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-profiler-ui-ctrl.ts`
- `tests/regression/index.ts`
- `src/modules/diagnostics/SKILL.md`
- `docs/runtime-profiler-mobile-console.zh-CN.md`
- `examples/cocos/cocos-start-template/libs/fl-framework/*`

**不涉及：**
- 不在本轮接入 Godot 示例工程；本轮只保证协议为 Godot adapter 预留空间。
- 不伪造宿主没有公开的 CPU/GPU frame breakdown；无法读取时必须返回 unsupported/notes。
- 不重做 Cocos 预制体资源文件；本轮继续通过已挂载框架 UI 控制器动态生成内部节点，避免破坏当前可运行的 prefab。
- 不实现远程服务器上报；只提供本地开关、导出文本和协议字段。

## 验收标准

- [ ] Inspector panel 能输出可视化展示元数据，至少覆盖性能曲线、资源依赖图和日志面板。
- [ ] Runtime profiler 规则和 panel 能同时表达资源增长、对象池增长、UI/Entity 增长、内存趋势与日志异常。
- [ ] Cocos profiler 详情页支持模块导航、搜索/过滤、分页、日志导出/复制数据源，并避免内容遮挡。
- [ ] Cocos 资源页能以图形化/结构化方式展示 owner、资源、依赖关系，而不是纯文本长段落。
- [ ] Cocos adapter 的采样结果继续明确来源：Cocos Profiler、GFX device 或 unsupported notes。
- [ ] 回归测试覆盖新增 Inspector 可视化协议、资源依赖图与日志搜索/分页数据。
- [ ] TypeScript、回归测试、Cocos 模板检查、OSpec verify 和 archive check 通过。
