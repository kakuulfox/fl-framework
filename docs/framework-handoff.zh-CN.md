# FL-Framework 架构总览与接手文档

> 更新时间：2026-03-27
> 适用场景：给新的 AI / 新电脑 / 新同事快速接手 `fl-framework` 仓库，理解当前架构、导出策略、构建方式、适配器状态与下一步优化方向。

## 1. 文档目的

这份文档现在作为总入口索引使用，建议配合下面两份拆分文档一起看：

- [面向项目组的使用文档](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)
- [面向维护者 / AI 的架构与维护文档](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-maintenance.zh-CN.md)

这份文档本身保留“总览 + 接手说明”职责。

它不是单纯的“使用手册”，而是当前仓库的：

- 架构说明书
- 公开 API 思路说明书
- 构建与发布说明书
- 当前优化进度记录
- 下一阶段接手路线图

如果明天在新电脑上开启新对话，建议直接把这份文档发给下一个 AI，并附上一句：

```txt
请先完整阅读 docs/framework-handoff.zh-CN.md，再继续优化 fl-framework。
```

## 2. 一句话总结框架定位

`fl-framework` 是一个**与具体引擎解耦的 TypeScript 游戏框架核心层**，目标是：

- 核心逻辑尽量不依赖具体引擎
- 通过适配器接入 Cocos / Unity / Godot 等引擎
- 对项目组始终提供统一导入方式：

```ts
import { xxx } from "fl-framework";
```

项目侧最终不会拿到源码，而是只拿到：

- 一份压缩后的运行时包
- 一份 `.d.ts`
- 一套 API 文档

这决定了当前架构的一个核心原则：

- **单入口导出比源码目录结构更重要**

## 3. 当前总体架构

框架现在可以分成 4 层理解。

### 3.1 核心基础层

目录：`src/base`、`src/util`

职责：

- 框架启动与模块管理
- 异步任务队列
- 事件机制
- 引用池
- 单例 / 基础类型
- 常用数据结构
- 日志

代表类型：

- `FLFrameworkLaunch`
- `FLFrameworkModule`
- `ReferencePool`
- `FCEventHandler`
- `FLLogger`
- `Queue`
- `Stack`
- `FLFrameworkLinkedList`

### 3.2 业务子系统层

目录：`src/asset`、`src/ui`、`src/entity`、`src/network`、`src/http`、`src/fsm`、`src/procedure`、`src/task`、`src/localization`、`src/object-pool`、`src/mvvm`、`src/event`

职责：

- 提供可直接给项目层使用的通用模块
- 维持“核心逻辑不依赖具体引擎”
- 把引擎差异留给 helper / adapter 侧

### 3.3 适配扩展层

目录：`adapter/common`、`adapter/cocos`、`adapter/unity`、`adapter/godot`

职责：

- 对接具体引擎运行时
- 把资源、UI、实体、网络等宿主能力桥接到核心模块
- 抹平不同引擎的资源地址、节点挂载、网络通道等差异

### 3.4 发布入口层

目录：`src/entries`

职责：

- 根据构建 profile 选择导出哪些模块
- 保持项目侧始终只从 `fl-framework` 导入

当前入口设计：

- `src/fl-framework-core.ts`：核心公开导出，不带引擎适配器
- `src/entries/fl-framework.core.ts`：核心构建入口
- `src/entries/fl-framework.cocos.ts`：核心 + Cocos 适配器
- `src/entries/fl-framework.unity.ts`：核心 + Unity 适配器
- `src/entries/fl-framework.godot.ts`：核心 + Godot 适配器
- `src/entries/fl-framework.all.ts`：核心 + 全部适配器
- `src/fl-framework.ts`：当前默认指向 `cocos` 入口

## 4. 为什么坚持单入口导出

这是当前仓库最重要的设计决策之一。

### 4.1 原因

项目组实际接入时不会使用源码目录，也不会写：

```ts
import { UIModule } from "fl-framework/src/ui/ui-module";
```

他们只会写：

```ts
import { ui, net, asset, FLFrameworkLaunch } from "fl-framework";
```

因此框架设计的第一优先级不是“内部目录看起来多优雅”，而是：

- 最终发给项目组的 `.d.ts` 是否稳定
- 根入口是否足够权威
- 项目侧是否不需要关心内部文件路径

### 4.2 当前导出策略

核心导出文件是：

