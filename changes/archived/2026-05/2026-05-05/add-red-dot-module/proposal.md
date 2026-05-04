---
name: add-red-dot-module
status: archived
created: 2026-05-05T00:00:00.000Z
affects:
  - src/red-dot
  - src/fl-framework-core.ts
  - tests/regression
  - docs
flags:
  - public_api_change
  - cross_module
  - architecture_change
---

## 背景

游戏红点是商业游戏里长期复杂度很高的通用业务能力。红点刷新来源通常横跨任务、邮件、活动、背包、功能开启、每日重置、登录周期和服务器推送；如果项目侧完全手写，容易形成散落的 `refreshRedDot()` 调用、重复 key、拼写错误和全量刷新性能问题。

同时，红点规则本身是业务逻辑，框架不应该内置具体“任务可领奖”“邮件未读”等判断。框架更适合提供高效、可组合、可调试的红点状态引擎，并让项目通过强类型 key 和规则回调接入业务数据。

用户明确要求避免纯字符串注册，因为裸字符串无法保证唯一性和可维护性。本 change 采用对象化 `RedDotKey` 与 `defineRedDotTree()` 集中声明红点树，框架内部再用稳定 id 做索引、调试和服务端桥接。

## 目标

- 新增 `RedDotModule`，支持红点节点注册、规则注册、dirty 队列刷新、父子聚合、状态查询和 UI 订阅。
- 新增 `defineRedDotKey()` / `defineRedDotTree()`，让业务侧通过对象 key 使用红点，避免公开 API 依赖裸字符串。
- 支持常见刷新来源：数据标签 dirty、登录刷新、定时刷新、服务器/业务直接写入状态、首次查看类规则。
- 保证刷新效率：只刷新 dirty 节点，状态变化才向父链传播，订阅只在变化时触发。
- 对齐导出、文档、技能索引和回归测试。

## 范围

**涉及：**
- `src/red-dot/**`
- `src/fl-framework-core.ts`
- `tests/regression/index.ts`
- `docs/project/module-map.md`
- `docs/project/api-overview.md`
- `docs/api/module-red-dot.md`
- `src/modules/red-dot/SKILL.md`

**不涉及：**
- 具体游戏业务规则实现。
- Cocos/Godot/Unity 视觉控件绑定实现。
- 服务端协议格式约束。
- 持久化后端封装，首次查看类规则通过项目提供的 read/write hook 接入。

## 验收标准

- [ ] 项目侧可以用 `defineRedDotTree()` 声明红点树，并用返回的 key 对象注册规则、标脏和订阅。
- [ ] 重复 key/tree 注册会被框架发现并拒绝。
- [ ] 数据标签、登录、定时和直接写入状态可以触发局部刷新。
- [ ] 父节点能基于子节点高效聚合。
- [ ] TypeScript 编译、回归测试、API 文档生成和 OSpec 验证通过。
