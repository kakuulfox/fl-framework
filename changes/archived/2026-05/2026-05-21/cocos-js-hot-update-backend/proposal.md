---
name: cocos-js-hot-update-backend
status: archived
created: 2026-05-20T00:00:00.000Z
affects:
  - src/hot-update
  - adapter/cocos/hot-update
  - examples/cocos/cocos-start-template
  - scripts
  - tests
  - docs
flags:
  - complex_feature
  - large_feature
  - multi_phase
  - architecture_change
  - important_decision
  - multi_file_change
  - public_api_change
  - external_api
  - high_risk
---

## 背景

`cocos-native-hot-update` change 已完成业务功能验收并归档。当前实现能覆盖正常更新、预下载、激活、回退、跳版本和 Windows 原生验证，但底层仍依赖 Cocos `AssetsManager`，并在启动 bootstrap、TS 热更执行器、Cocos 原生检查之间分散了解释 `version.manifest` 的责任。

最突出的问题是：已预下载后启动激活这类关键路径曾出现 `version.manifest` 被多层重复读取的设计风险。即使通过短期优化可以规避部分重复读取，整体控制面仍然不够产品化：失败点多、日志归因困难、发布门控与资源下载职责不够集中。

本 change 的目标是新增一个纯 JS 自研热更后端，作为 `AssetsManager` 后端的并行替代方案。它不修改 C++/native 层，保留现有已验收方案作为基线；新后端通过一个 JS coordinator 统一读取发布 manifest、解释发布策略、下载资源、校验、落盘、激活和回退。

## 目标

- 启动/检查路径只由一个 JS coordinator 读取并解释 `version.manifest`，避免 bootstrap、TS、`AssetsManager` 三层重复联网。
- 保持不改 C++/native 层，优先使用 JSB 环境已有的 `XMLHttpRequest`、Cocos JS 暴露的 downloader 能力和 `native.fileUtils`。
- 新增 `CocosJsHotUpdateBackend`，并与现有 `CocosNativeHotUpdateBackend` 并存，通过配置在 Cocos start template 中切换。
- 参考 Cocos 原生 `AssetsManager` 的行为补齐临时目录、断点续传、失败重试、md5 校验、下载完成原子切换、启动修复和回滚保护。
- 将测试重点放在真实商业风险矩阵：Windows/Android/iOS 文件系统差异、网络中断、杀进程、磁盘不足、CDN 404、manifest 缓存、校验失败、回退恢复。

## 范围

**涉及：**

- `src/hot-update` 公共协议必要扩展。
- `adapter/cocos/hot-update` 新增纯 JS 后端、manifest parser、downloader、文件落盘与校验工具。
- `examples/cocos/cocos-start-template` 增加配置开关、验收文档和示例脚本。
- 回归测试、平台手工验收 SOP、故障注入脚本。
- 参考并记录 Cocos 原生热更实现中的关键处理策略。

**不涉及：**

- 不修改 Cocos 引擎源码或项目 `native/engine` C++ 层。
- 不删除当前已验收的 `CocosNativeHotUpdateBackend`。
- 不在本 change 中实现生产 CDN 后台、灰度控制台或远端配置平台。
- 不在本 change 中解决资源加密、差分压缩包、自定义补丁格式；仍以 Cocos manifest 的文件粒度资源清单为基础。

## 设计原则

- `version.manifest` 是唯一发布控制入口，包含版本号和 `flReleaseGate`。
- `project.manifest` 只作为资源清单，包含文件路径、md5、size、compressed 等信息。
- `main.js` bootstrap 只负责启动前恢复 search paths 和消费本地已记录的 active 状态，不再独立实现一套发布门控。
- JS 后端必须复用现有 `FLHotUpdateService`、版本槽存储、active state、search path 链、弹窗和进度条。
- 新后端先并行接入，验证稳定后再决定是否默认替换 `AssetsManager` 后端。

## 验收标准

- [ ] 普通检查路径中 `version.manifest` 只读取一次；需要下载时才读取 `project.manifest`。
- [ ] 支持 `disabled`、`preload`、`activate`、`force_activate`、`rollback`、`rollback_to_embedded`。
- [ ] 支持已预下载玩家静默激活，未预下载玩家正常弹窗下载并激活。
- [ ] 支持断点续传、失败重试、md5 校验失败重下、临时目录启动修复。
- [ ] 支持 Windows 原生自动化验证，并补充 Android/iOS 真机验收 SOP。
- [ ] 故障矩阵覆盖网络中断、杀进程、磁盘不足、CDN 404、manifest 缓存、project/asset 不一致。
- [ ] 当前 `CocosNativeHotUpdateBackend` 回归测试继续通过，JS 后端作为可切换实现接入。
