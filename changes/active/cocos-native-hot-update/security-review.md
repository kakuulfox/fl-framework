---
name: cocos-native-hot-update-security-review
title: "Cocos 原生热更新安全与发布约束"
status: draft
created: 2026-05-16
---

# Cocos 原生热更新安全与发布约束

## 1. 威胁模型

热更新会下载并激活可影响脚本和资源加载的文件，因此至少需要防范：

- 降级攻击：把客户端拉回旧的有问题版本。
- 串渠道：prod 客户端误用 staging/dev manifest。
- 错包：native 包版本不兼容却下载了新资源。
- CDN 覆盖：同一版本目录下文件被覆盖导致 hash 不一致。
- 中间人攻击：manifest 或资源被篡改。
- 坏版本循环启动：激活后崩溃，下一次继续加载坏版本。
- 清理误删：清理策略删除 active 或 previous slot，导致无法启动或无法回滚。

## 2. 必须校验

Runtime Service 激活前必须校验：

- `appId` 一致。
- `channel` 一致。
- `nativeVersion` 满足 `minNativeVersion / maxNativeVersion`。
- `engineVersion` 满足当前 Cocos 版本约束。
- remote version 不低于本地 active version，除非显式允许回滚。
- `manifestHash` 与下载后 manifest 内容一致。
- 每个资源文件满足 manifest 中的 hash/size 校验。
- 如果配置了签名，manifest 签名必须通过。

## 3. 签名策略

第一轮 API 保留：

```ts
verifyManifest?: (manifest: CocosHotUpdateManifestInfo) => boolean | Promise<boolean>;
verifyAsset?: (path: string, asset: CocosHotUpdateManifestAsset) => boolean;
```

项目可以先接：
- RSA / ECDSA manifest 签名。
- 内置公钥校验。
- manifestHash 白名单。

框架默认至少执行 channel/nativeVersion/hash/size 校验；签名校验建议在正式项目中开启。

## 4. 服务端发布要求

- 使用 HTTPS。
- 版本目录不可变。
- 发布顺序必须是：资源文件 -> `project.manifest` -> `version.manifest`。
- `version.manifest` 和 `project.manifest` 不应长缓存。
- 资源文件可长缓存，但 URL 必须包含版本或 hash。
- CDN 不得压缩、转码或改写资源文件。
- 支持 `Accept-Ranges`，以保证断点续传能力稳定。
- 不同渠道使用不同路径，并在 manifest 中重复声明 `channel`。

## 5. 激活与健康检查

- 激活新版本时写入 `requiresHealthCheck = true`。
- 游戏进入安全状态后必须调用 `markActiveVersionHealthy()`。
- 如果启动次数超过阈值仍未健康确认，boot helper 可以自动回滚到 previous slot。
- 回滚时不立即删除坏版本，只标记为 `broken`，方便诊断。

## 6. 清理策略

清理时必须保护：

- embedded。
- 当前 active slot。
- previous slot。
- candidate slot。
- 最近 N 个 ready slot。
- 正在下载或可恢复的 slot。

只有 `broken` 且不再被引用、或超过保留数量的旧 ready slot 才可删除。

## 7. 上线前检查清单

- [ ] prod/staging/dev manifest 路径隔离。
- [ ] nativeVersion 兼容策略已配置。
- [ ] manifest hash 或签名校验已启用。
- [ ] 服务端支持范围请求。
- [ ] 首包 main 启动入口已接入 boot helper。
- [ ] 坏版本自动回滚在模拟崩溃场景中验证通过。
- [ ] CDN 发布顺序可保证 manifest 最后生效。
