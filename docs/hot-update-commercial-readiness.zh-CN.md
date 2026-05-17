# 热更新模块商业化能力评估与优化清单

## 评估结论

当前热更新模块已经达到“主流网络游戏客户端热更新核心链路”的首轮可接入标准：具备资源对比、文件级增量下载、预更新、显式激活、版本槽、回滚、进度、失败重试/续传桥接、健康确认和 Cocos Windows native 自动化验证。

如果按成熟商业网游热更新平台标准衡量，它还没有完全达标。主要差距集中在安全强制策略、发布流水线、灰度运营、CDN 容灾、多包/分组补丁、二进制差分、跨端真机网络混沌测试和线上观测闭环。

因此本 change 可以提交和推送供验收，但不建议立即归档。优化清单应进入后续 hardening 迭代后再归档。

## 能力对标

| 能力项 | 主流网游期望 | 当前状态 | 结论 |
| --- | --- | --- | --- |
| manifest 版本对比 | local/remote manifest 对比，按 hash/size 识别差异 | Cocos `native.AssetsManager` 已支持 | 达标 |
| 文件级增量 | 只下载差异文件 | Windows native suite 已验证只下载变更资源 | 达标 |
| 预下载 | 更新但不生效，等待厂商开闸 | `preDownload()` 和 `phase: preload` 已支持 | 达标 |
| 显式激活 | 服务端控制版本生效时机 | `activate` / `force_activate` 已支持 | 达标 |
| 回滚 | 上一版本、指定版本、内置包回滚 | 三类回滚已实现并验证 | 达标 |
| 进度条 | 文件数、总大小、百分比、当前资源、速度、剩余时间 | 框架模型已具备，native suite 捕获样本 | 达标 |
| 断点续传 | 中断后复用本地临时文件继续下载 | 框架有稳定 slot 和 resume 桥接，依赖原生下载器/CDN | 部分达标 |
| 失败重试 | 单资源失败后重试 | Cocos `downloadFailedAssets()` 已接入并验证 | 达标 |
| 健康确认 | 激活后自检，失败自动回滚 | pending health 与启动回滚已实现 | 基本达标 |
| 强制签名验签 | manifest 和资源签名默认强制 | 只有 `verifyManifest` / `verifyAsset` 扩展点 | 未完全达标 |
| CDN 容灾 | 多 CDN、重试、回源、限速、熔断 | 未形成框架协议 | 未达标 |
| 灰度发布 | 按渠道、账号、区服、百分比控制 | release gate 可承载，缺少标准策略模型 | 部分达标 |
| 分包/DLC | 按资源组、玩法、清晰度或语言包更新 | 当前以单 manifest 文件级增量为主 | 未达标 |
| 二进制差分 | 大资源支持 patch/bsdiff 降低下载量 | 未实现 | 未达标 |
| 线上观测 | 下载耗时、失败率、版本分布、回滚率上报 | Runtime Profiler 本地诊断已接入，缺少远端指标规范 | 部分达标 |
| 真机矩阵 | Android/iOS/Windows 弱网、断网、磁盘满、杀进程测试 | 已有 Windows native suite，移动端待补 | 部分达标 |
| 发布工具链 | CI 生成 manifest、上传 CDN、输出 release gate | 客户端侧已就绪，服务端/CI 工具链待建设 | 未达标 |

## P0 优化清单

这些项属于商业化上线前必须补齐的能力：

| 项目 | 说明 | 建议落点 |
| --- | --- | --- |
| 默认 manifest 签名验签 | 框架提供签名字段、证书/公钥配置、验签失败硬阻断 | `src/hot-update` + Cocos adapter |
| 资源校验强制策略 | `verifyAsset` 不应只作为可选回调，生产模式应能要求 md5/size 必须匹配 | `HotUpdateBackend` 协议和 Cocos backend |
| 原生包兼容阻断 | `minNativeVersion` / `maxNativeVersion` 不满足时应返回“需要商店更新” | `checkForUpdate()` 结果模型 |
| 发布门控标准字段 | 增加区服、渠道、灰度百分比、白名单、强制更新原因、维护窗口 | `HotUpdateReleaseGate` |
| 远端指标上报规范 | 统一下载开始/完成/失败/激活/回滚/健康确认事件 | diagnostics + 项目埋点桥接 |

## P1 优化清单

这些项决定模块是否能承载更大规模运营：

| 项目 | 说明 | 建议落点 |
| --- | --- | --- |
| 多 CDN 策略 | 支持 CDN 列表、失败切换、超时、重试退避和回源 | adapter backend 协议 |
| 分组更新 | 支持基础包、首屏包、玩法包、语音包、语言包按需更新 | manifest schema + service API |
| 下载调度 | 支持并发、优先级、暂停、恢复、后台静默下载和限速 | `FLHotUpdateService` |
| 移动端真机套件 | Android/iOS 覆盖弱网、断网、杀进程、磁盘满、权限异常 | validation scripts |
| 坏版本自动回滚验证 | 把 pending health 超限回滚纳入 native exe 自动套件 | validation scripts |
| 发布工具脚本 | 生成 manifest、计算 hash/size、上传 CDN、输出 release gate | scripts + docs |

## P2 优化清单

这些项提升下载效率和长期维护能力：

| 项目 | 说明 | 建议落点 |
| --- | --- | --- |
| 二进制差分 | 对大包、脚本 bundle 或纹理包支持 patch/bsdiff | build pipeline + backend |
| 版本清理策略 | 按数量、时间、磁盘占用清理旧 ready/broken slot | `HotUpdateVersionStore` |
| 可视化调试面板 | 展示版本槽、active state、下载队列和最近错误 | Runtime Profiler UI |
| 多引擎后端 | Unity/Godot 实现与 Cocos 同等协议能力 | adapter/unity, adapter/godot |
| 压缩和加密策略 | 支持资源压缩、解密、校验顺序和密钥轮换 | backend + build pipeline |

## 归档判断

本 change 当前状态：

- 客户端核心功能已实现。
- Cocos 示例已接入。
- Windows native 全量验证已通过。
- 框架侧设计、接入文档、总览入口和商业化差距清单已补齐。

归档判断：

- 如果验收标准是“完成首轮 Cocos adapter 热更新接入”，可以进入用户验收。
- 如果验收标准是“达到成熟商业网游热更新平台标准”，不应归档。

本次按用户要求以主流网游标准复核后，结论是不归档，保留 P0/P1/P2 hardening 清单进入后续迭代。
