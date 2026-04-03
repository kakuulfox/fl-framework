# Unity / Godot 真实项目验证统一执行清单

> 更新时间：2026-04-03
> 关联 Spec：[adapter-real-project-validation-follow-up-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-spec.zh-CN.md)
> 关联 Plan：[adapter-real-project-validation-follow-up-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-plan.zh-CN.md)
> 使用方式：拿到 Unity 或 Godot 真实项目后，先过这份清单，再执行对应引擎的 baseline 与 report template

## 1. 文档目的

这份清单用于把 Unity / Godot 真实项目验证执行前、中、后的动作统一起来，解决三个问题：
- 不再依赖聊天记录才能知道下一步怎么做
- 不再把 readiness 报告误当成真实项目验证完成
- 缺少输入时能留下结构化阻塞记录，而不是只写“待继续”

## 2. 适用范围

- Unity 首轮真实项目接入验证
- Godot 首轮真实项目接入验证
- 后续任何一轮重复验证、回归验证或问题复核

## 3. 执行前检查

### 3.1 项目输入检查
- [ ] 已提供真实项目路径
- [ ] 已确认项目可运行，而不是只有空目录
- [ ] 已确认框架接入方式仍为 `import { xxx } from "fl-framework"`
- [ ] 已确认当前项目使用的宿主 bridge 方案
- [ ] 已确认项目负责人或验证执行人

### 3.2 引擎特定前提

Unity：
- [ ] 已确认 Unity 版本
- [ ] 已确认 `puerts` 或等价运行桥已就绪
- [ ] 已确认 Addressables / AssetBundle / Resources 的实际使用方式
- [ ] 已确认资源地址语义如何从 `bundleName + assetName` 映射到宿主 key

Godot：
- [ ] 已确认 Godot 版本
- [ ] 已确认 GDScript / C# / Native 扩展的宿主桥接方式
- [ ] 已确认 `res://`、`PackedScene` 或自定义资源 key 的落地方式
- [ ] 已确认资源地址语义如何从 `bundleName + assetName` 映射到宿主 key

### 3.3 接入骨架检查
- [ ] 已完成对应引擎的 bootstrap 绑定
- [ ] 已完成 `asset helper`、`ui helper`、`entity helper` 注入
- [ ] 已确认 `asset release backend` 是否已接入
- [ ] 已确认 network codec 和 socket 生命周期桥接方式

## 4. 执行顺序

按以下顺序执行，除非报告中明确记录偏离原因：

1. 单入口导入与 bootstrap 生命周期
2. 资源桥接与地址解析
3. UI 高频开关
4. Entity 高频创建 / 隐藏 / 回收
5. 资源释放后端与长会话回收
6. 网络主链路

## 5. 每个阶段必须记录的信息

每进入一个阶段，都至少记录：
- 执行步骤
- 实际结果
- 结论：通过 / 未通过 / 部分通过 / 被阻塞
- 证据：日志摘要、截图路径、关键对象状态或调试输出
- 当前判断：框架缺陷 / 宿主桥接问题 / 项目接入问题 / 文档缺失 / 增强项

## 6. 阻塞处理规则

满足以下任一条件时，不要继续写“待继续”，而是直接落阻塞记录：
- 没有真实项目路径
- 项目无法运行
- 宿主 bridge 未完成
- 关键资源或协议输入缺失
- 验证前提不成立，导致当前阶段无法继续

阻塞记录使用：
- [runtime-validation-blocker-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-blocker-template.zh-CN.md)

## 7. 执行中推荐打开的调试入口

资源：
- `getAssetRecordInfo(assetKey)`
- `getScopeInfo(scopeId)`
- `dumpAssetGraph()`
- `dumpBundleGraph()`
- `dumpDiagnosticsSnapshot()`

网络：
- 通道状态查询接口
- RPC 超时 / 关闭 / 重连日志
- 错误码、错误消息、序号、消息号

## 8. 执行后必须完成的输出

每轮真实项目验证结束后，至少完成以下输出：
- [ ] 一份真实项目验证报告
- [ ] 一次缺口台账更新
- [ ] 如结论明显变化，一次 handoff 更新

推荐文件：
- Unity 报告模板：[unity-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-report-template.zh-CN.md)
- Godot 报告模板：[godot-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-report-template.zh-CN.md)
- 缺口台账：[framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)

## 9. 结果判定规则

### 9.1 可以判定为“完成一轮真实项目验证”
- 六类核心链路都至少有执行记录
- 每个阶段都有结论和证据
- 新发现问题已进入台账或被明确归类
- 报告已独立命名存档

### 9.2 不能判定为“完成一轮真实项目验证”
- 只有 readiness 报告，没有真实项目执行记录
- 只写了“待继续”，没有阻塞记录
- 有问题但未回流台账
- 有结论但没有步骤和证据
