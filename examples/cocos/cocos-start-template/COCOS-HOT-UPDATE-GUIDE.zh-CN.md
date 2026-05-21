# Cocos 原生热更新接入与验收指南

本文面向 Cocos Creator 3.x native 包的真实热更新接入、发布和人工验收。它记录的是模板工程层的做法：Cocos `native.AssetsManager`、manifest 生成、nginx/CDN 发布目录、热更弹窗、预下载、激活、回退和本地缓存验收都放在 Cocos 项目层处理，不放进框架核心层。

如果只需要日常发布命令，可以看 [HOT-UPDATE-RELEASE-SOP.zh-CN.md](./HOT-UPDATE-RELEASE-SOP.zh-CN.md)。如果需要理解每个字段、每个功能点怎么验收，以本文为准。

## 1. 适用范围

- 适用于 Windows / Android / iOS 等 Cocos native 构建。
- 浏览器预览只能验证 UI 和流程骨架，不能代表原生热更新结果。
- 本模板不修改 native C++ 入口。脚本层热更新依赖 `scripts/generate-hot-update-manifest.js` 给构建产物里的 `main.js` 注入启动搜索路径恢复逻辑。
- `project.manifest` 和 `version.manifest` 不放在 `assets` 目录，避免被编辑器当作资源管理。它们由脚本写入 native 构建产物、存档目录和发布目录。

## 2. 本地示例路径

下面是当前模板默认路径，真实项目可以替换成自己的项目名、渠道名和 CDN 地址。

| 用途 | 路径或地址 |
| --- | --- |
| Cocos 项目目录 | `E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template` |
| 本地热更发布目录 | `E:\work\hotupdate\dev` |
| 本地 nginx 热更 URL | `http://127.0.0.1:8999/hotupdate/dev/` |
| Windows 运行 exe 示例 | `build\windows\proj\Release\cocos-start-template.exe` |
| Cocos 构建 data 目录示例 | `build\windows001\data` |
| Windows 热更缓存根目录 | `C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev` |
| Cocos 搜索路径缓存 | `C:\Users\Administrator\AppData\Local\cocos-start-template\jsb.sqlite` 的 `HotUpdateSearchPaths` |

运行时缓存目录结构：

```text
<writablePath>/fl-framework-hot-update/<appId>/<channel>/
  active.json
  history.json
  check-cache/
  slots/
    1.1.23/
      main.js
      project.manifest
      state.json
      assets/
      src/
      jsb-adapter/
```

重点文件含义：

| 文件 | 含义 |
| --- | --- |
| `active.json` | 当前激活版本、上一个版本、健康检查状态、当前版本搜索路径。 |
| `history.json` | 本机下载或激活过的版本槽列表。 |
| `slots/<version>/state.json` | 某个热更版本槽的状态，包含 `ready`、`active`、`previous`、`broken` 等信息。 |
| `jsb.sqlite` / `HotUpdateSearchPaths` | Cocos 启动时读取的搜索路径缓存，必须是热更槽位链加整包资源路径。 |

热更后的资源不会写回 `build/windows`。`build/windows` 是整包构建目录，运行期热更资源写入用户可写目录，这是 Cocos native 的正常行为。

## 3. 接入文件

| 文件 | 作用 |
| --- | --- |
| [assets/resources/config/template-bootstrap.json](./assets/resources/config/template-bootstrap.json) | 项目启动配置，包含热更默认配置。 |
| [assets/scripts/services/template-bootstrap-config.ts](./assets/scripts/services/template-bootstrap-config.ts) | 热更配置字段的 TypeScript 类型定义和中文注释。 |
| [assets/scripts/services/template-config-service.ts](./assets/scripts/services/template-config-service.ts) | 配置归一化和默认值。 |
| [assets/scripts/project/template-project-hot-update-executor.ts](./assets/scripts/project/template-project-hot-update-executor.ts) | 模板项目热更执行器，负责弹窗、进度、门控、静默激活和结果上报。 |
| [assets/scripts/ui/template-hot-update-prompt.ts](./assets/scripts/ui/template-hot-update-prompt.ts) | 热更确认弹窗和进度条。 |
| [scripts/generate-hot-update-manifest.js](./scripts/generate-hot-update-manifest.js) | 生成 Cocos 标准 manifest，写入本地构建产物，发布到 nginx/CDN 目录。 |
| [HOT-UPDATE-RELEASE-SOP.zh-CN.md](./HOT-UPDATE-RELEASE-SOP.zh-CN.md) | 日常发布 SOP。 |

## 4. 配置字段说明

### 4.1 `template-bootstrap.json` 的 `hotUpdate`

字段类型来源见 [template-bootstrap-config.ts](./assets/scripts/services/template-bootstrap-config.ts)。

