---
name: runtime-profiler-product-controls-panel
status: archived
created: 2026-04-24T00:00:00.000Z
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

上一轮已经让 Cocos `template-debug` 的 `controls` 面板可以编辑 profiler 控制项，但交互仍然偏工程验证：

- 控制项只能靠 Prev / Next 顺序切换，数量增长后定位效率低。
- 没有按 `category` 分组，也没有 writable / readonly 视图，接入者无法快速判断哪些项可以改。
- 数值控制只有固定步进，缺少粗调 / 细调两档。
- 面板上没有稳定呈现控制项总数、可写数量、分组分布和当前过滤条件。

这些问题不影响协议正确性，但会影响它作为商业项目运行时 profiler control plane 范例的质量。

## 目标

- 继续复用 `RuntimeProfilerControlSnapshot` 和 `RuntimeProfilerModule.updateControlValue()`，不新增公共 API。
- 把 `template-debug` 的 controls 面板提升为分组、搜索、过滤、可写态明确的产品化示例。
- 支持 category 切换、search hint 搜索、writable/all 切换、粗调/细调数值编辑、readonly 明确标记。
- 同步 diagnostics / examples 技能文档，说明推荐的 controls 面板消费方式。

## 范围

**涉及：**
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `src/modules/diagnostics/SKILL.md`
- `examples/SKILL.md`
- `SKILL.index.json`
- `changes/active/runtime-profiler-product-controls-panel/*`

**不涉及：**
- 不扩展 `RuntimeProfilerControlItem` 公共类型。
- 不新增 prefab 节点或 MCP prefab 编辑。
- 不实现 Godot 示例；本轮只把 Cocos 示例面板打磨成后续 Godot 可复刻的参考。

## 验收标准

- [ ] controls 面板可以按 category 切换当前控制项范围。
- [ ] controls 面板可以通过 toolbar `Find` 搜索控制项 label/key/category。
- [ ] controls 面板可以切换 `all` / `writable` 过滤，并在选中项失效时自动落到有效项。
- [ ] 数值项支持 fine / coarse 两档步进，布尔项继续支持 Off / On，readonly 项明确不可编辑。
- [ ] 面板详情和可视化卡片展示总数、可写数、当前 category、过滤模式和当前 step。
- [ ] TypeScript、regression、Cocos build/template check、OSpec verify/archive check 全部通过。
