# Cocos 示例工程 UI 框架说明

配套启动链路文档：
- [STARTUP-FLOW.zh-CN.md](./STARTUP-FLOW.zh-CN.md)

这份文档只说明 `examples/cocos/cocos-start-template` 当前已经落地的 UI 框架接入方式和运行行为。

目标不是抽象讨论，而是回答下面这些实际问题：

- 全屏页面怎么挂
- 弹框、覆盖层、Toast 分别怎么用
- 遮罩是谁负责
- 点击空白处能不能关
- 返回键 / `ESC` 怎么接
- 下层页面被弹框盖住后，现在到底发生了什么
- AI 助手怎么通过 MCP 直接和编辑器联动
- 长内容、长列表场景为什么建议直接走虚拟列表
- 生命周期应该在哪里接业务逻辑
- 首页为什么要作为运行中的接入导航页

## 1. 当前示例工程的 UI 分层

`FrameworkEntry` 启动后会自动创建这几层根节点：

1. `PageRoot`
2. `HUDRoot`
3. `FreezeRoot`
4. `PopupRoot`
5. `OverlayRoot`
6. `ToastRoot`

对应代码可看：
- [framework-entry.ts](./assets/scripts/framework-entry.ts)
- [template-config.ts](./assets/scripts/template-config.ts)

当前层级职责是：

| 层 | 用途 | 当前示例 |
| --- | --- | --- |
| `Page` | 全屏主页面、首页、流程页 | 首页 `TemplateHomeUICtrl` |
| `HUD` | 常驻工具、状态面板、浮动按钮 | Profiler HUD / 右上角工具面板 |
| `Freeze` | 页面被冻结时的替代展示层 | Popup / Overlay 打开后显示冻结卡片 |
| `Popup` | 普通模态弹框 | `TemplatePopupUICtrl` |
| `Overlay` | 高于 Popup 的强阻断层 | `TemplateOverlayUICtrl` / `TemplateGuideUICtrl` / `TemplateDebugUICtrl` |
| `Toast` | 短提示，不参与主要导航关闭语义 | `TemplateToastUICtrl` |

这里最重要的约束是：

- `Overlay` 高于 `Popup`
- `Popup` 高于 `Page/HUD`
- `Toast` 只负责提示，不应该抢返回键语义
- `FreezeRoot` 放在 `HUD` 和 `Popup` 之间，用来承接“页面冻结替身”

## 2. 当前示例的 UI 类型应该怎么选

### 2.1 Page

适合：

- 首页
- 主城
- 背包主界面
- 全屏玩法流程页

当前示例：

- [template-home-ui-ctrl.ts](./assets/scripts/ui/template-home-ui-ctrl.ts)

默认特征：

- `uiKind: "page"`
- `layer: "Page"`
- `allowStack: false`
- `keepAliveWhenCovered: true`

含义是：

- 页面默认不做同层多实例堆叠
- 被上层模态盖住时，页面本体不会直接销毁
- 是否 pause / freeze，由上层模态策略决定

### 2.2 Popup

适合：

- 二次确认
- 奖励结算
- 小型操作弹窗

当前示例：

- [template-popup-ui-ctrl.ts](./assets/scripts/ui/template-popup-ui-ctrl.ts)

当前配置：

- `maskPolicy.enabled = true`
- `maskPolicy.blockInput = true`
- `modalPolicy.affectLayers = ["Page", "HUD"]`
- `modalPolicy.pauseBelow = true`
- `modalPolicy.suspendHeavyEffectsBelow = true`
- `modalPolicy.freezeBelow = true`
- `closePolicy.closeOnMaskTap = true`
- `closePolicy.closeOnBackKey = true`
- `closePolicy.closeOnEscapeKey = true`

当前实际行为：

- 会出现半透明遮罩
- 会阻断下层输入
- 会暂停下层页面
- 会触发下层页面冻结替身显示
- 可以通过两种方式关闭
  - 点击右上角关闭按钮
  - 点击遮罩空白区域

当前示例里，Popup 关闭时还会透传关闭来源：

```ts
{
  source: "TemplatePopupUICtrl",
  closeReason: "button" | "mask"
}
```

这意味着后面业务如果要做埋点、分支处理、按钮关闭和遮罩关闭差异反馈，可以直接复用。

### 2.3 Overlay

适合：

