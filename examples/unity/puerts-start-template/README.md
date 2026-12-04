# Unity PuerTS Start Template

这是仓库内的 Unity + PuerTS 框架接入与验证示例工程。

## 目录结构说明

保留最小可版本化工程目录：
- `Assets`（含 `Samples/TSBehaviour/Resources` 运行时模块与框架 `vendor` 产物）
- `LocalPackages/com.tencent.puerts.core`（本地化 PuerTS 核心包与原生插件）
- `Packages` / `ProjectSettings`
- `Puer-Project`（TypeScript 源码、PuerTS Typing、本地 `libs/fl-framework` 与编译同步脚本）

排除的缓存目录：`Library`、`Logs`、`Temp`、`UserSettings`、`Puer-Project/node_modules`、`Puer-Project/output`。

## 当前接入能力

- `Puer-Project/src/framework-entry.ts`：基于 `UnityFrameworkDriver + UnityAssetHelper + UnityUICtrlHelper + UnityEntityHelper` 完成启动、逐帧 `update`、销毁 `shutdown` 与 `Resources` 资源加载自检。
- `Puer-Project/build-script/framework-vendor.js`：
  1. 自动从仓库 `dist/profiles/unity`（若未构建则回退使用本地 `Puer-Project/libs/fl-framework`）同步主包与全部按需子包（`fl-framework`、`mvvm`、`protobuf`、`profiler`、`hot-update`、`minigame`、`full`）的 `.mjs` / `.min.mjs` / `.d.ts`。
  2. 向 `Assets/Samples/TSBehaviour/Resources/vendor/*.mjs` 自动注入 `text-encoding-shim.mjs`（补齐 PuerTS V8 环境下的 `TextEncoder` / `TextDecoder`）并维护确定性 `.meta` 文件。
- `Puer-Project/src/vendor/*.d.ts`：映射本地 `Puer-Project/libs/fl-framework/*.d.ts`，支持脱离外层 `dist/` 独立进行严格类型检查。

## 构建与校验命令

在框架仓库根目录可直接执行：

```bash
# 1. 构建 Unity profile 产物（或运行 npm run build-script:release）
npm run build-script:unity

# 2. 编译 Puer-Project TypeScript 并同步 Resources/vendor
npm run build:unity-template-ts

# 3. 运行 Unity 模板结构、子包导出、无宿主污染及严格 TS 类型校验门禁
npm run check:unity-template
```

也可以在 `Puer-Project` 目录内独立开发与热重载联调：

```bash
npm install
npm run build:ts
npm run watch:ts
```
