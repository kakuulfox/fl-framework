---
name: runtime-profiler-editable-controls-panel
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - examples/cocos/cocos-start-template
  - src/modules/diagnostics
  - examples
flags:
  - multi_file_change
optional_steps:
  - code_review
---

## 背景

上一轮已经把 runtime profiler 的 control plane 协议、host adapter contract 和 panel-driven debug UI 建起来，但 Cocos 示例里的 `controls` 面板仍然只是只读摘要。项目接入者无法在运行中的示例工程里直接切换 profiler 开关、调整采样/刷新间隔或重置阈值，也无法把这套界面当成跨引擎调试面板的参考实现。

- `RuntimeProfilerModule.captureControlSnapshot()` 已经能返回统一的控制项协议，但 `template-debug` 还没有消费它。
- `RuntimeProfilerModule.updateControlValue()` 已经存在，但示例 UI 还没有把控制项编辑动作接回核心模块。
- 当前 Cocos 示例更像“只读 inspector”，还没有证明 control plane 能力可以被真正落到玩家可见的运行时工具里。

## 目标

- 把 Cocos `template-debug` 的 `controls` panel 做成真正可编辑的 control plane 示例。
- UI 只消费 `captureControlSnapshot()` / `updateControlValue()`，不在示例层重写 profiler 控制项语义。
- 让 `controls` 成为 panel-driven debug UI 的标准入口之一，并在快照刷新后保持当前选中项稳定。
- 补齐 diagnostics / examples 技能文档，说明当前推荐的 controls 面板接线方式。

## 范围

**涉及：**
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `examples/SKILL.md`
- `src/modules/diagnostics/SKILL.md`
- `SKILL.index.json`
- `changes/active/runtime-profiler-editable-controls-panel/*`

**不涉及：**
- 不新增 runtime profiler 公共 API，继续复用已有的 `captureControlSnapshot()` / `updateControlValue()`。
- 不在本轮新增输入框、滑杆或 prefab 深改；controls 面板继续使用脚本驱动的轻量编辑器。
- 不在本轮实现 Godot 示例，只把 Cocos 示例打磨成可复用的 control plane 范例。

## 验收标准

- [x] `template-debug` 的 `controls` 章节能展示当前 control item、当前值、默认值、步进值和说明。
- [x] 布尔项支持 Off/On，数值项支持步进调整与 Reset，并且全部通过 `RuntimeProfilerModule.updateControlValue()` 生效。
- [x] 控制面板支持上一项 / 下一项切换，并在 snapshot 刷新后自动修正失效选中项。
- [x] diagnostics / examples 技能文档与索引已同步到本轮 control plane 落地方式。
- [x] TypeScript、regression、Cocos build/template check、OSpec verify/archive check 全部通过。
