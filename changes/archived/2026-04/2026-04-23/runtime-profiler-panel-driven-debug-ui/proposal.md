---
name: runtime-profiler-panel-driven-debug-ui
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - examples/cocos/cocos-start-template
  - examples
flags:
  - multi_file_change
---

## 背景

上一轮 change 已经把 runtime profiler 的 inspector panels、control plane 和 leak rules 下沉到框架核心层，但 `template-debug-ui-ctrl.ts` 仍然维护着一份本地 `DEBUG_TOPICS` 硬编码列表。当前实现有几个直接问题：

- Cocos 示例页把 panel 导航顺序、面板标签和 panel id 重复写了一遍，`controls` 之类的新 panel 需要手动补丁，容易漂移。
- 当 profiler 面板集后续继续扩展时，示例 UI 不会自动跟随，无法证明“示例工程只是协议消费者”。
- 目前详情区、搜索提示、可视化图表已经能消费 inspector panel 数据，但导航层还停留在旧的固定 topic 模式，没有闭环。

## 目标

- 让 Cocos `template-debug` 导航直接消费 `RuntimeProfilerInspectorSnapshot.panels`，不再把面板集合硬编码在示例层。
- 保留 `history` 这一类示例层合成页面，但其余导航项都来自 inspector panel 快照。
- 保证当 panel 集合、顺序或可用性变化时，选中态、详情区、搜索提示和图表仍能稳定工作。
- 继续把 Cocos 示例定位为跨引擎 profiler 协议的 UI 消费端，而不是协议定义端。

## 范围

**涉及：**
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `examples/SKILL.md`
- `SKILL.index.json`
- `changes/active/runtime-profiler-panel-driven-debug-ui/*`

**不涉及：**
- 不修改 `RuntimeProfilerModule` 的 panel 协议、panel 字段结构和 rule 采样逻辑。
- 不新增 Godot/Unity adapter；本轮只收敛 Cocos 示例页的协议消费方式。
- 不重做 `template-debug` 的视觉风格、预制体层级或交互布局；本轮重点是导航来源与状态同步。

## 验收标准

- [ ] `template-debug` 左侧导航默认基于 `RuntimeProfilerInspectorSnapshot.panels` 生成，且不再依赖固定 `DEBUG_TOPICS` 列表描述 panel 集合。
- [ ] `history` 继续作为示例层合成页存在，并稳定插入到 profiler panel 导航序列中。
- [ ] 当 inspector panel 缺失、顺序变化或切换 snapshot 后，当前选中 topic 会自动回退到有效项，不出现空白或报错。
- [ ] 详情区、搜索提示、图表可视化和日志切换仍能覆盖动态 panel 导航。
- [ ] `npm run check:cocos-template`、`ospec index build .`、`ospec verify changes/active/runtime-profiler-panel-driven-debug-ui` 通过。
