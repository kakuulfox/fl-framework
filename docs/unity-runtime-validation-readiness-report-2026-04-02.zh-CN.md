# Unity 真实项目验证前置报告（2026-04-02）

> 关联基线：`docs/unity-runtime-validation-baseline.zh-CN.md`
> 关联模板：`docs/unity-runtime-validation-report-template.zh-CN.md`
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> 报告性质：仓库级前置核验，不等于真实项目验证通过

## 1. 报告目的

这份报告用于在缺少 Unity 真实项目样本的前提下，先把仓库内已经具备的接入条件、已完成的自动化保护、以及当前仍阻塞真实联调的输入项明确下来。

它解决的是两个问题：
- 当前 `adapter/unity` 到底是不是还停留在“只看起来能用”的阶段
- 下一步拿到 Unity 项目后，第一轮验证应该直接从哪里开始，而不是重新摸索

## 2. 本轮核验范围

本轮只做仓库级前置核验，不宣称已完成真实项目验证。

实际核验内容包括：
- Unity 单入口导出与 bootstrap 入口是否存在
- Unity 资源桥接模板、资源释放后端、UI / Entity / network helper 是否齐备
- 与 Unity 适配器相关的自动化回归是否存在且可通过
- 当前工作区内是否存在可直接执行的 Unity 项目样本

## 3. 环境信息

- 核验日期：2026-04-02
- 核验人：Codex
- 仓库版本：`package.json` 当前版本 `1.2.2`
- Node.js：`v22.12.0`
- npm：`11.0.0`
- Unity 项目样本：当前工作区内未发现可直接执行的 Unity 工程目录

## 4. 仓库级证据

### 4.1 已存在的 Unity 接入资产

当前仓库内已经具备以下 Unity 接入资产：
- 适配器入口：[adapter/unity/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/index.ts)
- bootstrap 入口：[unity-framework-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/bootstrap/unity-framework-bootstrap.ts)
- 网络创建入口：[unity-network-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/network/unity-network-bootstrap.ts)
- 项目接入 README：[README.md](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/README.md)
- Unity 启动模板：[framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/framework-entry.ts)
- Addressables 桥接模板：[addressables-asset-bridge.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/addressables-asset-bridge.ts)
- 资源释放后端：[unity-asset-release-backend.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/asset/unity-asset-release-backend.ts)

当前结论：
- Unity 不是“只有目录骨架”的状态
- 项目侧需要的 bootstrap、bridge、release backend、helper、模板都已经具备
- 真正缺的是外部 Unity 项目样本和宿主桥接落地

### 4.2 已存在的自动化回归保护

当前回归集中已经覆盖至少以下 Unity 关键契约：
- `framework exports unity adapter namespace`
- `unity adapter missing config throws framework exception`
- `unity asset helper supports partial bridge hooks`
- `unity asset release backend supports partial bridge hooks`
- `bind unity framework adapters installs asset release backend`

回归定义位置：
- [tests/regression/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/tests/regression/index.ts)

当前结论：
- Unity 适配层的核心公开面、资源桥接容错、资源释放后端注入路径已有自动化保护
- 但这些回归仍属于仓库内模拟环境，不能替代 Unity 真实工程联调

### 4.3 构建链验证

本轮已执行：
- `npm run build-script:cocos`

结果：
- `Interface JSDoc check passed.`
- `Adapter export check passed.`
- `Mojibake check passed.`
- `Regression tests passed.`
- `rollup / uglify / buildDts / docsApi` 全部通过

当前结论：
- Unity 适配器相关公开导出、JSDoc、回归、文档生成都没有在本轮出现回退

## 5. 按真实项目基线逐项判断

### 5.1 启动与单入口导入基线

- 仓库级前置状态：已具备
- 证据：
  - [adapter/unity/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/index.ts)
  - [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/framework-entry.ts)
  - `framework exports unity adapter namespace`
- 真实项目执行状态：未执行
- 结论：
  - 已确认框架侧提供稳定入口
  - 仍需在真实 Unity 工程里验证 update / shutdown 生命周期是否按预期驱动

### 5.2 资源桥接与地址解析

- 仓库级前置状态：已具备
- 证据：
  - [unity-asset-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/asset/unity-asset-helper.ts)
  - [addressables-asset-bridge.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/addressables-asset-bridge.ts)
  - `unity asset helper supports partial bridge hooks`
