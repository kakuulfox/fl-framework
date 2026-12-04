# FL-Framework AI 中文接手入口
> 更新时间：2026-12-04（对应版本 `v1.5.0`）
> 用途：给新的 AI、新电脑或新的维护者在最短路径内准确理解 `fl-framework` 当前封版状态与工程边界

## 1. 建议在新对话里先发的话

```txt
请先阅读 docs/project-ai-handoff-entry.zh-CN.md、docs/framework-handoff.zh-CN.md、docs/project-usage-guide.zh-CN.md，再继续处理 fl-framework 或接入业务工程。
```

## 2. 一句话理解仓库

`fl-framework` 是一套开启严格空值检查（`strictNullChecks: true`）、零 `eval`/`Function` 动态求值、支持模块化极致 Tree-Shaking 的跨引擎 TypeScript 商业游戏框架，通过 `fl-framework` 主入口与 6 个按需子路径（`mvvm` / `protobuf` / `profiler` / `hot-update` / `minigame` / `full`）统一承接 **Cocos Creator 3.x**、**Godot 4 (GodotJS)**、**Unity (PuerTS)** 与 **微信/抖音等小游戏宿主**。

## 3. 先读哪些文档

推荐顺序：
1. [framework-handoff.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md) — 架构分层、19 个核心模块、6 个子路径与三端模板现状
2. [project-usage-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md) — 业务项目接入规范与各模块推荐用法
3. [build-profiles.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/build-profiles.zh-CN.md) — 5 套构建 Profile、模块化 `esm/` 摇树与示例同步命令
4. [README.md](/E:/project/cocos/workspace/godmud/fl-framework/README.md) — 仓库总览与全量门禁脚本速查

## 4. 当前仓库的关键事实（v1.5.0 封版基线）

- **远端仓库与 CI**：已迁移至 CNB（`https://cnb.cool/godmud-2026/fl-framework`），根目录 [.cnb.yml](/E:/project/cocos/workspace/godmud/fl-framework/.cnb.yml) 已覆盖 `master` 分支 `push` / `pull_request` 及 `v*` 标签发版流水线。
- **核心模块完备（18 个精简主包模块）**：`base`、`event`（支持返回幂等 `dispose` 与 `O(K)` `unsubscribeByOwner`）、`fsm`、`procedure`、`task`/`taskInfra`、`timer`（帧驱动、倍速、暂停、倒计时）、`audio`（5 总线混音、BGM 压栈淡入淡出、人声闪避）、`asset`（`O(1)` 引用计数、作用域自动释放、有界 FIFO 卸载历史）、`objectPool`（按名 LIFO 空闲栈严格 `O(1)` 复用）、`ui`（五层语义栈、弹窗队列、冻结协调器、多列网格与不定高虚拟列表）、`Entity`、`net`（WebSocket + 零拷贝快路径字节流拆包帧器 + `sequence` RPC + 自动重连）、`http`（去重、重试、FIFO 容量上限缓存）、`storage`（多级作用域持久化 + `ResilientStorageBackend` 双槽防坏档与 HMAC-SHA256 防篡改）、`redDot`（分层单趟求值红点树）、`guide`（步骤化新手引导）、`localization`、`diagnostics`。
- **按需子包（7 个）**：`./mvvm`、`./protobuf`（基于 `protobufjs/light` + 纯闭包反射，彻底根除 `new Function`）、`./profiler`、`./hot-update`（Cocos + Godot `.pck`/脚本覆盖 + Unity PuerTS/Bundle/HybridCLR 三端完整热更后端与启动坏包自动回滚）、`./minigame`（跨 `wx`/`tt`/`my`/`qg` 小游戏 HTTP、多实例 SocketTask、StorageSync 与前后台/内存告警绑定）、`./datatable`（强类型只读配表、`O(1)` 主键/唯一/分组索引、跨表外键校验与事务热更新）、`./full`。
- **一体化工程 CLI 与性能门禁**：统一 CLI [fl-framework-cli.cjs](/E:/project/cocos/workspace/godmud/fl-framework/scripts/fl-framework-cli.cjs) 提供 `sync`（自动识别引擎同步产物）、`create`（Godot / Cocos / Unity 商业工程脚手架）、`manifest`（跨端热更清单生成）与 `gen-table`（CSV/TSV/JSON 导表与 TS Schema 代码生成）；`npm run bench` 提供隔离 V8 基准门禁。
- **构建与类型纯净度**：全量开启 `strictNullChecks: true`（含 `tsconfig.test.json` 测试集校验）；非 Cocos Profile 产物 `.d.ts` 完全隔离，无 `cc`、`declare module "godot"`、DOM 或 Node 全局类型污染；`esm/` 目录支持打包器 99.99% 按需摇树。
- **三端示例工程全部具备自动化门禁**：
  - Cocos：`examples/cocos/cocos-start-template`（`npm run check:cocos-template`）
  - Godot：`examples/godot/godot-start-template`（`npm run build:godot-template-js` + `npm run check:godot-commercial`）
  - Unity：`examples/unity/puerts-start-template`（`npm run build:unity-template-ts` + `npm run check:unity-template`）

## 5. 关键源码入口速查

- 核心公共导出：[src/fl-framework-core.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework-core.ts)
- 各引擎 Profile 入口：`src/entries/fl-framework.{core,cocos,godot,unity,all}.ts`
- 按需子包入口：`src/entries/subpaths/fl-framework.{mvvm,protobuf,profiler,hot-update.core,hot-update.cocos,minigame,full}.ts`
- 无动态求值 Protobuf 反射内核：[src/network/extensions/protobuf/protobuf-reflection-runtime.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/network/extensions/protobuf/protobuf-reflection-runtime.ts)
- 小游戏跨宿主适配层：[adapter/minigame/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/minigame/index.ts)
- 回归测试主入口与 v2 套件：[tests/regression/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/tests/regression/index.ts)、[tests/regression/suites/v2-optimizations.suite.ts](/E:/project/cocos/workspace/godmud/fl-framework/tests/regression/suites/v2-optimizations.suite.ts)

## 6. 维护铁律

1. 任何改动合并前必须通过：`npm run typecheck`、`npm run typecheck:test`、`npm run test:regression`、`npm run check:no-eval`。
2. 禁止在运行时或第三方扩展中引入 `eval()` / `new Function()`，确保小游戏与主机平台 100% 过审。
3. 框架内核已处于商业可交付封版态，后续演进应由真实业务工程（如 `godmud`）的具体需求反向驱动，避免脱离业务的过度抽象。
