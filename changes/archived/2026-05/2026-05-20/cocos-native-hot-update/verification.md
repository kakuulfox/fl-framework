---
feature: cocos-native-hot-update
created: 2026-05-16
status: implementation_verified
optional_steps:
  - design_doc
  - plan_doc
  - adr
  - api_change_doc
  - security_review
  - code_review
passed_optional_steps:
  - design_doc
  - plan_doc
  - adr
  - api_change_doc
  - security_review
  - code_review
---

## 自动验证

- [x] TypeScript 类型检查通过: `npx tsc -p tsconfig.json --noEmit`
- [x] Adapter 导出检查通过: `npm run check:adapter`
- [x] 回归测试通过: `npm run test:regression`
- [x] Cocos 构建脚本通过: `npm run build-script:cocos`
- [x] Cocos 示例本地包同步通过: `node examples/cocos/cocos-start-template/scripts/sync-framework.js`
- [x] Cocos 示例集成检查通过: `npm run check:cocos-template`
- [x] Windows native 热更新脚本语法检查通过: `node --check scripts/validate-cocos-windows-native-hot-update.js`
- [x] Windows native 全量套件通过: `npm run check:cocos-native-hot-update -- --suite full --timeout-ms 300000`
- [x] 框架侧功能设计文档已补齐: `docs/hot-update-framework-design.zh-CN.md`
- [x] 热更新接入文档已补齐: `docs/hot-update-integration-guide.zh-CN.md`
- [x] 主流网游热更新标准对标和优化清单已补齐: `docs/hot-update-commercial-readiness.zh-CN.md`
- [x] 框架总览文档已增加热更新文档入口: `docs/FL-Framework-Documentation.md`
- [x] API 文档入口已增加详细热更新文档链接: `docs/api/module-hot-update.md`

## Windows Native 全量套件

报告目录: `examples/cocos/cocos-start-template/build/fl-hot-update-validation-reports`

- [x] `up_to_date`: 远端版本等于内置 `1.1.0`，结果 `state: up-to-date`，无下载。
- [x] `preload_1_1_1`: 预更新 `1.1.1`，结果 `state: preloaded`，`appliedBundles: []`，验证只写 ready slot、不激活。
- [x] `activate_preloaded_1_1_1`: 显式激活已预下载版本，结果 `state: activated`，`activeVersionId: 1.1.1`。
- [x] `force_activate_1_1_2`: 缺少 ready slot 时下载并激活 `1.1.2`，结果 `activeVersionId: 1.1.2`，`previousVersionId: 1.1.1`。
- [x] `rollback_to_version_1_1_1`: 指定版本回滚到 `1.1.1`，结果 `state: rolled-back`，`rolledBackFrom: 1.1.2`。
- [x] `rollback_previous_to_1_1_1`: previous 回滚到 `1.1.1`，结果 `state: rolled-back`，`rolledBackFrom: 1.1.2`。
- [x] `rollback_to_embedded`: 回滚到包内资源，结果 `activeVersionId: null`，`embedded: true`。
- [x] `resume_retry_1_1_3`: 首次下载失败后走重试/续传路径，结果 `state: preloaded`，`sawRetry: true`，`sawResuming: true`，`retryCountMax: 1`。

## 需求验收

- [x] 资源对比: 基于 Cocos local/remote manifest 的版本、文件 hash 与 size 对比。
- [x] 增量更新: Windows native 套件验证只下载变更资源 `hot-update-probe.txt`，未下载未变化资源 `hot-update-unchanged.txt`。
- [x] 回滚: 覆盖 previous、指定版本、embedded 三类回滚。
- [x] 预更新: 覆盖只下载 ready slot、不写 active、不应用 search paths。
- [x] 厂商控制激活: 覆盖 `preload`、`activate`、`force_activate`、`rollback`、`rollback_to_embedded` release gate。
- [x] 进度条数据: native report 捕获文件数、总大小、下载进度、当前资源、续传状态、重试次数。
- [x] 断点续传/重试: `resume_retry_1_1_3` 验证失败资源重试、稳定候选槽复用和 resume 路径。

## 结果

- [x] 代码实现、Cocos 示例接入、CLI 构建、本地 HTTP 下载、Windows native exe 运行和全量热更套件均已完成。
- [x] 框架侧设计、接入文档、总览入口、商业化能力评估和优化清单均已完成。
- [x] 可以提交用户验收。

按成熟商业网游热更新平台标准复核后仍存在 P0/P1/P2 hardening 空间；当前 change 已完成业务验收并冻结，后续“纯 JS 自研热更后端 / 发布控制面统一 / 测试矩阵硬化”作为独立 change 继续推进。