| 字段 | 示例 | 说明 | 配置建议 |
| --- | --- | --- | --- |
| `appId` | `godmud-template` | 热更应用标识，会参与本地缓存目录。 | 同一个游戏保持稳定，不同游戏不要共用。 |
| `channel` | `dev` | 渠道标识，会参与本地缓存目录和 manifest 校验。 | dev、qa、prod 分开，避免串包。 |
| `useNativeUpdater` | `true` | 是否使用 Cocos native 热更后端。 | 原生包验收必须为 `true`；编辑器预览可用 mock。 |
| `localManifestUrl` | `project.manifest` | 包内 local manifest 路径。 | 保持 `project.manifest`，由脚本写入构建产物。 |
| `currentVersion` | `1.1.0` | 整包内置资源版本。 | 打第一个整包时等于首包版本。热更后真实版本以 `active.json` 为准。 |
| `targetVersion` | `1.1.23` | 项目本地默认目标版本。远端 `flReleaseGate.targetVersion` 存在时优先用远端。 | 真实发布主要通过远端 manifest 控制。 |
| `targetVersionId` | `1.1.23` 或空 | 目标本地版本槽编号。 | 普通项目可留空，让版本槽等于资源版本。需要同版本多构建时再使用。 |
| `releasePhase` | `preload` | 本地默认发布阶段。远端 `flReleaseGate.phase` 存在时优先用远端。 | 真实发布主要看远端，包内配置只做兜底。 |
| `manifestVersion` | `manifest-20260408-02` | 远端清单配置版本说明。 | 只做诊断展示，不参与 Cocos 版本比较。 |
| `manifestUrl` | `http://.../project.manifest` | 远端完整 manifest 地址。 | 需要和 `version.manifest.remoteManifestUrl` 指向一致。 |
| `packageBaseUrl` | `http://.../` | 热更资源根 URL。 | 末尾保留 `/`。 |
| `changedBundles` | `["resources"]` | 预计变更 bundle，用于 UI 展示和报告。 | 不影响 Cocos 下载判断。 |
| `estimatedDownloadBytes` | `5767168` | 预计下载大小，用于 UI 兜底展示。 | 真实下载进度以 Cocos event 为准。 |
| `forceRestartAfterUpdate` | `false` | 结果报告中是否提示需要重启。 | 原生热更激活通常由服务层决定是否重启，不要用它硬改流程。 |
| `allowDownloadOnActivate` | `false` | `activate` 阶段如果目标版本未预下载，是否允许立即下载。 | 预下载加静默激活用 `false`；兜底补下载用 `true`。 |
| `resumeDownload` | `true` | 下载时是否优先恢复未完成任务。 | 生产建议 `true`。 |
| `maxConcurrentTask` | `6` | Cocos native 下载最大并发数。 | 根据 CDN 和平台调优。 |
| `nativeVersion` | `100` | 原生包兼容版本。 | 改 native、SDK、权限或二进制能力时必须升整包，不要热更。 |
| `engineVersion` | `3.8` | Cocos 引擎版本标识。 | 用于诊断和版本槽记录。 |
| `validationReportPath` | 空 | 原生自动验证报告路径。 | 普通业务包保持空。 |
| `validationAutoQuit` | `false` | 写报告后是否自动退出。 | 普通业务包必须为 `false`。 |

### 4.2 远端 `version.manifest` 的 `flReleaseGate`

发布脚本会把发布门控写入 `version.manifest`：

```json
{
  "version": "1.1.23",
  "flReleaseGate": {
    "phase": "activate",
    "id": "activate-1.1.22-to-1.1.23",
    "targetVersion": "1.1.23",
    "appliesToVersions": ["1.1.22"],
    "once": true,
    "allowDownloadOnActivate": false,
    "resumeDownload": true
  }
}
```

| 字段 | 说明 | 配置建议 |
| --- | --- | --- |
| `phase` | 发布阶段。可选 `disabled`、`preload`、`activate`、`force_activate`、`rollback`、`rollback_to_embedded`。 | 每次发布必须明确。 |
| `id` | 门控编号，用于一次性执行去重。 | 每次发布、回退、恢复都换新 id。 |
| `targetVersion` | 目标资源版本。 | 正常更新填新版本；回退填安全版本。 |
| `targetVersionId` | 目标本地版本槽编号。 | 同版本多构建或灰度包需要精确槽位时使用。 |
| `appliesToVersions` | 只作用于这些当前资源版本。 | 回退、灰度、跳版本控制时建议配置。 |
| `appliesToVersionIds` | 只作用于这些当前本地版本槽。 | 需要区分同资源版本不同构建时使用。 |
| `once` | 同一客户端是否只处理一次该门控。 | 生产建议 `true`，并配置 `id`。 |
| `allowDownloadOnActivate` | `activate` 阶段未预下载时是否允许立即下载。 | 正式激活开闸推荐 `true`；只有“只放行已预下载玩家”的灰度/演练才用 `false`。 |
| `resumeDownload` | 下载阶段是否优先断点续传。 | 大包建议 `true`。 |

门控优先级：远端 `version.manifest.flReleaseGate` 优先于包内 `template-bootstrap.json.hotUpdate`。这保证发布后可以通过服务器调整策略，不需要重新打整包。

### 4.3 发布阶段行为

| `phase` | 行为 | 是否弹窗 | 是否下载 | 是否激活 | 是否重启 |
| --- | --- | --- | --- | --- | --- |
| `disabled` | 暂停热更。 | 否 | 否 | 否 | 否 |
| `preload` | 预下载目标版本，下载完成后仍使用当前版本。 | 是，显示预下载进度 | 是 | 否 | 否 |
| `activate` + `allowDownloadOnActivate=true` | 推荐的正式开闸策略：已预下载则启动前激活；未预下载则当场下载后激活。 | 已预下载无弹窗；未预下载有确认弹窗 | 未预下载时下载 | 是 | 未预下载下载完成后重启 |
| `activate` + `allowDownloadOnActivate=false` | 高级灰度策略：只激活已预下载版本；目标未下载则等待。 | 否 | 否 | 已预下载时激活 | 否 |
| `force_activate` | 正常强更新，确认后下载并激活。 | 是 | 是 | 是 | 是 |
| `rollback` | 回退到本地已有的安全版本槽。 | 通常否 | 否 | 是 | 是 |
| `rollback_to_embedded` | 回到整包内置资源。 | 通常否 | 否 | 清空热更激活态 | 是 |

预下载静默激活的产品目标是：玩家不看到第二次下载弹窗，不在游戏过程中突然重启。新包应具备启动前激活能力，下一次正常打开时直接进入目标版本。为了兼容历史包，运行期仍有兜底登记逻辑：如果启动前没能切到目标版本，会把预下载版本登记为下次自然启动生效。