- [src/fl-framework-core.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework-core.ts)

它当前负责：

- 导出高频基础类
- 导出各个子系统命名空间
- 导出部分通用工具与 helper

命名空间风格示例：

```ts
import { asset, net, ui, Entity, task } from "fl-framework";
```

### 4.3 当前适配器侧的现实情况

仓库内部的适配器代码目前仍然存在这种写法：

```ts
import { asset, net, ui } from "../../../src/fl-framework-core";
```

这不是项目侧导入方式，而是**仓库内部开发阶段的相对路径依赖**。

当前判断：

- 对外发布层面：单入口策略已经成立
- 仓库内部适配器层：仍有继续收敛边界的空间

后续优化方向不是让项目侧改成多路径导入，而是：

- 继续让发布产物只有一个权威入口
- 仓库内部逐步减少对 `src/**/具体文件` 的深路径依赖
- 尽量通过 `src/fl-framework-core.ts` 或适配扩展层暴露稳定契约

## 5. 目录速览

### 5.1 核心源码

- `src/base`：基础设施层
- `src/util`：常用工具结构
- `src/asset`：资源模块
- `src/ui`：UI 模块
- `src/entity`：实体模块
- `src/network`：网络模块
- `src/http`：HTTP 模块
- `src/fsm`：状态机模块
- `src/procedure`：流程模块
- `src/task`：任务模块
- `src/object-pool`：对象池模块
- `src/localization`：本地化模块
- `src/mvvm`：MVVM 绑定模块
- `src/event`：事件模块
- `src/helper`：辅助工具层

### 5.2 适配器源码

- `adapter/common`：跨引擎共享的适配逻辑
- `adapter/cocos`：Cocos 适配器
- `adapter/unity`：Unity 适配器
- `adapter/godot`：Godot 适配器

### 5.3 工具链与测试

- `gulpfile.js`：构建主链路
- `scripts/check-interface-jsdoc.js`：接口 JSDoc 校验
- `scripts/check-adapter-exports.js`：适配器导出校验
- `scripts/check-mojibake.js`：乱码检测
- `scripts/run-regression-tests.js`：回归测试入口
- `tests/regression/index.ts`：主要回归测试集合

### 5.4 文档

- `docs/api`：自动生成 API 文档
- `docs/build-profiles.zh-CN.md`：构建 profile 说明
- `docs/adapter-architecture-convergence.zh-CN.md`：适配器架构收敛说明
- `docs/public-api-usage-matrix.md`：公共 API 使用矩阵
- `docs/engine-bootstrap-templates.zh-CN.md`：引擎启动模板

## 6. 各模块职责总览

这部分用于让新的 AI 快速理解“每个目录在系统里的地位”，不需要先细读所有代码。

### 6.1 `base`

定位：整个框架的基础设施底座。

包含能力：

- 模块生命周期
- 框架启动与更新循环
- 引用池
- 事件分发
- 异步任务链
- 日志
- 常用基础类型

建议优先关注：

- `FLFrameworkLaunch`
- `FLFrameworkModule`
- `ReferencePool`
- `FLLogger`
- `FCEventHandler`

### 6.2 `asset`

定位：统一资源加载抽象层。

核心思想：

- 核心层只关心“加载资源 / 加载预制体 / 加载 bundle / 远程资源”
- 具体资源系统由引擎 helper 实现

当前重要点：

- 已引入逻辑资源地址解析能力
- 使用 `bundleName + assetName` 作为逻辑入参
- 通过 `adapter/common/asset-address-resolver` 抹平引擎差异

### 6.3 `ui`

定位：统一 UI 打开、关闭、分组、缓存、回收逻辑。

职责：

- UI 组管理
- 打开 / 关闭 / 销毁 UI
- 与对象池协作
- 与资源模块协作
- 对接具体引擎的 UI 控制器与节点宿主

### 6.4 `entity`

定位：统一实体创建、显示、隐藏、销毁、分组与缓存逻辑。

职责与 `ui` 类似，但针对游戏实体。

当前重要点：

- 已支持 prefab 加载配置映射
- 已修复显示失败时的回滚 / 资源与实例池一致性问题

### 6.5 `network`

定位：网络通道、消息发送、消息接收、RPC、心跳、错误码管理。

当前能力重点：

- 通道状态管理
- 连接 / 关闭生命周期
- RPC 超时处理
- 心跳超时关闭
- pending 请求在通道关闭时回收

