# 热更新模块框架侧功能设计

## 目标

热更新模块的框架侧目标是提供一套跨引擎稳定协议，让游戏业务只关心版本检查、预下载、激活、回滚、进度展示和发布门控；具体下载器、文件系统、搜索路径和原生运行时差异由 adapter 实现。

首轮实现以 Cocos native 为完整落地目标，但框架层不绑定 Cocos API。Unity、Godot 或其他原生宿主后续只需要实现 `HotUpdateBackend` 与 `HotUpdateVersionStore`。

## 边界

框架侧负责：

- 统一状态机：检查、可更新、下载中、候选版本就绪、激活中、健康待确认、健康、失败、回滚中。
- 版本槽模型：`candidate`、`ready`、`active`、`previous`、`broken`、`embedded`。
- 预更新隔离：下载完成只写 ready slot，不写 active state，不应用搜索路径。
- 激活协议：显式激活 ready slot，写入 active state，并要求重启后生效。
- 回滚协议：回滚到上一版本、指定版本或内置包。
- 健康确认：激活后进入 pending health，由业务确认健康；启动失败超过阈值时可自动回滚。
- 进度模型：文件数、字节数、百分比、当前资源、速度、剩余时间、续传状态、重试次数。
- 发布门控：用 `HotUpdateReleaseGate` 表达服务端下发的预下载、激活、强制激活和回滚策略。
- 诊断事件：通过 Runtime Profiler timeline 输出状态、进度和失败信息。

adapter 侧负责：

- 调用引擎原生下载能力，例如 Cocos `native.AssetsManager`。
- 持久化版本槽文件、active state 和搜索路径。
- 在启动早期应用 active slot search paths。
- 将引擎事件映射成框架统一进度和错误模型。
- 实现平台相关的文件校验、下载重试、断点续传和缓存行为。

服务端或发布系统负责：

- 生成 manifest、资源文件、版本元信息和 CDN 地址。
- 下发 release gate，决定当前渠道处于预下载、激活、强制激活或回滚阶段。
- 提供签名、灰度、渠道、白名单、停服窗口、强制原生包升级等策略。

## 核心对象

### `FLHotUpdateService`

框架侧热更新服务，封装业务可调用 API：

- `checkForUpdate()`：检查远端 manifest。
- `preDownload()`：预下载到 ready slot，不生效。
- `downloadAndActivate()`：下载并激活。
- `activate(versionId)`：激活指定 ready/candidate 版本。
- `activateLatestReady()`：激活最新 ready/candidate 版本。
- `resume()`：恢复未完成下载，adapter 不支持时退化为 `preDownload()`。
- `rollback()`：回滚到 active state 中记录的 previous 版本；没有 previous 时回滚 embedded。
- `rollbackTo(versionId)`：回滚到本地指定版本槽。
- `rollbackToEmbedded()`：清空 active state，回到包内资源。
- `markActiveVersionHealthy()`：业务确认当前热更版本健康。
- `listVersions()`：查询本地版本槽。
- `executeReleaseGate(gate)`：执行服务端发布门控。

### `HotUpdateBackend`

跨引擎后端协议。它屏蔽 Cocos、Unity、Godot 或其他宿主的具体下载机制。

必须实现：

- `checkForUpdate(request)`
- `downloadUpdate(request, reportProgress)`

可选实现：

- `resumeUpdate(request, reportProgress)`
- `applyVersion(version)`
- `rollbackToEmbedded()`
- `dispose()`

### `HotUpdateVersionStore`

版本槽持久化协议。它维护每个可用版本和当前 active state。

核心职责：

- 保存、读取、列出和删除版本槽。
- 写入或清除 active state。
- 记录 `previousVersionId`、`pendingHealthBoots`、`requiresHealthCheck` 和 search paths。
- 支持启动阶段的健康检查与自动回滚。

## 版本槽与生命周期

```mermaid
stateDiagram-v2
    [*] --> embedded
    embedded --> ready: preDownload
    ready --> active: activate
    active --> previous: activate newer version
    active --> broken: rollback or health failed
    previous --> active: rollbackTo(previous)
    active --> embedded: rollbackToEmbedded
    ready --> ready: resume / retry failed assets
```

版本槽语义：

