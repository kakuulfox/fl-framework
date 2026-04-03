# Unity 真实项目运行验证基线

> 更新时间：2026-04-01
> 适用范围：Unity 项目接入 `fl-framework` 后，进行真实项目级联调、桥接收口与问题回流
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> 统一执行清单：[adapter-real-project-validation-checklist.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-checklist.zh-CN.md)
> 阻塞记录模板：[runtime-validation-blocker-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-blocker-template.zh-CN.md)

## 1. 文档目的

这份文档用于给 Unity 项目提供统一的真实接入验证基线，重点解决三类问题：
- 先验证哪些链路，才能判断 Unity 适配层是否进入“项目可继续接入”状态
- 验证结果如何记录，避免只停留在临时试验
- 出现问题时，如何区分是框架缺口、宿主桥接问题还是项目接入约束缺失

## 2. 验证范围

本轮 Unity 真实项目验证至少覆盖以下链路：
- `bootstrap`
- `asset bridge / address resolver / release backend`
- `ui`
- `entity`
- `network`
- 单入口导入与构建产物使用方式

## 3. 验证前准备

### 3.1 接入前置条件
- 项目侧以 `import { xxx } from "fl-framework"` 方式使用框架
- 已完成 `bindUnityFrameworkAdapters` 或等价装配
- 已提供 `UnityAssetHelper`、`UnityUICtrlHelper`、`UnityEntityHelper`
- 已明确资源地址语义如何从 `bundleName + assetName` 映射到 `Addressables key`、`AssetBundle key`、`Resources path` 或项目自定义 key
- 如接入资源释放机制，已提供 `UnityAssetReleaseBackend` bridge hooks
- 如接入网络，已确认默认 JSON codec 只作为原型验证，正式协议由项目自定义 codec 补齐

### 3.2 需要记录的环境信息
- 框架版本或构建日期
- Unity 版本
- 运行平台
- 宿主桥接语言形态：`Puerts / QuickJS / Jint / 其它`
- `assetIdleReleaseSeconds`
- `bundleIdleReleaseSeconds`
- 参与验证的资源组、Addressables key、AssetBundle、UI、Entity 名单

### 3.3 推荐打开的调试入口
- `getAssetRecordInfo(assetKey)`
- `getScopeInfo(scopeId)`
- `dumpAssetGraph()`
- `dumpBundleGraph()`
- `dumpDiagnosticsSnapshot()`
- 网络模块当前通道状态查询接口

## 4. 必测场景

### 4.1 启动与单入口导入基线
操作：
- 项目通过单入口导入框架与 Unity 适配器导出
- 执行 `bindUnityFrameworkAdapters`
- 驱动 `FLFrameworkLaunch.update()`
- 退出场景或关闭游戏时执行 `FLFrameworkLaunch.shutdown()`

期望：
- 不依赖仓库源码深路径
- 所有核心模块装配成功
- 启动、update、shutdown 生命周期稳定

### 4.2 资源桥接与地址解析
操作：
- 覆盖普通资源、Prefab、bundle / group、remote 资源加载
- 混合使用默认 `LogicalAssetAddressResolver` 与项目自定义 resolver

期望：
- `bundleName + assetName` 能稳定映射到 Unity 宿主资源键
- `UnityAssetHelper` 对缺失 bridge 实现给出可读错误
- 项目不需要在业务层直接写死 Addressables / AssetBundle / Resources 细节

### 4.3 UI 高频开关
操作：
- 连续打开/关闭同一 UI 100~300 次
- 覆盖关闭中再次打开、打开失败回滚、自定义 `ctrlFactory` 与默认 `UnityUICtrl` 两条路径

期望：
- UI 会被正确挂到 `hostRoot`
- `session scope` 与 `instance scope` 行为正确
- 关闭后不残留异常 owner

### 4.4 Entity 高频创建/隐藏/回收
操作：
- 同一实体反复 `show / hide`
- 混合对象池复用与真正淘汰
- 覆盖父子实体挂接与分离

期望：
- 实体会被正确挂到实体组 `hostRoot`
- hide 不误释放实例级资源
- 淘汰时会正确释放 `instance scope`

### 4.5 资源释放后端与长会话回收
操作：
- 为宿主资源和 bundle/group 提供 retain / release hooks
- 重复加载、关闭、等待 idle window

期望：
- ownership 变化能正确触发宿主 retain / release
- 活跃资源不会被误释放
- 空闲资源最终能进入可回收态

### 4.6 网络主链路
操作：
- 创建 Unity 网络通道
- 覆盖通知消息、RPC、超时、断线、重连、主动关闭
- 覆盖默认 JSON codec 与项目自定义 codec

期望：
- 通道生命周期语义与 core 一致
- pending RPC 在关闭、超时、成功响应时都能正确收口
- 默认 JSON codec 只作为联调基线，不与正式项目协议耦合

## 5. 缺陷分类标准

### A 类：框架缺陷
判断标准：
- 项目按文档接入仍稳定复现
- 问题来自生命周期、ownership、状态机、导出面或公开契约错误

### B 类：宿主桥接问题
判断标准：
- Unity 侧 bridge、resolver、socket 生命周期或对象挂接逻辑不符合框架约束
- 同一问题在宿主桥接实现调整后消失

### C 类：文档或接入约束缺失
判断标准：
- 框架行为本身合理，但项目侧无法从现有文档中得知正确做法

### D 类：适配器增强项
判断标准：
- 当前链路可运行，但缺少更直接的模板、辅助器或可观测性能力

## 6. 标准排查顺序

### 6.1 资源问题
1. 先看 `getAssetRecordInfo(assetKey)`
2. 再看 `getScopeInfo(scopeId)`
3. 最后看 `dumpBundleGraph()` 与 `dumpDiagnosticsSnapshot()`

### 6.2 UI / Entity 问题
1. 先确认 registry 是否正确
2. 再确认 `hostRoot / setParent / setActive / setDepth` 是否按预期桥接
3. 最后确认 scope 是否按预期释放

### 6.3 网络问题
1. 先看通道状态机
2. 再看 codec / message 注册
3. 最后确认宿主 socket 生命周期桥接是否与框架约束一致

## 7. 验证输出要求

每轮 Unity 真实项目验证至少输出：
- 一份验证报告
- 一份缺陷清单
- 如涉及资源问题，附关键 `asset graph / bundle graph / diagnostics snapshot`
- 如涉及网络问题，附通道状态、消息类型、错误码与复现步骤

推荐使用：
- [unity-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-report-template.zh-CN.md)

## 8. 通过口径

当以下条件同时满足时，可认为 Unity 当前适配层通过一轮真实项目验证：
- 启动、资源、UI、Entity、网络主链路全部完成至少一轮验证
- 没有未记录来源与结论的悬空问题
- 所有发现的问题都已进入“框架缺陷 / 宿主桥接问题 / 文档缺失 / 增强项”之一
- 验证结果已沉淀为文档，而不是只保留在聊天记录里
