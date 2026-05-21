# Cocos 启动模板原生热更新发布 SOP

本文属于 Cocos adapter / 启动模板的项目侧发布文档，不属于 `fl-framework` 引擎无关核心层。框架核心只保留热更新抽象协议、状态机、版本槽和进度模型；Cocos 的 `native.AssetsManager`、manifest 生成、构建目录、nginx/CDN 发布目录和真实发包 SOP 都放在 Cocos 接入层或具体项目工程里。

本文面向真实业务发布操作，覆盖首包基线、正常热更、坏包回退、回退后恢复到最新，以及版本号规范。

## 适用范围

- 适用于 Cocos native 包，浏览器预览只适合验证流程 UI，不代表原生热更结果。
- 远端只要求提供 Cocos 标准的 `version.manifest`、`project.manifest` 和资源文件。
- 发布门控写在 `version.manifest` 的 `flReleaseGate` 字段里，不额外下载 `release.json`。
- 本地示例默认使用 `E:\work\hotupdate\dev` 作为 nginx 发布目录，访问地址是 `http://127.0.0.1:8999/hotupdate/dev/`。

## 版本号规范

| 字段 | 含义 | 发布规则 |
| --- | --- | --- |
| `currentVersion` | 包体内置资源版本，写在 `template-bootstrap.json`。 | 打首个整包时应等于首包资源版本，例如 `1.1.0`。热更后的真实活跃版本以本地版本槽为准，不再只看包内配置。 |
| `project.manifest.version` | 本次资源包版本。 | 只要资源内容变化，就递增，例如 `1.1.0 -> 1.1.1`。不要用同一个版本号覆盖不同内容。 |
| `version.manifest.version` | Cocos 快速版本检查使用的远端版本。 | 正常更新时等于新资源版本；回退时必须等于目标安全版本，不能伪造一个更高的“回退版本”。 |
| `versionId` | 客户端本地版本槽编号。 | 模板当前可直接等于资源版本；生产环境建议追加构建号，例如 `1.1.18_prod_20260519_2105`，避免同版本多次构建互相覆盖。 |
| `targetVersion` | 发布门控希望客户端最终到达的资源版本。 | 正常更新填新版本，坏包回退填安全版本，安全暂停填当前稳定版本。 |
| `nativeVersion` | 原生整包兼容版本。 | 只要热更不依赖新的原生能力就保持不变；需要改 C++、系统权限、原生 SDK 或不可热更二进制时，必须走商店整包。 |
| `gate-id` | 一次发布操作编号。 | 每次更新、回退、恢复都使用新的 id，并配合 `--once true`，防止同一客户端重复执行同一条门控。 |

最重要的规则是：坏版本一旦回退，不要再把这个坏版本号当作“最新版本”继续发。修复后发一个新的资源版本，例如从 `1.1.16` 回退到 `1.1.13` 后，恢复应发 `1.1.18` 或更高版本。

## 发布前检查

1. 确认 Cocos native 构建目录是最新的，例如 `examples/cocos/cocos-start-template/build/windows001/data`。
2. 确认普通业务包中没有原生验证配置：`validationAutoQuit` 应为 `false`，`validationReportPath` 应为空。
3. 确认发布目录是热更专用目录，不要把 nginx 根目录或其他业务目录当作 `--publish`。
4. 确认 `http://127.0.0.1:8999/hotupdate/dev/version.manifest` 能访问。
5. 发布前保留旧的 `hot-update-manifests/<version>` 存档，方便回滚和审计。

脚本本身会扫描构建产物，如果发现 `native-hot-update-validation` 或 `"validationAutoQuit": true`，会拒绝发布。

## 首包基线发布

首包的目标是：包内 local manifest 和服务器 manifest 都是同一基线版本，玩家启动后判断“当前已经是最新”，不会弹更新。

1. 在 `examples/cocos/cocos-start-template/assets/resources/config/template-bootstrap.json` 中确认：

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

2. 用 Cocos 构建 Windows native 包。

3. 从模板工程目录执行基线 manifest 生成与发布：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.0 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.0 E:\work\hotupdate\dev --release-phase disabled --target-version 1.1.0 --gate-id baseline-1.1.0 --once true
```

4. 启动 `build\windows001\proj\Release\cocos-start-template.exe`，验收结果应是：

- 不弹热更确认框。
- 左下角或诊断信息显示基线版本 `1.1.0`。
- 服务器 `version.manifest` 中 `version` 为 `1.1.0`，`flReleaseGate.phase` 为 `disabled`。

## 正常向上更新

适用于从一个稳定版本升级到新的资源版本，例如 `1.1.13 -> 1.1.18`。

1. 修改业务内容，并确认新版本可运行。
2. 用 Cocos 构建新资源目录，例如 `build\windows001\data`。
3. 执行发布：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.18 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.18 E:\work\hotupdate\dev --release-phase force_activate --target-version 1.1.18 --applies-to-version 1.1.13 --gate-id update-1.1.13-to-1.1.18 --once true --resume-download true
```