- 真实项目执行状态：未执行
- 结论：
  - 统一资源语义、Addressables 样例桥接、缺失 bridge 的可读错误路径已经具备
  - 仍需真实 Unity 项目验证 `bundleName + assetName -> 宿主 key` 的最终落地

### 5.3 UI 高频开关

- 仓库级前置状态：部分具备
- 证据：
  - [unity-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/ui/unity-ui-ctrl-helper.ts)
  - [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/framework-entry.ts)
- 真实项目执行状态：未执行
- 结论：
  - UI helper、group helper、默认控制器与 hostRoot 接入路径都已具备
  - 高频开关、关闭中重开、宿主挂载细节仍必须在真实 Unity 场景里验证

### 5.4 Entity 高频创建/隐藏/回收

- 仓库级前置状态：部分具备
- 证据：
  - [unity-entity-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/entity/unity-entity-helper.ts)
  - [unity-entity.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/entity/unity-entity.ts)
  - [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/framework-entry.ts)
- 真实项目执行状态：未执行
- 结论：
  - 实体 helper、默认实体实现、group 装配路径已具备
  - 高频 show/hide、父子挂接与对象池淘汰仍必须进入真实 Unity 项目验证

### 5.5 资源释放后端与长会话回收

- 仓库级前置状态：已具备
- 证据：
  - [unity-asset-release-backend.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/asset/unity-asset-release-backend.ts)
  - `unity asset release backend supports partial bridge hooks`
  - `bind unity framework adapters installs asset release backend`
- 真实项目执行状态：未执行
- 结论：
  - ownership -> 宿主 retain / release 的标准注入点已经存在
  - 仍需真实 Unity 项目验证 Addressables Release / AssetBundle Unload / 自定义引用计数是否和框架 idle 释放节奏一致

### 5.6 网络主链路

- 仓库级前置状态：已具备
- 证据：
  - [unity-network-channel-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/network/unity-network-channel-helper.ts)
  - [unity-network-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/network/unity-network-bootstrap.ts)
- 真实项目执行状态：未执行
- 结论：
  - 网络 helper、默认 JSON codec、通道创建入口已具备
  - 仍需真实 Unity 项目验证宿主 socket 生命周期、协议编解码与 RPC 主链路

## 6. 当前阻塞项

### 阻塞项 1：当前工作区内没有 Unity 真实项目样本

- 影响：
  - 无法完成 baseline 中定义的 UI 高频开关、Entity 高频创建/隐藏/回收、资源释放长会话、网络主链路等真实验证
- 当前判断：
  - 这是环境输入缺失，不是框架仓库当前已确认的实现缺陷
- 建议动作：
  - 需要提供一个最小 Unity 接入工程，或在现有项目中按 baseline 执行第一轮验证

### 阻塞项 2：宿主桥接实现仍由项目侧决定

- 影响：
  - Addressables / AssetBundle / Resources 的实际加载释放策略、Socket 生命周期与宿主对象挂载细节，当前无法仅凭仓库代码证明完整可用
- 当前判断：
  - 这是当前架构的正常边界，不应在框架仓库内硬编码具体 Unity 项目规则
- 建议动作：
  - 使用模板文件落第一版 bridge，再按报告模板做首轮项目验证

## 7. 本轮结论

- 总体结论：有条件通过
- 结论解释：
  - Unity 适配层的仓库级就绪度已经达到“项目可继续接入”
  - 但当前不构成“Unity 真实项目验证已完成”的结论
- 是否允许继续推进项目接入：是
- 是否已完成真实项目验证：否
- 下一步唯一有效动作：
  - 拿一个实际 Unity 项目，按 [unity-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-baseline.zh-CN.md) 产出首份真实验证报告

## 8. 推荐执行顺序

1. 用 [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/framework-entry.ts) 建立最小启动入口
2. 用 [addressables-asset-bridge.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/addressables-asset-bridge.ts) 或项目自定义 bridge 接 Addressables / AssetBundle / Resources
3. 给 `bindUnityFrameworkAdapters` 补上 `assetReleaseBackend` 或 `assetReleaseBackendOptions`
4. 先验证启动、资源、UI、Entity
5. 最后验证网络主链路

## 9. 后续回流要求

当拿到真实 Unity 项目并完成第一轮验证后，应至少更新：
- 一份真实项目验证报告
- [framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)
- 如结论发生明显变化，再更新 [framework-handoff.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md)
