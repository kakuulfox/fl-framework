---
name: architecture
title: "fl-framework 架构说明"
tags: ["project", "architecture", "layers"]
---

# 架构说明

## 整体架构

- **项目**：fl-framework
- **架构目标**：核心能力与引擎适配解耦
- **发布约束**：项目侧只依赖 `fl-framework` 单入口，不依赖仓库内部源码路径

框架当前采用“核心层 + 业务模块层 + 适配器层 + 构建入口层”的结构。

## 分层说明

### 核心基础层

主要目录：
- `src/base`
- `src/util`
- `src/core`

主要职责：
- 框架生命周期与模块调度
- 公共异常、数据结构、引用池、日志、异步任务能力
- 被业务模块与适配器复用的底层能力

### 业务模块层

主要目录：
- `src/asset`
- `src/ui`
- `src/entity`
- `src/network`
- `src/http`
- `src/fsm`
- `src/procedure`
- `src/task`
- `src/localization`
- `src/object-pool`
- `src/mvvm`
- `src/event`

主要职责：
- 提供项目侧直接消费的通用能力
- 避免直接依赖具体引擎运行时
- 把引擎差异收敛为 helper / backend / adapter 依赖点

### 适配器层

主要目录：
- `adapter/common`
- `adapter/cocos`
- `adapter/unity`
- `adapter/godot`

主要职责：
- 对接宿主引擎对象模型与生命周期
- 抹平资源地址、UI 控件、实体对象、网络桥接等差异
- 对外继续维持单入口导出，不把内部路径暴露给项目组

### 发布入口层

主要目录：
- `src/fl-framework-core.ts`
- `src/entries/fl-framework.core.ts`
- `src/entries/fl-framework.cocos.ts`
- `src/entries/fl-framework.unity.ts`
- `src/entries/fl-framework.godot.ts`
- `src/entries/fl-framework.all.ts`
- `src/fl-framework.ts`

主要职责：
- 按 profile 组织不同构建入口
- 将核心导出与引擎适配导出组合成最终对外发布面
- 保证 `.d.ts` 与打包产物的导出契约稳定

## 当前关键设计约束

- 对外只暴露单入口，不暴露源码目录导入方式
- 核心模块优先保持引擎无关
- 宿主差异优先在 adapter/helper/backend 层吸收
- 文档、导出面、测试、构建产物需要同步演进，避免“代码改了但契约没收敛”

## 当前架构重点

- Cocos 链路已形成最完整的验证闭环
- 资源释放机制已成为框架主能力之一，不再只是加载辅助能力
- 网络层已进入“可做项目协议桥接”的阶段，而不是只有基础收发
- OSpec 文档当前用于辅助新 AI 或新维护者快速接手，但仍需持续贴近真实仓库状态