当前状态：

- 核心网络层已经具备可用基础能力
- Cocos / Unity / Godot 都有适配 helper
- 真实项目优先应以 Cocos 侧链路继续验证

### 6.6 `http`

定位：HTTP 请求模块。

当前设计原则：

- HTTP 层不应直接吞业务错误
- 请求失败信息要尽量传回业务层处理

这是之前已经明确过的一项设计方向，后续继续优化时不要再走“底层直接 throw 终止业务流程”的老路。

### 6.7 `fsm`

定位：有限状态机模块。

职责：

- 创建状态机
- 状态切换
- 状态数据存取
- 状态机生命周期管理

近期已完成的重要修复：

- 语义键查找与销毁行为修正
- 创建失败时引用释放
- 启动 / 切换失败时恢复前一状态
- 销毁失败时仍清理映射与引用池状态

### 6.8 `procedure`

定位：基于 `fsm` 构建的流程管理层。

职责：

- 初始化流程集合
- 启动主流程
- 获取当前流程
- 销毁时释放底层状态机

### 6.9 `task`

定位：轻量级任务管理模块。

职责：

- 创建任务
- 按优先级插入
- 更新执行
- 取消任务
- 销毁时统一释放

近期已完成的重要修复：

- 任务更新异常后继续完成回收
- 取消全部任务时聚合异常
- 销毁时即便取消过程报错仍继续释放

### 6.10 `object-pool`

定位：对象池与实例池管理层。

职责：

- 注册对象
- Spawn / Unspawn
- 自动释放
- 与 UI / Entity 配合做缓存复用

### 6.11 `localization`

定位：本地化文本管理层。

职责：

- 多语言文本存储
- 语言切换事件
- 存储恢复
- 远程文本源 / JSON 文本源接入

### 6.12 `mvvm`

定位：MVVM 数据绑定层。

当前状态：

- 已接入绑定与手动释放相关能力
- 回归测试已覆盖一部分订阅索引清理

## 7. 适配器架构说明

### 7.1 当前适配器目标

适配器的目标不是复制一套核心框架，而是提供：

- 资源加载桥
- UI 宿主桥
- 实体宿主桥
- 网络宿主桥
- 框架启动模板

### 7.2 `adapter/common`

当前最重要的跨引擎抽象之一是：

- 逻辑资源地址解析器

意义：

- Cocos、Unity、Godot 的资源系统并不完全一致
- 不能把某个引擎的“bundle / addressable / path”模型硬编码到核心层
- 因此核心层只接收逻辑地址，适配层负责映射到宿主引擎真实地址

### 7.3 Cocos 适配器

目录：`adapter/cocos`

当前定位：

- 当前仓库默认构建 profile
- 当前最接近真实项目接入路径
- 已具备 bootstrap、asset、ui、entity、network 等主干能力

关键文件：