## 5. 发布脚本

推荐从 Cocos 项目目录执行：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js <version> <url> <build-data> <archive-dir> <publish-dir> [options]
```

常用参数：

| 参数 | 说明 |
| --- | --- |
| `<version>` 或 `--version` | 本次资源版本，例如 `1.1.23`。 |
| `<url>` 或 `--url` | 远端热更根地址，例如 `http://127.0.0.1:8999/hotupdate/dev/`。 |
| `<build-data>` 或 `--src` | Cocos native 构建 data 目录，例如 `build\windows001\data`。 |
| `<archive-dir>` 或 `--dest` | manifest 存档目录，例如 `hot-update-manifests\1.1.23`。 |
| `<publish-dir>` 或 `--publish` | 发布目录，例如 `E:\work\hotupdate\dev`。 |
| `--release-phase` | 发布阶段。 |
| `--gate-id` | 门控 id。 |
| `--target-version` | 目标资源版本。 |
| `--target-version-id` | 目标版本槽编号。 |
| `--version-manifest-version` | 覆盖 `version.manifest.version`。回退默认使用 `targetVersion`。 |
| `--applies-to-version` | 当前资源版本白名单，可重复。 |
| `--applies-to-versions` | 当前资源版本白名单，逗号分隔。 |
| `--applies-to-version-id` | 当前版本槽白名单，可重复。 |
| `--applies-to-version-ids` | 当前版本槽白名单，逗号分隔。 |
| `--once true` | 同一客户端只处理一次该门控。 |
| `--allow-download-on-activate false` | 激活阶段不允许临时下载，只激活已预下载资源。 |
| `--resume-download true` | 下载时优先断点续传。 |
| `--manifest-only` | 只发布 manifest，不复制资源。回退、暂停、激活预下载版本时常用。 |

脚本会做这些事情：

1. 扫描构建产物里的 `src`、`assets`、`jsb-adapter`。
2. 计算每个文件的 md5 和大小，生成 Cocos 标准 `project.manifest`。
3. 生成 `version.manifest`，并写入 `flReleaseGate`。
4. 给构建产物里的 `main.js` 注入热更搜索路径恢复逻辑。
5. 把 local manifest 写入 native 构建目录和 Windows Release Resources。
6. 把 manifest 和资源复制到发布目录。
7. 把本次 manifest 存档到 `hot-update-manifests/<version>`。

## 6. 版本号规范

| 名称 | 例子 | 规则 |
| --- | --- | --- |
| 整包内置版本 `currentVersion` | `1.1.0` | 第一个整包时等于首包资源版本。 |
| 资源版本 `project.manifest.version` | `1.1.23` | 只要资源内容变了就递增。不要用同一版本覆盖不同内容。 |
| 远端快速检查版本 `version.manifest.version` | `1.1.23` | 正常更新等于新资源版本。回退时等于安全目标版本。 |
| 本地版本槽 `versionId` | `1.1.23` | 模板默认等于资源版本。生产可加构建号。 |
| 原生兼容版本 `nativeVersion` | `100` | native 能力变化时升整包，不走热更。 |
| 门控 id `gate-id` | `preload-1.1.22-to-1.1.23` | 每次发布操作都唯一。 |

不要把“回退命令”伪装成更高版本。例如从坏包 `1.1.16` 回到安全包 `1.1.13`，`version.manifest.version` 应该是 `1.1.13`，操作编号放到 `gate-id`。

## 7. 真实验收总原则

不要只看脚本输出。每个功能至少验收四层：

1. 打开真实 native 客户端，看 UI、弹窗、进度条、重启行为。
2. 检查远端 `version.manifest` 和 `project.manifest`。
3. 检查本地 `active.json`、`history.json`、`slots/<version>/state.json`。
4. 检查 `jsb.sqlite` 的 `HotUpdateSearchPaths` 第一位是否是目标热更槽，并且尾部保留整包资源路径。

常用检查命令：

```powershell
Get-Content E:\work\hotupdate\dev\version.manifest -Encoding UTF8

Get-Content "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\active.json" -Encoding UTF8

Get-ChildItem "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\slots"

sqlite3 "C:\Users\Administrator\AppData\Local\cocos-start-template\jsb.sqlite" "SELECT value FROM data WHERE key='HotUpdateSearchPaths';"
```

合格的 `HotUpdateSearchPaths` 形态：

```json
[
  "C:/Users/Administrator/AppData/Local/cocos-start-template/fl-framework-hot-update/godmud-template/dev/slots/1.1.23/",
  "C:/Users/Administrator/AppData/Local/cocos-start-template/fl-framework-hot-update/godmud-template/dev/slots/1.1.22/",
  "E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/build/windows/proj/Release/Resources/",
  "E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/build/windows/proj/Release/"
]
```

热更槽位必须在前，整包路径必须保留在后。只有槽位没有整包路径，增量包缺资源时会黑屏。

## 8. 功能接入与验收流程

### 8.1 首包基线

目标：玩家安装第一个整包后，服务器也有同版本 manifest，但客户端判断自己已经是最新，不弹热更。

配置：

