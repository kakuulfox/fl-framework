# Godot 真实项目运行验证报告模板

> 使用方式：每完成一轮 Godot 真实项目验证，就复制这份模板生成一份独立报告
> 推荐命名：`godot-runtime-validation-report-YYYY-MM-DD.zh-CN.md`
> 执行前清单：[adapter-real-project-validation-checklist.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-checklist.zh-CN.md)
> 阻塞记录模板：[runtime-validation-blocker-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-blocker-template.zh-CN.md)

## 1. 基本信息
- 验证日期：
- 验证人：
- 项目名称：
- 框架版本 / 构建日期：
- Godot 版本：
- 运行平台：
- 宿主桥接语言形态：
- 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`

## 2. 验证环境
- `assetIdleReleaseSeconds`：
- `bundleIdleReleaseSeconds`：
- 参与验证的资源组 / bundle：
- 参与验证的 UI：
- 参与验证的 Entity：
- 参与验证的 remote 资源：
- address resolver 说明：
- release backend hooks 说明：
- network codec / socket 说明：

## 3. 验证范围
- [ ] 启动与单入口导入基线
- [ ] 资源桥接与地址解析
- [ ] UI 高频开关
- [ ] Entity 高频创建/隐藏/回收
- [ ] 资源释放后端与长会话回收
- [ ] 网络主链路

## 4. 场景验证记录

### 4.1 启动与单入口导入基线
- 操作步骤：
- 实际结果：
- 结论：通过 / 未通过 / 部分通过
- 证据：

### 4.2 资源桥接与地址解析
- 操作步骤：
- 实际结果：
- 结论：通过 / 未通过 / 部分通过
- 证据：

### 4.3 UI 高频开关
- 操作步骤：
- 实际结果：
- 结论：通过 / 未通过 / 部分通过
- 证据：

### 4.4 Entity 高频创建/隐藏/回收
- 操作步骤：
- 实际结果：
- 结论：通过 / 未通过 / 部分通过
- 证据：

### 4.5 资源释放后端与长会话回收
- 操作步骤：
- 实际结果：
- 结论：通过 / 未通过 / 部分通过
- 证据：

### 4.6 网络主链路
- 操作步骤：
- 实际结果：
- 结论：通过 / 未通过 / 部分通过
- 证据：

## 5. 调试信息采样

### 5.1 资源图
- `getAssetRecordInfo(...)`：
- `getScopeInfo(...)`：
- `dumpAssetGraph()`：
- `dumpBundleGraph()`：
- `dumpDiagnosticsSnapshot()`：

### 5.2 网络采样
- 通道状态：
- RPC 超时 / 重连 / 主动关闭行为：
- 错误码与关键日志：

## 6. 问题清单

| 编号 | 分类 | 严重级别 | 现象 | 复现步骤 | 初步判断 | 状态 |
|------|------|---------|------|---------|---------|------|
| 1 | 框架缺陷 / 宿主桥接问题 / 文档缺失 / 增强项 | P0 / P1 / P2 / P3 |  |  |  | 待确认 |

严重级别建议：
- `P0`：阻塞接入或导致崩溃 / 数据错误
- `P1`：主链路不稳定，必须尽快修复
- `P2`：可接入但体验或维护成本较差
- `P3`：增强项或长期优化项

## 7. 本轮结论
- 总体结论：通过 / 不通过 / 有条件通过
- 是否允许继续推进项目接入：是 / 否
- 是否需要创建新的框架实现任务：是 / 否
- 是否已同步到缺口台账：是 / 否
- 建议下一步：

缺口台账参考：
- [framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)

## 8. 附件
- 截图：
- 日志：
- 压测记录：
- 其它备注：
