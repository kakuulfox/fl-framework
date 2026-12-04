# 框架构建 Profile 与按需子路径指南

> 更新时间：2026-12-04（对应版本 `v1.3.0`）

## 1. 设计目标

项目侧始终保持统一、无源码路径耦合的导入方式：

```ts
import { FLFrameworkLaunch, ui, asset, timer, audio } from "fl-framework";
import { installMiniGameAdapters } from "fl-framework/minigame";
import { protobuf } from "fl-framework/protobuf";
```

同时实现四大工程目标：
1. **跨引擎零污染**：不同引擎适配器（Cocos / Godot / Unity）互不混入对方运行时代码与宿主 `.d.ts` 声明。
2. **重型扩展按需拆分**：`mvvm`、`protobuf`、`profiler`、`hot-update`、`minigame` 独立为子路径入口，首包不背负未使用的重模块。
3. **极致 Tree-Shaking**：同时产出单文件 `.mjs`（适配引擎 `import-map` / `DefaultLoader`）与 `preserveModules` 模块化 `esm/` 目录（适配 Rollup / Vite / Webpack / esbuild 打包器）。
4. **100% 零动态代码生成**：全量产物通过 `check:no-eval` 静态门禁，不含任何 `eval()` 或 `new Function()`，微信/抖音小游戏与主机平台直接过审。

---

## 2. 可用 Profile

| Profile | 包含范围 | 典型适用场景 |
| :--- | :--- | :--- |
| `core` | 纯核心层（19 个通用模块，无引擎适配器） | Node/Web 工具链、无头压测客户端、自研引擎或共享战斗逻辑 |
| `cocos` | 核心层 + Cocos Creator 3.x 适配器 | Cocos Creator H5 / 原生 / 微信与抖音小游戏项目（根 `dist/` 默认镜像） |
| `godot` | 核心层 + Godot 4 (GodotJS) 适配器 | Godot 4 桌面 / 移动 / Steam 商业游戏项目 |
| `unity` | 核心层 + Unity (PuerTS) 适配器 | Unity + PuerTS 混合热更游戏项目 |
| `all` | 核心层 + 全部适配器 | 框架内部全量 API 文档生成与跨端对照联调 |

---

## 3. 构建与校验命令

- 单 Profile 构建：
  - `npm run build-script:core`
  - `npm run build-script:cocos`（等价于默认 `npm run build` / `npm run build-script`）
  - `npm run build-script:godot`
  - `npm run build-script:unity`
  - `npm run build-script:all`
- 正式全量多 Profile 发布构建：
  ```bash
  npm run build-script:release
  ```
  串行执行 `core -> unity -> godot -> all -> cocos`，最后将根 `dist/` 恢复为默认 `cocos` 产物，并生成带字节大小与 `sha256` 校验和的 `dist/profiles/manifest.json`。

---

## 4. 产物目录结构

以任意 `<profile>`（如 `dist/profiles/godot/`）为例，每次构建都会产出：

1. **主入口与按需子包单文件产物**（含 `.mjs`、Terser 压缩 `.min.mjs` 与独立 `.d.ts`）：
   - `fl-framework.{mjs,min.mjs,d.ts}` + `fl-framework.internal.d.ts`
   - `mvvm.{mjs,min.mjs,d.ts}`
   - `protobuf.{mjs,min.mjs,d.ts}`（基于 `protobufjs/light` + 纯闭包反射内核，0 `Function`）
   - `profiler.{mjs,min.mjs,d.ts}`
   - `hot-update.{mjs,min.mjs,d.ts}`
   - `minigame.{mjs,min.mjs,d.ts}`
   - `full.{mjs,min.mjs,d.ts}`（聚合包，保留在 `sideEffects` 清单中）
2. **模块化摇树产物目录**：
   - `dist/profiles/<profile>/esm/**`（以及根镜像 `dist/esm/**`）
   - `package.json` 的 `exports["."].bundler` 与 `exports["./profiles/<profile>"].bundler` 自动指向对应 `esm/` 入口；下游使用 Rollup / Vite 仅导入枚举或局部模块时可摇树至数十字节级别。
3. **纯净类型声明保证**：
   - 各非 Cocos Profile 的 `.d.ts` 在 `--lib ES2022 --types [] --strict --skipLibCheck false` 隔离环境下零报错，不泄漏任何 `cc`、`declare module "godot"`、DOM `Blob`/`CloseEvent` 或 Node `Buffer`/`NodeJS.Timeout` 全局类型。

---

## 5. 示例工程同步方式

| 示例工程 | 同步/构建命令 | 自动化验收门禁 |
| :--- | :--- | :--- |
| Cocos (`examples/cocos/cocos-start-template`) | `node examples/cocos/cocos-start-template/scripts/sync-framework.js` | `npm run check:cocos-template` |
| Godot (`examples/godot/godot-start-template`) | 拷贝 `dist/profiles/godot/*` 至 `libs/fl-framework/` 并运行 `npm run build:godot-template-js` | `npm run check:godot-template` & `npm run check:godot-commercial` |
| Unity (`examples/unity/puerts-start-template`) | `npm run build:unity-template-ts`（自动从 `dist/profiles/unity` 同步至 `Puer-Project/libs/fl-framework` 与 `Resources/vendor`） | `npm run check:unity-template` |
