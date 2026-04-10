---
name: http
title: "fl-framework http 模块"
tags: ["module", "http", "domain"]
---

# http 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：http
- **路径**：src/http

## 主要职责

- 提供框架统一 HTTP 请求能力与结果封装
- 负责请求去重、请求销毁、中止和结果解析等通用语义
- 保持错误处理下沉到业务层，而不是在框架层直接吞掉业务错误

## API 文档

- [docs/api/module-http.md](../../../docs/api/module-http.md)

## 关键公开能力

- `HttpModule`
- `IHttpModule`
- `HttpBaseRequest`
- `HttpBaseResult`
- HTTP 枚举与请求选项

## 依赖关系

- 上游依赖：`base`、宿主请求实现与序列化能力
- 同层协作：与 `localization`、配置加载、远程文本源等场景协同
- 下游影响：项目远程接口调用、资源拉取和业务错误处理策略

## 测试要求

- 单元测试：覆盖 http 模块核心业务规则和边界分支
- 集成测试：请求中止、重复请求去重、不同 header 隔离和结果解析
- 回归验证：错误传播与 destroy 期间 inflight request 处理

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 项目接入说明：[../../../docs/project-usage-guide.zh-CN.md](../../../docs/project-usage-guide.zh-CN.md)
