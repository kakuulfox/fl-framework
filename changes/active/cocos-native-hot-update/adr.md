---
name: cocos-native-hot-update-adr
title: "ADR: Cocos 热更新采用 AssetsManager 加版本槽治理"
status: accepted
created: 2026-05-16
---

# ADR: Cocos 热更新采用 AssetsManager 加版本槽治理

## 决策

最终架构采用框架侧热更新协议 + 引擎 adapter 后端。第一轮 Cocos 原生热更新实现采用：

```text
fl-framework HotUpdate Protocol
  + fl-framework Version Slot Store
  + fl-framework Progress / Activation / Rollback Semantics
  + Cocos HotUpdate Backend
      + Cocos native.AssetsManager
      + Boot Search Path Helper
```

不自研完整下载器，也不把热更新塞进现有 `asset` 模块。

## 原因

- `native.AssetsManager` 已经提供 Cocos 原生 manifest 对比、文件级差异下载、进度事件、失败资源重试、版本比较回调和资源校验回调。
- Cocos search path 生效时机早于框架 bootstrap。热更新激活属于启动链路治理，不是普通运行时资源加载。
- 当前 `asset` 模块已经负责 ownership、scope、lease 和 release。如果把热更新下载并入 `asset`，会混淆“资源文件版本”和“运行时资源对象生命周期”。
- 业务最缺的是版本槽、预更新、激活、回滚、健康确认、安全校验和 UI 进度聚合，这些应由框架协议层补齐，adapter 只实现引擎能力映射。

## 备选方案

### 方案 A：直接暴露 `native.AssetsManager`

优点：
- 实现量最小。

缺点：
- 业务侧要重复处理版本槽、预更新、回滚和健康确认。
- UI 需要理解 Cocos 原始事件码。
- 很难统一诊断、测试和后续跨引擎收敛。

结论：不采用。

### 方案 B：完全自研下载器

优点：
- 完全掌控分片、断点、签名和并发策略。

缺点：
- 会绕开 Cocos manifest 与搜索路径生态。
- 需要重新处理大量原生平台边界。
- 第一轮风险和验证成本过高。

结论：不采用。

### 方案 C：AssetsManager + 框架治理层

优点：
- 复用 Cocos 成熟原生能力。
- 框架补齐产品级热更新语义。
- 第一轮能较快在 Cocos adapter 落地。
- 后续可把抽象上移到 core，再接 Unity/Godot。

缺点：
- 断点续传能力仍受 Cocos downloader 和服务端范围请求影响。
- search paths 的启动前接入需要项目或构建模板配合。
- Cocos 原生事件和 manifest 细节仍需要 wrapper 做隔离。

结论：采用。

## 后果

- 必须提供 boot helper，且文档明确它的调用时机。
- Runtime service 需要维护版本槽和健康状态，不能只代理 `AssetsManager`。
- 后续实现测试需要 stub `native.AssetsManager`、`native.EventAssetsManager` 和 `native.fileUtils`。
- Cocos profile 会新增 public API，属于公开 API 变更。
