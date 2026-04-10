# FL-Framework AI 中文接手入口
> 更新时间：2026-04-07
> 用途：给新的 AI、新电脑或新的维护者在最短路径内理解仓库现状

## 1. 建议在新对话里先发的话

```txt
请先阅读 docs/project-ai-handoff-entry.zh-CN.md、docs/framework-handoff.zh-CN.md、docs/project-usage-guide.zh-CN.md，再继续处理 fl-framework。
```

## 2. 一句话理解仓库

`fl-framework` 是一套与引擎解耦的 TypeScript 游戏框架，目标是通过单入口 `import { xxx } from "fl-framework"` 向项目组提供稳定能力，并通过 Cocos / Unity / Godot 适配层承接不同宿主。

## 3. 先读哪些文档

推荐顺序：
1. [framework-handoff.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md)
2. [project-usage-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)
3. [project/overview.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project/overview.md)
4. [project/architecture.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project/architecture.md)
5. [project/module-map.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project/module-map.md)
6. [project/api-overview.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project/api-overview.md)
7. [architecture-review-2026-04-07.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/architecture-review-2026-04-07.zh-CN.md)
8. [design/default-entry-governance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/default-entry-governance.zh-CN.md)

## 4. 当前仓库的关键信息

- 默认发布策略坚持单入口导入，不让项目侧依赖源码路径
- 默认入口当前仍是 Cocos profile，这是兼容策略，不是长期唯一正确形态
- `profile` 是构建产物概念，不是项目组源码深路径导入概念
- Cocos 是当前最完整、最主要的验证链路
- Unity 已有 `puerts` 示例工程，可作为后续真实验证底座
- Godot 适配层已有结构，但真实项目验证仍不足
- 网络层已具备 RPC `sequence` 语义、超时、关闭清理与兼容旧协议能力
- 资源层已具备加载、持有、释放、诊断、历史保留等完整链路
- `task` 当前仍保留宽边界兼容导出；基础任务设施已新增 `taskInfra` 别名，建议新项目优先使用

## 5. 当前推荐先看的代码

- 核心导出：[src/fl-framework-core.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework-core.ts)
- 默认入口：[src/fl-framework.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework.ts)
- Cocos 入口：[src/entries/fl-framework.cocos.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entries/fl-framework.cocos.ts)
- 资源模块：[src/asset/fl-asset-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/asset/fl-asset-module.ts)
- 网络模块：[src/network/impl/network-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/network/impl/network-module.ts)
- 任务导出：[src/task/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/task/index.ts)
- 任务基础设施别名：[src/task/task-infra.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/task/task-infra.ts)
- Cocos bootstrap：[adapter/cocos/bootstrap/cocos-framework-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/bootstrap/cocos-framework-bootstrap.ts)

## 6. 当前仍值得继续推进的方向

- Unity / Godot 真实项目验证闭环
- 单入口公开导出面继续收敛
- OSpec 文档继续贴近真实仓库
- 编码问题、注释质量、接口文档质量持续清理
- 框架级 bug / 风险体检与回归验证

## 7. 工作方式建议

- 如果是继续做实现，先确认是否已有对应 `spec / plan`
- 如果是继续做优化或排查，优先检查 `gulp` 构建链路中的校验脚本与回归测试
- 如果发现新问题会改变公开 API、模块边界或适配器契约，建议新开 `spec / plan`
