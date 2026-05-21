# Cocos Native Hot Update 用户验收文档

## 1. 验收目标

本次验收不是确认“已经达到成熟商业热更新平台的全部能力”，而是确认首轮 `cocos-native-hot-update` change 是否满足以下目标：

- 框架层已经提供稳定的热更新协议和业务可调用 API。
- Cocos native adapter 已经能落地检查更新、文件级增量下载、预更新、显式激活、回滚、进度上报、失败重试和续传桥接。
- Cocos start template 已经给出可替换的项目侧接入方式。
- 自动化验证已经覆盖 Windows native 热更新主链路。
- 已明确哪些商业化 hardening 能力属于后续迭代。

验收结论只需要回答一个问题：这一版是否可以作为“Cocos native 热更新首轮可接入能力”进入后续试用和 hardening。

## 2. 验收前提

请先确认当前分支和 OSpec 状态：

```powershell
git status -sb
git log -1 --oneline --decorate
ospec changes status .
```

期望结果：

- 当前分支是 `master`，并且与 `origin/master` 对齐。
- 最新提交包含 `feat: add cocos native hot update`。
- OSpec active change 是 `cocos-native-hot-update`。
- 状态是 `implementation_verified`，当前步骤是 `user_acceptance`。

## 3. 验收范围

本次需要验收：

- 框架协议层：`src/hot-update/*`
- Cocos adapter：`adapter/cocos/hot-update/*`
- Cocos profile 导出：`adapter/cocos/index.ts`
- Cocos start template 接入：`examples/cocos/cocos-start-template`
- 自动化验证脚本：`scripts/validate-cocos-windows-native-hot-update.js`
- 热更新文档：
  - `docs/hot-update-framework-design.zh-CN.md`
  - `docs/hot-update-integration-guide.zh-CN.md`
  - `docs/hot-update-commercial-readiness.zh-CN.md`

本次不要求验收：

- Android/iOS 真机弱网矩阵。
- 多 CDN 容灾和灰度运营后台。
- manifest 默认强签名体系。
- 二进制 patch / bsdiff。
- Unity/Godot adapter 的同等热更新实现。
- 生产发布流水线和 CDN 上传工具链。

这些内容已经作为 commercial hardening follow-up 保留。

## 4. 文档验收

阅读以下文档后，检查是否能回答这些问题：

| 文档 | 验收问题 | 通过标准 |
| --- | --- | --- |
| `docs/hot-update-framework-design.zh-CN.md` | 框架层和 adapter 层边界是否清楚 | 业务只依赖 `FLHotUpdateService` / release gate / progress，不直接依赖 Cocos event code |
| `docs/hot-update-integration-guide.zh-CN.md` | 项目接入方式是否可操作 | 能看懂启动期 search paths、创建 updater、进度条、预下载、激活、回滚如何接入 |
| `docs/hot-update-commercial-readiness.zh-CN.md` | 当前能力和商业化差距是否诚实 | P0/P1/P2 hardening 缺口清晰，不把未完成能力包装成已完成 |
| `adapter/cocos/README.md` | Cocos adapter 对外能力是否能被发现 | 能找到热更新 API 和接入入口 |
| `src/modules/hot-update/SKILL.md` | 后续 AI 修改边界是否清楚 | 能说明 hot-update 模块职责、约束和测试要求 |

文档验收不通过的典型情况：

- 接入步骤只能靠猜。
- 没说清楚预下载和激活的区别。
- 没说清楚启动期 search paths 必须早于业务脚本加载。
- 没说清楚当前商业化短板。
- API 示例和实际导出不一致。

## 5. 自动化验收

### 5.1 基础检查

依次执行：

```powershell
npx tsc -p tsconfig.json --noEmit
npm run check:adapter
npm run test:regression
npm run build-script:cocos
node examples/cocos/cocos-start-template/scripts/sync-framework.js
npm run check:cocos-template
```

通过标准：

- 所有命令退出码为 `0`。
- 没有 TypeScript 类型错误。
- adapter 导出检查通过。
- 回归测试通过。
- Cocos 构建脚本通过。
- Cocos start template 同步和集成检查通过。

### 5.2 Windows Native 热更新全量套件

执行：

```powershell
npm run check:cocos-native-hot-update -- --suite full --timeout-ms 300000
```