```json
{
  "hotUpdate": {
    "useNativeUpdater": true,
    "currentVersion": "1.1.0",
    "localManifestUrl": "project.manifest",
    "validationAutoQuit": false,
    "validationReportPath": ""
  }
}
```

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.0 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.0 E:\work\hotupdate\dev --release-phase disabled --target-version 1.1.0 --gate-id baseline-1.1.0 --once true
```

真实验收：

1. 用 Cocos 构建首包。
2. 执行上面的 manifest 生成和发布命令。
3. 打开首包 exe。
4. 观察不出现热更确认弹窗。
5. 左下角或诊断信息显示 `v1.1.0`。
6. 检查服务器 `version.manifest.version` 为 `1.1.0`。
7. 检查 `flReleaseGate.phase` 为 `disabled`。

通过标准：

- 首次启动能进入游戏流程。
- 没有热更失败提示。
- 没有下载弹窗。
- 本地没有错误的高版本 active slot。

### 8.2 正常向上更新

目标：旧客户端发现新版本，玩家确认后下载，显示进度，完成后激活并重启。

示例：`1.1.0 -> 1.1.1`

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.1 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.1 E:\work\hotupdate\dev --release-phase force_activate --target-version 1.1.1 --applies-to-version 1.1.0 --gate-id update-1.1.0-to-1.1.1 --once true --resume-download true
```

真实验收：

1. 先打开旧版 `1.1.0`，确认它能正常进游戏。
2. 修改一个可见内容，例如左下角版本号、说明文字或一个 UI 标记。
3. Cocos 重新构建资源到 `build\windows001\data`。
4. 执行发布命令。
5. 再打开旧版客户端。
6. 应看到热更确认弹窗。
7. 点击确认后，进度条从 0 增长到 100%。
8. 更新完成后自动重启。
9. 重启后显示 `v1.1.1` 和新内容。
10. 再关闭重开一次，不应重复弹同一条更新。

本地检查：

```powershell
Get-Content "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\active.json" -Encoding UTF8
Get-Content "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\slots\1.1.1\state.json" -Encoding UTF8
```

通过标准：

- 弹窗、确认、进度条、重启都符合正常游戏更新流程。
- `active.json.activeVersionId` 为 `1.1.1`。
- `slots/1.1.1/state.json.status` 为 `active`。
- `requiresHealthCheck` 在成功进入游戏后变成 `false`。

### 8.3 预下载

目标：大版本资源先下载到本地，但本次启动仍使用当前版本，不中途切换。

示例：`1.1.22` 预下载 `1.1.23`

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.23 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.23-preload E:\work\hotupdate\dev --release-phase preload --target-version 1.1.23 --applies-to-version 1.1.22 --gate-id preload-1.1.22-to-1.1.23 --once true --resume-download true
```

真实验收：

1. 打开 `1.1.22` 客户端。
2. 应看到预下载弹窗和进度条。
3. 等待预下载完成。
4. 预下载完成后弹窗关闭或提示完成。
5. 本次游戏仍显示 `v1.1.22`，不应变成 `1.1.23`。
6. 不应自动重启。

本地检查：

```powershell
Get-Content "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\active.json" -Encoding UTF8
Get-Content "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\slots\1.1.23\state.json" -Encoding UTF8
```

通过标准：

- `active.json.activeVersionId` 仍是 `1.1.22`。
- `slots/1.1.23/state.json` 存在。
- `slots/1.1.23/state.json.status` 是 `ready` 或可被激活的候选状态。
- UI 有进度条，玩家不会误以为卡死。

### 8.4 推荐：激活开闸

目标：服务器打开激活门控后，让所有应该进入目标版本的玩家最终到达新版本。

正式商业流程推荐使用这一种配置：

```text
activate + allowDownloadOnActivate=true
```

服务器仍然只有一份 `version.manifest`。客户端根据本地状态分支：

| 玩家本地状态 | 行为 | 玩家体验 |
| --- | --- | --- |
| 已经预下载了 `1.1.23`，但还没激活 | 启动前直接使用本地 `slots/1.1.23` 激活。 | 不弹下载框，不重复下载，直接进入 `1.1.23`。 |
| 还停在 `1.1.22`，并且没有 `slots/1.1.23` | 走正常更新确认、下载、激活、重启。 | 看到更新弹窗和进度条，完成后进入 `1.1.23`。 |
| 已经是 `1.1.23` | 判断为目标版本已生效。 | 不下载、不重复激活。 |

示例：开闸到 `1.1.23`

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.23 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.23-activate E:\work\hotupdate\dev --release-phase activate --target-version 1.1.23 --applies-to-version 1.1.22 --gate-id activate-1.1.22-to-1.1.23 --once true --allow-download-on-activate true --resume-download true
```

真实验收：

1. 准备客户端 A：当前显示 `1.1.22`，但已经完成 `1.1.23` 预下载。
2. 准备客户端 B：当前显示 `1.1.22`，并且没有 `slots/1.1.23`。
3. 发布上述 activate manifest。
4. 完全关闭客户端 A，再重新打开。
5. 客户端 A 不应看到下载确认弹窗，不应重新下载，不应进游戏后突然重启，应直接显示 `v1.1.23`。
6. 打开客户端 B。
7. 客户端 B 应看到热更确认弹窗和进度条。
8. 客户端 B 确认后下载、激活、重启，最终显示 `v1.1.23`。

兼容说明：

- 新包的验收标准是一次自然启动直接进入目标版本。
- 已预下载玩家能否“打开一次就直接进入新版本”，取决于该客户端包内或已下载槽位里的启动脚本是否包含启动前激活逻辑。
- 历史包如果缺少启动前激活补丁，可能第一次启动只登记 active，下次自然启动才生效。这只能作为兼容旧包兜底，不作为新包验收标准。

本地检查：

```powershell
Get-Content "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\active.json" -Encoding UTF8
sqlite3 "C:\Users\Administrator\AppData\Local\cocos-start-template\jsb.sqlite" "SELECT value FROM data WHERE key='HotUpdateSearchPaths';"
```

通过标准：

