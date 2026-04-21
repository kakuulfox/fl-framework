---
feature: commercial-ui-framework-governance
created: 2026-04-08T00:00:00.000Z
status: verifying
optional_steps:
  - design_doc
  - adr
  - plan_doc
  - code_review
  - screenshot_freeze_spike
passed_optional_steps:
  - design_doc
  - adr
  - plan_doc
  - code_review
---

## 自动验证
- [x] `npm run build`
- [x] `npm run test:regression`
- [x] `npm run check:jsdoc`
- [x] `npm run build-script:cocos`
- [x] `npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit`

## 联动检查
- [x] `docs/design/commercial-ui-framework-spec.zh-CN.md`
- [x] `docs/design/commercial-ui-runtime-protocol.zh-CN.md`
- [x] `docs/design/commercial-ui-cocos-trial-plan.zh-CN.md`
- [x] `docs/design/commercial-ui-task5-implementation-slices.zh-CN.md`
- [x] `docs/design/commercial-ui-task5-first-batch.zh-CN.md`
- [x] `docs/project-usage-guide.zh-CN.md`
- [x] `docs/commercial-ui-first-batch-validation-report-2026-04-09.zh-CN.md`
- [x] `docs/commercial-ui-second-batch-validation-report-2026-04-09.zh-CN.md`
- [x] `adapter/cocos/README.md`

## 需求验收
- [x] 已定义 `Page / HUD / Popup / Overlay / Toast` 五类 UI 语义
- [x] 已把 `uiKind / layer` 接入 `UIShowConfig`
- [x] 已把 `uiKind / layer` 接入 `IUICtrlCreateContext`
- [x] 已把 `OpenUICtrlOptions` 接入 `openUICtrl/openUICtrlAsync`
- [x] 已支持按 layer 推导 UIGroup
- [x] 已保持旧 `openUICtrl(UIID, groupName, ...)` 调用兼容
- [x] 已支持 Cocos 五层 root/group bootstrap
- [x] 已让 starter 示例跑通新的 layer-driven open 主链
- [x] 已把 `maskPolicy / modalPolicy / closePolicy / runtimeFeatures` 接入 `UIShowConfig`
- [x] 已把 policy override 接入 `OpenUICtrlOptions`
- [x] 已把跨组 modal 生命周期接入 `IUICtrl`
- [x] 已在 `UIModule` 内完成 `UIModalCoordinator` 调度
- [x] 已提供 Cocos popup 标准遮罩辅助能力
- [x] 已让 starter popup 使用 `Mask / Panel / Content` 结构
- [x] 已让 starter `Overlay / Toast` 使用独立 prefab 入口

## 测试报告
- 验证报告: [docs/commercial-ui-first-batch-validation-report-2026-04-09.zh-CN.md](../../../../../docs/commercial-ui-first-batch-validation-report-2026-04-09.zh-CN.md)
- 验证报告: [docs/commercial-ui-second-batch-validation-report-2026-04-09.zh-CN.md](../../../../../docs/commercial-ui-second-batch-validation-report-2026-04-09.zh-CN.md)
- 补充记录: [prefab-follow-up-2026-04-09.md](./prefab-follow-up-2026-04-09.md)
- 新增回归点:
  - `ui create context includes show config`
  - `ui open options infer ui group from ui kind and pause default`
  - `bootstrap cocos framework creates commercial ui groups`
  - `ui open options merge runtime policies into create context`
  - `ui modal coordinator pauses covered page by popup`
  - `ui open applies default overlay and toast runtime policies`
  - `resolve cocos ui close policy prefers runtime context`
  - `close topmost responsive cocos ui respects priority and trigger`

## 结论
- [x] 第二批运行时治理能力已完成，满足继续推进 `screenshot freeze` 与真实项目验证的前置条件
- [x] 当前残留风险已被定位，不阻塞继续推进示例工程环境修复与宿主层输入接线
- [x] 当前 active change 仍与商业 UI spec、trial plan 和实施切片保持一致，没有偏离

## 2026-04-14 补充验证
- [x] `npm run build-script:cocos`
- [x] `node examples/cocos/cocos-start-template/scripts/sync-framework-local-package.js`
- [x] 已确认 `examples/cocos/cocos-start-template/libs/fl-framework/fl-framework.mjs` 包含 `getCocosFrameworkUICamera`
- [x] 已确认 `framework-entry.ts`、`template-config.ts`、`template-home-ui-ctrl.ts` 的中文文案和示例链路已写回 UTF-8 正文
- [x] 已补充 [docs/cocos-ui-bootstrap-guide.zh-CN.md](../../../../../docs/cocos-ui-bootstrap-guide.zh-CN.md) 与 [docs/cocos-ui-prefab-structure-guide.zh-CN.md](../../../../../docs/cocos-ui-prefab-structure-guide.zh-CN.md)

## 2026-04-14 结论
- [x] 商业 UI change 在 Cocos 试行链路上已补齐 `uiCamera` 接入、示例工程入口修复与本地包同步闭环
- [x] 当前 active change 可进入归档前状态，后续若继续推进 `screenshot freeze` 或真实项目验证，建议作为后续 change 承接