如果当前 shell 找不到 Visual Studio 编译环境，先进入 VS Developer 环境后再执行：

```bat
call "D:\soft\vs2022\Microsoft Visual Studio\Common7\Tools\VsDevCmd.bat" -arch=x64 -host_arch=x64
npm run check:cocos-native-hot-update -- --suite full --timeout-ms 300000
```

通过标准：

- 命令退出码为 `0`。
- 终端出现 `full suite passed`。
- 生成报告目录：

```text
examples/cocos/cocos-start-template/build/fl-hot-update-validation-reports
```

查看总报告：

```powershell
$report = Get-Content examples\cocos\cocos-start-template\build\fl-hot-update-validation-reports\hot-update-suite.full.json | ConvertFrom-Json
$report.ok
$report.phases | Format-Table label,state,targetVersion,reportPath
```

期望：

- `$report.ok` 是 `True`。
- 每个 phase 都有 reportPath。
- 每个 phase 的 state 符合下表。

| 场景 | 期望结果 | 验收意义 |
| --- | --- | --- |
| `up_to_date` | `up-to-date` | 远端版本等于内置版本时不下载 |
| `preload_1_1_1` | `preloaded` | 只预下载，不激活，不污染当前 active |
| `activate_preloaded_1_1_1` | `activated` | 已预下载版本可以显式激活 |
| `force_activate_1_1_2` | `activated` | 缺少 ready slot 时可以先下载再激活 |
| `rollback_to_version_1_1_1` | `rolled-back` | 可以回滚到指定本地版本 |
| `preload_previous_chain_1_1_1` | `preloaded` | previous 回滚链路前置预下载正常 |
| `activate_previous_chain_1_1_1` | `activated` | previous 回滚链路前置激活正常 |
| `force_activate_previous_chain_1_1_2` | `activated` | previous 版本记录正常 |
| `rollback_previous_to_1_1_1` | `rolled-back` | 可以回滚到 previous |
| `preload_embedded_chain_1_1_1` | `preloaded` | embedded 回滚链路前置预下载正常 |
| `activate_embedded_chain_1_1_1` | `activated` | embedded 回滚链路前置激活正常 |
| `rollback_to_embedded` | `rolled-back` | 可以回到包内资源 |
| `resume_retry_1_1_3` | `preloaded` | 失败资源重试和续传桥接生效 |

### 5.3 单个报告抽查

抽查 3 个关键报告：

```powershell
$root = "examples\cocos\cocos-start-template\build\fl-hot-update-validation-reports"
Get-Content "$root\hot-update-report.preload_1_1_1.json" | ConvertFrom-Json
Get-Content "$root\hot-update-report.force_activate_1_1_2.json" | ConvertFrom-Json
Get-Content "$root\hot-update-report.resume_retry_1_1_3.json" | ConvertFrom-Json
```

重点看：

- `preload_1_1_1`：应是 `preloaded`，不能已经激活到 active。
- `force_activate_1_1_2`：应有 `activeVersionId: 1.1.2`，并记录 previous。
- `resume_retry_1_1_3`：应能看到 retry/resume 相关字段。

如果报告里出现以下情况，应视为验收阻塞：

- 预下载后已经应用 search paths 或 active version。
- 未变化资源被重新下载。
- 回滚后 active version 不符合目标。
- 失败资源没有进入重试或续传路径。
- progress 没有文件数、字节数或当前资源信息。

### 5.4 真实人工验收方案

如果你不想只跑验证脚本，真实验收应该按“一次小型热更新发布”来做。这里的重点不是让脚本替你断言，而是你亲自确认：包体版本、远端版本、预下载、激活、回滚和异常恢复在真实 Cocos native 运行环境中表现正确。

真实验收仍然会用到构建命令、本地 HTTP 服务或 CDN、Cocos native 包；区别是判断依据来自界面表现、日志、远端请求、writable 目录和人工切换 release gate，而不是 `validate-cocos-windows-native-hot-update.js` 的自动断言。

注意：下面提到的 `template-bootstrap.json` 只是 `examples/cocos/cocos-start-template` 示例工程的配置入口，不是框架强制要求业务项目必须存在的文件。真实项目可以把同样字段放在登录服返回、远程配置、发布后台 release gate、本地调试 JSON 或项目自己的 bootstrap 配置里。验收时真正要控制的是这些语义：