- `active.json.activeVersionId` 为 `1.1.23`。
- `active.json.requiresHealthCheck` 进入游戏后为 `false`。
- `HotUpdateSearchPaths` 第一位是 `slots/1.1.23/`。
- `HotUpdateSearchPaths` 尾部保留整包 `Resources` 和 `Release` 路径。

### 8.5 不推荐：只激活已预下载玩家

目标：只让已经完成预下载的玩家切换到新版本，没有完成预下载的玩家继续停留旧版本。

这个策略不是日常推荐配置，绝大多数网游项目都不需要。只有当服务端明确允许新旧客户端版本同时在线一段时间，并且旧客户端继续进入游戏不会报错、不会破坏数据、不会影响匹配或玩法时才可能使用。普通商业游戏、单版本网游服、强制更新开服流程都应该使用 8.4 的推荐开闸策略。

如果新版本放行时服务端已经切到新协议、新配置或新玩法数据，旧客户端进服会报错，那么不要使用这个策略。

典型使用场景：

| 场景 | 为什么用它 |
| --- | --- |
| 纯客户端表现灰度 | 更新只影响 UI、美术、文案、音效等本地表现，服务端协议和玩法数据完全兼容旧版本。 |
| CDN 峰值保护 | 先让预下载用户无下载进入新版本，暂时不让未预下载用户在同一时间补下载，后续再切到推荐开闸策略。 |
| 需要双版本兼容窗口 | 后端、匹配服或玩法服能同时兼容 `1.1.22` 和 `1.1.23`，因此旧版本玩家可以继续玩一段时间。多数项目不会维护这个能力。 |
| 内部演练或门店/赛事客户端 | 客户端已提前铺好资源，只想验证激活链路，不希望现场临时下载。 |

如果拿英雄联盟这类大版本举例，这个策略不太像玩家正式开服时的主流程。正式开服后旧客户端通常必须更新，否则无法进入新版本服务。它更像内部演练、预热验证或特殊渠道控制。真正面向全量玩家开服时，通常应切到 8.4：已预下载玩家无感进入，没预下载玩家补下载后进入。

| 玩家本地状态 | 行为 | 结果 |
| --- | --- | --- |
| 已经预下载了 `1.1.23`，但还没激活 | 启动前优先使用本地 `slots/1.1.23`，不重复下载、不弹下载确认。 | 本次打开直接进入 `1.1.23`。 |
| 还停在 `1.1.22`，并且没有 `slots/1.1.23` | 不在本阶段补下载。 | 继续停在 `1.1.22`。 |
| 已经是 `1.1.23` | 判断为目标版本已生效。 | 不下载、不重复激活。 |

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.23 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.23-activate-preloaded-only E:\work\hotupdate\dev --release-phase activate --target-version 1.1.23 --applies-to-version 1.1.22 --gate-id activate-preloaded-only-1.1.22-to-1.1.23 --once true --allow-download-on-activate false --manifest-only
```

真实验收：

1. 准备客户端 A：已经完成 `1.1.23` 预下载，但当前仍显示 `1.1.22`。
2. 准备客户端 B：没有 `slots/1.1.23`，当前停在 `1.1.22`。
3. 发布上述 activate。
4. 打开客户端 A，确认不会重复下载，最终进入 `1.1.23`。
5. 打开客户端 B，不应看到下载确认弹窗。
6. 客户端 B 仍停留在 `1.1.22`。
7. 后续如果希望客户端 B 也进入 `1.1.23`，需要把服务器切到 8.4 的推荐开闸策略，或发布新的正常更新策略。

通过标准：

- 已预下载玩家不重复下载，并进入目标版本。
- 未预下载玩家不会在本策略下补下载。
- `once` 和 `gate-id` 防止重复执行同一门控。

### 8.6 跳版本更新

目标：不同商店、不同提审批次、不同玩家可能停留在多个旧版本。服务器发布一个当前基线版本，让这些旧版本直接更新到同一个目标版本。

示例：`1.1.0`、`1.1.1`、`1.1.2` 全部更新到 `1.1.5`

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.5 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.5 E:\work\hotupdate\dev --release-phase force_activate --target-version 1.1.5 --applies-to-versions 1.1.0,1.1.1,1.1.2 --gate-id update-old-clients-to-1.1.5 --once true --resume-download true
```

如果所有低版本都允许更新，可以不配置 `--applies-to-versions`，由 Cocos manifest 版本比较和 md5 差异决定下载内容。但生产中建议给灰度和回退操作配置作用范围，减少误伤。

真实验收：

1. 准备三台或三份本地环境，分别停在 `1.1.0`、`1.1.1`、`1.1.2`。
2. 发布 `1.1.5`。
3. 分别打开三个旧客户端。
4. 都应看到更新弹窗。
5. 确认后都更新到 `1.1.5`。
6. 下载大小可以不同，因为 Cocos 会按 md5 下载差异文件。
7. 已经是 `1.1.5` 的客户端再次打开不应重复下载。

通过标准：

- 多个旧版本都能到同一个目标版本。
- `active.json.activeVersionId` 都是 `1.1.5`。
- 不同旧版本不会被要求先更新中间版本。
- 不在白名单内的版本显示 skipped 或 up-to-date，不误更新。

### 8.7 坏包回退到安全热更版本

目标：新资源版本有严重问题，把已经更新的玩家回退到本机已有的安全版本槽。