- 强阻断引导
- 高优先级全局提示
- 必须压住 Popup 的流程层

当前示例：

- [template-overlay-ui-ctrl.ts](./assets/scripts/ui/template-overlay-ui-ctrl.ts)

当前配置：

- `layer: "Overlay"`
- `modalPolicy.affectLayers = ["Page", "HUD", "Popup"]`
- `pauseBelow = true`
- `freezeBelow = true`

含义是：

- 它不只压页面，还会压住 Popup
- 适合做真正的“顶层阻断”

### 2.3.1 Debug Overlay

当前示例新增了 `template-debug`，它也是 Overlay，但定位不是业务阻断，而是运行时诊断：

- UI 配置：`TEMPLATE_DEBUG_UI_ID`
- prefab：`assets/resources/ui/template-debug.prefab`
- controller：`assets/scripts/ui/template-debug-ui-ctrl.ts`
- 数据源：`RuntimeDiagnosticsModule.captureSnapshot()`

它展示的不是某个单独 UI 状态，而是框架整体运行态：

- Framework 模块链
- Asset 资源和 bundle 摘要
- UI 分组、已加载 UI、加载中 UI 和 freeze backend 状态
- Entity / Network / ObjectPool 诊断区块
- 当前运行环境可用时的内存采样

### 2.3.2 Profiler HUD

`template-profiler` 是启动后默认可见的 HUD，用来证明“运行时指标窗口”也按 UI 框架流程接入：

- UI 配置：`TEMPLATE_PROFILER_UI_ID`
- prefab：`assets/resources/ui/template-profiler.prefab`
- controller：`assets/scripts/ui/template-profiler-ui-ctrl.ts`
- 打开位置：`TemplateHomeProcedure.openProfilerUI()`
- 数据源：`RuntimeDiagnosticsModule.captureSnapshot()`

Profiler HUD 只显示高频摘要：FPS、帧耗时、运行时间、模块数、已加载 UI 数、资源摘要、内存摘要和 issue 数。需要更完整的模块、资源依赖、UI 层级、实体、网络、对象池明细时，点击 Profiler 中的“详情”按钮打开 `template-debug` Overlay。
- provider 采集失败时上报的 RuntimeDiagnosticsIssue

项目接入时可以直接照抄这个模式，把 FPS、设备、电量、热更包、Lua/脚本 VM、线上上报开关等项目指标继续注册为自定义 diagnostics provider。

### 2.4 Toast

适合：

- 弱交互提示
- 操作结果反馈
- 不需要抢焦点的短消息

当前示例：

- [template-toast-ui-ctrl.ts](./assets/scripts/ui/template-toast-ui-ctrl.ts)

当前配置：

- `closeOnMaskTap = false`
- `closeOnBackKey = false`
- `closeOnEscapeKey = false`

含义是：

- 它不接管导航关闭
- 主要靠时长自动关闭

## 3. 当前示例里的遮罩和关闭策略

Popup / Overlay 的遮罩统一通过框架辅助函数处理：

```ts
const maskNode = ensureMaskNode(this.node, "Mask");
applyMaskVisual(maskNode, this.createContext?.maskPolicy, this.node);
bindMaskClose(maskNode, handler, this.createContext?.closePolicy, this.createContext?.maskPolicy);
```

相关位置：

- [template-popup-ui-ctrl.ts](./assets/scripts/ui/template-popup-ui-ctrl.ts)
- [template-overlay-ui-ctrl.ts](./assets/scripts/ui/template-overlay-ui-ctrl.ts)
- [cocos-ui-mask-helper.ts](../../adapter/cocos/ui/cocos-ui-mask-helper.ts)

可以把职责理解成三层：

1. `maskPolicy`
   - 控制有没有遮罩、遮罩颜色、透明度、是否阻断输入
2. `closePolicy`
   - 控制点遮罩是否能关、返回键是否能关、`ESC` 是否能关
3. UI 控制器
   - 决定关闭后具体传什么 `userData`

当前示例里：

- Popup 支持按钮关闭、遮罩关闭、返回键关闭、`ESC` 关闭
- Overlay 支持遮罩关闭、返回键关闭、`ESC` 关闭
- Toast 不参与这些关闭策略
- Page 默认不响应返回键和 `ESC`

## 4. 返回键 / ESC 当前怎么工作

宿主层统一由 `FrameworkEntry` 处理：

- `ESC`
- 移动端返回键