- 是否启用热更新：等价于示例里的 `features.enableHotUpdate`。
- 是否走 Cocos native updater：等价于示例里的 `hotUpdate.useNativeUpdater`。
- 包体内置版本：等价于示例里的 `hotUpdate.currentVersion`。
- 目标远端版本白名单：等价于示例里的 `hotUpdate.targetVersion`。真实上线时如果它跟随整包写死，建议保持为空；只有当它来自服务器发布策略时，才用来限制本次允许安装的目标版本。
- 发布阶段：等价于示例里的 `hotUpdate.releasePhase`，例如 `disabled`、`preload`、`activate`、`force_activate`、`rollback`。
- 本地 manifest 和远端 manifest/CDN 地址：等价于示例里的 `localManifestUrl`、`manifestUrl`、`packageBaseUrl`。

如果你验收的是本仓库示例工程，可以改 `examples/cocos/cocos-start-template/assets/resources/config/template-bootstrap.json`。如果你验收的是自己的游戏工程，就在你项目实际读取热更配置的位置改这些等价字段。

#### 5.4.1 准备一个可观察差异

先准备两个版本：

| 版本 | 用途 | 可观察差异 |
| --- | --- | --- |
| `1.1.0` | 包体内置基线版本 | 首页或引导页显示 `hot update baseline 1.1.0` |
| `1.1.1` | 远端热更新版本 | 同一位置显示 `hot update remote 1.1.1`，或替换一张明显不同的图片 |

建议优先使用资源或配置差异，例如：

- 修改 `assets/resources/config/template-bootstrap.json` 中某个会展示到 UI 的字段。
- 修改首页、引导页或 splash 页面会读取的文案资源。
- 替换一张首屏可见图片。

不要只改一个用户看不到的文件。真实验收必须有肉眼能确认的差异，否则只能变成看日志。

#### 5.4.2 准备基线包

1. 如果使用本仓库示例工程，把 `examples/cocos/cocos-start-template/assets/resources/config/template-bootstrap.json` 配置成基线版本：

```json
{
  "features": {
    "enableHotUpdate": true
  },
  "hotUpdate": {
    "useNativeUpdater": true,
    "currentVersion": "1.1.0",
    "targetVersion": "",
    "releasePhase": "force_activate",
    "localManifestUrl": "project.manifest"
  }
}
```

如果使用你的真实项目，不需要创建这个示例文件，只需要在项目自己的配置源里设置同等语义：启用热更、走 native updater、当前包体版本是 `1.1.0`、包内不要写死后续目标版本、发布阶段允许检查并激活远端 manifest 声明的新版本。

首包无更新验收时，服务器目录也要放一份同版本 `1.1.0` 的 `version.manifest` 和 `project.manifest`。服务器目录为空表示 manifest 下载失败，不表示“已经最新”。

manifest 不要手写。示例工程提供了和 Cocos 官方 `version_generator.js` 同语义的生成脚本，会扫描 Cocos native 构建产物里的 `src`、`assets`、`jsb-adapter` 以及 data 根目录入口脚本，为每个文件写入 `size`、`md5` 和可选 `compressed` 字段。

2. 用 Cocos Creator 构建 Windows native 包，安装或直接运行。

3. 首次启动时确认：

- 启动正常。
- 页面显示基线差异，例如 `hot update baseline 1.1.0`。
- 热更新状态是 disabled 或 skipped。
- writable 热更新目录中没有 active 版本。

如果不确定 writable 目录在哪里，可以临时在项目入口或热更新执行器里打印：

```ts
console.log("[HotUpdateWritable]", native.fileUtils.getWritablePath());
```

#### 5.4.3 准备远端发布目录

准备一个本地 HTTP 服务目录，模拟 CDN：

```text
manual-hot-update-cdn/
  version.manifest
  project.manifest
  remote-assets/
    ...
```

首包无更新验收时，先准备 `1.1.0` 基线 manifest：

- `version.manifest` / `project.manifest` 的版本是 `1.1.0`。
- `packageUrl`、`remoteManifestUrl`、`remoteVersionUrl` 指向同一个本地 HTTP 服务。
- 远端 manifest 与包内 manifest 版本一致，用来让 Cocos 返回 `ALREADY_UP_TO_DATE`。

仓库根目录命令：

