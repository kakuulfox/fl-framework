---
name: default-entry-governance
title: "默认入口治理说明"
tags: ["docs", "design", "entry", "profile"]
---

# 默认入口治理说明

## 目标

澄清 `fl-framework` 当前默认入口、构建 profile 与项目组导入方式之间的关系，避免后续维护者把它们混为一谈。

## 当前策略

- 默认根入口：[src/fl-framework.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework.ts)
- 当前实现：默认根入口继续导出 Cocos profile
- 原因：已有项目兼容成本最低，且 Cocos 仍是当前最完整的事实验证链路

## 核心原则

- `profile` 是构建概念，不是项目组源码导入概念
- 项目组不应依赖 `src/entries/*` 之类的源码路径
- 项目组最终应统一写法：

```ts
import { xxx } from "fl-framework";
```

- 不同引擎项目拿到不同 profile 产物即可，不要求改业务源码里的导入风格

## 为什么暂时不改默认入口

- 改默认入口会直接触碰既有项目兼容面
- 当前更重要的是继续完成 Unity / Godot 真实项目验证
- 在多 profile 真实使用数据不足前，直接把默认入口改成“更中性”的 facade，收益小于治理成本

## 当前收敛策略

1. 保留默认根入口的兼容行为
2. 持续完善 `dist/profiles/<profile>/` 构建产物治理
3. 在文档中明确“默认入口 = 当前兼容策略，不等于长期唯一正确方案”
4. 待 Unity / Godot 真实项目验证成熟后，再评估是否需要把默认入口切到 profile 驱动 facade

## 对后续维护者的要求

- 不要让项目组直接依赖 `src/entries/*`
- 不要把默认入口是否绑定 Cocos，误解成框架架构层已经重新绑定引擎
- 讨论默认入口调整时，优先评估兼容治理与发布链路，而不是只看源码结构是否“更纯”
