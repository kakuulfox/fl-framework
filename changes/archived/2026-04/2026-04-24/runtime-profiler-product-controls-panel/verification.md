---
feature: runtime-profiler-product-controls-panel
created: 2026-04-24
status: passed
optional_steps:
  - code_review
passed_optional_steps:
  - code_review
---

## 自动验证

- [x] `npx tsc --noEmit --pretty false`
- [x] `npm run test:regression -- --grep "runtime profiler"`
- [x] `npm run build-script:cocos`
- [x] `Copy-Item -Force dist\* examples\cocos\cocos-start-template\libs\fl-framework\`
- [x] `npm run check:cocos-template`
- [x] `ospec index build .`
- [x] `git diff --check`

## 验收结果

- [x] `template-debug` controls panel 直接消费 `RuntimeProfilerModule.captureControlSnapshot()`。
- [x] 控制项支持按 category 浏览，并可在当前 category 内选择上一项/下一项。
- [x] toolbar `Find` 的搜索上下文可影响 controls 可见项，搜索提示来自控制项 category、label 和 key。
- [x] controls panel 支持 All/Writable 过滤，只看可编辑项时不会选中只读指标。
- [x] 数值控制项支持 Fine/Coarse 两档步进，布尔项仍支持 Off/On，所有可编辑项支持 Reset。
- [x] 文档记录 Cocos 示例作为跨引擎 profiler control plane 的消费范例。

## 备注

- 本轮未扩展核心 profiler API，也未修改 prefab；只增强 Cocos 示例层对既有 inspector/control protocol 的产品化消费。
- `build-script:cocos` 输出中的异常栈来自回归测试故意覆盖失败路径，最终命令结果为通过。