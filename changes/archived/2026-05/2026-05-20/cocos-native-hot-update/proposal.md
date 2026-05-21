---
name: cocos-native-hot-update
status: archived
created: 2026-05-16T00:00:00.000Z
affects:
  - adapter/cocos
  - src/entries/fl-framework.cocos.ts
  - docs
flags:
  - complex_feature
  - large_feature
  - multi_phase
  - architecture_change
  - important_decision
  - public_api_change
  - external_api
  - high_risk
---

## 背景

`fl-framework` 当前已经具备 Cocos 侧完整的资源加载、释放、UI、Entity、Network 和 Bootstrap 适配能力，但还缺少面向原生端正式项目的热更新治理模块。

原生热更新不只是“下载新文件”。它会影响启动搜索路径、脚本和资源覆盖、版本健康判定、失败恢复、灰度策略和用户可感知的更新体验。如果只把 Cocos `native.AssetsManager` 原样暴露给业务层，项目侧会很快把版本槽、回滚、预更新、进度统计、断点续传、manifest 兼容和安全校验散落在多个业务脚本里，长期不可维护。

本 change 先完成设计收口，最终目标是把热更新生命周期、版本槽、预更新、回滚、进度模型和诊断协议抽象到框架侧；Cocos adapter 只负责把这些协议映射到 Cocos 原生 `native.AssetsManager`、search paths、writable path 和文件系统能力。第一轮可以先以 Cocos adapter 为落点验证协议完整性，但不能把业务语义固化为 Cocos 私有能力。

## 项目上下文

**项目文档：**
- 项目概览: `docs/project/overview.md`
- 技术栈: `docs/project/tech-stack.md`
- 架构说明: `docs/project/architecture.md`
- 模块地图: `docs/project/module-map.md`
- API 总览: `docs/project/api-overview.md`

**关联模块技能：**
- asset 模块技能: `src/modules/asset/SKILL.md`
- diagnostics 模块技能: `src/modules/diagnostics/SKILL.md`
- entries 模块技能: `src/modules/entries/SKILL.md`

**关联适配器：**
- Cocos 适配器说明: `adapter/cocos/README.md`
- Cocos 资源辅助器: `adapter/cocos/asset/cocos-asset-helper.ts`
- Cocos 启动装配: `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
- Cocos profile 入口: `src/entries/fl-framework.cocos.ts`

## 目标

- 提供一套 Cocos 原生端热更新设计，覆盖检查、资源差异下载、预更新、激活、回滚、进度、失败恢复和断点续传。
- 第一轮实现应基于 Cocos Creator 3.x 原生能力：`native.AssetsManager`、manifest、搜索路径和 writable path 缓存目录。
- 支持文件级增量更新：通过本地 manifest 与远程 manifest 的版本和文件 hash/size 差异只下载变更文件。
- 支持预更新：下载完成但不立即写入运行时搜索路径，不影响当前会话，等用户确认或下次启动再激活。
- 支持回滚：保留上一个或指定 ready 版本槽，激活失败时可自动回退，业务也可主动回退到指定版本或内置包版本。
- 支持更新 UI 消费的进度数据：总文件数、已下载文件数、总大小、已下载大小、按字节进度、按文件进度、当前文件、速度、预计剩余时间、是否断点续传。
- 支持断点续传与失败重试：下载失败后保留临时下载上下文，下一次继续下载失败资产或恢复未完成任务。
- 明确服务端发布约束、安全校验和版本兼容策略，避免降级、串渠道、错包和破坏性覆盖。

## 范围

**涉及：**
- 框架侧 `hot-update` 协议的后续抽象设计。
- `adapter/cocos/hot-update/` 的后端实现设计和首轮实现切片。
- Cocos profile 公开 API 设计，后续应收敛到框架统一热更新 API。
- 热更新 manifest 扩展字段、版本槽存储结构、搜索路径激活策略。
- 与 UI 进度条、诊断日志、业务启动流程的接入边界。
- 后续验证计划：类型检查、单元测试、Cocos native stub、真实设备验证清单。

**不涉及：**
- 本 change 当前不直接实现完整源码。
- 不改动服务器、CDN 或打包流水线实际配置，只定义必须满足的协议。
- 第一轮不做二进制 patch / bsdiff 级别差分；先落文件级增量更新。
- 第一轮不覆盖 Web、小游戏平台、Unity、Godot 的真实热更新实现。
- 不把热更新 UI 固化进框架；框架只输出状态和进度，UI 由业务或模板消费。

## 验收标准

- [x] 明确 Cocos 原生热更新模块的架构边界、生命周期和存储模型。
- [x] 明确资源对比、文件级增量更新、预更新、激活、回滚和断点续传流程。
- [x] 明确热更新进度模型，能支持 UI 显示资源数量、总大小、当前进度和恢复状态。
- [x] 明确 public API 草案和后续首轮实现文件切片。
- [x] 明确安全和服务端发布要求。
- [ ] 后续实现 `adapter/cocos/hot-update` 首轮代码并导出到 Cocos profile。
- [ ] 后续补齐测试、示例、文档、模块技能和索引更新。