走的是：

```ts
closeTopmostResponsiveCocosUI({
  uiModule: context.uiModule,
  groupScanOrder: ["Overlay", "Popup", "Page", "HUD", "Toast"],
  trigger,
  uiConfigRegistry: TEMPLATE_UI_CONFIGS,
  closeUserData: {
    source: "FrameworkEntry",
    trigger
  }
});
```

相关位置：

- [framework-entry.ts](./assets/scripts/framework-entry.ts)

这套设计的好处是：

- 导航关闭行为不分散在每个界面自己监听按键
- 关闭优先级统一可控
- 后续换 Unity / Godot 时，仍然可以保留同一套“从上往下扫描可关闭界面”的协议

## 5. 页面被上层盖住后，当前到底发生了什么

这部分最容易和“截图冻结”混淆。

当前示例工程已经接入的是“冻结替代展示”，不是“真实截图贴图冻结”。

也就是说，Popup / Overlay 打开后：

1. Page 会收到 modal 覆盖相关生命周期
2. 如果 `freezeBelow = true`，框架会尝试创建 freeze 会话
3. `FreezeRoot` 上会挂一个替代展示节点
4. 当前示例用的是 [template-ui-freeze-display-factory.ts](./assets/scripts/services/template-ui-freeze-display-factory.ts)
5. 这个工厂生成的是一张“说明卡片式冻结面板”，不是场景截图

所以当前流程是：

- 页面本体仍然存在
- 页面逻辑根据生命周期切到“被冻结 / 被暂停 / 特效挂起”状态
- 视觉上由 `FreezeRoot` 上的替代节点承接展示
- 上层关闭后，冻结替代节点销毁，页面恢复

当前不是截图方案的原因也很明确：

- 跨引擎时截图能力并不天然一致
- 框架层先统一 freeze 协议，再由适配层决定是否支持真正截图，更稳

## 6. 当前推荐的 UI 生命周期接入点

UI 控制器接口定义可看：

- [i-ui-ctrl.ts](../../src/ui/i-ui-ctrl.ts)

在 Cocos 里通常继承：

- [cocos-ui-ctrl.ts](../../adapter/cocos/ui/cocos-ui-ctrl.ts)

当前这套 UI 生命周期建议这样用：

| 生命周期 | 建议用途 |
| --- | --- |
| `onInit` | 首次创建后的节点缓存、结构修正、一次性绑定 |
| `onShow` | 每次打开时刷新文案、刷新状态、接收 `userData` |
| `onClose` | 关闭时解绑本次显示相关逻辑 |
| `onRecycle` | 回对象池前清理临时状态 |
| `onPause` | 同组堆叠导致的暂停 |
| `onResume` | 同组恢复 |
| `onCoveredByModal` | 被跨层模态盖住 |
| `onUncoveredByModal` | 跨层模态解除 |
| `onSuspendHeavyEffects` | 关闭粒子、3D 特效、重表现逻辑 |
| `onResumeHeavyEffects` | 恢复重表现逻辑 |
| `onFreezeStart` | 进入冻结会话 |
| `onFreezeEnd` | 冻结会话结束 |

当前示例里最完整的参考是：

- [template-home-ui-ctrl.ts](./assets/scripts/ui/template-home-ui-ctrl.ts)

它已经演示了：

- `onPause / onResume`
- `onCoveredByModal / onUncoveredByModal`
- `onSuspendHeavyEffects / onResumeHeavyEffects`
- `onFreezeStart / onFreezeEnd`

如果以后业务要接重 3D 页面，这个类就是最直接的模板。

## 7. 示例工程现在是怎么注册 UI 的

当前示例统一维护在：

- [template-config.ts](./assets/scripts/template-config.ts)

示例采用的是字符串组件名方案：

```ts
export const TEMPLATE_UI_CONFIGS: UIShowConfigRegistry = {
  [TEMPLATE_HOME_UI_ID]: {
    bundleName: "resources",
    prefabPath: "ui/template-home",
    uiKind: "page",
    layer: "Page",
    component: "TemplateHomeUICtrl"
  }
};
```

这样做的好处是：

- 配置表不需要导入大量 UI 类
- 配置更像项目注册表
- 对大型项目更利于集中维护

前提是：

- 控制器类必须带 `@ccclass("TemplateHomeUICtrl")`
- 脚本必须已被加载