`force_activate` 会在客户端确认后下载并激活；如果生产流程需要“先后台预下载，停服后开闸”，可以先发 `preload`，再发 `activate`。

真实验收要点：

- 旧客户端启动后弹出更新确认框。
- 点击确认后进度条从 0 增长到 100%。
- 更新完成后自动重启。
- 重启后显示新版本号，并进入正常游戏流程。
- 再次启动不会重复弹同一条更新。

## 坏包回退 SOP

适用于线上发现新资源版本有严重问题，需要把已更新玩家退回旧稳定版本。例如 `1.1.16` 是坏包，目标回到 `1.1.13`。

回退是发布一条门控命令，不是发布一个新的资源包。安全版本必须已经存在于客户端版本槽，或者目标是内置包。

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.13 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\rollback-1.1.16-to-1.1.13 E:\work\hotupdate\dev --release-phase rollback --target-version 1.1.13 --applies-to-version 1.1.16 --gate-id rollback-1.1.16-to-1.1.13 --once true --manifest-only
```

关键点：

- 使用 `--manifest-only`，不要把坏包资源再次复制到发布目录。
- `--target-version` 填安全版本。
- `--applies-to-version` 填坏版本，避免其他版本的玩家被误回退。
- 回退时 `version.manifest.version` 会自动使用 `targetVersion`，也就是 `1.1.13`。
- 不要用 `1.1.17` 这种更高版本号表示“回退命令”。操作编号放在 `gate-id` 和存档目录名里。

真实验收要点：

- 已经位于坏版本的客户端启动后执行回退。
- 回退完成后自动重启，不应闪退。
- 重启后显示安全版本。
- 再次启动不会重复执行同一条回退门控。
- 没有处于 `--applies-to-version` 的客户端不会被误操作。

如果需要回到整包内置资源，使用：

```powershell
node scripts\generate-hot-update-manifest.js 1.1.0 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\rollback-to-embedded E:\work\hotupdate\dev --release-phase rollback_to_embedded --target-version 1.1.0 --gate-id rollback-to-embedded-1.1.0 --once true --manifest-only
```

## 回退后恢复到最新

回退后，服务器通常会先停在安全态。修复完成后不要复用坏版本，发布一个新的正常版本。

如果新资源已经重新构建好，例如 `1.1.18`，执行：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.18 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\1.1.18 E:\work\hotupdate\dev --release-phase force_activate --target-version 1.1.18 --applies-to-version 1.1.13 --gate-id recover-1.1.13-to-1.1.18 --once true --resume-download true
```

如果只是之前的最新资源已经在发布目录中，没有任何文件变化，也仍然要重新执行脚本或发布后台操作，把 `version.manifest` 从回退/暂停态改回正常更新态。客户端只会根据服务器当前 `version.manifest` 判断下一步动作。

验收要点：

- 安全版本客户端重新看到更新提示。
- 更新后进入修复后的最新版本。
- 已经在最新版本的客户端不会重复下载。
- 之前的坏版本号不再作为目标版本出现。

## 安全暂停

当不希望任何客户端继续热更时，把服务器切到 `disabled`，并让远端版本停在当前稳定版本：

```powershell
cd E:\project\cocos\workspace\godmud\fl-framework\examples\cocos\cocos-start-template
node scripts\generate-hot-update-manifest.js 1.1.13 http://127.0.0.1:8999/hotupdate/dev/ build\windows001\data hot-update-manifests\disabled-1.1.13 E:\work\hotupdate\dev --release-phase disabled --target-version 1.1.13 --gate-id disabled-1.1.13 --once true --manifest-only
```

`disabled` 不是删除 manifest。Cocos 热更目录仍然应能访问 `version.manifest`，只是客户端会被明确告知“当前不执行热更”。

## 发布后检查命令

检查服务器当前门控：

```powershell
(Invoke-WebRequest "http://127.0.0.1:8999/hotupdate/dev/version.manifest").Content | ConvertFrom-Json
```

检查发布目录文件：

```powershell
Get-ChildItem E:\work\hotupdate\dev
Get-Content E:\work\hotupdate\dev\version.manifest -Encoding UTF8
```

客户端本地热更状态在 Cocos writable path 下：

```text
<writablePath>/fl-framework-hot-update/<appId>/<channel>/
```

模板默认是：

```text
<writablePath>/fl-framework-hot-update/godmud-template/dev/
```

重点查看：