- `embedded`：原生包内置资源，不需要写入 slot。
- `candidate`：下载候选状态，尚未确认完整。
- `ready`：下载完成，可等待厂商显式激活。
- `active`：当前应在启动期应用 search paths 的版本。
- `previous`：上一个 active 版本，用于快速回滚。
- `broken`：已标记不可再作为自动回滚目标的坏版本。

## 典型流程

### 预更新

1. 业务或 release gate 调用 `checkForUpdate()`。
2. adapter 对比 local/remote manifest。
3. `preDownload()` 下载差异文件到稳定版本槽。
4. 框架保存 `ready` 版本。
5. 不写 `active.json`，不调用 `applyVersion()`，不要求重启。

### 厂商控制激活

1. 发布后台在真正开服或版本切换时下发 `phase: "activate"`。
2. 客户端只查找本地已存在的 ready 版本。
3. 框架写入 active state，记录 previous 版本。
4. adapter 应用 search paths 或等待下次启动应用。
5. 业务执行重启。
6. 启动后业务确认健康并调用 `markActiveVersionHealthy()`。

### 强制激活

`phase: "force_activate"` 用于未提前预下载但必须进入新版本的场景。本地没有 ready 版本时，框架允许先下载再激活。

### 回滚

支持三种路径：

- `rollback()`：回滚到 previous。
- `rollbackTo(versionId)`：回滚到本地指定版本槽。
- `rollbackToEmbedded()`：回滚到原生包内置资源。

回滚会把当前 active 标记为 `broken`，避免启动自动回滚时反复跳回坏版本。

### 断点续传与失败重试

框架提供稳定版本槽 ID，让同一个远端版本复用相同下载目录。adapter 负责复用底层下载器的临时文件和失败资源列表。

Cocos 首轮实现通过 `native.AssetsManager`：

- 失败资源走 `downloadFailedAssets()`。
- 进度事件映射 `isResuming`、`retryCount`。
- 字节级断点效果依赖原生下载器、CDN `Accept-Ranges` 和 URL 不变性。

## 发布门控模型

`HotUpdateReleaseGate` 是服务端控制热更阶段的统一输入：

| phase | 行为 | 下载缺失版本 |
| --- | --- | --- |
| `disabled` | 跳过热更 | 否 |
| `preload` | 只预下载 ready slot | 是 |
| `activate` | 只激活本地 ready 版本 | 默认否 |
| `force_activate` | 下载并激活目标版本 | 是 |
| `rollback` | 回滚 previous 或指定版本 | 否 |
| `rollback_to_embedded` | 回到包内资源 | 否 |

这个模型用于支持类似大型网游的“提前预下载，停服或开服完成后统一激活”流程。

## Cocos 首轮实现

Cocos adapter 当前实现：

- `CocosNativeHotUpdateBackend`：桥接 `native.AssetsManager`。
- `CocosHotUpdateFileVersionStore`：用 `native.fileUtils` 在 writable path 下持久化版本槽。
- `applyCocosHotUpdateSearchPaths()`：启动早期读取 active state 并应用 search paths。
- `createCocosNativeHotUpdateService()`：组合 backend、version store 和 `FLHotUpdateService`。

已完成的 Windows native 自动验证覆盖：

- 无更新检查。
- 文件级增量预下载。
- 预更新后不生效。
- 显式激活 ready 版本。
- 缺少 ready 版本时强制下载并激活。
- 回滚到 previous。
- 回滚到指定版本。
- 回滚到 embedded。
- 失败资源重试和续传路径。
- 文件数、总大小、进度样本、重试和续传字段。

验证报告目录：`examples/cocos/cocos-start-template/build/fl-hot-update-validation-reports`。

## 当前限制

- 首轮只提供文件级增量，不提供二进制 patch、bsdiff 或资源组 patch。
- manifest 签名、渠道灰度、原生包兼容性强约束目前通过 `verifyManifest` / `verifyAsset` 扩展点承载，还不是框架默认强制策略。
- 多 CDN 回源、限速、下载优先级和后台静默下载还未形成统一框架协议。
- Unity / Godot adapter 尚未实现同等热更新后端。
- 自动化已覆盖 Windows native exe，本轮未扩展到 Android/iOS 真机网络混沌矩阵。