示例：坏包 `1.1.16` 回退到安全版本 `1.1.13`

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.13 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\rollback-1.1.16-to-1.1.13 E:\work\hotupdate\dev --release-phase rollback --target-version 1.1.13 --applies-to-version 1.1.16 --gate-id rollback-1.1.16-to-1.1.13 --once true --manifest-only
```

关键规则：

- 回退使用 `--manifest-only`，不复制坏包资源。
- `--target-version` 填安全版本。
- `--applies-to-version` 填坏版本。
- `version.manifest.version` 应等于安全版本 `1.1.13`。
- 不要发一个 `1.1.17` 来表示“回退命令”。

真实验收：

1. 准备一个已经 active 到 `1.1.16` 的客户端。
2. 确认本机存在 `slots/1.1.13`。
3. 发布 rollback manifest。
4. 打开 `1.1.16` 客户端。
5. 客户端执行回退并重启。
6. 重启后显示 `v1.1.13`。
7. 再关闭重开，不应重复执行同一条 rollback。
8. 不在 `1.1.16` 的客户端不应被回退。

本地检查：

```powershell
Get-Content "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\active.json" -Encoding UTF8
Get-Content "C:\Users\Administrator\AppData\Local\cocos-start-template\fl-framework-hot-update\godmud-template\dev\slots\1.1.16\state.json" -Encoding UTF8
```

通过标准：

- `active.json.activeVersionId` 为 `1.1.13`。
- 坏版本槽被标记为 `previous` 或 `broken`，不能继续压在搜索路径第一位。
- 自动重启后不闪退。
- 服务器如果仍停在 rollback，客户端不会反复回退。

### 8.8 回退到整包内置资源

目标：本地没有可用安全热更槽，或者需要回到首包资源。

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.0 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\rollback-to-embedded-1.1.0 E:\work\hotupdate\dev --release-phase rollback_to_embedded --target-version 1.1.0 --gate-id rollback-to-embedded-1.1.0 --once true --manifest-only
```

真实验收：

1. 准备一个已经 active 到热更版本的客户端。
2. 发布 `rollback_to_embedded`。
3. 打开客户端。
4. 客户端回到整包内置资源并重启。
5. 重启后显示整包版本，例如 `1.1.0`。
6. `HotUpdateSearchPaths` 不再以热更槽位开头。

通过标准：

- 热更 active 状态被清空或不再生效。
- 游戏能从整包资源正常启动。
- 不重复执行同一条回退。

### 8.9 回退后恢复到最新

目标：坏包回退后，修复问题并发布一个新的正常版本，让玩家从安全版本更新到最新。

示例：从安全版本 `1.1.13` 恢复到修复版 `1.1.18`

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.18 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.18 E:\work\hotupdate\dev --release-phase force_activate --target-version 1.1.18 --applies-to-version 1.1.13 --gate-id recover-1.1.13-to-1.1.18 --once true --resume-download true
```

真实验收：

1. 先确认客户端已经回退到安全版本 `1.1.13`。
2. 构建修复后的新资源版本，版本号不要复用坏包版本。
3. 发布恢复更新。
4. 打开安全版本客户端。
5. 应看到正常更新弹窗。
6. 确认后下载、激活、重启。
7. 重启后进入 `1.1.18`。

通过标准：

- 玩家可以从回退版本回到最新。
- 坏包版本不再作为目标版本出现。
- 服务器不再停留在 rollback manifest。

### 8.10 暂停热更

目标：临时停止所有热更动作，但服务器 manifest 仍可访问。

发布命令：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.13 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\disabled-1.1.13 E:\work\hotupdate\dev --release-phase disabled --target-version 1.1.13 --gate-id disabled-1.1.13 --once true --manifest-only
```

真实验收：

1. 发布 `disabled`。
2. 打开任意客户端。
3. 不应弹热更确认框。
4. 不应下载资源。
5. 不应改变 active 版本。

通过标准：

- `version.manifest` 仍可访问。
- `flReleaseGate.phase` 是 `disabled`。
- 客户端正常进入游戏流程。

### 8.11 断点续传

目标：大包下载过程中中断，下次打开能继续下载，而不是从 0 重新开始。

发布命令里必须包含：

```powershell
--resume-download true
```

真实验收：

1. 发布一个较大的 `preload` 或 `force_activate` 包。
2. 打开旧客户端并开始下载。
3. 下载到一半时直接关闭客户端。
4. 再次打开客户端。
5. 观察进度条继续推进。
6. 最终能完成下载并进入对应状态。

通过标准：

- 进度条不会长期停在 0。
- `check-cache` 或临时下载状态能被复用。
- 下载完成后没有损坏资源。

### 8.12 健康检查和自动回退

目标：新版本激活后，只有真正进入游戏流程才标记为健康。如果启动阶段失败，下一次启动有机会回退。

当前流程：

1. 激活新版本后写入 `active.json.requiresHealthCheck=true`。
2. 下一次启动优先加载新版本。
3. `TemplateHotUpdateProcedure` 成功执行后调用 `markActiveVersionHealthy()`。
4. `active.json.requiresHealthCheck=false`。
5. 如果连续启动未能通过健康检查，启动恢复逻辑会尝试回到可用旧版本或整包资源。

真实验收：

1. 正常更新到新版本。
2. 进入游戏主界面。
3. 检查 `active.json.requiresHealthCheck` 为 `false`。
4. 检查 `slots/<version>/state.json.health` 为 `healthy`。

通过标准：

- 正常版本进入游戏后被标记 healthy。
- 健康检查不会一直停在 pending。
- 搜索路径缓存和 active 状态一致。

## 9. 常见测试矩阵

