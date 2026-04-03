# 适配器最小可用收口标准

> 更新时间：2026-03-31
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> 目标任务：`TODO-C3`
> 适用范围：`Unity / Godot` 适配层

## 1. 文档目的

这份文档用于回答两个问题：
- Unity / Godot 现阶段到底做到什么程度才算“最小可用”
- 哪些能力必须补，哪些能力可以继续保留为项目侧实现或后续增强项

这份文档不是要求 Unity / Godot 立即达到和 Cocos 完全同等的工程成熟度，而是给后续收口提供清晰边界。

## 2. 总体原则

### 2.1 先对齐语义，再对齐实现深度
优先要求：
- 公开 API 语义一致
- bootstrap 使用预期一致
- 资源、UI、Entity、网络的职责边界一致

不强求：
- 三个引擎内部 helper 写法完全一样
- 三个引擎在短期内达到同等项目验证深度

### 2.2 适配层负责翻译，不负责复制核心逻辑
Unity / Godot 适配层必须：
- 承接统一资源语义
- 承接宿主对象和生命周期翻译
- 承接 network helper 与宿主 socket 生命周期桥接入口

Unity / Godot 适配层不应：
- 重新实现一套资源 ownership 核心逻辑
- 重新发明 UI / Entity 状态机
- 让项目侧重新感知一套与 Cocos 不同的公开契约

### 2.3 单入口导入不动摇
项目侧正式使用方式仍然必须是：
```ts
import { xxx } from "fl-framework";
```

## 3. 最小可用标准

### 3.1 启动与导出
必须满足：
- 有稳定的适配器绑定入口
  - Unity：`bindUnityFrameworkAdapters`
  - Godot：`bindGodotFrameworkAdapters`
- 可以通过根入口拿到聚合命名空间
  - `unityAdapter`
  - `godotAdapter`
- 公开导出能通过现有回归与导出检查验证

可延后：
- 更高层的一键 bootstrap 模板完善
- 示例工程外壳的完整产品化

### 3.2 资源层
必须满足：
- 有 asset helper
- 有 release backend 注入点
- 支持统一资源语义 `bundleName + assetName`
- 项目侧可通过 resolver / bridge 落到真实资源地址
- release backend 能映射到宿主侧释放行为

可延后：
- 更丰富的项目级资源寻址工具
- 引擎专属资源诊断面板
- 更高阶的 bundle 管理增强项

### 3.3 UI 层
必须满足：
- 有 UI ctrl helper
- 有 group helper
- 能把统一 UI 语义映射到宿主对象创建、挂载与分组
- 项目侧可以把控制器创建、节点绑定、宿主组件桥接接进来

可延后：
- 更复杂的多层级 UI 模板系统
- 引擎专属可视化 UI 调试工具

### 3.4 Entity 层
必须满足：
- 有 entity helper
- 有 entity group helper
- 能把统一实体语义映射到宿主对象实例化、挂载、回收与可见性管理

可延后：
- 更复杂的场景管理器联动
- 引擎专属实体编辑器工具支持

### 3.5 网络层
必须满足：
- 有 network helper
- 能接入现有网络核心层的 channel lifecycle、RPC、timeout、heartbeat、reconnect 语义
- 宿主 socket 生命周期桥接入口清晰

可延后：
- 项目协议模板产品化
- 更复杂的传输层增强工具

### 3.6 文档与接入说明
必须满足：
- README 明确说明接入边界
- 项目方知道哪些能力仓库已提供，哪些仍需自己补 bridge / resolver / socket lifecycle
- 与 `project-usage-guide`、`adapter-public-export-surface` 不冲突

可延后：
- 更细颗粒度 FAQ
- 示例工程级完整 onboarding 教程

## 4. 非最小可用项
以下内容不应作为当前 Unity / Godot “最小可用”判断条件：
- 必须已有完整真实项目压测样本
- 必须已有与 Cocos 完全同等的诊断深度
- 必须内置项目特定 Addressables / ResourceLoader 规则
- 必须已经产品化所有模板与示例工程

这些内容重要，但属于下一阶段增强或项目验证范畴。

## 5. 当前判断

### 5.1 Unity
当前状态判断：
- 已达到“骨架层最小可用”
- 尚未达到“真实项目验证完成”

当前缺口：
- 缺项目样本证明资源、UI、Entity、网络闭环在真实宿主里跑通
- 缺更明确的项目级 bridge / resolver / socket lifecycle 验证记录

### 5.2 Godot
当前状态判断：
- 已达到“骨架层最小可用”
- 尚未达到“真实项目验证完成”

当前缺口：
- 与 Unity 类似，主要缺真实项目样本和项目级桥接验证

## 6. 通过口径

当以下条件满足时，可认为 Unity / Godot 适配层通过一轮“最小可用收口”评估：
- 导出面稳定
- 绑定入口稳定
- asset helper / release backend / UI helper / Entity helper / network helper 都已具备
- README 与项目接入文档表述一致
- 不要求项目侧深路径依赖源码

如果还要继续晋级到“工程级可用”，则还需要追加：
- 真实项目验证样本
- 验证报告
- 缺口回流台账

## 7. 与后续工作的关系

这份文档的作用是帮助判断：
- 一个问题到底是“还没达到最小可用”
- 还是“最小可用已满足，但缺工程级验证”

后续如果 Unity / Godot 在真实项目中暴露问题，应优先回流到：
- [framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)
- 再视情况拆成新的 spec / plan 或直接进入实现
