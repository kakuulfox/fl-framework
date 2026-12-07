---
name: tech-stack
title: "fl-framework 技术栈"
tags: ["project", "tech-stack", "architecture"]
---

# 技术栈与质量门禁

> 返回 [文档中心总导航](../README.md) · [项目概览](overview.md)

## 1. 核心语言与编译标准

- **TypeScript `5.8`**：全仓库强制开启 `strictNullChecks: true`，零 `eval` / 零 `Function` 动态代码生成
- **Node.js `20 LTS`**：构建流水线、CLI 工程脚手架、离线导表与 V8 微基准运行环境

## 2. 构建与打包管线

- **`gulp` + `rollup` + `terser`**：构建 5 套隔离 Profile（`core / cocos / godot / unity / all`），同时产出单文件 `.mjs/.min.mjs` 与支持 `"bundler"` 摇树的 `esm/` 目录
- **`dts-bundle-generator`**：按 Profile 生成零宿主全局污染的独立 `.d.ts` 类型声明
- **`typedoc`**：自动生成静态 HTML API 参考文档（`docs/api/index.html`）

## 3. 目标宿主平台

- **Cocos Creator `3.8+`**（Web / Native / 小游戏）
- **Godot `4.2+`**（GodotJS）
- **Unity `2021.3+`**（PuerTS + Resources / Addressables / HybridCLR）
- **小游戏宿主**：微信（`wx`）、抖音（`tt`）、支付宝（`my`）、快游戏（`qg`）

## 4. 持续集成与质量门禁 (`.cnb.yml`)

- CNB 云原生构建全自动验证 + GitHub 全量历史与 Tag 自动镜像备份
- 200+ 项运行时回归测试（`npm run test:regression`）
- 公开接口中文 JSDoc 校验（`npm run check:jsdoc`）与适配器导出边界校验（`npm run check:adapter`）
- 小游戏合规无动态代码扫描（`npm run check:no-eval`）与 Profile 导出契约校验（`npm run check:release-profiles`）
- 隔离 V8 热路径性能门禁（`npm run bench -- --check`）与三端商业启动模板集成校验