- `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
- `adapter/cocos/asset/cocos-asset-helper.ts`
- `adapter/cocos/ui/*`
- `adapter/cocos/entity/*`
- `adapter/cocos/network/*`

当前判断：

- Cocos 是当前主线适配器
- 后续应继续优先按真实项目初始化顺序和资源组织方式做验证

### 7.4 Unity / Godot 适配器

目录：

- `adapter/unity`
- `adapter/godot`

当前定位：

- 已建立与核心层兼容的适配形态
- 已有 profile 构建支持
- 已有部分 helper / bootstrap / network 桥接代码
- 仍需要更多真实引擎工程验证

较稳妥的判断是：

- 它们目前更接近“架构对齐 + 桥接接口完成”
- 与 Cocos 相比，工程级验证深度还不够

## 8. 资源地址模型的关键设计

这是多引擎框架里非常关键的一点。

### 8.1 问题背景

Cocos 常见资源模型偏向：

- `bundleName + assetPath`

Unity / Godot 在真实项目中未必完全一样。

### 8.2 当前思路

不要把某个引擎的资源组织方式直接上升为核心协议。

核心层只保留逻辑概念：

- `bundleName`
- `assetName`
- `operation`

然后交给适配器层解析为宿主引擎可执行的真实地址。

### 8.3 价值

这样做的好处：

- 核心模块不被 Cocos 模型绑死
- Unity / Godot 以后可以自己决定如何映射
- 项目层依然拿到统一 API

## 9. 构建、发布与文档生成

### 9.1 构建主链路

当前必须走 `gulp` 链路。

常用命令：

```bash
npm run build-script:cocos
```

这条命令会调用：

```bash
node scripts/run-gulp-build.js cocos
```

### 9.2 `gulp` 当前流程

当前 `build` 任务顺序如下：

1. `checkInterfaceJsDoc`
2. `checkAdapterExports`
3. `checkMojibake`
4. `buildJs`
5. `regressionTest`
6. `cleanLegacyArtifacts`
7. `rollup`
8. `uglify`
9. `buildDts`
10. `docsApi`

### 9.3 构建 profile

支持：

- `core`
- `cocos`
- `unity`
- `godot`
- `all`

常用命令：

```bash
npm run build-script:core
npm run build-script:cocos
npm run build-script:unity
npm run build-script:godot
npm run build-script:all
npm run build-script:release
```

### 9.4 产物结构

根目录发布产物：

- `dist/fl-framework.mjs`
- `dist/fl-framework.min.mjs`
- `dist/fl-framework.d.ts`
- `dist/types/**/*`

同时会保留 profile 产物：

- `dist/profiles/<profile>/*`

### 9.5 API 文档

自动生成命令：

```bash
npm run docs:api
```

输出目录：

- `docs/api`

当前 `typedoc.json` 已做过适配，重要点有：

- `validation.notExported = false`
- `readme = none`
- 入口按 profile 动态传入

## 10. 当前自动化约束

这是未来继续改代码时必须遵守的几条“硬规则”。

### 10.1 接口 JSDoc 检查

脚本：

- `scripts/check-interface-jsdoc.js`

当前约束：

- `interface` 必须有 JSDoc
- `interface` 成员必须有 JSDoc
- 摘要必须包含中文
- 方法参数必须补 `@param`
- Getter / 非 `void` 返回成员需要 `@returns`

### 10.2 乱码检查

脚本：

- `scripts/check-mojibake.js`

当前策略：

- 扫描 `src`、`adapter`、`docs`、`scripts`、`tests` 等文本文件
- 检测 replacement character
- `src/ui/ui-module.ts`
- `src/entity/entity-module.ts`

这两个文件目前仍在 legacy ignore 中，说明：

- 这里以前出现过历史编码问题
- 后续如果继续做深度清理，可以优先处理它们

### 10.3 适配器导出检查

脚本：

- `scripts/check-adapter-exports.js`

意义：

- 防止 `adapter/*/index.ts` 里导出不存在的文件

## 11. 当前已经完成的重要优化

以下内容已经不是“计划”，而是当前仓库里已经落地的状态。

### 11.1 构建链路稳定化

已完成：

- `gulp` 全链路可用
- `rollup` 正常产出
- `uglify` 正常产出
- `.d.ts` 构建正常
- `typedoc` API 文档自动生成正常

### 11.2 文档质量治理

已完成：

- 公共接口 JSDoc 自动检查
- 乱码自动检查
- 中文注释与接口注释大规模清理
- API 文档可直接生成

### 11.3 核心模块回归修复

已完成的重要修复包括：

- HTTP 结果解析与销毁行为测试补齐
- 网络通道状态、心跳、RPC 超时、关闭回收等回归测试补齐
- UI / Entity 打开失败和关闭失败时的回滚、回收逻辑修复
- 对象池零值配置、重复注册、重复反注册等边界修复
- Procedure 重初始化 / 销毁行为修复
- TaskManager 更新、取消、销毁的异常聚合与继续执行修复
- FSM 语义键、创建失败回滚、切换失败回滚修复
- FSM 销毁失败时仍清理映射与引用计数修复

### 11.4 日志增强

默认控制台日志已经带上时间前缀。

这意味着：

- 不注入自定义 logger 时，也能直接看到带时间的日志
- 项目层仍可替换成自己的日志实现

## 12. 当前已知风险与架构优化点

这部分是给下一个 AI 继续推进时用的，不代表这些地方一定有 bug，而是它们仍然值得优先审查。

### 12.1 `ui-module.ts` / `entity-module.ts` 仍需继续清理

原因：

- 这两个文件历史上较复杂
- 乱码检查目前对它们有 legacy ignore
- 它们又是 UI / Entity 的主干实现

建议：

- 后续单独做一次“只针对 UI / Entity 主模块”的编码与注释清理
- 每改一段就跑一次完整构建，避免大面积误伤

### 12.2 适配器内部边界仍可继续收敛

虽然项目侧已经统一为：

```ts
import { xxx } from "fl-framework";
```

但仓库内部适配器仍有一部分相对路径依赖核心源码。

后续可以继续优化为：

- 尽量依赖 `src/fl-framework-core.ts`
- 或建立更明确的 adapter-facing export layer

### 12.3 Unity / Godot 仍需真实工程验证

当前构建与接口层面已经对齐，但真实工程侧仍建议重点验证：

- 资源加载
- UI 宿主创建
- 实体宿主挂载
- 网络消息编解码
- bootstrap 初始化顺序

### 12.4 `fsm.ts` / `fsm-base.ts` 等老文件风格仍不完全统一

问题不一定是功能错误，而是：

- 注释风格不统一
- 老式命名与新规范混杂
- 可读性仍有提升空间

### 12.5 API 分层仍可进一步治理

当前很多基础能力虽然“看起来像内部实现”，但实际上项目层很可能会用。

因此不要贸然删导出。

更合理的方向是：

- 标记哪些是稳定公共 API
- 标记哪些是高级公共 API
- 标记哪些是 adapter-facing extension API

## 13. 推荐给下一个 AI 的接手顺序

### 13.1 第一批必读文件

1. `docs/framework-handoff.zh-CN.md`
2. `src/fl-framework-core.ts`
3. `src/entries/fl-framework.cocos.ts`
4. `gulpfile.js`
5. `tests/regression/index.ts`

### 13.2 第二批建议阅读

1. `docs/build-profiles.zh-CN.md`
2. `docs/public-api-usage-matrix.md`
3. `docs/adapter-architecture-convergence.zh-CN.md`
4. `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
5. `adapter/cocos/asset/cocos-asset-helper.ts`