```powershell
npm run hotupdate:cocos-template -- `
  1.1.0 `
  http://127.0.0.1:8999/hotupdate/dev/ `
  examples/cocos/cocos-start-template/build/windows/data `
  examples/cocos/cocos-start-template/hot-update-manifests/local/1.1.0 `
  E:/work/hotupdate/dev
```

如果当前 shell 已经在示例工程目录 `examples/cocos/cocos-start-template`，使用短路径：

```powershell
npm run hotupdate:cocos-template -- `
  1.1.0 `
  http://127.0.0.1:8999/hotupdate/dev/ `
  build/windows/data `
  hot-update-manifests/local/1.1.0 `
  E:/work/hotupdate/dev
```

这个命令会：

- 在工程根目录 `hot-update-manifests/local/1.1.0` 存档本地 manifest，不写入 `assets`，避免被 Cocos Creator 当资源导入。
- 写入当前构建产物的 `build/windows/data/project.manifest` 和 `build/windows/proj/Release/Resources/project.manifest`，供运行时 `AssetsManager` 读取本地基线。
- 同步 `build/windows/data` 里的热更文件到 `E:/work/hotupdate/dev`。
- 写入服务器侧 `project.manifest` 和 `version.manifest`。

注意：这个命令应该在该版本 Cocos native 构建完成后执行。不要执行后再重新构建同一个输出目录，否则 Cocos 可能覆盖 `build/.../data` 或 `Release/Resources`，需要重新执行 manifest 命令。

后续热更验收时，再把远端发布目录切到 `1.1.1`。要求：

- `version.manifest` / `project.manifest` 的版本是 `1.1.1`。
- `packageUrl`、`remoteManifestUrl`、`remoteVersionUrl` 指向同一个本地 HTTP 服务。
- 只把有差异的资源做成远端变化，保留一个未变化资源用于确认“没有误下载”。

仓库根目录命令：

```powershell
npm run hotupdate:cocos-template -- `
  1.1.1 `
  http://127.0.0.1:8999/hotupdate/dev/ `
  examples/cocos/cocos-start-template/build/windows/data `
  examples/cocos/cocos-start-template/build/hotupdate-manifests/1.1.1 `
  E:/work/hotupdate/dev
```

如果当前 shell 已经在示例工程目录 `examples/cocos/cocos-start-template`，使用短路径：

```powershell
npm run hotupdate:cocos-template -- `
  1.1.1 `
  http://127.0.0.1:8999/hotupdate/dev/ `
  build/windows/data `
  build/hotupdate-manifests/1.1.1 `
  E:/work/hotupdate/dev
