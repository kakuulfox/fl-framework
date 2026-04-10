# 商业 UI 第二批验证报告
> 日期：2026-04-09  
> 范围：`commercial-ui-framework-governance` 第二批运行时能力

## 1. 本轮范围
本轮落地内容：

- `UIShowConfig` 扩展 `maskPolicy / modalPolicy / closePolicy / runtimeFeatures`
- `IUICtrlCreateContext` 携带完整运行时 UI 协议
- `OpenUICtrlOptions` 支持单次打开时的 policy override
- `IUICtrl` 增加跨组 modal 生命周期
- `UIModalCoordinator` 接入 `UIModule`
- Cocos 适配层增加 `cocos-ui-mask-helper`
- Cocos starter popup 切到 `Mask + Panel + Content`
- Cocos starter home 演示 page 被 popup 覆盖时的降载生命周期

## 2. 验证命令
本轮执行结果：

- `npm run build`：通过
- `npm run test:regression`：通过
- `npm run check:jsdoc`：通过
- `npm run build-script:cocos`：通过

## 3. 新增回归点
本轮新增并通过的回归点：

- `ui open options merge runtime policies into create context`
- `ui modal coordinator pauses covered page by popup`

已保留并继续通过的相关回归点：

- `ui create context includes show config`
- `ui open options infer ui group from ui kind and pause default`
- `bootstrap cocos framework creates commercial ui groups`

## 4. 验证结论
本轮结论：

- 第二批 UI 协议已从“设计草案”进入“运行时可用”
- `Page/HUD` 被 `Popup` 覆盖时，旧生命周期与新的 modal 生命周期均能稳定触发
- Cocos 已具备商业 popup 所需的统一遮罩辅助能力
- 示例工程已不再把“整块根节点点击关闭”当作推荐范式

## 5. 当前残留项
本轮仍未进入实现范围的内容：

- screenshot freeze / 截图冻结替身
- 全局 BackKey / EscapeKey 的宿主层统一接线
- Cocos 示例工程独立 tsconfig 环境清理

这些项不阻塞当前商业 UI 第二批主链继续使用。
