---
name: tech-stack
title: "fl-framework 技术栈"
tags: ["project", "tech-stack", "architecture"]
---

# 技术栈

## 核心语言与运行时

- TypeScript
- Node.js

## 构建与产物

- `gulp`
- `typescript` 编译输出
- `rollup` ESM 打包
- `terser` 压缩

## 文档与接口治理

- `typedoc`
- JSDoc 接口注释校验脚本
- OSpec 项目知识文档

## 宿主与适配目标

- Cocos Creator
- Unity
- Godot
- `puerts`（当前 Unity 示例接入方向）

## 验证与质量保障

- 回归测试脚本
- 适配器导出面校验脚本
- 仓库编码/乱码检查脚本
- API 文档生成链路

## 当前使用原则

- 代码层面优先保持引擎无关
- 构建层面按 profile 选择不同入口
- 对外层面维持单入口 `fl-framework`
