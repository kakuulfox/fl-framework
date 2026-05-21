---
feature: cocos-js-hot-update-backend
created: 2026-05-20
---

## 决策

新增纯 JS `CocosJsHotUpdateBackend`，与现有 `CocosNativeHotUpdateBackend` 并存，而不是继续在当前混合实现上打补丁，也不是立即修改 Cocos native/engine。

## 原因

- 当前混合方案已经完成功能验收，但控制面分散，长期维护风险高。
- 修改 native bridge 可以减少重复读取，但仍要维护 Cocos 升级差异。
- 纯 JS 后端能把发布门控、下载计划、错误分类和测试矩阵统一在框架层，适合产品级热更平台继续演进。

## 后果

- 优点: 网络请求、日志、发布策略、失败恢复都可控。
- 缺点: 需要自研并验证 Cocos 原生原本承担的临时目录、续传、校验和恢复能力。
- 约束: 新后端必须并行接入，不能破坏当前已验收 AssetsManager 后端。