| 场景 | 起始客户端 | 服务器阶段 | 目标版本 | 预期 |
| --- | --- | --- | --- | --- |
| 首包基线 | `1.1.0` | `disabled` | `1.1.0` | 无弹窗，直接进游戏。 |
| 普通更新 | `1.1.0` | `force_activate` | `1.1.1` | 弹窗确认，下载，重启，进新版本。 |
| 预下载 | `1.1.22` | `preload` | `1.1.23` | 有预下载进度，本次仍停 `1.1.22`。 |
| 推荐激活开闸，已预下载玩家 | `1.1.22` 且已预下载 `1.1.23` | `activate` + `allowDownloadOnActivate=true` | `1.1.23` | 启动前直接激活，无下载弹窗。 |
| 推荐激活开闸，未预下载玩家 | `1.1.22` 且未预下载 | `activate` + `allowDownloadOnActivate=true` | `1.1.23` | 弹窗确认，下载，激活，重启。 |
| 可选只激活预下载玩家 | `1.1.22` 且未预下载 | `activate` + `allowDownloadOnActivate=false` | `1.1.23` | 不补下载，继续停旧版本。 |
| 跳版本 | `1.1.0` / `1.1.1` / `1.1.2` | `force_activate` | `1.1.5` | 都直接更新到 `1.1.5`。 |
| 坏包回退 | `1.1.16` | `rollback` | `1.1.13` | 回退重启后进入 `1.1.13`。 |
| 回整包 | 任意热更版本 | `rollback_to_embedded` | `1.1.0` | 清热更激活态，回整包资源。 |
| 回退后恢复 | `1.1.13` | `force_activate` | `1.1.18` | 正常更新到修复版。 |
| 暂停 | 任意版本 | `disabled` | 当前稳定版本 | 不下载、不激活、不回退。 |

## 10. 生产发布建议

- 热更发布目录必须由发布工具管理，不要手工混放别的文件。
- 每次发布前保留 `hot-update-manifests/<version>` 存档。
- 每次门控都使用新的 `gate-id`。
- 回退和暂停优先使用 `--manifest-only`。
- 资源有变化必须升资源版本，不要覆盖同一个版本号。
- 涉及 native 能力变化必须发商店整包，不要依赖热更。
- 预下载大版本必须显示进度条。
- 激活已预下载版本时，不要让玩家进游戏后突然重启。
- 回退后不要让服务器继续发布坏版本为“最新”。
- 灰度、渠道包、商店多版本并存时，使用 `appliesToVersions` 或 `appliesToVersionIds` 控制作用范围。

## 11. 故障排查

| 现象 | 优先检查 | 处理 |
| --- | --- | --- |
| 首包启动就提示更新失败 | 服务器是否已经发布了高版本，首包 local manifest 是否和服务器基线一致。 | 重新发布首包基线 `disabled`，版本等于 `currentVersion`。 |
| 更新后仍显示旧版本 | `active.json` 和 `HotUpdateSearchPaths` 是否一致。 | 确保 active 版本排在搜索路径第一位。 |
| 黑屏 | `HotUpdateSearchPaths` 是否只有热更槽位，缺少整包 `Resources` / `Release`。 | 搜索路径必须是热更槽位链加整包兜底路径。 |
| 预下载完成后立刻变新版本 | 是否误用了 `force_activate` 或 `activate`。 | 预下载阶段必须用 `preload`。 |
| 激活时又弹下载框 | `allowDownloadOnActivate` 是否为 `true`，或者目标版本未预下载。 | 静默激活用 `false`，并先验收目标 slot 存在。 |
| 回退后又提示更新到坏版本 | 服务器仍在发布坏版本或更高版本。 | 先发 rollback 或 disabled，再发修复后的新版本。 |
| 回退没有发生 | 目标安全版本是否存在于本机 slot，`appliesToVersions` 是否匹配当前版本。 | 确认本机有目标版本，或改用 `rollback_to_embedded`。 |
| 0KB 更新 | 新旧资源 md5 没差异，或复用了版本号。 | 确认可见内容真的进入构建产物，并递增版本号。 |
| 重复执行同一门控 | `gate-id` 缺失或 `once` 未启用。 | 配置唯一 `gate-id` 和 `--once true`。 |
| 发布脚本拒绝发布 | 构建产物包含验证专用配置。 | 普通包保持 `validationAutoQuit=false`，`validationReportPath` 为空。 |

## 12. 最小验收记录模板

每次发布建议记录下面这些信息：

```text
发布类型：
起始版本：
目标版本：
gate-id：
发布命令：
服务器 version.manifest：
客户端平台：
是否弹窗：
是否显示进度：
是否重启：
最终 UI 版本：
active.json：
HotUpdateSearchPaths 第一位：
是否保留整包兜底路径：
结论：
```

这样以后遇到“某台机器没更新”“某个商店包回退异常”时，可以快速判断是服务器门控、客户端缓存、版本号还是构建产物的问题。

## 13. 纯 JS 热更新后端补充

本模板现在同时支持两种 Cocos native 热更新后端：

| backend | 实现 | 适用阶段 |
| --- | --- | --- |
| `assets-manager` | Cocos 原生 `native.AssetsManager` | 已验收基线，默认配置，适合继续沿用 Cocos 官方热更链路。 |
| `js` | `CocosJsHotUpdateBackend` | 产品级自管热更验证，重点解决 manifest 读取链路分散、发布控制面不统一、故障注入难的问题；native 资源文件传输会复用 `native.Downloader`。 |

配置位置仍然是 [assets/resources/config/template-bootstrap.json](./assets/resources/config/template-bootstrap.json)：

```json
{
  "hotUpdate": {
    "useNativeUpdater": true,
    "backend": "js",
    "localManifestUrl": "project.manifest",
    "currentVersion": "1.1.0",
    "resumeDownload": true,
    "maxConcurrentTask": 6
  }
}
```

`useNativeUpdater` 继续保留是为了兼容旧配置；真正选择后端的是 `backend`。如果没有写 `backend`，旧配置里 `useNativeUpdater: true` 会继续走 `assets-manager`。

### 13.1 JS 后端读取策略

JS 后端每轮检查只主动读取一次 `version.manifest`：

