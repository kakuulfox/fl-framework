---
feature: cocos-native-hot-update
created: 2026-05-16
status: verification_complete
---

## 评审范围

- Change: `cocos-native-hot-update`
- Mode: `full`
- Affects: `src/hot-update`, `adapter/cocos/hot-update`, `adapter/cocos/index.ts`, `examples/cocos/cocos-start-template`, `docs`, `tests/regression/index.ts`

## 评审结论

- 框架侧已承载热更新生命周期、状态机、版本槽、预更新、发布门控、激活、回滚、健康确认、进度事件和诊断 timeline。
- Cocos adapter 负责 `native.AssetsManager`、`native.fileUtils`、search paths 和文件系统实现，符合“框架抽象、adapter 适配引擎”的边界。
- 预更新不会自动污染 active slot。只有显式 `activate`、`activateLatestReady` 或 release gate 的激活动作会写入 `active.json` 并要求重启生效。
- 回滚覆盖 previous、指定版本和 embedded，启动阶段的 pending health 机制可避免坏版本循环。
- 断点续传首轮依赖 Cocos native 下载器能力，框架提供稳定候选槽 ID、`resume()` 和 `downloadFailedAssets()` 桥接。
- Windows native 全量套件已跑通 13 个场景，报告为 `ok: true`。
- 框架侧详细设计、接入文档、总览入口和商业化能力评估已补齐。

## Findings

- [x] `applyCocosHotUpdateSearchPaths()` 可在业务入口脚本加载前调用，保证 active slot search paths 生效顺序。
- [x] candidate、ready、active slot 隔离，预更新不会自动在下次登录激活。
- [x] release gate 已区分 `preload`、`activate`、`force_activate`、`rollback`、`rollback_to_embedded`。
- [x] Cocos start template 已接入 native executor 和 mock executor，并通过 `npm run check:cocos-template`。
- [x] Windows native exe 全量套件通过，覆盖资源对比/增量、预更新、激活、三类回滚、进度字段、重试/续传路径。
- [x] 已按主流网络游戏热更新标准复核，并将 P0/P1/P2 优化清单写入 `docs/hot-update-commercial-readiness.zh-CN.md`。

## Residual Risk

- 首轮只支持 Cocos manifest 文件级增量，不包含二进制 patch、bsdiff 或分资源组 patch。
- manifest 签名、渠道、原生版本兼容性当前通过业务 `verifyManifest` / `verifyAsset` 扩展点承载，框架未内置强制签名策略。
- 还没有形成多 CDN 容灾、灰度策略标准字段、移动端真机弱网矩阵和远端指标上报规范。

## Decision

- [x] 可以作为首轮 Cocos adapter 热更新能力进入集成试用。
- [x] 可以提交用户验收。

按成熟商业网游热更新平台标准仍有 hardening 空间，本轮不归档；后续优先处理商业化能力评估文档中的 P0 项。