### 13.3 接手后建议先执行的命令

```bash
npm run build-script:cocos
```

如果这条命令不通过，优先修：

- JSDoc
- 导出缺失
- 乱码
- 回归测试

不要先急着做大改。

## 14. 下一阶段推荐路线图

这里按优先级给出建议。

### P0

1. 继续清理 `src/ui/ui-module.ts` 与 `src/entity/entity-module.ts` 的历史编码与注释问题
2. 继续给公共实现类补完整中文 JSDoc，尤其是高频对外类型
3. 保持 `npm run build-script:cocos` 持续全绿

### P1

1. 继续验证 Cocos adapter 在真实项目初始化顺序下的可用性
2. 审查 `bootstrap -> asset -> ui/entity -> network` 的默认接入流程是否还缺约束
3. 检查导出层是否还存在明显冗余或缺项

### P2

1. 让 Unity / Godot adapter 继续向“真实可接项目”推进
2. 建立更明确的 adapter-facing export layer
3. 给 API 文档增加“稳定 / 高级 / 适配扩展”层级标签

## 15. 给下一位接手者的工作原则

### 15.1 不要破坏单入口导出模型

项目侧的目标导入方式始终是：

```ts
import { xxx } from "fl-framework";
```

### 15.2 不要只盯目录整洁，忽略发布契约

这个仓库的核心价值不是源码目录“像不像一个漂亮 monorepo”，而是：

- 发布出去的 `.d.ts` 是否稳定
- 项目组是否能无脑导入
- 多引擎适配是否还能继续扩展

### 15.3 每次大改都要走完整构建

必须至少执行：

```bash
npm run build-script:cocos
```

### 15.4 新增接口必须有中文 JSDoc

尤其是：

- `interface`
- 公共类
- 公共方法
- 公共字段 / getter

至少要写清楚：

- 这是什么
- 参数是什么
- 返回什么

### 15.5 遇到历史文件时优先小步迭代

像 `ui-module.ts`、`entity-module.ts` 这类老文件不要一次性重写整文件。

更稳妥的策略是：

- 分段清理
- 每次改完立即构建
- 用回归测试兜底

## 16. 最后一句总结

当前 `fl-framework` 的方向是对的：

- 核心层与引擎解耦
- 单入口导出策略成立
- build / test / docs 自动化已经成型
- Cocos 适配器是当前主线
- Unity / Godot 适配器已具备继续推进的架构基础

接下来最重要的不是推翻重来，而是：

- 稳定公共契约
- 继续清理历史遗留
- 让适配器边界更清晰
- 在不破坏项目侧接入体验的前提下持续演进
