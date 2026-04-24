---
name: runtime-profiler-action-execution-and-host-contract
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
  - cross_module
  - architecture_change
  - multi_file_change
optional_steps:
  - api_change_doc
  - code_review
---

## 背景

上一轮已经把 runtime profiler 做成统一 snapshot、HUD、Inspector panel 和规则诊断源，但动作仍停留在“声明可显示”，没有真正的执行链路：

- `RuntimeProfilerControlSnapshot.actions` 和 panel `actions` 只是元数据，运行时 UI 无法直接调用核心模块执行动作。
- Cocos 示例层仍要自己理解哪些按钮是 toggle、哪些是 clear logs、哪些是 copy report，跨引擎无法复用。
- 当前采样协议拆成 render sampler 和 memory sampler 两套接口，后续接 Godot 时还缺一个统一 host adapter 合约去承接采样、动作执行和宿主扩展。
- `template-debug` 已经切到 panel-driven 导航，但工具栏还没消费核心 action 协议，示例仍不是真正的“框架能力落地”。

## 目标

- 为 runtime profiler 增加统一的 action execution 协议，让 UI、远程控制面板和自动化工具都通过核心模块执行动作。
- 增加跨引擎 host adapter contract，把 render sampling、memory sampling 和宿主动作扩展收敛到同一套接口。
- 让 Cocos bootstrap 直接注册 unified host adapter，作为后续 Godot adapter 的标准入口。
- 让 Cocos `template-debug` 至少能真实执行核心动作，例如 toggle monitor、切换 remote upload、clear logs、copy report。
- 保持现有 `setRenderSampler` / `setMemorySampler` 兼容，避免旧接入一轮全部断掉。

## 范围

**涉及：**
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
- `adapter/cocos/diagnostics/cocos-runtime-profiler-sampler.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `tests/regression/index.ts`
- `src/modules/diagnostics/SKILL.md`
- `docs/runtime-profiler-mobile-console.zh-CN.md`
- `docs/api/*`
- `dist/*`
- `examples/cocos/cocos-start-template/libs/fl-framework/*`

**不涉及：**
- 不在本轮实现真实远程上传服务，只暴露动作执行协议和开关。
- 不在本轮落 Godot 示例工程，只把 host adapter contract 抽到可复用状态。
- 不重做 Cocos 调试页 prefab；继续沿用当前框架 UI 和脚本驱动方式。
- 不扩展额外引擎私有指标面板；本轮重点是动作执行链路和宿主协议统一。

## 验收标准

- [ ] `RuntimeProfilerModule` 提供公开 action execution API，能执行 controls/logs/panel actions 的核心子集。
- [ ] 新增 unified host adapter contract，并保留 render/memory sampler 旧接口兼容。
- [ ] Cocos bootstrap 改为注册 unified host adapter，采样结果与现有行为保持一致。
- [ ] `template-debug` 能通过 profiler action execution 真实执行至少 `toggle`、`clearLogs`、`copyReport` 或等价动作。
- [ ] 回归测试覆盖 action execution、host adapter 接线和兼容行为。
- [ ] TypeScript、regression、docs/api、Cocos template check、OSpec verify/archive check 全部通过。
