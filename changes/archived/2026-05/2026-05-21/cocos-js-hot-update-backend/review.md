---
feature: cocos-js-hot-update-backend
created: 2026-05-20
status: reviewed
---

## 评审范围

- 新增纯 JS Cocos 热更新后端。
- Cocos start template 后端选择配置。
- 回归测试、构建产物、API 文档和热更 SOP。

## Findings

- [x] 未发现阻塞归档的问题。
- [x] JS backend 已避免 `disabled` / `rollback` / `rollback_to_embedded` 阶段读取 `project.manifest`。
- [x] 资源写入路径经过 normalize 和路径穿越检查，拒绝绝对路径、协议路径和 `..`。
- [x] 下载写入先进入 `_temp`，通过 md5/size 后提交正式 slot；失败不会写 active。
- [x] 保留 `CocosNativeHotUpdateBackend`，默认模板仍使用 `assets-manager`，降低对已验收链路的影响。
- [x] 模板弹窗、进度条、release gate 和版本槽继续复用 `FLHotUpdateService`，没有另起业务状态机。
- [x] JS backend 只把资源文件传输切到 `native.Downloader`，没有恢复 `AssetsManagerEx` 状态机；manifest 读取、diff、release gate、slot 提交和回退仍由 JS backend 单独负责。

## Residual Risk

- Android/iOS 的 JSB 二进制写入、目录 rename、后台杀进程恢复仍需要真实设备专项验收；用户已确认不阻塞当前 change 归档，后续可按新 bug 或平台专项补测。
- 当前 JS 后端明确拒绝 `compressed: true` 的 zip asset；如果未来需要 zip 热更包，需要单独接入解压实现和失败恢复测试。
- CDN 缓存策略仍需要发布侧保证 `version.manifest` freshness；客户端默认追加 `_t` cache buster。
- 磁盘满/写入失败已有接口可注入，但本轮自动化未单独新增 failing fileUtils 用例，建议后续作为平台专项继续扩展。

## 2026-05-21 二次审视补强

- [x] `preload` / `activate` 目标版本已在本地 `ready` / `candidate` / `active` 时，不再重复读取 `project.manifest` 或重新下载资源。
- [x] JS 后端启动检查前会修复已提交但缺失 `state.json` 的 slot，覆盖 `_temp -> slot` 成功后进程崩溃的恢复路径。
- [x] JS 后端启动时探测可靠二进制 IO，不再使用字符串兜底写二进制资源；不支持的平台直接返回 unsupported。
- [x] asset md5/size 校验失败后的重试会对第二次请求追加 cache buster，降低 CDN/浏览器缓存旧资源导致连续失败的概率。
- [x] native 环境资源文件下载优先使用 `native.Downloader`，并配置 `.fl-download` 临时后缀，自动化已覆盖 manifest 仍走 XHR、资源走 native downloader、完成后继续由 JS 后端校验并提交 slot。

## Decision

- [x] 可以进入用户验收。
- [ ] 用户完成真实包验收后再执行 OSpec archive/finalize。
