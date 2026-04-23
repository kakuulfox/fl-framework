---
feature: runtime-profiler-timeline-attribution
created: 2026-04-23
optional_steps:
  - adr
  - api_change_doc
  - code_review
  - design_doc
---

## Review 记录

- [x] 公共 API 已补齐接口 JSDoc，并通过 `checkInterfaceJsDoc`。
- [x] 核心 RuntimeProfilerModule 没有依赖 Cocos 类型，Timeline 与资源归因保持跨引擎协议。
- [x] Cocos 示例仅消费 Snapshot 字段，不把示例 UI 逻辑反向写入框架核心。
- [x] 回归覆盖 Timeline 裁剪/过滤、日志事件化、资源归因 upsert/remove/summary。

## 残余风险

- 本轮只提供协议和缓冲查询能力，尚未给 Asset/UI/Network/Procedure 等模块做自动插桩。
- 资源内存大小仍依赖 adapter 或业务模块上报；框架不会凭空精确计算每个资源的真实占用。