- `active.json`：当前 active / previous 版本槽。
- `history.json`：本机曾经下载或激活过的版本。
- `slots/<versionId>/state.json`：某个版本槽的状态、健康状态和 search paths。

## 排障表

| 现象 | 优先检查 | 处理方式 |
| --- | --- | --- |
| 首包启动就弹更新 | 服务器 `version.manifest.version` 是否高于首包版本。 | 首包基线重新发布为 `disabled`，版本等于首包 `currentVersion`。 |
| 回退后又立刻提示更新 | 服务器仍在发更高版本的正常更新门控。 | 先发 `disabled` 或正确的 rollback manifest-only，再发修复后的新版本。 |
| 回退没有发生 | 安全版本是否存在于本机 slot，`--applies-to-version` 是否匹配当前 active 版本。 | 确认本机曾经成功更新过安全版本；必要时回到内置包。 |
| 更新进度为 0KB | 新版本资源和本地资源没有实际差异，或复用了同一版本号。 | 确认改动进了构建目录，并递增资源版本。 |
| 更新后版本号还没变 | UI 读取的是包内 `currentVersion`，不是 active slot。 | 以启动快照或本地 active state 为准，确认版本显示链路。 |
| 发布脚本拒绝发布 | 构建产物包含验证专用配置。 | 关闭 `validationAutoQuit`，清理验证配置后重新构建。 |
| nginx 能打开目录但客户端失败 | `version.manifest` 中 URL、目录和文件名不一致。 | 检查 `packageUrl`、`remoteManifestUrl`、`remoteVersionUrl` 是否都指向同一发布目录。 |

## 操作决策表

| 目标 | 资源是否变化 | 推荐发布阶段 | 是否复制资源 | 是否需要新版本号 |
| --- | --- | --- | --- | --- |
| 首包基线 | 是 | `disabled` | 是 | 是，等于首包版本 |
| 正常热更 | 是 | `force_activate` 或 `preload -> activate` | 是 | 是 |
| 紧急坏包回退 | 否 | `rollback` | 否，使用 `--manifest-only` | 不发新资源版本 |
| 回到整包内置资源 | 否 | `rollback_to_embedded` | 否，使用 `--manifest-only` | 不发新资源版本 |
| 回退后恢复最新 | 通常是 | `force_activate` 或 `preload -> activate` | 是；如果资源已在发布目录，可只重写 manifest | 是，不能复用坏版本 |
| 暂停热更 | 否 | `disabled` | 否，使用 `--manifest-only` | 否 |

## JS 后端发布补充

如果本轮验收目标是纯 JS 后端，在构建整包前把 `assets/resources/config/template-bootstrap.json` 改为：

```json
{
  "hotUpdate": {
    "useNativeUpdater": true,
    "backend": "js"
  }
}
```

发布命令仍然使用同一个 `scripts/generate-hot-update-manifest.js`。远端仍然只需要 `version.manifest`、`project.manifest` 和资源文件，不新增 `release.json` 之类的第二份配置。

JS 后端和 `assets-manager` 的发布差异主要在客户端读取方式：

| 操作 | `assets-manager` | `js` |
| --- | --- | --- |
| 检查更新 | Cocos 原生内部读取 manifest，框架额外读取一次 `version.manifest` 用于门控 | 框架下载一次 `version.manifest`，按需下载 `project.manifest` |
| `disabled` / `rollback` | 不进入完整 native check | 不下载 `project.manifest` |
| 下载目录 | Cocos native 管理 `_temp` | JS 后端写入 `slots/<version>_temp`，校验后提交；native 资源传输复用 `native.Downloader` 临时文件 |
| 断点续传 | Cocos native 管理 | native 资源文件用 `native.Downloader` 处理字节级续传；JS 后端用 `download-state.json` 和 md5/size 校验恢复已完成文件 |
| 故障注入 | 依赖 native event 模拟 | 可注入 JS downloader / fileUtils，自动化覆盖更容易 |

JS 后端首轮人工验收建议按下面顺序：

1. 首包基线：服务器同版本 `disabled`，客户端不弹更新。
2. 正常更新：`force_activate`，确认弹窗、进度、下载、激活、重启。
3. 预下载：`preload`，确认只下载不激活。
4. 激活：`activate`，确认已预下载玩家不重复下载。
5. 跳版本：多个旧客户端直接更到同一目标版本。
6. 回退：`rollback`，确认只需要远端 `version.manifest`，本地 slot 回到安全版本。
7. 回整包：`rollback_to_embedded`，确认 search path 清理。
8. 故障：404、md5 错、杀进程、断网、磁盘写入失败至少各跑一次。

Windows 验收通过后，再做 Android/iOS。移动端重点看 `native.Downloader` 断点续传、二进制写文件、目录提交、杀进程恢复、后台切换、弱网和 CDN 缓存。
