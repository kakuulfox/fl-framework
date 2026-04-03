# Framework Runtime Review

> 审查日期：2026-04-01
> 审查范围：
> - `src/base/fl-logger.ts`
> - `scripts/check-mojibake.js`
> - `scripts/check-interface-jsdoc.js`
> - `adapter/common/**`
> - `adapter/cocos/**`
> - `adapter/unity/**`
> - `adapter/godot/**`
> - `docs/asset-diagnostics-retention-spec.zh-CN.md`
> - `docs/asset-diagnostics-retention-plan.zh-CN.md`
> - `docs/godot-runtime-validation-baseline.zh-CN.md`
> - `docs/godot-runtime-validation-report-template.zh-CN.md`
> - `tests/regression/index.ts`

## 总结

本轮重点复核了三条线：
- 资源诊断保留策略是否已经从“想法”进入可执行阶段
- Godot 适配层是否具备继续做真实项目验证的最小交付物
- 当前框架还有没有明显的 bug / leak / 文档质量回退

当前结论是：

- 没有发现新的 P0 运行时阻塞问题
- Godot 适配层的最小行为现在已有回归保护，但仍缺真实项目报告样本
- 资源诊断保留策略已经完成实现、回归与构建验证，当前只需在真实项目里继续观察
- 本轮已把公开接口 JSDoc 校验范围扩展到适配层，并补齐现有适配层公开接口的中文注释缺口

## 本轮已修复项

### [Fixed-1] `FLLogger` 公开 JSDoc 仍存在乱码

- 类型：文档质量问题 / 公共 API 注释损坏
- 位置：
  - [fl-logger.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/base/fl-logger.ts)
- 处理结果：
  - 已重写 `IFLLogger` 与 `FLLogger` 的中文 JSDoc
  - 避免 Typedoc 继续生成乱码注释

### [Fixed-2] 乱码巡检未覆盖“无替换字符但已双重编码”的中文注释

- 类型：工具链缺口
- 位置：
  - [check-mojibake.js](/E:/project/cocos/workspace/godmud/fl-framework/scripts/check-mojibake.js)
- 处理结果：
  - 已补充更多疑似乱码片段
  - 当前能覆盖本轮发现的 logger 注释乱码场景

### [Fixed-3] 公开接口 JSDoc 校验未覆盖适配层

- 类型：工具链缺口 / 公开 API 治理遗漏
- 位置：
  - [check-interface-jsdoc.js](/E:/project/cocos/workspace/godmud/fl-framework/scripts/check-interface-jsdoc.js)
  - [cocos-network-channel-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/network/cocos-network-channel-helper.ts)
  - [cocos-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/ui/cocos-ui-ctrl-helper.ts)
  - [asset-address-resolver.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/common/asset-address-resolver.ts)
  - [unity-framework-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/bootstrap/unity-framework-bootstrap.ts)
  - [unity-entity-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/entity/unity-entity-helper.ts)
  - [unity-entity.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/entity/unity-entity.ts)
  - [unity-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/ui/unity-ui-ctrl-helper.ts)
  - [unity-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/ui/unity-ui-ctrl.ts)
  - [godot-entity.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/godot/entity/godot-entity.ts)
  - [godot-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/godot/ui/godot-ui-ctrl.ts)
- 处理结果：
  - 已把接口 JSDoc 校验范围从 `src` 扩展到 `src + adapter`
  - 已补齐当前扫描出的适配层公开接口中文 JSDoc 与缺失的 `@param`
  - 当前新增适配器接口如果缺注释，将在构建阶段直接失败

## P1 - 建议尽快处理

本轮没有新的 P1 运行时问题。

## P2 - 当前保留风险

### [P2-1] Godot 仍缺真实项目验证报告样本

- 类型：适配器缺口 / 验证缺口
- 位置：
  - [godot-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-baseline.zh-CN.md)
  - [godot-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-report-template.zh-CN.md)
  - [framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)
- 描述：
  - 当前 Godot 已具备最小行为回归、验证基线和报告模板
  - 但还没有真实项目联调报告，无法证明资源桥接、release backend、宿主 socket 生命周期在项目环境里已经闭环
- 建议：
  - 优先产出第一份 Godot 真实项目验证报告，再决定是否追加适配器实现

## 当前观察

### [Observation-1] Godot 当前已从“只有骨架”进入“可验证的最小接入状态”

- `bindGodotFrameworkAdapters`、`createGodotNetworkChannel`、`GodotUIGroupHelper`、`GodotUICtrlHelper`、`GodotEntityHelper`
  现在都已有自动化保护
- 这说明适配器收口工作没有偏离方向
- 下一阶段重点应从“补最小行为”切到“补真实项目样本”

### [Observation-2] 当前更值得持续投入的是公开注释质量与巡检覆盖

- 本轮适配层公开接口补录后，`check-interface-jsdoc` 已经正式覆盖 `src + adapter`
- 这说明“注释存在”与“注释可读”的治理已经从人工 review 前移到了构建链
- 后续如果再发现新样本，优先补脚本规则与最小复现，再决定是否扩写文档

## 本轮验证

- `npm run test:regression`：通过
- `npm run build-script:cocos`：通过

构建链验证结果：

- `Interface JSDoc check passed.`
- `Adapter export check passed.`
- `Mojibake check passed.`
- `Regression tests passed.`
- `rollup / uglify / d.ts / docsApi` 全部通过
- `[info] html generated at ./docs/api`
