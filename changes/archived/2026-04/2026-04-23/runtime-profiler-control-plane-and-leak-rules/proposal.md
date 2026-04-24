---
name: runtime-profiler-control-plane-and-leak-rules
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - src/diagnostics
  - examples/cocos/cocos-start-template
  - tests/regression
  - src/modules/diagnostics
flags:
  - public_api_change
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

前序 change 已把 profiler 做成框架级 Inspector 数据源，并让 Cocos 示例拥有 HUD、详情页、曲线、资源图、日志与导出入口。但它仍偏“展示能力”，距离用户要求的专业级、跨引擎可复用 profiler 还缺两类核心能力：

- 缺少统一控制面板协议：采样频率、刷新频率、release 开关、日志采集/脱敏、远程上报开关和规则阈值只能通过代码配置，运行时 UI 无法读取为稳定面板。
- 泄漏/异常增长规则仍以单次增长或短趋势为主，不能稳定表达“持续增长”：内存、资源、UI、实体、对象池等需要跨多次采样形成趋势证据。
- `RuntimeProfilerTrendSample` 只覆盖内存趋势，未把资源数量、资源内存、UI/Entity/ObjectPool 活跃数量、网络/诊断 issue 和日志计数纳入统一趋势。
- 后续 Godot 接入需要同一套核心协议，不能让 Cocos 示例 UI 自己推导 profiler 控制项和规则解释。

## 目标

- 新增框架级 profiler control snapshot，让 Cocos/Godot/Unity UI 都能读取同一份配置、开关、采样策略和阈值说明。
- 扩展 trend sample，把资源、UI、实体、对象池、日志、网络 issue、诊断 issue 等运行状态纳入跨引擎趋势。
- 增加持续增长/泄漏规则，输出可解释的 baseline/current/delta/sampleCount/windowMs，不只给一个布尔告警。
- 在 Inspector 中新增 `controls` panel，并增强 `rules` panel 的 detail/trend 展示，Cocos 示例只消费核心 panel 数据。
- 更新 diagnostics 文档、API 变更说明、回归测试和 Cocos 模板 dist。

## 范围

**涉及：**
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `tests/regression/index.ts`
- `src/modules/diagnostics/SKILL.md`
- `docs/runtime-profiler-mobile-console.zh-CN.md`
- `docs/api/*`
- `dist/*`
- `examples/cocos/cocos-start-template/libs/fl-framework/*`

**不涉及：**
- 不接入 Godot 示例工程；本轮只为 Godot adapter 预留跨引擎协议。
- 不实现真实远程服务器上报；只暴露 `remoteUploadEnabled` 与 action 协议。
- 不伪造宿主没有公开的数据；CPU/GPU frame、纹理池、buffer 池等仍由 adapter 如实采样。
- 不重做 Cocos 预制体；示例继续通过框架 UI 控制器动态生成 profiler 面板节点。

## 验收标准

- [ ] `RuntimeProfilerModule` 能输出 `controls` inspector panel，包含采样、刷新、release、日志、脱敏、远程上报、面板行数和规则阈值摘要。
- [ ] `RuntimeProfilerTrendSample` 覆盖内存、资源、UI、实体、对象池、网络/诊断 issue 和日志计数。
- [ ] 规则结果能输出趋势证据，至少覆盖内存持续增长、资源持续增长、UI/Entity/ObjectPool 持续增长。
- [ ] Inspector rules panel 能显示 trend/detail，Cocos 示例无需自行解析内部规则即可展示。
- [ ] 回归测试覆盖 control panel、trend sample 扩展、持续增长规则和 monitor disabled 兼容行为。
- [ ] TypeScript、回归测试、Cocos 模板检查、OSpec verify 和 archive check 通过。
