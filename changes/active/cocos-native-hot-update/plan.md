---
name: cocos-native-hot-update-plan
title: "Cocos 原生热更新实现路线"
status: planned
created: 2026-05-16
---

# Cocos 原生热更新实现路线

## 第一阶段：设计确认

状态：已完成。

产物：
- `proposal.md`
- `design.md`
- `api-change.md`
- `adr.md`
- `security-review.md`
- `plan.md`

目标：
- 明确热更新与现有 `asset` 模块、Cocos bootstrap 和 Cocos profile 的边界。
- 明确文件级增量、预更新、激活、回滚、进度、断点续传和安全校验语义。

## 第二阶段：Cocos adapter 首轮实现

目标文件：
- `src/hot-update/*` 或等价框架协议位置
- `adapter/cocos/hot-update/cocos-hot-update-types.ts`
- `adapter/cocos/hot-update/cocos-hot-update-version-store.ts`
- `adapter/cocos/hot-update/cocos-hot-update-manifest.ts`
- `adapter/cocos/hot-update/cocos-hot-update-boot.ts`
- `adapter/cocos/hot-update/cocos-native-hot-update-service.ts`
- `adapter/cocos/hot-update/index.ts`
- `adapter/cocos/index.ts`

实现顺序：
1. 先落框架侧协议类型、状态、事件和结果对象。
2. 再落纯文件读写的 version store，优先保持引擎无关。
3. 再落 manifest 兼容、版本比较和校验工具。
4. 再落 Cocos boot search paths helper。
5. 最后落 Cocos `native.AssetsManager` backend / runtime service。

## 第三阶段：测试与 stub

目标：
- 不依赖真实 Cocos native 环境也能验证核心状态机。

测试范围：
- 版本比较。
- manifest 元数据解析。
- slot store active/previous/candidate 切换。
- 预更新不污染 active。
- 激活写入 active 并标记 pending health。
- 健康确认后状态变更。
- 回滚到 previous、指定版本、embedded。
- Cocos event 到 progress 的映射。
- 失败资源重试和 resume 状态保留。

## 第四阶段：Cocos 示例与文档

目标：
- 让真实 Cocos 项目知道哪些代码必须放在启动前，哪些代码可以放在框架启动后。

文档范围：
- `adapter/cocos/README.md` 增加热更新章节。
- 示例 `applyCocosHotUpdateSearchPaths()` 调用时机。
- 示例 `createCocosNativeHotUpdateService()`、`preDownload()`、`activateLatestReady()`、`rollback()`。
- 服务端 manifest 发布要求。
- 进度条 UI 消费建议。

## 第五阶段：验证闭环

命令验证：
- `npm run build-script:cocos`
- `npm run check:adapter`
- `npm run test:regression`
- `ospec verify changes/active/cocos-native-hot-update`

手工验证：
- Cocos native 模拟器：无更新。
- Cocos native 模拟器：文件级增量更新。
- Cocos native 模拟器：预更新后不生效，激活重启后生效。
- Cocos native 模拟器：下载中断后继续。
- Cocos native 模拟器：坏版本自动回滚。

## 第六阶段：后续增强

不进入首轮实现：
- 二进制 patch / bsdiff。
- 分资源组更新。
- 多 CDN fallback。
- 灰度和 AB 发布策略。
- Unity / Godot hot-update backend。
- 图形化热更新调试面板。