## 8. 当前示例里的编辑器 MCP 桥接

当前示例工程额外保留了：

- [extensions/cocos-mcp-server/package.json](./extensions/cocos-mcp-server/package.json)
- [extensions/cocos-mcp-server/mcp-bridge.js](./extensions/cocos-mcp-server/mcp-bridge.js)

它的定位不是运行时模块，而是“编辑器自动化桥接层”。

当前落地方式是：

1. Cocos Creator 扩展里启动 `cocos-mcp-server`
2. 扩展在编辑器内暴露 HTTP MCP 服务
3. 如果外部 AI 客户端只支持 stdio，可再通过 `mcp-bridge.js` 转发到 HTTP 端点

默认桥接地址是：

```txt
http://127.0.0.1:3000/mcp
```

也支持通过环境变量调整：

- `COCOS_MCP_URL`
- `COCOS_MCP_TIMEOUT`

当前这条桥接主要适合做：

- 场景查询与节点查找
- 节点创建、删除、复制、改名、改位移
- 组件挂载与属性改写
- prefab 创建、同步、实例化
- 资源导入、查询、刷新
- 项目信息与调试日志读取

直接建议是：

- 把它当成“编辑器批处理和辅助搭建入口”
- 不要把运行时业务逻辑绑定到这条桥接上
- 项目真接入时，扩展可以保留在示例工程或工具链层，不必把它视为 runtime 必需依赖

## 9. 当前示例里的虚拟列表能力

当前示例工程已经接入：

- [VScrollView.ts](./assets/scripts/lib/listview/vListview/VScrollView.ts)
- [VScrollViewItem.ts](./assets/scripts/lib/listview/vListview/VScrollViewItem.ts)

这套能力的定位是“商业项目长列表基线”，不是只给某一个示例界面临时用的脚本。

当前可以直接看出来的能力包括：

- 支持 `Node` / `Prefab` 两种子项来源
- 支持等大小和不等大小两种模式
- 支持节点池复用
- 支持嵌套列表时拦截父级滚动
- 支持下拉刷新、上拉加载更多
- 支持分页吸附
- 支持子项点击、长按、边缘进入、完全进入可视区回调

推荐优先落的场景是：

- 框架说明页 / 帮助中心
- 公告、邮件、日志
- 背包、任务、成就
- 聊天记录、排行榜、长清单页

接入时最核心的分界线是：

1. 等大小列表
   - 提供 `itemNode` 或 `itemPrefab`
2. 不等大小列表
   - 提供 `getItemHeightFn`
   - 并准备 `itemNodes` / `itemPrefabs` 作为模板源
3. 内容刷新
   - 统一走 `refreshList` / `setTotalCount`
   - 不要自己在外层再维护一套并行滚动回收逻辑

## 9.1 当前说明页已经这样接了

这次示例工程不是只在文档里“建议”你复用 `VirtualScrollView`，而是把运行中的“框架说明”页直接改成了真实接入样例。

相关位置：

- [template-guide-ui-ctrl.ts](./assets/scripts/ui/template-guide-ui-ctrl.ts)
- [template-guide-content.ts](./assets/scripts/ui/template-guide-content.ts)
- [template-guide.prefab](./assets/resources/ui/template-guide.prefab)

当前说明页的做法是：

- `template-guide.prefab` 只保留遮罩、面板和基础容器
- `TemplateGuideUICtrl` 在运行时补齐章节按钮、关闭按钮和滚动视口
- 长内容通过 `VirtualScrollView` 的 `Node + useDynamicSize + getItemHeightFn` 路径承载
- `运行态` 章节会读取 `TemplateLaunchState`，把配置、热更、网络和当前顶层 UI 状态直接显示出来

这条接法的意义很直接：

- 说明页本身就是项目内的真实 UI，而不是一张写死的大 Label
- 团队接手后可以直接把它演化成帮助中心、公告页、规则页或运营说明页
- 运行态说明和仓库文档不会再长期脱节

## 10. 当前示例里如何打开 UI

当前示例把打开 UI 分成“启动自动链路”和“交互入口”两类。

启动自动链路：

