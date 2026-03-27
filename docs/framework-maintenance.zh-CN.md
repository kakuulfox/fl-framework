# FL-Framework 架构与维护文档

> 更新时间：2026-03-27
> 适用对象：框架维护者、开发者、接手的 AI

## 1. 这份文档的目标

这份文档用于回答 4 个问题：

1. 当前框架架构怎么组织
2. 为什么采用单入口导出模型
3. 当前已经做了哪些稳定化工作
4. 接下来应该沿着什么方向继续优化

如果是在新电脑或新对话里接手，建议先读这份文档，再读：

- `src/fl-framework-core.ts`
- `src/entries/fl-framework.cocos.ts`
- `gulpfile.js`
- `tests/regression/index.ts`

## 2. 当前架构分层

### 2.1 核心基础层

目录：

- `src/base`
- `src/util`

职责：

- 模块生命周期
- 框架启动与更新调度
- 引用池
- 事件系统
- 异步任务基础设施
- 日志
- 常用结构与类型

### 2.2 功能模块层

目录：

- `src/asset`
- `src/ui`
- `src/entity`
- `src/network`
- `src/http`
- `src/fsm`
- `src/procedure`
- `src/task`
- `src/object-pool`
- `src/localization`
- `src/mvvm`
- `src/event`

职责：

- 暴露引擎无关的公共能力
- 通过 helper / interface 等方式把引擎差异留在边界层

### 2.3 适配器层

目录：

- `adapter/common`
- `adapter/cocos`
- `adapter/unity`
- `adapter/godot`

职责：

- 对接引擎宿主能力
- 提供 bootstrap、helper、bridge
- 把资源 / UI / Entity / 网络能力接入核心模块

### 2.4 入口发布层

目录：

- `src/entries`

职责：

- 为不同构建 profile 提供发布入口
- 控制最终 `.mjs` / `.d.ts` 的公开面

## 3. 单入口导出为什么不能动摇

项目组真实使用方式是：

```ts
import { xxx } from "fl-framework";
```

而不是：

```ts
import { xxx } from "fl-framework/src/xxx";
```

因此维护时的最高优先级不是“目录重构有多漂亮”，而是：

- 根入口是否稳定
- `.d.ts` 是否可消费
- API 文档是否与发布产物一致
- 适配器是否围绕公开契约开发

当前关键文件：

- [fl-framework-core.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework-core.ts)
- [fl-framework.cocos.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entries/fl-framework.cocos.ts)
- [fl-framework.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework.ts)

## 4. 当前导出策略

### 4.1 核心导出

`src/fl-framework-core.ts` 当前负责：

- 公开高频基础能力
- 公开工具结构
- 公开模块命名空间
- 作为适配器和项目层共享的核心权威入口

### 4.2 profile 导出

当前支持：

- `core`
- `cocos`
- `unity`
- `godot`
- `all`

由 `gulpfile.js` 按 `FRAMEWORK_PROFILE` 选择入口文件。

### 4.3 当前边界现状

项目侧导入模型已经统一。

但仓库内部适配器仍存在一部分：

```ts
import { asset, net, ui } from "../../../src/fl-framework-core";
```

这说明：

- 对外契约已经统一
- 仓库内部边界仍有继续收敛空间

后续方向应是：

- 继续强化 `fl-framework-core` 的权威性
- 减少适配器对更深内部路径的依赖
- 必要时建立更明确的 adapter-facing export layer

## 5. 构建链路

当前标准构建命令：

```bash
npm run build-script:cocos
```

其本质是：

```bash
node scripts/run-gulp-build.js cocos
```

### 5.1 当前 `gulp` 顺序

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

### 5.2 当前产物

- `dist/fl-framework.mjs`
- `dist/fl-framework.min.mjs`
- `dist/fl-framework.d.ts`
- `dist/types/**/*`
- `dist/profiles/<profile>/*`

### 5.3 当前文档生成

命令：

```bash
npm run docs:api
```

输出：

- `docs/api`

## 6. 当前自动化约束

### 6.1 JSDoc 约束

脚本：

- `scripts/check-interface-jsdoc.js`

当前要求：

- 接口必须有 JSDoc
- 接口成员必须有中文摘要
- 方法参数必须有 `@param`
- getter / 非 void 返回必须有 `@returns`

维护原则：

- 后续所有新增公共接口都要写中文 JSDoc
- 新增字段、参数、返回说明必须写清楚

### 6.2 乱码约束

脚本：

- `scripts/check-mojibake.js`

当前作用：

