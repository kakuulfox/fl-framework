---
feature: cocos-js-hot-update-backend
created: 2026-05-20
status: reviewed
---

## 风险点

- 远端 manifest 是执行资源更新的控制入口，必须校验 channel/nativeVersion/engineVersion 等业务兼容条件。
- asset key 不能允许 `../`、绝对路径、协议路径写出热更根目录。
- 下载文件必须校验 md5/size 后才能进入正式 slot。
- 写入失败、磁盘不足、提交中断不能污染 active slot。
- CDN 缓存旧 manifest 可能导致玩家停留旧版本或反复回退。
- 回退策略不能被不适用版本误触发。

## 已落实约束

- `CocosJsHotUpdateBackend` 在解析 asset 时拒绝绝对路径、协议路径和 `..`。
- 所有资源先写入 `slots/<version>_temp`，校验成功后再提交为 `slots/<version>`。
- `_temp` 不会进入 search paths；search path 应用会过滤临时目录和 check-cache。
- `disabled`、`rollback`、`rollback_to_embedded` 只读取 `version.manifest`，减少额外网络失败面。
- 默认 manifest 请求追加 cache buster；可通过 `requestCacheBust=false` 关闭。
- 下载器和 fileUtils 可注入，方便模拟网络、写入和校验失败。

## 仍需真实平台验证

- Android/iOS 的 `writeDataToFile` 二进制写入是否完整保留字节。
- `renameFile` 对目录提交的行为；不支持时复制 fallback 是否可靠。
- 后台杀进程、锁屏、弱网、磁盘空间不足时 `_temp` 恢复行为。
- CDN/对象存储的 `version.manifest` 缓存策略。

## 验证

- [x] 路径穿越 manifest 自动化测试。
- [x] md5/size 正常校验与 resume 复用自动化测试。
- [x] rollback gate 版本清单单读自动化测试。
- [x] native 后端回归测试。
- [ ] Android/iOS 真机杀进程、弱网、磁盘异常专项验收。