1. `FrameworkEntry.start()` 完成 Cocos adapter、UI 注册表和 Procedure 注册。
2. `TemplateBootProcedure` 通过 `UIModule.openUICtrl(TEMPLATE_SPLASH_UI_ID)` 打开 `template-splash`。
3. 配置、热更、网络和预加载流程完成后进入 `TemplateHomeProcedure`。
4. `TemplateHomeProcedure` 关闭 `template-splash`，打开 `template-home`。
5. `TemplateHomeProcedure` 打开 `template-profiler` HUD，让 Profiler 窗口默认可见。
6. 首页稳定后，`TemplateHomeProcedure` 打开 `template-guide` Overlay，并定位到说明页左侧 `启动` 章节。

交互入口：

1. 首页点击打开 Popup、“框架总览”，使用六个接入导航入口直达 Guide 关键章节，或点击“登录范例”进入业务流样例
2. Profiler HUD 点击“详情”打开 Debug Overlay
3. 右上角工具面板打开 Popup / Overlay / Toast / Guide / Debug
4. 快捷键打开 Popup / Overlay / Toast / Guide / Debug

相关位置：

- [template-home-procedure.ts](./assets/scripts/procedure/template-home-procedure.ts)
- [template-boot-procedure.ts](./assets/scripts/procedure/template-boot-procedure.ts)
- [template-home-ui-ctrl.ts](./assets/scripts/ui/template-home-ui-ctrl.ts)
- [framework-entry.ts](./assets/scripts/framework-entry.ts)

统一打开方式本质上还是：

```ts
uiModule.openUICtrl(UIID, { userData });
```

其中 `userData` 就是推荐的业务扩展入口。

对“登录 / 大厅”业务流来说，当前路径是：

1. 首页点击“登录范例”
2. UI 控制器只写入 `TemplateBusinessFlowState`
3. `TemplateHomeProcedure` 消费请求并切到 `TemplateLoginProcedure`
4. 登录页点击“模拟登录”
5. `TemplateLoginProcedure` 切到 `TemplateLobbyProcedure`

这条链路的重点是：UI 负责交互，Procedure 负责全局流程。

更完整的替换步骤见 [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)。

对“框架说明”页来说，当前主要入口是：

- 启动流程自动打开，默认进入 `启动` 章节
- 首页中的“打开框架总览”按钮
- 首页中的六个接入导航入口，分别进入 `启动`、`接入`、`UI/实体`、`资源`、`网络`、`验证` 章节
- HUD 工具面板里的“框架说明”按钮
- 快捷键 `H`

对“运行诊断”页来说，当前主要入口是：
- Profiler HUD 里的“详情”按钮
- 首页中的“运行诊断”按钮
- HUD 工具面板里的“运行诊断”按钮
- 快捷键 `D`

## 11. 对项目接入时的直接建议

如果你要把这一套用于正式项目，建议直接按下面的边界落：

1. `Page`
   - 只放全屏主流程界面
2. `HUD`
   - 只放常驻工具、货币栏、导航入口
3. `Popup`
   - 只放普通模态弹框
4. `Overlay`
   - 只放必须压过 Popup 的阻断层
5. `Toast`
   - 只放短提示，不抢导航关闭

再补三条工程纪律：

1. 不要让业务脚本自己到处监听 `ESC / Back`
   - 统一走宿主层导航关闭
2. 不要让每个弹框都自己随意决定层级
   - 层级语义应该稳定
3. 不要把“截图冻结”和“冻结协议”混成一回事
   - 先统一 freeze 协议，再按引擎决定是否支持真实截图
4. 不要把“编辑器 MCP 桥接”和“运行时框架能力”混成一回事
   - MCP 适合编辑器自动化，不是业务运行时依赖
5. 长列表不要临时再拼一套滚动回收逻辑
   - 优先复用 `VirtualScrollView`

## 12. 当前示例的结论

这套 Cocos 示例工程目前已经具备一套可继续商业化扩展的 UI 基线：

- 有明确层级
- 有统一配置表
- 有编辑器 MCP 桥接入口
- 有长列表虚拟滚动基线
- 有遮罩和关闭策略
- 有返回键统一治理
- 有 freeze 会话协议
- 有较完整的 UI 生命周期
- 有 Popup / Overlay / Toast / Page 的职责区分

如果后面继续扩展，最自然的方向是：

1. 增加更完整的 Popup 栈规范
2. 继续把说明页沉淀成项目帮助中心或运营公告模板
3. 补真正的截图 freeze 适配能力
4. 增加 HUD / Page 的实际业务模板页
5. 把这份说明继续沉淀成项目接入规范
