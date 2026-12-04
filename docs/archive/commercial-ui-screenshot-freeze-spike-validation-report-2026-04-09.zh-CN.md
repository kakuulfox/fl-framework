# 商业 UI Screenshot Freeze 试点验证报告
> 日期：2026-04-09
> 对应 change：`changes/active/commercial-ui-framework-governance`
> 对应 plan：`docs/design/commercial-ui-screenshot-freeze-implementation-plan.zh-CN.md`

## 1. 验证范围
本轮验证覆盖两部分：

1. 框架运行时 freeze 协议与生命周期
2. Cocos starter 示例工程的 freeze 试点接入

本轮不覆盖：
- 真实 RenderTexture 截图算法
- 多层 freeze 叠加
- Unity / Godot 的 freeze backend 实装

## 2. 本轮落地内容
已完成：
- 框架层 `IUIFreezeBackend / UIFreezeCoordinator`
- `IUICtrl.onFreezeStart / onFreezeEnd`
- Cocos `CocosUIFreezeBackend`
- starter 示例工程 `FreezeRoot`
- starter `displayFactory`
- starter 首页、Popup、Overlay 的 freeze 试点接线

## 3. 自动验证结果
已执行并通过：

- 根仓 `npm run build`
- 根仓 `npm run test:regression`
- `ospec verify changes/active/commercial-ui-framework-governance`
- starter 示例工程 `npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit`

重点回归项：
- `ui freeze coordinator creates and releases page session`
- `ui freeze coordinator falls back when backend create fails`
- `ui freeze coordinator releases session before closing frozen page`
- `cocos ui freeze backend creates host and restores target node`
- `bootstrap cocos framework installs default ui freeze backend`
- `bootstrap cocos framework allows disabling default ui freeze backend`

## 4. starter 试点验证结论
当前 starter 已具备可观察的 freeze 试点闭环：

- `Popup` 与 `Overlay` 均开启 `freezeBelow`
- `FrameworkEntry` 会创建 `FreezeRoot`
- `FreezeRoot` 放在 `HUDRoot` 与 `PopupRoot` 之间
- starter 会注入专用 `displayFactory`
- Page 被覆盖时，真实节点隐藏，替身卡片显示
- 上层关闭后，替身销毁，真实 Page 恢复

## 5. 手动验证步骤
建议在 Cocos Creator `3.8.7` 中执行：

1. 打开 `examples/cocos/cocos-start-template`
2. 打开 `assets/scene/main.scene`
3. 运行场景
4. 观察状态面板中 `Freeze Backend` 是否为“已启用”
5. 点击首页任意区域，打开 Popup
6. 观察首页是否切换为 freeze 替身卡片
7. 按 `O` 打开 Overlay
8. 观察 Overlay 是否覆盖 Popup，且底层仍保持 freeze 替身
9. 按 `ESC` 或点击遮罩关闭 Overlay
10. 再次按 `ESC` 或点击遮罩关闭 Popup
11. 观察 freeze 替身是否被销毁，真实首页是否恢复

期望结果：
- 关闭顺序为 `Overlay -> Popup`
- freeze 替身不应压住真实 Popup / Overlay
- 关闭上层后不应残留 freeze 替身节点

## 6. 当前设计结论
本轮结果证明以下边界成立：

- screenshot-freeze 必须走“框架抽象 + adapter backend + 示例 displayFactory”分层
- `freezeBelow` 的语义正确地被约束为“候选流程开关”
- `FreezeRoot` 作为技术层是必要的，且推荐固定在 `HUD` 和 `Popup` 之间
- `onFreezeStart / onFreezeEnd` 应独立于 `onCoveredByModal / onPause / onSuspendHeavyEffects`

## 7. 剩余事项
当前仍未完成：

- 用真实截图能力替换 starter 里的替身卡片
- 为 Unity / Godot 补齐同构 freeze backend
- 对 freeze 临时资源增加更细粒度的诊断输出

## 8. 结论
本轮试点已经满足 `TODO-C2` 与 `TODO-G2` 的目标：

- 示例工程已能演示 freeze 闭环
- 框架回归测试已覆盖关键成功/失败路径
- 文档、使用说明和验证报告已补齐