```

可以用任意静态 HTTP 服务启动，例如：

```powershell
cd manual-hot-update-cdn
python -m http.server 18088
```

然后把示例工程配置或你项目自己的配置源里的远端地址指向：

```json
{
  "hotUpdate": {
    "manifestUrl": "http://127.0.0.1:18088/project.manifest",
    "packageBaseUrl": "http://127.0.0.1:18088"
  }
}
```

#### 5.4.4 场景一：无更新

配置：

```json
{
  "hotUpdate": {
    "currentVersion": "1.1.0",
    "targetVersion": "",
    "releasePhase": "force_activate"
  }
}
```

手动操作：

1. 清空 writable 热更新目录。
2. 启动基线包。
3. 观察 splash/home/guide 中的热更新状态。
4. 查看 HTTP 服务日志。

通过标准：

- UI 仍显示基线版本。
- 不出现下载进度。
- HTTP 日志最多请求 manifest，不应下载 remote asset。
- writable 目录不产生 ready 或 active 新版本。

#### 5.4.5 场景二：预下载但不生效

配置：

```json
{
  "hotUpdate": {
    "currentVersion": "1.1.0",
    "targetVersion": "1.1.1",
    "releasePhase": "preload",
    "allowDownloadOnActivate": false
  }
}
```

手动操作：

1. 清空 writable 热更新目录。
2. 启动基线包。
3. 等待热更新流程完成。
4. 不重启，直接观察当前界面。
5. 关闭应用后再次启动，仍然保持 `releasePhase: preload`。

通过标准：

- 能看到下载进度、文件数、字节数或当前资源变化。
- 当前会话仍显示 `1.1.0` 的可观察内容。
- 再次启动仍显示 `1.1.0` 的可观察内容。
- writable 目录出现 `ready` 或 candidate 版本。
- active state 没有切到 `1.1.1`。
- HTTP 日志只请求变化资源，未变化资源不应被下载。

这个场景是最关键的。它证明“预更新”和“生效”是分离的，不会偷偷污染当前运行版本。

#### 5.4.6 场景三：显式激活已预下载版本

前提：

- 场景二已经完成。
- 本地已有 `1.1.1` ready 版本。

配置：

```json
{
  "hotUpdate": {
    "targetVersion": "1.1.1",
    "releasePhase": "activate",
    "allowDownloadOnActivate": false
  }
}
```

手动操作：

1. 启动应用。
2. 观察热更新状态是否进入 applying/activated。
3. 如果应用提示或执行重启，重启应用。
4. 再次进入首页或引导页。

通过标准：

- 不需要重新下载大量资源。
- active state 切到 `1.1.1`。
- 重启后 UI 显示 `hot update remote 1.1.1` 或替换后的图片。
- previous state 记录为 `1.1.0` 或 embedded。
- 健康确认后不会自动回滚。

#### 5.4.7 场景四：强制下载并激活

配置：

```json
{
  "hotUpdate": {
    "currentVersion": "1.1.0",
    "targetVersion": "1.1.2",
    "releasePhase": "force_activate",
    "allowDownloadOnActivate": true
  }
}
```

远端目录准备 `1.1.2`，并放一个新的可观察差异，例如 `hot update remote 1.1.2`。

手动操作：

1. 清空 ready 版本，或使用一个本地还没有的 `targetVersion`。
2. 启动应用。
3. 观察下载进度。
4. 等待激活并重启。

通过标准：

- 本地没有 ready 版本时也会下载。
- 下载完成后直接激活。
- 重启后显示 `1.1.2` 的可观察内容。
- previous 记录为激活前版本。

#### 5.4.8 场景五：回滚到 previous

前提：

- 当前 active 是 `1.1.2`。
- previous 是 `1.1.1` 或 `1.1.0`。

配置：

```json
{
  "hotUpdate": {
    "releasePhase": "rollback"
  }
}
```

手动操作：

1. 启动应用。
2. 等待回滚动作完成。
3. 重启应用。

通过标准：

- active 从 `1.1.2` 切回 previous。
- UI 回到 previous 版本的可观察内容。
- 被回滚的版本不会继续作为 active。
- 不需要重新下载 previous 版本。

#### 5.4.8.1 生产式定向回退门控

真实线上不建议长期发布一个没有作用范围的 `rollback`。如果远端 `version.manifest` 一直声明“回退到 1.1.4”，已经回到 `1.1.4` 的客户端重启后仍会再次看到更高的远端版本号，容易形成反复判定。正确做法是让回退门控只命中已知坏版本，并给它一个一次性编号：

```json
{
  "version": "1.1.7",
  "flReleaseGate": {
    "id": "rollback-1.1.6-to-1.1.5",
    "phase": "rollback",
    "targetVersion": "1.1.5",
    "appliesToVersions": [
      "1.1.6"
    ],
    "once": true
  }
}
```

这个配置放在服务器的 `version.manifest`，不额外增加一个 `release.json` 请求。客户端检查版本时会先下载轻量 `version.manifest`，从其中读取 `flReleaseGate`：

- 当前 active 是 `1.1.6`：命中 `appliesToVersions`，执行回退到本地已有的 `1.1.5`。
- 回退完成后重启，当前 active 变成 `1.1.5`：不再命中 `appliesToVersions`，同一个回退门控会被跳过。
- 同一个 gate id 在本机成功执行后会被记录；如果因为路径或状态异常再次遇到同一个 once gate，也不会重复执行。
- 后续把服务器切到正常 `1.1.8` 或更高版本的 `force_activate` 门控时，`1.1.5` 客户端仍然可以继续向前更新。

示例工程生成这个门控时使用：

```powershell
node scripts/generate-hot-update-manifest.js `
  1.1.7 `
  http://127.0.0.1:8999/hotupdate/dev/ `
  build/windows001/data `
  hot-update-manifests/rollback-1.1.7 `
  E:/work/hotupdate/dev `
  --release-phase rollback `
  --target-version 1.1.5 `
  --applies-to-version 1.1.6 `
  --gate-id rollback-1.1.6-to-1.1.5 `
  --once true `
  --manifest-only