- 扫描源码、适配器、文档、脚本、测试中的 replacement character

当前 legacy ignore：

- `src/ui/ui-module.ts`
- `src/entity/entity-module.ts`

这两个文件后续仍值得继续专项清理。

### 6.3 适配器导出约束

脚本：

- `scripts/check-adapter-exports.js`

作用：

- 防止 `adapter/*/index.ts` 的导出目标丢失或路径失效

## 7. 已经落地的重要工作

### 7.1 构建稳定化

已经完成：

- `gulp` 链路全绿
- `rollup` 正常
- `uglify` 正常
- `.d.ts` 正常
- `typedoc` 正常

### 7.2 文档与注释治理

已经完成：

- 中文 JSDoc 清理
- 接口注释自动化检查
- API 文档自动生成
- 文档逐步中文化

### 7.3 关键功能修复

已经完成的重要修复包括：

- HTTP 请求结果与销毁回归补齐
- 网络通道状态、心跳、RPC、关闭回收回归补齐
- UI / Entity 显示或关闭失败时的回滚与回收修复
- 对象池零值配置与边界行为修复
- Procedure 初始化 / 重初始化 / 销毁路径修复
- TaskManager 异常聚合与继续清理修复
- FSM 创建失败、切换失败、销毁失败路径修复
- 默认日志增加时间前缀

### 7.4 编辑器兼容性修复

最近额外处理过一类问题：

- 某些接口成员或类型声明尾部使用逗号
- 构建不一定立刻失败，但编辑器可能报红

当前已经清理这类不稳写法，后续继续新增代码时统一使用分号风格。

## 8. 当前模块状态判断

### 8.1 Cocos adapter

状态判断：

- 当前主线适配器
- 最接近真实项目可直接接入
- 已具备 bootstrap、asset、ui、entity、network 主干能力

接下来应优先验证：

- 真实项目初始化顺序
- 资源组织约定
- UI / Entity 配置注册表
- 默认网络接入顺序

### 8.2 Unity / Godot adapter

状态判断：

- 架构层已对齐
- profile 构建已打通
- 工程级接入验证还不够

维护建议：

- 不要急着“功能上看起来都差不多就算完成”
- 需要结合真实宿主工程继续收口

## 9. 当前最值得继续优化的点

### 9.1 `ui-module.ts` / `entity-module.ts`

优先级：P0

原因：

- 历史包袱重
- 之前有编码遗留
- 逻辑复杂
- 是 UI / Entity 的核心主模块

建议策略：

- 不要整文件重写
- 分段清理
- 每次改完立即跑完整构建

### 9.2 适配器内部导出边界

优先级：P1

方向：

- 继续收敛适配器对内部源码路径的依赖
- 让适配器尽可能围绕公开契约开发

### 9.3 API 分层治理

优先级：P1

方向：

- 区分稳定公共 API
- 区分高级公共 API
- 区分 adapter-facing extension API

注意：

- 不要因为“看起来像内部能力”就贸然删导出
- 真实项目使用数据比主观判断更重要

### 9.4 Unity / Godot 工程验证

优先级：P2

建议重点验证：

- 资源加载桥
- UI 实例化桥
- Entity 实例化桥
- 网络编解码桥
- bootstrap 生命周期

## 10. 推荐给下一位接手者的顺序

### 第一批

1. `docs/framework-maintenance.zh-CN.md`
2. `src/fl-framework-core.ts`
3. `src/entries/fl-framework.cocos.ts`
4. `gulpfile.js`
5. `tests/regression/index.ts`

### 第二批

1. `docs/public-api-usage-matrix.md`
2. `docs/adapter-architecture-convergence.zh-CN.md`
3. `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
4. `adapter/cocos/asset/cocos-asset-helper.ts`
5. `adapter/cocos/ui/*`

## 11. 接手后第一条命令

```bash
npm run build-script:cocos
```

如果不通过，优先排查：

- JSDoc
- 导出缺失
- 乱码
- 回归测试

不要先做大重构。

## 12. 维护原则

### 12.1 不破坏单入口导出模型

### 12.2 不为了目录整洁牺牲发布契约

### 12.3 新增公共接口必须带中文 JSDoc

### 12.4 每次实质改动后都走完整构建

### 12.5 优先小步迭代，避免重写大文件

## 13. 一句话总结

当前 `fl-framework` 最正确的推进方式不是推翻重来，而是：

- 继续稳定公共契约
- 继续清理历史遗留
- 继续增强适配器边界
- 在不破坏项目接入体验的前提下逐步演进