1. 先从包内或当前 active slot 读取本地 `project.manifest`，拿到 `remoteVersionUrl`。
2. 下载一次远端 `version.manifest`。
3. 解析 `flReleaseGate`。
4. 如果阶段是 `disabled`、`rollback`、`rollback_to_embedded`，直接返回门控结果，不再拉取 `project.manifest`。
5. 只有需要下载或 diff 时，才继续读取 `project.manifest`。
6. 下载阶段复用检查阶段的 snapshot，不重复读取 manifest。

这意味着回退、暂停这类“只需要发布指令”的操作不会多发一次完整 manifest 请求。

资源下载不是重新混用 `AssetsManagerEx`。JS 后端仍然负责 manifest 解析、diff、release gate、slot 提交、回退和 search path；`native.Downloader` 只作为资源文件传输工具，用来复用 Cocos 原生已有的临时文件、Range/resumeData 续传能力。manifest 文本仍由 JS 后端按上面的策略读取。

### 13.2 JS 后端本地目录

JS 后端和原生后端共用版本槽：

```text
<writablePath>/fl-framework-hot-update/<appId>/<channel>/
  active.json
  history.json
  slots/
    1.1.25/
      project.manifest
      version.manifest
      state.json
      main.js
      assets/...
    1.1.26_temp/
      download-state.json
      project.manifest
      version.manifest
      assets/...
```

下载永远先进入 `slots/<version>_temp`。全部资源通过 size/md5 校验后，才提交为 `slots/<version>`。如果进程在“下载完成但提交前”被杀，下次检查会尝试修复已经标记 complete 的临时槽。

native 平台资源下载过程中可能出现 `<目标文件>.fl-download` 临时文件，这是 `native.Downloader` 的下载中临时文件，不是正式 slot 内容。下载成功后才会落到目标文件，再由 JS 后端执行 md5/size 校验。

### 13.3 JS 后端验收流程

建议先用 Windows 走完整链路，再扩大到 Android/iOS。

1. 在 `template-bootstrap.json` 中改成 `"backend": "js"`，保留 `useNativeUpdater: true`。
2. 重新构建整包，执行 `node scripts\generate-hot-update-manifest.js ...`，确保包内和服务器都有 `project.manifest`、`version.manifest`。
3. 启动首包，确认无更新时不会弹窗。
4. 改一个可见 UI 文案或版本号，构建新资源，发布 `force_activate`。
5. 旧客户端启动后应看到更新弹窗和进度条，确认后下载、激活、重启。
6. 重启后检查左下角版本号、`active.json`、`history.json`、`slots/<version>/state.json`。
7. 再发布 `preload`，确认只预下载不激活。
8. 再发布 `activate`，确认已预下载客户端可以激活目标版本，未预下载客户端按 `allowDownloadOnActivate` 决定是否补下载。
9. 发布 `rollback`，确认只读 `version.manifest` 即可执行本地 slot 回退。
10. 发布 `rollback_to_embedded`，确认热更 search path 被清理，客户端回到整包资源。

### 13.4 JS 后端故障注入矩阵

| 故障 | 操作方法 | 通过标准 |
| --- | --- | --- |
| `version.manifest` 404 | 临时改 nginx 路径或删除远端文件 | 检查失败，不写入新 slot，不污染 active。 |
| `version.manifest` JSON 错误 | 手动写坏 JSON | 客户端报 manifest 解析失败，不进入下载。 |
| `project.manifest` 404 | 保留 version，删除 project | 只有需要下载时失败，rollback/disabled 不受影响。 |
| 单资源 404 | 删除远端某个资源文件 | 下载失败，失败资源进入错误信息，temp slot 不提交。 |
| md5 不一致 | 修改远端资源但不重新生成 manifest | JS 后端删除坏文件并重试；最终仍不匹配则失败。 |
| 下载中杀进程 | 进度条中途关闭 exe | native 平台保留 `.fl-download` 临时文件并尝试字节级续传；JS 后端也会复用 `_temp` 中已校验文件，继续下载。 |
| 下载完成提交前杀进程 | 人工保留 complete 的 `download-state.json` | 下次检查修复并提交 temp slot。 |
| 路径穿越 | manifest 中写 `../evil.js` | 检查阶段直接拒绝，不写入文件系统。 |
| 磁盘写入失败 | 注入返回 false 的 `writeDataToFile` | 下载失败，不写 active，不提交 slot。 |
| CDN 缓存旧 manifest | 反复发布后对比 `_t` 参数和服务器响应 | 默认请求带 cache buster；如果关闭 cache bust，必须由 CDN 配置保证 freshness。 |

### 13.5 Android/iOS 专项验收

JS 后端虽然不改 C++，但仍依赖 JSB 文件系统能力，移动端必须验收：

- `native.fileUtils.writeDataToFile` 或等价二进制写入能力可用。
- `native.fileUtils.renameFile` 能提交目录；如果平台不支持目录 rename，回退复制逻辑能工作。
- 后台杀进程后 `_temp` 目录不会被系统清理。
- 弱网、切后台、锁屏、重新打开后可以继续或明确失败。
- iOS 沙盒路径、Android scoped storage 路径都落在 writable path 下。
- 大文件下载时进度条持续推进，不长时间停在 0。
- 大文件下载中断后确认 `.fl-download` 临时文件可被复用，恢复下载不是从 0 长时间重新开始。

### 13.6 选择建议

当前默认仍保留 `assets-manager`，因为它是已经真实验收过的 Cocos 官方链路。要验证“manifest 单次读取 + 发布控制面统一”时，把 `backend` 切到 `js`，按 13.3 的流程重新验收。两个后端共用 `FLHotUpdateService`、版本槽、search path 和模板弹窗，因此业务层不需要重新写一套热更流程。