```

通过标准：

- `1.1.6` 客户端能回退到 `1.1.5`。
- 重启后停在 `1.1.5`，不会立刻再次回退或卡在循环里。
- 发布正常 `1.1.8` 后，`1.1.5` 客户端能继续更新到 `1.1.8`。
- 抓包或 HTTP 日志中没有额外的 release 配置请求，只有 Cocos 热更本身的 manifest 请求。

#### 5.4.9 场景六：回滚到包内资源

配置：

```json
{
  "hotUpdate": {
    "releasePhase": "rollback_to_embedded"
  }
}
```

手动操作：

1. 在已经激活热更新版本后启动应用。
2. 执行 embedded 回滚。
3. 重启应用。

通过标准：

- active state 被清空或标记为 embedded。
- search paths 不再指向热更新 slot。
- UI 回到包体内置 `1.1.0` 的可观察内容。

#### 5.4.10 场景七：断网、失败重试和续传

手动操作：

1. 开始 `preload` 一个较大的远端版本。
2. 下载过程中关闭 HTTP 服务，或断网。
3. 确认 UI 进入失败、等待或可重试状态。
4. 重新开启 HTTP 服务。
5. 再次启动应用或再次触发 preload/resume。

通过标准：

- 不会生成 active 版本。
- 已下载的 candidate 不会污染当前版本。
- 恢复网络后能继续或重试失败资源。
- 进度信息能体现 retry/resume，而不是静默从头失败。
- 最终 ready 版本完整，之后可以走 activate。

#### 5.4.11 场景八：坏版本健康确认失败

这是更接近生产事故的验收。

手动操作：

1. 准备一个 `1.1.3-bad` 远端版本，让它缺少首屏必要资源，或让启动后主动不调用 `markActiveVersionHealthy()`。
2. `force_activate` 到这个坏版本。
3. 连续重启超过 `maxPendingHealthBoots`。

通过标准：

- 坏版本进入 pending health。
- 超过阈值后自动回滚到 previous 或 embedded。
- 回滚后应用能正常进入首页。
- 坏版本被标记为 broken，不能反复自动激活。

如果当前示例没有暴露健康确认开关，可以先把这个场景作为半人工验收：临时注释 `markActiveVersionHealthy()` 调用，验完后还原。

### 5.5 真实验收记录建议

真实验收时建议保留以下证据：

- 每个版本的 `project.manifest` / `version.manifest`。
- 本地 HTTP 服务访问日志。
- Cocos native 控制台日志。
- writable 热更新目录截图或压缩包。
- 每个场景前后的 UI 截图。
- 每个场景的 release gate 配置。
- 验收结论和问题清单。

真实验收的通过条件不是“命令成功”，而是：

- 玩家可见内容只在激活后变化。
- 预下载不会影响当前会话和下次启动。
- 激活后 search paths 确实生效。
- 回滚能恢复到 previous 或 embedded。
- 网络失败不会产生半激活版本。
- 版本状态和玩家看到的结果一致。

## 6. 工程接入验收

检查 Cocos start template 是否符合项目接入方式：

| 文件 | 验收点 | 通过标准 |
| --- | --- | --- |
| `assets/resources/config/template-bootstrap.json` | 热更新配置可集中管理 | 能配置 manifest URL、包地址、版本、开关 |
| `assets/scripts/project/template-project-hot-update-executor.ts` | 项目侧可替换执行器 | 真实项目能在这里接自己的发布和下载策略 |
| `assets/scripts/services/template-mock-hot-update-executor.ts` | mock 行为可演示 | 关闭 native 或开发期也能演示流程 |
| `assets/scripts/services/template-bootstrap-config.ts` | 配置类型完整 | hot update config/result/progress 字段能支撑 UI 和流程 |
| `PROJECT-INTEGRATION.zh-CN.md` | 接入步骤清楚 | 说明项目应如何替换配置、执行器和验收项 |
| `INTEGRATION-CHECKLIST.zh-CN.md` | 验收清单完整 | 包含热更关闭、开启、进度、bundle、执行器替换 |

通过标准：

- 项目侧无需修改框架 core 就能替换热更新执行器。
- 业务 UI 只消费进度、状态和错误信息，不依赖 Cocos 原始事件码。
- 预下载、激活、回滚都可以由服务端 release gate 或项目逻辑显式控制。

## 7. API 边界验收

抽查代码时重点确认：

- `src/hot-update/*` 不直接依赖 Cocos native API。
- `adapter/cocos/hot-update/*` 才处理 Cocos native、fileUtils、search paths 和 writable path。
- `applyCocosHotUpdateSearchPaths()` 是启动早期入口。
- `createCocosNativeHotUpdateService()` 是 Cocos native service 创建入口。
- `FLHotUpdateService` 暴露统一业务能力：检查、预下载、激活、回滚、健康确认、release gate、进度事件。

可以用以下命令辅助检查：

```powershell
rg -n "native\.|AssetsManager|fileUtils|searchPaths" src\hot-update adapter\cocos\hot-update adapter\cocos\index.ts
rg -n "createCocosNativeHotUpdateService|applyCocosHotUpdateSearchPaths|FLHotUpdateService|executeReleaseGate" src adapter examples\cocos\cocos-start-template\assets\scripts
```

通过标准：

- Cocos native 细节集中在 adapter 层。
- 业务示例通过框架 API 接入，不绕过框架直接操作 native hot update。

## 8. 验收阻塞项

出现任意一项，建议判定为不通过：

- 基础检查或 Windows native full suite 失败。
- `preload` 行为会立即影响当前运行版本。
- `activate` / `force_activate` 不能正确记录 active 和 previous。
- `rollback` 无法回到 previous、指定版本或 embedded。
- 增量下载误下载未变化资源。
- 失败资源不能进入 retry/resume 逻辑。
- 进度数据无法支撑 UI 展示文件数、字节数、百分比和当前资源。
- Cocos native API 泄漏到框架通用层，导致未来 Unity/Godot 无法复用协议。
- 文档没有说明当前商业化缺口，容易误判为可直接商用上线。

## 9. 可接受的后续项

以下问题不阻塞本次“首轮可接入能力”验收，但需要进入后续 hardening：

- manifest 和资源签名默认强校验。
- 多 CDN、回源、限速、超时和切源策略。
- Android/iOS 真机弱网、杀进程、磁盘满、权限异常矩阵。
- 灰度发布、分区分服、白名单、停服窗口和强更策略模型。
- 远端指标上报规范。
- 二进制 patch / bsdiff。
- 生产发布流水线：生成 manifest、上传 CDN、生成 release gate。

## 10. 验收记录模板

| 项目 | 结果 | 记录 |
| --- | --- | --- |
| 分支和 OSpec 状态 | 通过 / 不通过 |  |
| 文档验收 | 通过 / 不通过 |  |
| 基础检查 | 通过 / 不通过 |  |
| Windows native full suite | 通过 / 不通过 |  |
| 报告抽查 | 通过 / 不通过 |  |
| Cocos start template 接入 | 通过 / 不通过 |  |
| API 边界 | 通过 / 不通过 |  |
| 商业化缺口已确认 | 通过 / 不通过 |  |

## 11. 验收结论

选择一个结论：

### 通过

适用条件：

- 自动化命令全部通过。
- 报告场景符合预期。
- 文档和接入方式可接受。
- 已接受 P0/P1/P2 commercial hardening 作为后续迭代。

结论文本：

```text
验收通过：cocos-native-hot-update 已满足 Cocos native 热更新首轮可接入能力，允许进入后续 hardening 或归档前收口。
```

### 条件通过

适用条件：

- 主链路通过，但存在不影响首轮接入的小问题。
- 问题可以作为后续任务修复。

结论文本：

```text
条件通过：cocos-native-hot-update 主链路可接受，但需要记录以下后续项：<列出问题>。
```

### 不通过

适用条件：

- 出现第 8 节任一阻塞项。

结论文本：

```text
验收不通过：cocos-native-hot-update 存在阻塞项，需修复后重新验收。阻塞项：<列出问题>。
```

## 12. OSpec 后续处理

验收通过后，告诉 Codex：

```text
cocos-native-hot-update 验收通过，按 OSpec 继续处理。
```

之后应完成：

1. 标记 `user_acceptance`。
2. 确认 `commercial_hardening_follow_up` 是保留为后续 change，还是继续在当前 change 里做。
3. 运行：

```powershell
ospec verify changes\active\cocos-native-hot-update
```

4. 如果没有继续开发项，再执行 OSpec finalize/archive 流程。
