# Cocos 业务项目级运行验证基线

> 更新时间：2026-03-31
> 适用范围：Cocos Creator 项目接入 `fl-framework` 后，进行业务项目级联调、压测与问题回流
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`

## 1. 文档目的

这份文档不是替代自动化回归，而是给业务项目级验证提供统一基线，解决三个问题：
- 要验证哪些链路
- 验证结果怎么记录
- 发现问题后如何判断是框架问题、接入问题还是项目约束缺失

## 2. 验证范围

本轮 Cocos 业务项目级验证至少覆盖以下链路：
- `bootstrap`
- `asset`
- `ui`
- `entity`
- `network`
- 单入口导入与构建产物使用方式

## 3. 验证前准备

### 3.1 接入前置条件
- 项目侧以 `import { xxx } from "fl-framework"` 方式使用框架
- 已完成 `bootstrapCocosFramework` 或等价装配
- 已配置 `uiRoot`、`entityRoot`、`uiConfigs`、`entityPrefabs`
- 如有网络联调，已提供项目自己的 `NetworkCodec` 或确认使用默认 JSON codec 的验证边界

### 3.2 需要记录的环境信息
- 框架版本或构建日期
- Cocos Creator 版本
- 运行平台
- `assetIdleReleaseSeconds`
- `bundleIdleReleaseSeconds`
- 参与验证的 bundle、UI、Entity、remote 资源名单

### 3.3 推荐打开的调试入口
- `getAssetRecordInfo(assetKey)`
- `getScopeInfo(scopeId)`
- `dumpAssetGraph()`
- `dumpBundleGraph()`
- `dumpDiagnosticsSnapshot()`
- 网络模块当前通道状态查询接口

## 4. 必测场景

### 4.1 启动与导入基线
操作：
- 项目通过单入口导入框架
- 执行 `bootstrapCocosFramework`
- 驱动 `FLFrameworkLaunch.update()`
- 退出场景或关闭游戏时执行 `FLFrameworkLaunch.shutdown()`

期望：
- 不需要依赖源码深路径
- 所有核心模块能够装配成功
- update / shutdown 生命周期行为稳定

### 4.2 UI 高频开关
操作：
- 连续打开/关闭同一 UI 100~300 次
- 覆盖快速点击、关闭中再次打开、打开失败回滚等情况

期望：
- `session scope` 与 `instance scope` 行为正确
- 关闭后不残留异常 owner
- 资源最终进入 `Idle` 或 `Released`
- bundle 最终可进入可卸载态

### 4.3 Entity 高频创建/隐藏/回收
操作：
- 同一实体反复 `show / hide`
- 混合对象池复用与真正淘汰

期望：
- hide 不误释放实例级资源
- 淘汰时会正确释放 `instance scope`
- 不出现 prefab 长期无法回收的问题

### 4.4 动态资源替换
操作：
- 对同一节点反复替换本地图片与 remote 图片
- 覆盖 `SpriteFrame`、atlas、remote 派生场景

期望：
- 旧 lease 会被正确释放
- 旧资源的 `refCount` 不持续累积
- remote 父子资源释放顺序正确

### 4.5 Bundle 进出场景
操作：
- 反复进入/退出依赖临时 bundle 的场景
- 每轮退出后等待超过 `assetIdleReleaseSeconds + bundleIdleReleaseSeconds`

期望：
- 活跃 cache asset 会阻塞 bundle 卸载
- 活跃资源清空后 bundle 可被正常卸载
- `policy / isUnloadable / activeAssetKeys / retainedAssetKeys` 能解释当前状态

### 4.6 网络主链路
操作：
- 建立连接
- 发送通知消息
- 发起 RPC
- 覆盖超时、断线、重连、主动关闭、心跳超时

期望：
- `channel lifecycle` 语义正确
- pending RPC 能按关闭、超时、成功响应正确收口
- 手动关闭不会误判成异常断线

## 5. 缺陷分类标准

### A 类：框架缺陷
判断标准：
- 项目按文档接入仍复现异常
- 同类问题可在最小复现场景稳定重现
- 问题源于框架生命周期、引用治理、导出面或状态机错误

### B 类：项目接入问题
判断标准：
- 未按统一导入、bootstrap、registry 或 scope 约束接入
- 项目绕过框架公开语义，直接操作引擎对象或内部模块
- 项目自定义 codec / resolver / bridge 行为不符合框架约束

### C 类：文档或约束缺失
判断标准：
- 框架行为本身合理，但项目方无法从现有文档中得知正确接入或排查方式
- 需要补 usage guide、handoff、验证清单或 FAQ

### D 类：适配器增强项
判断标准：
- 当前能力可运行，但项目接入成本偏高
- 需要新增更清晰的桥接模板、辅助接口或可视化诊断能力

## 6. 标准排查顺序

### 6.1 资源问题
1. 先看 `getAssetRecordInfo(assetKey)`
2. 再看 `getScopeInfo(scopeId)`
3. 最后看 `dumpBundleGraph()` 与 `dumpDiagnosticsSnapshot()`

### 6.2 UI / Entity 问题
1. 先确认 registry 是否正确
2. 再确认 open / close / hide / recycle 路径是否走了框架公开入口
3. 最后确认 scope 是否按预期释放

### 6.3 网络问题
1. 先看通道状态机
2. 再看 codec / message 注册
3. 最后确认宿主 socket 生命周期桥接是否与框架约束一致

## 7. 验证输出要求

每轮业务项目级验证至少输出：
- 一份验证报告
- 一份缺陷清单
- 如涉及资源问题，附关键 `asset graph / bundle graph / diagnostics snapshot`
- 如涉及网络问题，附连接日志、消息类型、错误码与复现步骤

推荐使用：
- [cocos-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-runtime-validation-report-template.zh-CN.md)

## 8. 通过口径

当以下条件同时满足时，可认为 Cocos 当前接入链路通过一轮业务项目级验证：
- 启动、资源、UI、Entity、网络主链路全部完成至少一轮验证
- 没有未记录来源与结论的悬空问题
- 所有发现的问题都已进入“框架缺陷 / 接入问题 / 文档缺失 / 增强项”之一
- 验证结果已沉淀为文档，而不是只保留在聊天记录里
